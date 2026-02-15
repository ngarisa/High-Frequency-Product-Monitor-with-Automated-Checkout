from __future__ import annotations

import logging
import threading
import time
from typing import List, Set

from . import config, db, notifier, scraper
from . import emailer  # NEW
from . import fast_checkout  # NEW (USED FOR MANUAL CHECKOUT PROCESS VIA NOTIF)
# main.py
from fastapi import FastAPI, APIRouter, HTTPException
from pydantic import BaseModel, EmailStr
from fastapi.middleware.cors import CORSMiddleware
import httpx, smtplib, ssl
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
# put near your other imports
from urllib.parse import urlparse, urlunparse, parse_qsl, urlencode
from .emailer import send_new_product_email
from .utils import sign_checkout_token
from .config import PUBLIC_BASE_URL
from . import emailer
from .utils import sign_checkout_token
from .config import PUBLIC_BASE_URL
from fastapi import Query
from pathlib import Path
import os, subprocess
from .utils import verify_checkout_token

def _extract_product_id_from_url(url: str) -> str | None:
    """Extract product ID from FWGS product URL."""
    if not url:
        return None
    try:
        # URL format: https://www.finewineandgoodspirits.com/product/000012345/product-name
        # or: /product/000012345/product-name
        parts = url.split('/product/')
        if len(parts) > 1:
            # Get the part after /product/
            after_product = parts[1].split('/')[0]  # Get first segment (the ID)
            # Product IDs are typically 9 digits
            if after_product.isdigit() and len(after_product) >= 6:
                return after_product
    except Exception:
        pass
    return None

def _add_wait_true(webhook_url: str) -> str:
    """
    Ensure the webhook URL has ?wait=true so Discord returns the created message JSON
    instead of 204 No Content. Safer for debugging and confirming delivery.
    """
    parts = list(urlparse(webhook_url))
    q = dict(parse_qsl(parts[4]))
    q["wait"] = "true"
    parts[4] = urlencode(q)
    return urlunparse(parts)

# --- Discord test endpoint (real) ---
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

test = APIRouter(prefix="/api/test", tags=["test"])

class DiscordTestPayload(BaseModel):
    webhookUrl: str
    title: str = "FWGS Monitor Test"
    description: str = "This is a test notification from your FWGS Product Monitor."
    color: int = 0x00FF00
    content: str | None = "FWGS Monitor: Test message"  # add a plain-text fallback

@test.post("/discord")
async def test_discord(p: DiscordTestPayload):
    if not p.webhookUrl.startswith("https://discord.com/api/webhooks/"):
        raise HTTPException(status_code=400, detail="Invalid Discord webhook URL")

    url = _add_wait_true(p.webhookUrl)
    payload = {
        # send a simple content string AND an embed to be extra safe
        "content": p.content or "FWGS Monitor: Test",
        "embeds": [{
            "title": p.title,
            "description": p.description,
            "color": p.color
        }],
        # Optional: customize sender
        # "username": "FWGS Monitor",
        # "avatar_url": "https://example.com/icon.png"
    }

    import httpx
    async with httpx.AsyncClient(timeout=10) as client:
        r = await client.post(url, json=payload)

    # Discord returns 2xx on success (often 200 with wait=true, 204 without)
    if r.status_code >= 300:
        raise HTTPException(status_code=502, detail=f"Discord returned {r.status_code}: {r.text}")

    # If wait=true, Discord returns the created message JSON (id, channel_id, etc.)
    try:
        data = r.json()
    except Exception:
        data = None

    return {"ok": True, "discord_response": data}

app = FastAPI(title="FWGS Monitor API")
class ProductIn(BaseModel):
    name: str
    page_url: str
    price: str | None = None
    image_url: str | None = None

@app.post("/api/dev/trigger-new")
async def dev_trigger_new(p: ProductIn):
    token = sign_checkout_token(p.page_url, ttl_seconds=600)  # 10 min link
    checkout_link = f"{PUBLIC_BASE_URL}/api/checkout/activate?token={token}"
    # works with your emailer; product can be dict
    emailer.send_new_product_email(p.model_dump(), checkout_link)
    return {"ok": True, "checkout_link": checkout_link}
@app.get("/api/checkout/activate")
async def activate_checkout(token: str = Query(...)):
    data = verify_checkout_token(token)
    if not data or "product_url" not in data:
        raise HTTPException(status_code=400, detail="Invalid or expired token")
    product_url = data["product_url"]

    # Run the provided Node checkout script
    script = Path(__file__).resolve().parents[1] / "generalized_checkout.js"
    if not script.exists():
        raise HTTPException(status_code=500, detail="Checkout runner not found")

    env = os.environ.copy()
    env["PRODUCT_URL"] = product_url

    subprocess.Popen(
        ["node", str(script), product_url],
        cwd=str(script.parent),
        env=env,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.STDOUT,
    )
    return {"ok": True, "started": True, "product_url": product_url}

@app.get("/health")
def health():
    return {"ok": True}
import logging

@app.on_event("startup")
async def _log_routes():
    logger = logging.getLogger("uvicorn")
    for r in app.router.routes:
        methods = ",".join(sorted((getattr(r, "methods", None) or [])))
        path = getattr(r, "path", "")
        logger.info(f"ROUTE {methods:8s} {path}")
# ---- BEGIN: guaranteed test endpoints (stub) ----
test = APIRouter(prefix="/api/test", tags=["test"])
from fastapi.middleware.cors import CORSMiddleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:8080", "http://127.0.0.1:8080"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class DiscordTestPayload(BaseModel):
    webhookUrl: str
    title: str = "FWGS Monitor Test"
    description: str = "This is a test notification from your FWGS Product Monitor."
    color: int = 0x00FF00

@test.post("/discord")
async def test_discord(p: DiscordTestPayload):
    if not p.webhookUrl.startswith("https://discord.com/api/webhooks/"):
        raise HTTPException(status_code=400, detail="Invalid Discord webhook URL")
    payload = {"embeds": [{"title": p.title, "description": p.description, "color": p.color}]}
    async with httpx.AsyncClient(timeout=10) as client:
        r = await client.post(p.webhookUrl, json=payload)
    if r.status_code >= 300:
        raise HTTPException(status_code=502, detail=f"Discord returned {r.status_code}: {r.text}")
    return {"ok": True}

