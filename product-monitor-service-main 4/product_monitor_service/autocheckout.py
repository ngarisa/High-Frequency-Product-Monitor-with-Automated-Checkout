from __future__ import annotations
import os, subprocess, threading, logging, time, re
from pathlib import Path
from . import config
from .scraper import Product

log = logging.getLogger(__name__)
_gate = threading.Semaphore(1)  # avoid running multiple checkouts at once
_checkout_lock = threading.Lock()  # prevent concurrent checkout attempts
_last_checkout_time = {}  # track last checkout time per product to prevent rapid retries

def is_checkout_in_progress() -> bool:
    """Check if a checkout is currently in progress (semaphore is held)."""
    # Try to acquire the semaphore without blocking
    acquired = _gate.acquire(blocking=False)
    if acquired:
        _gate.release()  # Release immediately if we got it
        return False  # No checkout in progress
    return True  # Semaphore is held, checkout in progress

def _send_checkout_discord_notification(product: Product, success: bool, message: str, attempt: int = 0, max_attempts: int = 0):
    """Send Discord notification for checkout events."""
    try:
        from . import notifier
        
        if success:
            title = f"🎉 Checkout Success - {product.name}"
            color = 0x00ff00  # Green
        else:
            if attempt > 0 and attempt <= max_attempts:
                title = f"⚠️ Checkout Retry {attempt}/{max_attempts} - {product.name}"
                color = 0xffaa00  # Orange
            else:
                title = f"❌ Checkout Failed - {product.name}"
                color = 0xff0000  # Red
        
        embed = {
            "title": title,
            "description": message,
            "color": color,
            "fields": [
                {"name": "Product", "value": product.name, "inline": True},
                {"name": "Price", "value": f"${product.price:.2f}", "inline": True},
                {"name": "Product ID", "value": product.id, "inline": True},
                {"name": "URL", "value": product.page_url, "inline": False},
                {"name": "Timestamp", "value": f"<t:{int(time.time())}:F>", "inline": True}
            ],
            "footer": {"text": "FWGS Auto-Checkout System"}
        }
        
        if product.image_url:
            embed["thumbnail"] = {"url": product.image_url}
        
        # Send the notification
        notifier.send_discord({"embeds": [embed]})
        log.info("✅ Discord checkout notification sent for %s", product.name)
        
    except Exception as e:
        log.warning("⚠️ Failed to send Discord checkout notification: %s", e)

def _matches_keywords(product: Product) -> bool:
    hay = f"{(product.name or '').lower()} {product.page_url.lower()} {product.id}"
    if config.AUTO_CHECKOUT_EXCLUDE_KEYWORDS and any(kw in hay for kw in config.AUTO_CHECKOUT_EXCLUDE_KEYWORDS):
        return False
    if not config.AUTO_CHECKOUT_INCLUDE_KEYWORDS:
        return True
    return any(kw in hay for kw in config.AUTO_CHECKOUT_INCLUDE_KEYWORDS)


def _env_for_checkout(product_url: str) -> dict:
    env = os.environ.copy()
    env.update({
        "PRODUCT_URL": product_url,
        "CHECKOUT_FIRST_NAME": config.CHECKOUT_FIRST_NAME,
        "CHECKOUT_LAST_NAME":  config.CHECKOUT_LAST_NAME,
        "CHECKOUT_EMAIL":      config.CHECKOUT_EMAIL,
        "CHECKOUT_PHONE":      config.CHECKOUT_PHONE,
        "CHECKOUT_ADDRESS":    config.CHECKOUT_ADDRESS,
        "CHECKOUT_CITY":       config.CHECKOUT_CITY,
        "CHECKOUT_ZIP":        config.CHECKOUT_ZIP,
        "CHECKOUT_CARDHOLDER_NAME": config.CHECKOUT_CARDHOLDER_NAME,
        "CHECKOUT_CARD_NUMBER":     config.CHECKOUT_CARD_NUMBER,
        "CHECKOUT_CVV":             config.CHECKOUT_CVV,
        "CHECKOUT_EXPIRY":          config.CHECKOUT_EXPIRY,
        "CHECKOUT_HEADLESS":        config.CHECKOUT_HEADLESS,
    })
    return env

