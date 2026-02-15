"""Discord webhook notifier.

Sends product notifications to a Discord channel via webhook.
If DISCORD_ATTACH_IMAGES=true, images are uploaded as attachments
and referenced via attachment://, which bypasses hotlink issues.
"""
from __future__ import annotations

import io
import json
import logging
import mimetypes
from datetime import datetime
from typing import Iterable, Optional
from urllib.parse import urlparse

import requests

import os

from .config import BASE_URL, DISCORD_WEBHOOK_URL, DISCORD_ATTACH_IMAGES
from .scraper import Product
from .utils import get_http_session, retryable_request
from . import autocheckout
from . import fast_checkout
from . import autocheckout

logger = logging.getLogger(__name__)

# Support both FAST_CHECKOUT_BASE and CLOUDFLARE_TUNNEL_URL for flexibility
# Cloudflare tunnel URLs should be HTTPS and accessible from any device
_CLOUDFLARE_TUNNEL_URL = os.getenv("CLOUDFLARE_TUNNEL_URL", "").strip()
_FAST_CHECKOUT_BASE = os.getenv("FAST_CHECKOUT_BASE", "").strip()

def _normalize_checkout_url(url: str) -> str:
    """Normalize checkout URL - ensure it has a protocol."""
    url = url.rstrip("/")
    # If URL doesn't start with http:// or https://, add https://
    if url and not url.startswith(("http://", "https://")):
        # Assume HTTPS for Cloudflare tunnels and modern services
        url = f"https://{url}"
        logger.info("Added https:// protocol to checkout URL")
    return url

# Prefer Cloudflare tunnel URL if available, otherwise use FAST_CHECKOUT_BASE
if _CLOUDFLARE_TUNNEL_URL:
    FAST_CHECKOUT_BASE = _normalize_checkout_url(_CLOUDFLARE_TUNNEL_URL)
    logger.info("Using Cloudflare tunnel URL for checkout: %s", FAST_CHECKOUT_BASE)
    # Validate URL format
    if not FAST_CHECKOUT_BASE.startswith("https://"):
        logger.warning("⚠️ Cloudflare tunnel URL should use HTTPS: %s", FAST_CHECKOUT_BASE)
elif _FAST_CHECKOUT_BASE:
    FAST_CHECKOUT_BASE = _normalize_checkout_url(_FAST_CHECKOUT_BASE)
    logger.info("Using configured FAST_CHECKOUT_BASE for checkout: %s", FAST_CHECKOUT_BASE)
else:
    # Default fallback - warn that this won't work from remote devices
    FAST_CHECKOUT_BASE = "http://127.0.0.1:3001"
    logger.warning(
        "⚠️ FAST_CHECKOUT_BASE not set! Using default %s - this will NOT work from remote devices. "
        "Set FAST_CHECKOUT_BASE or CLOUDFLARE_TUNNEL_URL environment variable to your Cloudflare tunnel URL (e.g., https://fwgs-checkout-abc123.trycloudflare.com)",
        FAST_CHECKOUT_BASE
    )

def _fast_checkout_link(product: dict | Product) -> str | None:
    # Accept either a dict or a Product object
    pid = None
    if isinstance(product, dict):
        pid = product.get("repositoryId") or product.get("id") or product.get("repository_id")
    else:
        pid = getattr(product, "id", None) or getattr(product, "repository_id", None)
    if not pid:
        return None
    return f"{FAST_CHECKOUT_BASE}/checkout?pid={pid}"

def _fast_checkout_link_from_id(product_id: str) -> str | None:
    """Generate fast checkout URL from product ID."""
    if not product_id:
        return None
    return f"{FAST_CHECKOUT_BASE}/checkout?pid={product_id}"

@retryable_request
def _post(session: requests.Session, url: str, **kwargs) -> requests.Response:
    return session.post(url, **kwargs)


def _guess_filename_and_mime(url: str, fallback_name: str = "image") -> tuple[str, str]:
    """
    Guess a safe filename and mime type from a URL.
    Defaults to .jpg if unknown.
    """
    parsed = urlparse(url)
    name = (parsed.path.rsplit("/", 1)[-1] or fallback_name).split("?")[0].split("#")[0]
    if "." not in name:
        name += ".jpg"
    mime = mimetypes.guess_type(name)[0] or "image/jpeg"
    return name, mime


def _download_image_bytes(session: requests.Session, url: str, *, max_bytes: int = 8 * 1024 * 1024) -> tuple[bytes, str, str] | None:
    """
    Fetch image bytes (capped) and return (bytes, filename, mime).
    Returns None on failure.
    """
    try:
        headers = {
            # Pretend to be a regular browser to avoid basic hotlink blocks
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                          "(KHTML, like Gecko) Chrome/124.0 Safari/537.36"
        }
        with session.get(url, headers=headers, timeout=20, stream=True) as resp:
            if resp.status_code != 200:
                logger.debug("Image download failed (%s): HTTP %s", url, resp.status_code)
                return None
            data = io.BytesIO()
            total = 0
            for chunk in resp.iter_content(8192):
                if not chunk:
                    continue
                total += len(chunk)
                if total > max_bytes:
                    logger.debug("Image too large (> %d bytes): %s", max_bytes, url)
                    return None
                data.write(chunk)
            b = data.getvalue()
        filename, mime = _guess_filename_and_mime(url)
        return b, filename, mime
    except Exception:
        logger.exception("Failed to download image: %s", url)
        return None