class EmailTestPayload(BaseModel):
    mode: str  # "smtp" | "sendgrid"
    to: list[EmailStr] = []
    from_email: EmailStr = "no-reply@example.com"
    subject: str = "FWGS Monitor Test Email"
    text: str = "This is a test email from your FWGS Product Monitor."
    html: str | None = None
    smtpHost: str | None = None
    smtpPort: int | None = None
    smtpUsername: str | None = None
    smtpPassword: str | None = None
    sendgridApiKey: str | None = None

@test.post("/email")
async def test_email(p: EmailTestPayload):
    if p.mode not in {"smtp", "sendgrid"}:
        raise HTTPException(status_code=400, detail="mode must be 'smtp' or 'sendgrid'")

    if p.mode == "sendgrid":
        if not p.sendgridApiKey:
            raise HTTPException(status_code=400, detail="sendgridApiKey required")
        data = {
            "personalizations": [{"to": [{"email": addr} for addr in p.to]}],
            "from": {"email": p.from_email},
            "subject": p.subject,
            "content": [{"type": "text/html" if p.html else "text/plain", "value": p.html or p.text}],
        }
        headers = {"Authorization": f"Bearer {p.sendgridApiKey}", "Content-Type": "application/json"}
        async with httpx.AsyncClient(timeout=15) as client:
            r = await client.post("https://api.sendgrid.com/v3/mail/send", json=data, headers=headers)
        if r.status_code >= 300:
            raise HTTPException(status_code=502, detail=f"SendGrid {r.status_code}: {r.text}")
        return {"ok": True}

    # SMTP path
    missing = [k for k in ("smtpHost", "smtpPort", "smtpUsername", "smtpPassword") if not getattr(p, k)]
    if missing:
        raise HTTPException(status_code=400, detail=f"Missing SMTP fields: {', '.join(missing)}")

    msg = MIMEMultipart("alternative")
    msg["Subject"] = p.subject
    msg["From"] = p.from_email
    msg["To"] = ", ".join(p.to)
    msg.attach(MIMEText(p.html or p.text, "html" if p.html else "plain"))

    context = ssl.create_default_context()
    try:
        with smtplib.SMTP(p.smtpHost, p.smtpPort) as server:
            server.starttls(context=context)
            server.login(p.smtpUsername, p.smtpPassword)
            server.sendmail(p.from_email, p.to, msg.as_string())
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"SMTP error: {e}")
    return {"ok": True}

# MOUNT THE ROUTER (keep this BELOW the route defs)
app.include_router(test)


def setup_logging() -> None:
    level = getattr(logging, config.LOG_LEVEL.upper(), logging.INFO)
    
    # Set up shared log file path (same as backend)
    import os
    shared_log_path = os.path.join(os.path.dirname(__file__), "..", "..", "shared_monitor.log")
    
    # Configure logging to both stdout and shared file
    logging.basicConfig(
        level=level,
        format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
        handlers=[
            logging.StreamHandler(),  # stdout
            logging.FileHandler(shared_log_path)  # shared file
        ]
    )

# Track if this is the first scrape for each category (to avoid initial flood)
_first_scrape_per_category: dict[str, bool] = {}

def scrape_once(category_id: str) -> None:
    """Perform one scrape-and-notify cycle for a single Endeca node (category)."""
    logger = logging.getLogger(__name__)
    logger.info("Starting scrape for category N=%s…", category_id)
    
    # Check if this is the first scrape for this category
    is_first_scrape = _first_scrape_per_category.get(category_id, True)
    if is_first_scrape:
        logger.info("🆕 FIRST SCRAPE for category N=%s - will populate DB but skip notifications to avoid flood", category_id)
        _first_scrape_per_category[category_id] = False
    
    try:
        # 1) Fetch the FULL catalog via the OSF assembler endpoint (no in-stock filter).
        orig_ns = config.ASSEMBLER_NS
        config.ASSEMBLER_NS = None
        items = scraper.fetch_all_product_items(
            category_id=category_id,
            base_url=config.BASE_URL,
        )
        config.ASSEMBLER_NS = orig_ns

        total = len(items)
        logger.info("Fetched %d total products (full catalog) for N=%s", total, category_id)
        if total == 0:
            logger.warning("No items returned from the assembler endpoint for N=%s.", category_id)
            return

        # 2) Fetch stock quantities (out-of-stock → quantity=0)
        ids = [str(it["repositoryId"]) for it in items if it.get("repositoryId")]
        stock = scraper.fetch_stock_quantities(ids, base_url=config.BASE_URL)

        # 3) Build Product dataclasses
        products = scraper.build_products(items, stock, base_url=config.BASE_URL)

        # 4) Upsert ALL products into the DB
        logger.info("Upserting %d products into the database (N=%s)", len(products), category_id)
        prior_map = db.get_all_products()
        db.upsert_products(products)

        for p in products:
            prev = prior_map.get(p.id)
            if prev and (p.price is None or p.price <= 0):
                p.price = float(prev.price or 0.0)

        # 5) Detect new products
        prior_ids = set(prior_map.keys())
        new_products: List[scraper.Product] = [p for p in products if p.id not in prior_ids]

        # 6) Detect restocks
        restocked: List[scraper.Product] = []
        if config.ENABLE_STOCK_EVENTS:
            for p in products:
                prev = prior_map.get(p.id)
                if prev and prev.quantity == 0 and p.quantity > 0:
                    restocked.append(p)

        # Respect MAX_NOTIFY only for notifications (not ingestion)
        if config.MAX_NOTIFY > 0:
            new_products = new_products[: config.MAX_NOTIFY]
            restocked = restocked[: config.MAX_NOTIFY]

        # 6.5) Enrich price/qty for items we're about to notify on
        to_notify: List[scraper.Product] = []
        to_notify.extend(new_products)
        to_notify.extend(restocked)
        if to_notify:
            try:
                scraper.enrich_products_for_notifications(to_notify)
            except AttributeError:
                pass

        # 7) Send notifications
        # SKIP notifications on first scrape to avoid flood of "new" items from initial DB load
        if is_first_scrape:
            logger.info("⏭️  Skipping notifications for first scrape (N=%s) - %d new, %d restocked items catalogued", 
                       category_id, len(new_products), len(restocked))
            # Still mark as seen so we don't notify next time either
            if new_products:
                db.mark_seen([p.id for p in new_products])
        else:
            # Normal notification flow for subsequent scrapes
            if new_products:
                # ❌ REMOVED: Email for new products (too frequent, causes inbox flood)
                # Discord notifications only for new products
                
                # Discord as before
                notifier.send_notifications(new_products, webhook_url=config.DISCORD_WEBHOOK_URL)

                # mark them as seen so we don't re-notify
                db.mark_seen([p.id for p in new_products])
                logger.info("Notified about %d new products for N=%s.", len(new_products), category_id)


            for p in restocked:
                notifier.send_product_event(
                    p,
                    event_type="available",
                    webhook_url=config.DISCORD_WEBHOOK_URL,
                )
                # NEW: email too
                if config.EMAIL_ENABLED:
                    emailer.send_product_event(p, event_type="available")

                logger.info("Notified restock for product %s (id=%s) N=%s", p.name, p.id, category_id)

            if not (new_products or restocked):
                logger.info("No product changes detected this cycle for N=%s.", category_id)

    except Exception:
        logger.exception("Unexpected error during scrape for N=%s.", category_id)

    if 'products' in locals() and products:
        logger.info("First 5 products this cycle (N=%s):", category_id)
        for p in products[:5]:
            logger.info("%s | $%.2f | qty=%d", p.name[:48], p.price, p.quantity)