def _text_for_matching(product: Product) -> str:
    parts: list[str] = []
    fields = set(config.AUTO_CHECKOUT_SEARCH_FIELDS or [])
    if "name" in fields:
        parts.append(product.name or "")
    if "page_url" in fields:
        parts.append(product.page_url or "")
    if "id" in fields:
        parts.append(product.id or "")
    return " ".join(parts).lower()

def _matches_interest(product: Product) -> bool:
    kw = [k for k in (config.AUTO_CHECKOUT_KEYWORDS or []) if k]
    if not kw:
        # Back-compat: if no keywords configured, allow all
        return True
    hay = _text_for_matching(product)
    if config.AUTO_CHECKOUT_MATCH_MODE == "all":
        return all(k in hay for k in kw)
    return any(k in hay for k in kw)  # default "any"

def _should_attempt_auto(product: Product, event_type: str) -> bool:
    """Check if we should automatically checkout (keyword-based only)."""
    if not config.AUTO_CHECKOUT_ENABLED:
        return False
    if event_type not in config.AUTO_CHECKOUT_EVENTS:
        return False
    if product.quantity is not None and int(product.quantity) < int(config.AUTO_CHECKOUT_MIN_QTY):
        return False
    if product.price is not None and float(product.price) <= 0:
        return False
    # KEY CHANGE: Only auto-checkout if keywords match
    if not _matches_keywords(product):
        return False
    return True

def _should_attempt_manual(product: Product) -> bool:
    """Check if manual checkout is possible (less restrictive)."""
    if product.quantity is not None and int(product.quantity) < 1:
        return False
    if product.price is not None and float(product.price) <= 0:
        return False
    return True

def _analyze_checkout_output(output: str, stderr: str) -> tuple[bool, str]:
    """
    Analyze checkout script output to determine if it was successful.
    Returns (success, reason)
    """
    combined_output = f"{output}\n{stderr}".lower()
    
    # Check for explicit success patterns (most reliable)
    success_patterns = [
        'checkout completed successfully',
        '✅ checkout completed',
        'order placed',
        'purchase successful',
        'payment processing completed',
        'thank you for your purchase',
        'order confirmation',
        'checkout success'
    ]
    for pattern in success_patterns:
        if pattern.lower() in combined_output:
            log.info("✅ Success pattern found: '%s'", pattern)
            return True, f"Success: {pattern}"
    
    # Check for explicit failure patterns
    failure_patterns = [
        'checkout failed',
        'out of stock',
        'currently unavailable',
        'sold out',
        'item no longer available',
        'payment declined',
        'payment failed',
        'card declined',
        'checkout error',
        'failed to',
        'error:',
        'critical:',
        'timeout',
        'timed out',
        'could not',
        'unable to',
        'bot detection'
    ]
    for pattern in failure_patterns:
        if pattern.lower() in combined_output:
            log.warning("❌ Failure pattern found: '%s'", pattern)
            return False, f"Failed: {pattern}"
    
    # Check for process completion indicators
    if "✅ payment processing completed" in combined_output:
        return True, "Payment completed"
    
    if "checkout completed" in combined_output and "failed" not in combined_output:
        return True, "Checkout process completed"
    
    # If we see substantial output but no clear indicators, assume failure
    # (successful checkouts should have explicit success messages)
    if len(combined_output) > 1000:  # Substantial output
        log.warning("⚠️ Substantial output but no success pattern - likely failed")
        return False, "No success confirmation in output (likely failed)"
    
    # Default to failure if we can't determine success
    log.warning("⚠️ Could not determine success/failure from output")
    return False, "Could not determine success/failure from output"