def _build_embed(product: Product, event_type: str = "new", *, use_attachment: bool = False, attachment_name: str | None = None) -> dict:
    title = product.name or "Unknown product"
    desc_lines: list[str] = []

    if event_type == "removed":
        title = f"Removed: {product.name}"
        desc_lines.append("This product is no longer listed on the site.")
    elif event_type == "available":
        title = f"Back in Stock: {product.name}"
        desc_lines.append(f"Price: ${float(product.price or 0):.2f}")
        desc_lines.append(f"Current quantity: {int(product.quantity or 0)}")
    elif event_type == "coming_soon":
        title = f"Coming Soon: {product.name}"
        # price may or may not be present; show if known
        if (product.price or 0) > 0:
            desc_lines.append(f"Expected price: ${float(product.price or 0):.2f}")
        desc_lines.append("Watch this page for when it goes live.")
    else:
        desc_lines.append(f"Price: ${float(product.price or 0):.2f}")
        desc_lines.append(f"Available quantity: {int(product.quantity or 0)}")

    # Add checkout information
    try:
        if autocheckout._matches_keywords(product) and autocheckout._should_attempt_manual(product):
            desc_lines.append("")
            desc_lines.append("🤖 **Auto-checkout enabled** (keyword match)")
            
            # Add fast checkout URL for auto-checkout products too
            fast_url = _fast_checkout_link(product)
            if fast_url:
                desc_lines.append(f"🔗 **[⚡ INSTANT CHECKOUT]({fast_url})**")
                desc_lines.append("↑ Click above for instant checkout ↑")
        elif autocheckout.should_offer_manual_checkout(product, event_type):
            desc_lines.append("")
            desc_lines.append("👤 **Manual checkout available**")
            
            # Add fast checkout URL
            fast_url = _fast_checkout_link(product)
            if fast_url:
                desc_lines.append(f"🔗 **[⚡ INSTANT CHECKOUT]({fast_url})**")
                desc_lines.append("↑ Click above for instant checkout ↑")
    except Exception:
        # Don't let checkout logic errors break notifications
        pass

    embed = {
        "title": title,
        "url": product.page_url,
        "description": "\n".join(desc_lines),
    }

    img_url = (product.image_url or "").strip()
    if use_attachment and attachment_name:
        embed["image"] = {"url": f"attachment://{attachment_name}"}
    elif img_url:
        embed["image"] = {"url": img_url}

    return embed


def send_product_event(
    product: Product,
    event_type: str = "new",
    webhook_url: Optional[str] = None,
    session: Optional[requests.Session] = None,
) -> None:
    if webhook_url is None:
        webhook_url = DISCORD_WEBHOOK_URL
    if not webhook_url:
        logger.error("Discord webhook URL is not configured. Cannot send notification.")
        return

    close_session = False
    if session is None:
        session = get_http_session()
        close_session = True

    try:
        # Track if we successfully sent notification with attachment
        sent_with_attachment = False
        
        # Try attachment route if enabled and we have a URL to fetch
        if DISCORD_ATTACH_IMAGES and product.image_url:
            dl = _download_image_bytes(session, product.image_url)
            if dl:
                data, filename, mime = dl
                embed = _build_embed(product, event_type, use_attachment=True, attachment_name=filename)
                payload = {"embeds": [embed]}
                files = { "files[0]": (filename, data, mime) }
                logger.info("Sending %s notification (with attachment) for %s (id=%s)", event_type, product.name, product.id)
                _post(session, webhook_url, data={"payload_json": json.dumps(payload)}, files=files)
                sent_with_attachment = True
                # ❌ REMOVED 'return' - must continue to auto-checkout!
            else:
                logger.debug("Falling back to direct image URL for %s", product.id)

        # Fallback: regular embed with direct URL (if no attachment sent)
        if not sent_with_attachment:
            payload = {"embeds": [_build_embed(product, event_type)]}
            logger.info("Sending %s notification for product %s (id=%s)", event_type, product.name, product.id)
            _post(session, webhook_url, json=payload)

        # ⬇️ CRITICAL: kick off auto-checkout (honors your config flags)
        # This must run AFTER notification, regardless of attachment method!
        try:
            autocheckout.try_autocheckout(product, event_type)
        except Exception:
            logger.exception("Auto-checkout hook failed for %s (%s)", product.name, event_type)

    finally:
        if close_session:
            session.close()