def fast_watchlist_loop() -> None:
    """Poll watchlisted product IDs very frequently and notify on 0→>0 flips."""
    logger = logging.getLogger(__name__)
    if config.WATCHLIST_IDS:
        db.add_to_watchlist(config.WATCHLIST_IDS, notes="seeded from env")

    last_qty: dict[str, int] = {}
    logger.info("Starting high-frequency watchlist loop (interval=%ss)", config.WATCHLIST_INTERVAL_SECONDS)

    while True:
        try:
            logger.info("🔍 Watchlist scanner: Starting scan (interval=%ss)", config.WATCHLIST_INTERVAL_SECONDS)
            watch_ids = db.get_watchlist_ids()
            if not watch_ids:
                logger.info("Watchlist scanner: No watchlist IDs configured")
                time.sleep(config.WATCHLIST_INTERVAL_SECONDS)
                continue

            logger.info("Watchlist scanner: Monitoring %d product IDs", len(watch_ids))
            quantities = scraper.fetch_stock_quantities(watch_ids, base_url=config.BASE_URL)

            if config.SIMULATE_WATCHLIST_FLIP:
                for pid in list(quantities.keys()):
                    if last_qty.get(pid, 0) == 0:
                        quantities[pid] = 1

            for pid in watch_ids:
                q = int(quantities.get(pid, 0))
                prev = last_qty.get(pid, 0)
                if prev == 0 and q > 0:
                    prod_map = db.get_all_products()
                    p = prod_map.get(pid)
                    if not p:
                        p = scraper.Product(
                            id=pid, name=f"Product {pid}", price=0.0,
                            image_url="", page_url=config.BASE_URL, quantity=q
                        )
                    notifier.send_product_event(p, event_type="available", webhook_url=config.DISCORD_WEBHOOK_URL)
                    logger.info("Watchlist: %s is now available (qty=%d)", pid, q)
                last_qty[pid] = q

        except Exception:
            logger.exception("Error in fast_watchlist_loop")
        finally:
            logger.info("✅ Watchlist scanner: Scan completed, sleeping for %ss", config.WATCHLIST_INTERVAL_SECONDS)
            time.sleep(config.WATCHLIST_INTERVAL_SECONDS)

def front_page_loop() -> None:
    """Poll only the first assembler page to detect brand-new products fast (uses first CATEGORY_ID)."""
    logger = logging.getLogger(__name__)
    seen: Set[str] = set(db.get_all_products().keys())
    # Use the first configured category for the fast scanner
    primary_category = (config.CATEGORY_IDS[0] if config.CATEGORY_IDS else config.CATEGORY_ID)
    ns = config.ASSEMBLER_NS_NEW if config.ASSEMBLER_NS_NEW is not None else config.ASSEMBLER_NS
    logger.info(
        "Starting front-page scanner for N=%s (nrpp=%d, ns=%s)",
        primary_category, config.FRONT_PAGE_NRPP, "custom" if ns else "default"
    )
    # Get configurable interval (default: 1 second for ultra-fast detection)
    scan_interval = int(os.getenv("FRONT_PAGE_SCANNER_INTERVAL_SECONDS", "1"))
    logger.info("Front page scanner interval: %ss", scan_interval)
    
    while True:
        try:
            logger.info("🔍 Front page scanner: Starting scan (interval=%ss)", scan_interval)
            items = scraper.fetch_front_page_items(
                category_id=primary_category,
                base_url=config.BASE_URL,
                nrpp=config.FRONT_PAGE_NRPP,
                ns_override=ns,
            )
            logger.info("Front page scanner: Found %d items", len(items))
            for it in items:
                pid = str(it.get("repositoryId") or "")
                if not pid:
                    continue
                if pid not in seen:
                    logger.info("⚡ Front page discovered NEW product: repositoryId=%s (FAST DETECTION)", pid)
                    stock = scraper.fetch_stock_quantities([pid], base_url=config.BASE_URL)
                    products = scraper.build_products([it], stock, base_url=config.BASE_URL)
                    if products:
                        db.upsert_products(products)
                        db.mark_seen([p.id for p in products])
                        scraper.enrich_products_for_notifications(products)
                        notifier.send_notifications(products, webhook_url=config.DISCORD_WEBHOOK_URL)
                    seen.add(pid)
        except Exception:
            logger.exception("Error in front_page_loop")
        finally:
            logger.info("✅ Front page scanner: Scan completed, sleeping for %ss", scan_interval)
            time.sleep(scan_interval)