def _run_checkout_with_retry(product: Product, checkout_type: str = "AUTO") -> bool:
    """
    Run checkout with retry logic and output analysis.
    Returns True immediately if process started successfully (non-blocking).
    Actual success/failure is monitored in background.
    """
    # Check if checkout is already in progress for this product
    # This prevents duplicate checkout attempts (e.g., from duplicate notifications)
    product_key = f"{checkout_type}_{product.id}"
    with _checkout_lock:
        current_time = time.time()
        last_time = _last_checkout_time.get(product_key, 0)
        
        # Prevent duplicate checkout attempts within 30 seconds
        # Note: This is for NEW checkout attempts, not retries within same attempt
        if current_time - last_time < 30:
            log.warning("⏱️ Checkout for %s (%s) attempted too soon after previous checkout started (%.1fs ago). Skipping to prevent duplicate order.", 
                       product.name, checkout_type, current_time - last_time)
            return False
        
        _last_checkout_time[product_key] = current_time
    
    max_retries = getattr(config, 'AUTO_CHECKOUT_MAX_RETRIES', 2)
    retry_delay = getattr(config, 'AUTO_CHECKOUT_RETRY_DELAY_SECONDS', 3)  # Fast retries: 3 seconds
    
    cmd = [config.AUTO_CHECKOUT_NODE, config.AUTO_CHECKOUT_SCRIPT, product.page_url]
    cwd = Path(config.AUTO_CHECKOUT_DIR)
    
    def _run_single_attempt(attempt_num: int) -> tuple[bool, str]:
        """Run a single checkout attempt and return (success, reason)."""
        try:
            # Verify script exists before attempting
            script_path = Path(cwd) / config.AUTO_CHECKOUT_SCRIPT
            if not script_path.exists():
                error_msg = f"Checkout script not found: {script_path}"
                log.error("❌ %s", error_msg)
                return False, error_msg
            
            # Verify Node.js is available
            try:
                subprocess.run([config.AUTO_CHECKOUT_NODE, "--version"], 
                             capture_output=True, timeout=2, check=True)
            except (subprocess.TimeoutExpired, subprocess.CalledProcessError, FileNotFoundError) as e:
                error_msg = f"Node.js not available: {config.AUTO_CHECKOUT_NODE} - {str(e)}"
                log.error("❌ %s", error_msg)
                return False, error_msg
            
            env = _env_for_checkout(product.page_url)
            
            # Run with captured output for analysis
            log.info("🚀 Starting checkout attempt %d for %s (PID: %s)", 
                    attempt_num, product.name, product.id)
            p = subprocess.Popen(
                cmd,
                cwd=str(cwd),
                env=env,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                universal_newlines=True
            )
            
            log.info("🤖 Spawned %s checkout process pid=%s (attempt %d)", checkout_type, p.pid, attempt_num)
            
            # Wait for completion and capture output (with timeout)
            try:
                stdout, stderr = p.communicate(timeout=300)  # 5 minute timeout
            except subprocess.TimeoutExpired:
                p.kill()
                stdout, stderr = p.communicate()
                log.warning("⏱️ Checkout process timed out after 5 minutes")
                return False, "Process timeout after 5 minutes"
            
            rc = p.returncode
            
            # Log output in real-time style
            if stdout:
                for line in stdout.strip().split('\n'):
                    if line.strip():
                        log.info("CHECKOUT: %s", line.strip())
            
            if stderr:
                for line in stderr.strip().split('\n'):
                    if line.strip():
                        log.warning("CHECKOUT ERROR: %s", line.strip())
            
            # Analyze output for success/failure
            success, reason = _analyze_checkout_output(stdout, stderr)
            
            log.info("📊 %s checkout pid=%s exited rc=%s, analysis: %s", 
                    checkout_type, p.pid, rc, reason)
            
            return success, reason
                    
        except Exception as e:
            log.exception("❌ Checkout attempt %d crashed: %s", attempt_num, e)
            return False, f"Process crashed: {str(e)}"
    
    def _run_with_retries():
        """Run checkout with retries in background thread."""
        for attempt in range(max_retries + 1):
            if attempt > 0:
                log.info("🔄 Retry attempt %d/%d for %s (%s)", attempt, max_retries, product.name, product.id)
                time.sleep(retry_delay)
            else:
                log.info("🚀 Starting %s checkout for %s (%s)", checkout_type, product.name, product.id)
            
            success, reason = _run_single_attempt(attempt + 1)
            
            if success:
                log.info("✅ %s checkout SUCCESSFUL for %s after %d attempts", 
                        checkout_type, product.name, attempt + 1)
                
                # Send success Discord notification
                _send_checkout_discord_notification(
                    product, 
                    success=True, 
                    message=f"✅ Checkout completed successfully after {attempt + 1} attempt(s)!"
                )
                return
            
            # If failed and more retries available
            if attempt < max_retries:
                log.warning("⚠️ %s checkout attempt %d FAILED for %s: %s (retrying in %ds)", 
                          checkout_type, attempt + 1, product.name, reason, retry_delay)
                
                # Send retry Discord notification
                _send_checkout_discord_notification(
                    product, 
                    success=False, 
                    message=f"Attempt {attempt + 1} failed: {reason}. Retrying in {retry_delay}s...",
                    attempt=attempt + 1,
                    max_attempts=max_retries
                )
            else:
                log.error("❌ %s checkout FAILED for %s after %d attempts: %s", 
                        checkout_type, product.name, max_retries + 1, reason)
                
                # Send final failure Discord notification
                _send_checkout_discord_notification(
                    product, 
                    success=False, 
                    message=f"❌ All {max_retries + 1} attempts failed. Final error: {reason}"
                )
    
    # Start checkout in background thread (non-blocking)
    threading.Thread(
        target=_run_with_retries,
        name=f"{checkout_type.lower()}_checkout_{product.id}",
        daemon=True
    ).start()
    
    # Return immediately - process is running in background
    return True