def send_coming_soon_notification(
    product: Product,
    webhook_url: Optional[str] = None,
    session: Optional[requests.Session] = None,
) -> None:
    """Send coming soon notification WITHOUT triggering auto-checkout."""
    if webhook_url is None:
        webhook_url = DISCORD_WEBHOOK_URL
    if not webhook_url:
        logger.error("Discord webhook URL is not configured. Cannot send notification.")
        return

    close_session = False
    if session is None:
        session = get_http_session()
        close_session = True

    try:
        # Create coming soon specific embed
        embed = {
            "title": "🔮 Coming Soon: " + product.name,
            "description": f"**{product.name}** will be available soon!\n\n"
                         f"**Price:** ${product.price:.2f}\n"
                         f"**Product ID:** {product.id}\n"
                         f"**URL:** {product.page_url}\n\n"
                         f"💡 **Tip:** Add this product to your keywords to enable auto-checkout when it becomes available!",
            "color": 0x9932cc,  # Purple for coming soon
            "footer": {"text": "FWGS Monitor - Coming Soon"},
            "timestamp": datetime.utcnow().isoformat()
        }
        
        if product.image_url:
            embed["thumbnail"] = {"url": product.image_url}
        
        payload = {"embeds": [embed]}
        logger.info("Sending coming soon notification for %s (id=%s)", product.name, product.id)
        _post(session, webhook_url, json=payload)

    finally:
        if close_session:
            session.close()


def send_notifications(
    products: Iterable[Product],
    webhook_url: Optional[str] = None,
    session: Optional[requests.Session] = None,
) -> None:
    close_session = False
    if session is None:
        session = get_http_session()
        close_session = True
    try:
        for product in products:
            send_product_event(product, event_type="new", webhook_url=webhook_url, session=session)
    finally:
        if close_session:
            session.close()

def _absolute_url(u: Optional[str]) -> Optional[str]:
    if not u:
        return None
    u = u.strip()
    if u.startswith("http://") or u.startswith("https://"):
        return u
    # make relative paths absolute against BASE_URL
    return BASE_URL.rstrip("/") + "/" + u.lstrip("/")


def send_release_event(
    card,
    event_type: str = "release",     # "release" (new card), "live" (now shopable)
    webhook_url: Optional[str] = None,
    session: Optional[requests.Session] = None,
) -> None:
    if webhook_url is None:
        webhook_url = DISCORD_WEBHOOK_URL
    if not webhook_url:
        logger.error("Discord webhook URL not configured.")
        return

    close_session = False
    if session is None:
        session = get_http_session()
        close_session = True

    try:
        title_prefix = "Now Live" if event_type == "live" else "New Release Posted"
        title = f"{title_prefix}: {getattr(card, 'title', '') or 'Release'}"
        desc = f"Status: {getattr(card, 'status', '') or 'n/a'}"
        url = getattr(card, 'url', None)

        # Add manual checkout link for release notifications
        if url and event_type == "release":
            # Try to extract product ID for checkout link
            try:
                from . import scraper
                product_id = scraper._extract_product_id_from_url(url)
                if product_id:
                    fast_url = _fast_checkout_link_from_id(product_id)
                    if fast_url:
                        desc += f"\n\n👤 **Manual checkout available**"
                        desc += f"\n🔗 **[⚡ INSTANT CHECKOUT]({fast_url})**"
                        desc += f"\n↑ Click above for instant checkout ↑"
            except Exception:
                # Don't let checkout link errors break notifications
                pass

        # Normalize image (and allow attachments, like product events)
        img_url = _absolute_url(getattr(card, 'image_url', None))

        embed = {"title": title, "description": desc}
        if url:
            embed["url"] = url

        if DISCORD_ATTACH_IMAGES and img_url:
            dl = _download_image_bytes(session, img_url)
            if dl:
                data, filename, mime = dl
                embed["image"] = {"url": f"attachment://{filename}"}
                payload = {"embeds": [embed]}
                files = {"files[0]": (filename, data, mime)}
                logger.info("Sending %s release notification (with attachment): %s", event_type, title)
                _post(session, webhook_url, data={"payload_json": json.dumps(payload)}, files=files)
                return
            else:
                logger.debug("Release: image download failed; falling back to direct URL.")

        if img_url:
            embed["image"] = {"url": img_url}

        payload = {"embeds": [embed]}
        logger.info("Sending %s release notification: %s", event_type, title)
        _post(session, webhook_url, json=payload)
    finally:
        if close_session:
            session.close()


def send_discord(payload: dict, webhook_url: Optional[str] = None) -> None:
    """
    Send a raw Discord webhook payload (for checkout notifications).
    
    Args:
        payload: Discord webhook payload dict (with "embeds" key)
        webhook_url: Optional webhook URL, defaults to DISCORD_WEBHOOK_URL
    """
    if webhook_url is None:
        webhook_url = DISCORD_WEBHOOK_URL
    if not webhook_url:
        logger.error("Discord webhook URL not configured.")
        return
    
    session = get_http_session()
    try:
        logger.debug("Sending Discord webhook to %s", webhook_url)
        _post(session, webhook_url, json=payload)
    finally:
        session.close()


__all__ = ["send_notifications", "send_product_event", "send_release_event", "send_discord"]