def release_page_loop() -> None:
    """
    Poll the Whiskey Release landing page for new tiles and for tiles
    that turn 'live' (e.g., show 'Shop Now' / 'Add to Cart').
    Uses seen_products to remember notifications:
      - release:<hash>           -> card seen
      - release_live:<hash>      -> card went live (notified)
    """
    logger = logging.getLogger(__name__)
    if not (config.RELEASE_PAGE_URL and config.ENABLE_RELEASE_SCANNER):
        logger.info("Release scanner disabled or URL missing.")
        return

    logger.info(
        "Starting release scanner (interval=%ss) at %s",
        config.RELEASE_CHECK_INTERVAL_SECONDS,
        config.RELEASE_PAGE_URL,
    )

    while True:
        try:
            logger.info("🔍 Release scanner: Starting scan (interval=%ss)", config.RELEASE_CHECK_INTERVAL_SECONDS)
            from . import scraper
            cards = scraper.fetch_release_cards(
                config.RELEASE_PAGE_URL,
                base_url=config.BASE_URL,
            )
            if not cards:
                logger.info("Release scanner: no cards (blocked/empty) at %s", config.RELEASE_PAGE_URL)
                time.sleep(max(5, int(config.RELEASE_CHECK_INTERVAL_SECONDS)))
                continue
            
            logger.info("Release scanner: Found %d cards", len(cards))

            for c in cards:
                if not db.has_seen(c.key):
                    # Check if product is actually live (has Add to Cart button)
                    # If status is empty or "n/a", try to fetch product data
                    is_live_product = False
                    product_data = None
                    
                    if not c.status or c.status == "" or c.status.lower() == "n/a":
                        try:
                            # Try to fetch actual product data to check if it's really available
                            product_id = _extract_product_id_from_url(c.url)
                            if product_id:
                                # Fetch stock quantity - if it returns data, product is live!
                                qty_map = scraper.fetch_stock_quantities([product_id], base_url=config.BASE_URL)
                                if product_id in qty_map:
                                    quantity = qty_map.get(product_id, 0)
                                    is_live_product = True
                                    product_data = {
                                        'id': product_id,
                                        'quantity': quantity,
                                        'url': c.url
                                    }
                                    logger.info("🔍 Release item '%s' is LIVE (qty=%s) - treating as regular product", 
                                              c.title, quantity)
                        except Exception as e:
                            logger.debug("Could not fetch product data for release: %s", e)
                    
                    # If product is live, send as regular product event (with checkout links!)
                    if is_live_product and product_data:
                        try:
                            # Create Product object
                            product = scraper.Product(
                                id=product_data['id'],
                                name=c.title,
                                price=None,  # Will be enriched later
                                quantity=product_data.get('quantity', 0),
                                page_url=c.url,
                                image_url=c.image_url
                            )
                            
                            # Check for keyword matches before sending
                            from . import autocheckout
                            keyword_match = autocheckout._matches_keywords(product)
                            if keyword_match:
                                logger.info("🎯 Release scanner: KEYWORD MATCH detected - %s", product.name)
                            
                            # Send as regular product event (has checkout links!)
                            # Note: send_product_event automatically triggers auto-checkout via notifier.py
                            notifier.send_product_event(
                                product,
                                event_type="new",
                                webhook_url=config.DISCORD_WEBHOOK_URL
                            )
                            
                            # Send email with checkout link
                            # ❌ REMOVED: Email for live release products (too noisy, auto-checkout handles keyword items)
                            # Discord notification already sent above
                            
                            # Auto-checkout already triggered by send_product_event() above!
                            # (notifier.py line 192 calls autocheckout.try_autocheckout)
                            
                            logger.info("✅ Live release product handled: %s (with checkout links + auto-checkout)", product.name)
                            
                        except Exception as e:
                            logger.error("Error handling live release product: %s", e)
                            # Fall back to regular release notification
                            is_live_product = False
                    
                    # If NOT live (true announcement), send as release event
                    if not is_live_product:
                        # Send Discord notification
                        notifier.send_release_event(
                            c,
                            event_type="release",
                            webhook_url=config.DISCORD_WEBHOOK_URL,
                        )
                        
                        # ❌ REMOVED: Email for release announcements (too noisy)
                        # Discord notification already sent above
                    
                    db.mark_seen([c.key])

                if (c.status or "").lower() == "live":
                    live_key = f"release_live:{c.key}"
                    if not db.has_seen(live_key):
                        # Send Discord notification
                        notifier.send_release_event(
                            c,
                            event_type="live",
                            webhook_url=config.DISCORD_WEBHOOK_URL,
                        )
                        
                        # ❌ REMOVED: Email for "live" release updates (too noisy)
                        # Discord notification already sent above
                        
                        db.mark_seen([live_key])

        except Exception:
            logger.exception("Error in release_page_loop")
        finally:
            logger.info("✅ Release scanner: Scan completed, sleeping for %ss", config.RELEASE_CHECK_INTERVAL_SECONDS)
            time.sleep(max(3, int(config.RELEASE_CHECK_INTERVAL_SECONDS)))