def try_autocheckout(product: Product, event_type: str) -> None:
    """Automatically checkout predetermined keyword-based products only."""
    if not _should_attempt_auto(product, event_type):
        return

    if config.AUTO_CHECKOUT_DRY_RUN:
        log.info("[AUTO-CHECKOUT DRY RUN] Would run checkout for %s", product.name)
        return

    # Run checkout (non-blocking, returns immediately)
    with _gate:
        success = _run_checkout_with_retry(product, "AUTO")
        if success:
            log.info("🚀 AUTO checkout started for %s (running in background)", product.name)
        else:
            log.error("💥 AUTO checkout failed to start for %s", product.name)


def should_offer_manual_checkout(product: Product, event_type: str) -> bool:
    """Check if we should offer manual checkout option to user."""
    if not config.AUTO_CHECKOUT_ENABLED:
        return False
    # Don't offer manual checkout if this would auto-checkout anyway
    if _should_attempt_auto(product, event_type):
        return False
    # Only offer if the product is viable for checkout
    return _should_attempt_manual(product)


def try_manual_checkout(product: Product, force: bool = False) -> bool:
    """Manually trigger checkout for a specific product. Returns True if started."""
    if not force and not _should_attempt_manual(product):
        log.warning("Manual checkout declined for %s - product not viable", product.id)
        return False

    if config.AUTO_CHECKOUT_DRY_RUN:
        log.info("[MANUAL CHECKOUT DRY RUN] Would run checkout for %s", product.name)
        return True

    # Run checkout (non-blocking, returns immediately)
    with _gate:
        success = _run_checkout_with_retry(product, "MANUAL")
        if success:
            log.info("🚀 MANUAL checkout started for %s (running in background)", product.name)
        else:
            log.error("💥 MANUAL checkout failed to start for %s", product.name)
    
    return success