def keyword_product_loop() -> None:
    """
    High-frequency scanner that fetches ALL available products and cross-checks them with keywords.
    This is the most comprehensive scanner - it finds ANY product that matches keywords and is available.
    
    IMPORTANT: Uses database tracking to prevent duplicate auto-checkout triggers for the same item.
    """
    logger = logging.getLogger(__name__)
    
    # Check if keyword product scanner is enabled
    keyword_scanner_enabled = os.getenv("ENABLE_KEYWORD_PRODUCT_SCANNER", "false").lower() == "true"
    if not keyword_scanner_enabled:
        logger.info("Keyword Product scanner disabled (ENABLE_KEYWORD_PRODUCT_SCANNER=false)")
        return
    
    # Get scan interval (default: 5 seconds for high frequency)
    # Enforce minimum interval of 3 seconds to prevent system overload
    raw_interval = int(os.getenv("KEYWORD_PRODUCT_SCANNER_INTERVAL_SECONDS", "5"))
    scan_interval = max(3, raw_interval)  # Minimum 3 seconds
    
    if raw_interval < 3:
        logger.warning(
            "⚠️ KEYWORD_PRODUCT_SCANNER_INTERVAL_SECONDS=%d is too aggressive! "
            "Enforcing minimum of 3 seconds to prevent system overload and checkout conflicts. "
            "Using interval=%ds instead.", raw_interval, scan_interval
        )
    
    logger.info("Starting Keyword Product scanner (interval=%ss)", scan_interval)
    logger.info("🎯 This scanner will find ANY available product that matches your keywords!")
    logger.info("🛡️ Duplicate auto-checkout prevention enabled - each item only triggers once")
    
    # Track last scan time to prevent overwhelming the system
    last_scan_time = 0
    scan_cooldown = config.KEYWORD_PRODUCT_SCANNER_COOLDOWN_SECONDS
    
    while True:
        try:
            # Enforce cooldown period to prevent overwhelming system
            current_time = time.time()
            time_since_last_scan = current_time - last_scan_time
            if time_since_last_scan < scan_cooldown:
                wait_time = scan_cooldown - time_since_last_scan
                logger.debug("⏳ Keyword scanner: Waiting %.1fs to respect cooldown (last scan %.1fs ago)", 
                           wait_time, time_since_last_scan)
                time.sleep(wait_time)
            
            # Check if checkout is in progress - if so, skip this scan to avoid conflicts
            from . import autocheckout
            if autocheckout.is_checkout_in_progress():
                logger.info("⏸️ Checkout in progress - skipping keyword scan to avoid resource conflicts")
                time.sleep(scan_interval)
                continue
            
            logger.info("🔍 Keyword Product scanner: Starting scan (interval=%ss)", scan_interval)
            last_scan_time = time.time()
            
            # Fetch ALL products from the catalog (comprehensive scan)
            try:
                all_items = scraper.fetch_all_product_items(
                    category_id=config.CATEGORY_ID,
                    base_url=config.BASE_URL,
                )
            except Exception as e:
                logger.error("❌ Keyword scanner: Failed to fetch products: %s", e)
                logger.info("⏳ Waiting %ds before retry...", scan_interval)
                time.sleep(scan_interval)
                continue
            
            if not all_items:
                logger.warning("Keyword Product scanner: No products found")
                time.sleep(scan_interval)
                continue
            
            logger.info("Keyword Product scanner: Found %d total products in catalog", len(all_items))
            
            # Get product IDs and fetch stock quantities
            product_ids = [str(item["repositoryId"]) for item in all_items if item.get("repositoryId")]
            try:
                stock_quantities = scraper.fetch_stock_quantities(product_ids, base_url=config.BASE_URL)
            except Exception as e:
                logger.error("❌ Keyword scanner: Failed to fetch stock quantities: %s", e)
                logger.warning("⚠️ This might be due to rate limiting - waiting %ds before retry...", scan_interval * 2)
                time.sleep(scan_interval * 2)  # Wait longer on API errors
                continue
            
            # Build Product objects
            all_products = scraper.build_products(all_items, stock_quantities, base_url=config.BASE_URL)
            
            # Filter for available products only
            available_products = [p for p in all_products if p.quantity > 0]
            logger.info("Keyword Product scanner: %d products are available (in stock)", len(available_products))
            
            # Check each available product against keywords
            keyword_matches = []
            for product in available_products:
                try:
                    # Import here to avoid circular imports
                    from . import autocheckout
                    if autocheckout._matches_keywords(product):
                        keyword_matches.append(product)
                        logger.info("🎯 KEYWORD MATCH: %s (qty=%d) - %s", 
                                   product.name, product.quantity, product.page_url)
                except Exception as e:
                    logger.debug("Error checking keywords for %s: %s", product.name, e)
            
            if keyword_matches:
                logger.info("🎯 Keyword Product scanner: Found %d keyword matches!", len(keyword_matches))
                
                # Filter out products that have already been processed (prevent duplicates)
                new_matches = []
                for product in keyword_matches:
                    if not db.has_seen(product.id):
                        new_matches.append(product)
                        logger.info("🆕 NEW keyword match: %s (not seen before)", product.name)
                    else:
                        logger.debug("⏭️ SKIPPING: %s (already processed)", product.name)
                
                if new_matches:
                    logger.info("🎯 Keyword Product scanner: %d NEW keyword matches to process!", len(new_matches))
                    
                    # Limit how many matches we process per scan to prevent overwhelming system
                    max_matches_per_scan = config.KEYWORD_PRODUCT_SCANNER_MAX_MATCHES_PER_SCAN
                    matches_to_process = new_matches[:max_matches_per_scan]
                    if len(new_matches) > max_matches_per_scan:
                        logger.warning("⚠️ Found %d matches but processing only %d to prevent system overload. Remaining will be processed in next scan.", 
                                     len(new_matches), max_matches_per_scan)
                    
                    # Check if checkout is currently in progress - if so, wait a bit to avoid conflicts
                    if autocheckout.is_checkout_in_progress():
                        logger.info("⏳ Checkout in progress - waiting 3 seconds before processing keyword matches to avoid conflicts")
                        time.sleep(3)
                    
                    # Send notifications and trigger auto-checkout for each NEW match
                    for idx, product in enumerate(matches_to_process):
                        try:
                            # Check again if checkout is in progress before each match
                            if autocheckout.is_checkout_in_progress():
                                logger.info("⏸️ Checkout started during processing - pausing keyword scanner")
                                break  # Stop processing more matches
                            
                            # Send Discord notification
                            notifier.send_product_event(
                                product,
                                event_type="new",  # Treat as new product for notifications
                                webhook_url=config.DISCORD_WEBHOOK_URL
                            )
                            
                            # ❌ REMOVED: Email for keyword products (auto-checkout emails will be sent instead)
                            # Auto-checkout will send success/failure email notifications
                            
                            # Trigger auto-checkout
                            autocheckout.try_autocheckout(product, event_type="new")
                            
                            # Mark as seen to prevent future duplicate processing
                            db.mark_seen([product.id])
                            
                            logger.info("✅ Keyword Product scanner: Processed NEW match - %s", product.name)
                            
                            # Delay between processing matches to avoid overwhelming system
                            # Longer delay if we're processing many matches
                            if len(matches_to_process) > 1:
                                delay = config.KEYWORD_PRODUCT_SCANNER_MATCH_DELAY_SECONDS if len(matches_to_process) > 5 else (config.KEYWORD_PRODUCT_SCANNER_MATCH_DELAY_SECONDS / 2)
                                time.sleep(delay)
                            
                        except Exception as e:
                            logger.error("Failed to process keyword match %s: %s", product.name, e, exc_info=True)
                else:
                    logger.info("Keyword Product scanner: All keyword matches already processed (no new items)")
            else:
                logger.info("Keyword Product scanner: No keyword matches found in this scan")
            
        except Exception:
            logger.exception("Error in keyword_product_loop")
        finally:
            logger.info("✅ Keyword Product scanner: Scan completed, sleeping for %ss", scan_interval)
            time.sleep(scan_interval)

def coming_soon_transition_loop() -> None:
    """
    High-frequency scanner that monitors coming soon items for availability transitions.
    Detects when coming soon items become available (Add to Cart button appears).
    """
    logger = logging.getLogger(__name__)
    
    # Check if coming soon transition monitoring is enabled
    transition_enabled = os.getenv("ENABLE_COMING_SOON_TRANSITION_SCANNER", "false").lower() == "true"
    if not transition_enabled:
        logger.info("Coming Soon Transition scanner disabled (ENABLE_COMING_SOON_TRANSITION_SCANNER=false)")
        return
    
    # Get scan interval (default: 3 seconds for high frequency)
    scan_interval = int(os.getenv("COMING_SOON_TRANSITION_INTERVAL_SECONDS", "3"))
    
    logger.info("Starting Coming Soon Transition scanner (interval=%ss)", scan_interval)
    logger.info("🎯 This scanner will detect when coming soon items become available!")
    
    while True:
        try:
            # Only log on first run or when items are found
            if not hasattr(coming_soon_transition_loop, '_logged_start'):
                logger.info("🔍 Coming Soon Transition scanner: Starting scan (interval=%ss)", scan_interval)
                coming_soon_transition_loop._logged_start = True
            
            # Get all currently tracked coming soon items
            coming_soon_ids = db.get_active_coming_soon_ids()
            if not coming_soon_ids:
                # Only log this once, not every 3 seconds
                if not hasattr(coming_soon_transition_loop, '_logged_no_items'):
                    logger.info("Coming Soon Transition scanner: No coming soon items to monitor")
                    coming_soon_transition_loop._logged_no_items = True
                time.sleep(scan_interval)
                continue
            
            logger.info("Coming Soon Transition scanner: Monitoring %d coming soon items", len(coming_soon_ids))
            
            # Check stock quantities for all coming soon items
            stock_quantities = scraper.fetch_stock_quantities(coming_soon_ids, base_url=config.BASE_URL)
            
            # Find items that are now available (quantity > 0)
            newly_available = []
            for product_id in coming_soon_ids:
                quantity = stock_quantities.get(product_id, 0)
                if quantity > 0:
                    # Additional verification: Check if the product page now shows an active Add to Cart button
                    # This is more reliable than just checking stock quantities
                    try:
                        # Get product URL from database
                        product_map = db.get_all_products()
                        product = product_map.get(product_id)
                        if product and product.page_url:
                            # For now, we'll trust the stock quantity check
                            # In the future, we could scrape the product page to verify the button
                            newly_available.append(product_id)
                            logger.info("🎯 COMING SOON → AVAILABLE: Product %s now has quantity %d", product_id, quantity)
                        else:
                            # Fallback: still add it if quantity > 0
                            newly_available.append(product_id)
                            logger.info("🎯 COMING SOON → AVAILABLE: Product %s now has quantity %d (fallback)", product_id, quantity)
                    except Exception as e:
                        logger.warning("⚠️ Error verifying availability for product %s: %s", product_id, e)
                        # Fallback: still add it if quantity > 0
                        newly_available.append(product_id)
                        logger.info("🎯 COMING SOON → AVAILABLE: Product %s now has quantity %d (fallback)", product_id, quantity)
            
            if newly_available:
                logger.info("🎯 Coming Soon Transition scanner: Found %d items now available!", len(newly_available))
                
                # Process each newly available item
                for product_id in newly_available:
                    try:
                        # Get product details from database or fetch fresh
                        product_map = db.get_all_products()
                        product = product_map.get(product_id)
                        
                        if not product:
                            # Fetch fresh product data
                            stock = scraper.fetch_stock_quantities([product_id], base_url=config.BASE_URL)
                            if product_id in stock:
                                # Create minimal product object
                                product = scraper.Product(
                                    id=product_id,
                                    name=f"Product {product_id}",
                                    price=0.0,
                                    page_url=f"{config.BASE_URL}/product/{product_id}",
                                    image_url="",
                                    quantity=stock[product_id]
                                )
                        
                        if product:
                            # Check for keyword matches
                            from . import autocheckout
                            keyword_match = autocheckout._matches_keywords(product)
                            
                            if keyword_match:
                                logger.info("🎯 KEYWORD MATCH: %s (coming soon → available)", product.name)
                                
                                # Send Discord notification
                                notifier.send_product_event(
                                    product,
                                    event_type="new",  # Treat as new product
                                    webhook_url=config.DISCORD_WEBHOOK_URL
                                )
                                
                                # ❌ REMOVED: Email for coming soon transitions (auto-checkout emails will be sent instead)
                                # Auto-checkout will send success/failure email notifications
                                
                                # Trigger auto-checkout
                                autocheckout.try_autocheckout(product, event_type="new")
                                
                                # Mark as seen to prevent duplicate processing
                                db.mark_seen([product.id])
                                
                                logger.info("✅ Coming Soon Transition: Processed %s (now available)", product.name)
                            else:
                                logger.info("⏭️ Coming Soon Transition: %s available but no keyword match", product.name)
                        
                        # Mark as no longer coming soon
                        db.mark_coming_soon([product_id], active=False)
                        
                    except Exception as e:
                        logger.error("Failed to process coming soon transition for %s: %s", product_id, e)
            else:
                logger.info("Coming Soon Transition scanner: No items became available in this scan")
            
        except Exception:
            logger.exception("Error in coming_soon_transition_loop")
        finally:
            # Only log completion when items are found or errors occur
            if hasattr(coming_soon_transition_loop, '_items_found') and coming_soon_transition_loop._items_found:
                logger.info("✅ Coming Soon Transition scanner: Scan completed, sleeping for %ss", scan_interval)
            time.sleep(scan_interval)

def coming_soon_loop() -> None:
    """
    Monitor 'Coming Soon' items and send notifications when new items are announced.
    
    On first run: Sends ALL coming soon items to Discord so client can browse
    and choose which products to add to keywords. This is intentional - we want
    the client to see everything that's coming soon!
    """
    logger = logging.getLogger(__name__)
    
    # Check if coming soon monitoring is enabled
    coming_soon_enabled = os.getenv("ENABLE_COMING_SOON_MONITOR", "false").lower() == "true"
    if not coming_soon_enabled:
        logger.info("Coming Soon monitor disabled (ENABLE_COMING_SOON_MONITOR=false)")
        return
    
    # Get scan interval (default: 300 seconds for coming soon items)
    scan_interval = int(os.getenv("COMING_SOON_MONITOR_INTERVAL_SECONDS", "300"))
    
    logger.info("Starting Coming Soon monitor (interval=%ss)", scan_interval)
    logger.info("📋 First run will send ALL coming soon items to Discord for client review")
    
    while True:
        try:
            # Fetch current coming soon items
            coming_soon_items = scraper.fetch_coming_soon_items(
                category_id=config.CATEGORY_ID,
                base_url=config.BASE_URL
            )
            
            if not coming_soon_items:
                logger.debug("Coming Soon scan: no items found")
                time.sleep(scan_interval)
                continue
            
            # Get previously tracked coming soon IDs
            previous_ids = set(db.get_active_coming_soon_ids())
            current_ids = {item['repositoryId'] for item in coming_soon_items}
            
            # New coming soon items
            new_coming_soon = [item for item in coming_soon_items 
                             if item['repositoryId'] not in previous_ids]
            
            # On first run, this will be ALL items (intentional!)
            if new_coming_soon and not previous_ids:
                logger.info("🆕 FIRST RUN: Sending %d coming soon items to Discord for client review", 
                          len(new_coming_soon))
                logger.info("📋 Client can search Discord for 'Coming Soon' and add desired keywords")
            
            # Send notifications for new coming soon items
            for item in new_coming_soon:
                try:
                    # CRITICAL: Double-check that this item is truly coming soon
                    # by verifying it has NO stock quantity AND no active Add to Cart button
                    product_id = item['repositoryId']
                    stock_check = scraper.fetch_stock_quantities([product_id], base_url=config.BASE_URL)
                    actual_quantity = stock_check.get(product_id, 0)
                    
                    # If it has quantity > 0, it's NOT coming soon - skip it!
                    if actual_quantity > 0:
                        logger.warning("⚠️ SKIPPING: Item %s has quantity %d (not coming soon!)", 
                                     item.get('displayName', 'Unknown'), actual_quantity)
                        continue
                    
                    # Additional verification: Check if the product page shows "Coming Soon" button
                    # This ensures we're not processing items that are already available
                    try:
                        product_url = f"{config.BASE_URL}{item.get('route', '')}"
                        # We'll trust the stock quantity check for now, but this could be enhanced
                        # to actually scrape the product page and check for the disabled button
                        logger.debug("✅ Verified coming soon: %s (quantity=0)", item.get('displayName', 'Unknown'))
                    except Exception as e:
                        logger.warning("⚠️ Could not verify coming soon status for %s: %s", 
                                     item.get('displayName', 'Unknown'), e)
                    
                    # DEBUG: Log item keys to see if there's a 'status' field
                    logger.debug("Coming soon item keys: %s", list(item.keys()))
                    
                    product = scraper.Product(
                        id=product_id,
                        name=item.get('displayName', 'Coming Soon Item'),
                        price=item.get('listPrice') or item.get('salePrice') or 0.0,
                        page_url=f"{config.BASE_URL}{item.get('route', '')}",
                        image_url=item.get('primaryMediumImageURL') or "",
                        quantity=0  # Confirmed: Not available yet
                    )
                    
                    # Send Discord notification (NO AUTO-CHECKOUT for coming soon items)
                    notifier.send_coming_soon_notification(
                        product,
                        webhook_url=config.DISCORD_WEBHOOK_URL
                    )
                    
                    # Send email notification (NO AUTO-CHECKOUT for coming soon items)
                    if config.EMAIL_ENABLED:
                        emailer.send_coming_soon_notification(product)
                    
                    logger.info("📢 Coming Soon notification sent: %s", product.name)
                    
                except Exception as e:
                    logger.exception("Failed to send coming soon notification for %s: %s", 
                                   item.get('repositoryId'), e)
            
            # Update database
            if current_ids:
                db.mark_coming_soon(current_ids, active=True)
            
            # Mark items that are no longer coming soon as inactive
            removed_ids = previous_ids - current_ids
            if removed_ids:
                db.mark_coming_soon(removed_ids, active=False)
                logger.info("Coming Soon: %d items no longer listed", len(removed_ids))
            
            if new_coming_soon:
                logger.info("Coming Soon: found %d new items", len(new_coming_soon))
            
        except Exception:
            logger.exception("Error in coming_soon_loop")
        finally:
            time.sleep(scan_interval)

def _slow_loop_wrapper() -> None:
    """Wrap the scrape_once() in the original sleep loop, iterating all CATEGORY_IDS."""
    logger = logging.getLogger(__name__)
    while True:
        for cid in config.CATEGORY_IDS:
            scrape_once(cid)
        logger.info(
            "Sleeping for %d minutes before next slow sweep over %d categories.",
            config.SCRAPE_INTERVAL_MINUTES, len(config.CATEGORY_IDS)
        )
        time.sleep(config.SCRAPE_INTERVAL_MINUTES * 60)

def enrichment_loop() -> None:
    """
    Background job: fix price==0 rows and verify quantity with API.
    Processes in small batches with rate-limited HTML fetch.
    """
    logger = logging.getLogger(__name__)
    logger.info(
        "Starting enrichment loop (batch=%d, delay=%.2fs, interval=%ds)",
        config.ENRICHMENT_BATCH_SIZE,
        config.ENRICHMENT_REQUEST_DELAY,
        config.ENRICHMENT_LOOP_INTERVAL_SECONDS,
    )
    while True:
        try:
            candidates = db.get_candidates_for_enrichment(limit=config.ENRICHMENT_BATCH_SIZE)
            if not candidates:
                time.sleep(config.ENRICHMENT_LOOP_INTERVAL_SECONDS)
                continue

            ids = [c["id"] for c in candidates]
            qty_map = scraper.fetch_stock_quantities(ids, base_url=config.BASE_URL)

            prods: List[scraper.Product] = []
            for c in candidates:
                q = int(qty_map.get(c["id"], c.get("quantity") or 0))
                prods.append(
                    scraper.Product(
                        id=c["id"],
                        name=c.get("name") or f"Product {c['id']}",
                        price=float(c.get("price") or 0.0),
                        image_url="",
                        page_url=c.get("page_url") or config.BASE_URL,
                        quantity=q,
                    )
                )

            try:
                scraper.enrich_products_for_notifications(
                    prods,
                    delay_seconds=config.ENRICHMENT_REQUEST_DELAY,
                )
            except AttributeError:
                pass

            for p in prods:
                db.update_product_price_qty(p.id, price=p.price, quantity=p.quantity)

            logger.info("Enrichment: updated %d products", len(prods))

        except Exception:
            logger.exception("Error in enrichment_loop")

        time.sleep(config.ENRICHMENT_LOOP_INTERVAL_SECONDS)

def main() -> None:
    """Initialise and run the monitoring loops."""
    config.validate()
    setup_logging()
    logger = logging.getLogger(__name__)

    logger.info("Initializing database…")
    db.init_db()

    # Start fast checkout server for instant manual checkouts
    logger.info("Starting fast checkout server…")
    fast_checkout_url = fast_checkout.start_server()
    if fast_checkout_url:
        logger.info("✅ Fast checkout server ready at %s", fast_checkout_url)
    else:
        logger.warning("⚠️ Fast checkout server failed to start - manual checkout will use CLI only")

    logger.info(
        "Starting product monitor for categories %s with slow interval %s minutes.",
        ", ".join(config.CATEGORY_IDS),
        config.SCRAPE_INTERVAL_MINUTES,
    )

    # Slow, thorough sweep over all configured Endeca nodes
    t_slow = threading.Thread(target=_slow_loop_wrapper, name="slow-sweep", daemon=True)
    t_slow.start()

    # Enrichment / price-fixer
    if config.PRICE_FIXER_ENABLED:
        t_enrich = threading.Thread(target=enrichment_loop, name="enrichment", daemon=True)
        t_enrich.start()
    else:
        logger.info("Price enrichment disabled.")

    # Fast watchlist loop
    if config.ENABLE_WATCHLIST:
        t_fast = threading.Thread(target=fast_watchlist_loop, name="fast-watchlist", daemon=True)
        t_fast.start()
    else:
        logger.info("Watchlist disabled.")

    # Optional front-page loop (uses first category)
    if config.ENABLE_FRONT_PAGE_SCANNER:
        t_front = threading.Thread(target=front_page_loop, name="front-page", daemon=True)
        t_front.start()
    else:
        logger.info("Front-page scanner disabled.")
        
    # Optional release page scanner
    if config.ENABLE_RELEASE_SCANNER:
        t_release = threading.Thread(target=release_page_loop, name="release-page", daemon=True)
        t_release.start()
    else:
        logger.info("Release scanner disabled.")
    
    # Optional coming soon monitor
    coming_soon_enabled = os.getenv("ENABLE_COMING_SOON_MONITOR", "false").lower() == "true"
    if coming_soon_enabled:
        t_coming_soon = threading.Thread(target=coming_soon_loop, name="coming-soon", daemon=True)
        t_coming_soon.start()
    else:
        logger.info("Coming Soon monitor disabled.")
    
    # Optional coming soon transition scanner (coming soon → available)
    transition_enabled = os.getenv("ENABLE_COMING_SOON_TRANSITION_SCANNER", "false").lower() == "true"
    if transition_enabled:
        t_transition = threading.Thread(target=coming_soon_transition_loop, name="coming-soon-transition", daemon=True)
        t_transition.start()
        logger.info("🎯 Coming Soon Transition scanner started - will detect when coming soon items become available!")
    else:
        logger.info("Coming Soon Transition scanner disabled.")
    
    # Optional keyword product scanner (comprehensive keyword matching)
    keyword_scanner_enabled = os.getenv("ENABLE_KEYWORD_PRODUCT_SCANNER", "false").lower() == "true"
    if keyword_scanner_enabled:
        t_keyword = threading.Thread(target=keyword_product_loop, name="keyword-product", daemon=True)
        t_keyword.start()
        logger.info("🎯 Keyword Product scanner started - will find ANY available product matching keywords!")
    else:
        logger.info("Keyword Product scanner disabled.")

    t_slow.join()

if __name__ == "__main__":
    main()
