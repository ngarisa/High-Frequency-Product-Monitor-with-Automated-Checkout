"""Email notifier via SMTP.

Sends product notifications t            lines.append(f"🚀 Fast checkout: http://127.0.0.1:3001/checkout/{product.id}") one or more recipients using SMTP.
Supports STARTTLS (587) or SSL (465). Keep bodies short & link out.
"""

from __future__ import annotations

import logging
import smtplib
import ssl
from email.message import EmailMessage
from typing import Iterable

from . import config
from . import autocheckout
from .scraper import Product
from typing import Sequence, Optional
import smtplib, ssl
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText

from .config import (
    EMAIL_ENABLED, EMAIL_SMTP_HOST, EMAIL_SMTP_PORT, EMAIL_USE_TLS,
    EMAIL_USERNAME, EMAIL_PASSWORD, EMAIL_FROM, EMAIL_TO, EMAIL_SUBJECT_PREFIX,
)
logger = logging.getLogger(__name__)

import os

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
        logger.info("Added https:// protocol to checkout URL in emailer")
    return url

# Prefer Cloudflare tunnel URL if available, otherwise use FAST_CHECKOUT_BASE
if _CLOUDFLARE_TUNNEL_URL:
    FAST_CHECKOUT_BASE = _normalize_checkout_url(_CLOUDFLARE_TUNNEL_URL)
elif _FAST_CHECKOUT_BASE:
    FAST_CHECKOUT_BASE = _normalize_checkout_url(_FAST_CHECKOUT_BASE)
else:
    # Default fallback - warn that this won't work from remote devices
    FAST_CHECKOUT_BASE = "http://127.0.0.1:3001"
    logger.warning(
        "⚠️ FAST_CHECKOUT_BASE not set in emailer! Using default %s - this will NOT work from remote devices.",
        FAST_CHECKOUT_BASE
    )

def _build_subject(product: Product, event_type: str) -> str:
    tag = {"new": "New", "available": "Back in Stock", "removed": "Removed"}.get(event_type, "Update")
    return f"{config.EMAIL_SUBJECT_PREFIX} {tag}: {product.name}"


def _build_bodies(product: Product, event_type: str) -> tuple[str, str]:
    """Return (plain_text, html) bodies."""
    price = f"${float(product.price or 0):.2f}"
    qty = int(product.quantity or 0)
    title = product.name or "Unknown product"

    if event_type == "available":
        heading = "Back in Stock"
        lines = [f"Price: {price}", f"Current quantity: {qty}"]
    elif event_type == "removed":
        heading = "Removed from Catalog"
        lines = ["This product is no longer listed on the site."]
    else:
        heading = "New Product"
        lines = [f"Price: {price}", f"Available quantity: {qty}"]

    # Add checkout information
    try:
        if autocheckout._matches_keywords(product) and autocheckout._should_attempt_manual(product):
            lines.append("")
            lines.append("🤖 Auto-checkout enabled (keyword match)")
        elif autocheckout.should_offer_manual_checkout(product, event_type):
            lines.append("")
            lines.append("👤 Manual checkout available")
            fast_link = f"{FAST_CHECKOUT_BASE}/checkout?pid={product.id}"
            lines.append(f"⚡ Fast checkout: {fast_link}")
            lines.append("Click the link above to instantly trigger checkout!")
    except Exception:
        # Don't let checkout logic errors break notifications
        pass

    url = product.page_url or config.BASE_URL
    img = product.image_url or ""

    # --- Plain text body
    plain = (
        f"{heading}: {title}\n\n"
        + "\n".join(lines)
        + f"\n\nLink: {url}\n"
    )

    # --- HTML body (avoid nested f-strings)
    li_html = "".join("<li>{}</li>".format(l) for l in lines)
    img_html = '<p><img src="{}" alt="image" style="max-width:480px;"></p>'.format(img) if img else ""

    html = (
        "<html>"
        "<body>"
        "<h3>{heading}: {title}</h3>"
        "<ul>{lis}</ul>"
        '<p><a href="{url}">Open product page</a></p>'
        "{img}"
        "</body>"
        "</html>"
    ).format(heading=heading, title=title, lis=li_html, url=url, img=img_html)

    return plain, html


def _send(msg: EmailMessage) -> None:
    required = (config.EMAIL_USERNAME, config.EMAIL_PASSWORD, config.EMAIL_FROM, config.EMAIL_TO)
    if not all(required) or not config.EMAIL_TO:
        logger.error("Email config incomplete; set EMAIL_USERNAME, EMAIL_PASSWORD, EMAIL_FROM, EMAIL_TO")
        return

    host, port = config.EMAIL_SMTP_HOST, int(config.EMAIL_SMTP_PORT)
    try:
        if config.EMAIL_USE_TLS and port == 587:
            with smtplib.SMTP(host, port, timeout=20) as s:
                s.ehlo()
                s.starttls(context=ssl.create_default_context())
                s.login(config.EMAIL_USERNAME, config.EMAIL_PASSWORD)
                s.send_message(msg)
        else:
            with smtplib.SMTP_SSL(host, port, context=ssl.create_default_context(), timeout=20) as s:
                s.login(config.EMAIL_USERNAME, config.EMAIL_PASSWORD)
                s.send_message(msg)
        logger.info("Email sent to %s (subject=%s)", ", ".join(config.EMAIL_TO), msg.get("Subject"))
    except Exception:
        logger.exception("Failed to send email")


def send_product_event(product: Product, event_type: str = "new") -> None:
    if not config.EMAIL_ENABLED or not config.EMAIL_TO:
        return

    subject = _build_subject(product, event_type)
    plain, html = _build_bodies(product, event_type)

    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = config.EMAIL_FROM or (config.EMAIL_USERNAME or "")
    msg["To"] = ", ".join(config.EMAIL_TO)
    msg.set_content(plain)
    msg.add_alternative(html, subtype="html")
    _send(msg)


def send_notifications(products: Iterable[Product]) -> None:
    for p in products:
        send_product_event(p, event_type="new")
def send_email(subject: str, html: str, text: Optional[str] = None, to: Optional[Sequence[str]] = None) -> None:
    """Generic SMTP sender used by the app."""
    if not EMAIL_ENABLED:
        return
    recipients = list(to or EMAIL_TO)
    if not recipients:
        return

    msg = MIMEMultipart("alternative")
    msg["Subject"] = f"{EMAIL_SUBJECT_PREFIX} {subject}".strip()
    msg["From"] = EMAIL_FROM or EMAIL_USERNAME
    msg["To"] = ", ".join(recipients)

    if text:
        msg.attach(MIMEText(text, "plain"))
    msg.attach(MIMEText(html, "html"))

    with smtplib.SMTP(EMAIL_SMTP_HOST, EMAIL_SMTP_PORT) as server:
        if EMAIL_USE_TLS:
            server.starttls(context=ssl.create_default_context())
        if EMAIL_USERNAME and EMAIL_PASSWORD:
            server.login(EMAIL_USERNAME, EMAIL_PASSWORD)
        server.sendmail(msg["From"], recipients, msg.as_string())

def send_coming_soon_notification(product: Product) -> None:
    """Send coming soon email notification WITHOUT triggering auto-checkout."""
    if not config.EMAIL_ENABLED or not config.EMAIL_TO:
        return

    subject = f"{config.EMAIL_SUBJECT_PREFIX} Coming Soon: {product.name}"
    
    html = f"""
    <html>
    <body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #9932cc;">🔮 Coming Soon: {product.name}</h2>
        
        <div style="background-color: #f8f9fa; padding: 15px; border-radius: 5px; margin: 20px 0;">
            <h3 style="margin-top: 0; color: #333;">Product Details</h3>
            <p><strong>Name:</strong> {product.name}</p>
            <p><strong>Price:</strong> ${product.price:.2f}</p>
            <p><strong>Product ID:</strong> {product.id}</p>
            <p><strong>Status:</strong> Coming Soon</p>
        </div>
        
        <div style="background-color: #e3f2fd; padding: 15px; border-radius: 5px; margin: 20px 0;">
            <h3 style="margin-top: 0; color: #1976d2;">💡 Pro Tip</h3>
            <p>Add this product to your keywords to enable <strong>auto-checkout</strong> when it becomes available!</p>
            <p>Visit the product page: <a href="{product.page_url}" style="color: #1976d2;">{product.page_url}</a></p>
        </div>
        
        <div style="text-align: center; margin: 30px 0;">
            <a href="{product.page_url}" style="background-color: #9932cc; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px; display: inline-block;">
                View Product Page
            </a>
        </div>
        
        <hr style="margin: 30px 0; border: none; border-top: 1px solid #eee;">
        <p style="color: #666; font-size: 12px;">
            This is a coming soon notification. No auto-checkout will occur until the product becomes available.
        </p>
    </body>
    </html>
    """
    
    plain = f"""
    Coming Soon: {product.name}
    
    Product Details:
    - Name: {product.name}
    - Price: ${product.price:.2f}
    - Product ID: {product.id}
    - Status: Coming Soon
    
    Pro Tip: Add this product to your keywords to enable auto-checkout when it becomes available!
    
    View Product: {product.page_url}
    
    This is a coming soon notification. No auto-checkout will occur until the product becomes available.
    """
    
    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = config.EMAIL_FROM or (config.EMAIL_USERNAME or "")
    msg["To"] = ", ".join(config.EMAIL_TO)
    msg.set_content(plain)
    msg.add_alternative(html, subtype="html")
    _send(msg)


def send_new_product_email(product, checkout_link: str) -> None:
    """
    Send a 'new product' email with a one-click 'Activate checkout bot' button.
    `product` can be an object (attrs) or dict (keys) with name/price/url/image.
    """
    # safely read fields from object OR dict
    name  = getattr(product, "name", None) or (product.get("name") if isinstance(product, dict) else None) or "New product"
    price = getattr(product, "price", None) or (product.get("price") if isinstance(product, dict) else None) or ""
    url   = getattr(product, "page_url", None) or (product.get("page_url") if isinstance(product, dict) else None) or ""
    image = getattr(product, "image_url", None) or (product.get("image_url") if isinstance(product, dict) else None) or ""


    subject = f"New product: {name}"

    parts = [f"<h2>{name}</h2>"]
    if price: parts.append(f"<p><b>Price:</b> {price}</p>")
    if image: parts.append(f'<p><img src="{image}" alt="{name}" style="max-width:320px;border-radius:8px"/></p>')
    if url:   parts.append(f'<p><a href="{url}">View product</a></p>')
    parts.append(
        f'<p><a href="{checkout_link}" '
        'style="display:inline-block;padding:10px 14px;background:#10b981;color:#fff;'
        'text-decoration:none;border-radius:6px">Activate checkout bot</a></p>'
    )
    html = "\n".join(parts)

    text_lines = [name]
    if price: text_lines.append(f"Price: {price}")
    if url:   text_lines.append(f"Product: {url}")
    text_lines.append(f"Activate: {checkout_link}")

    send_email(subject=subject, html=html, text="\n".join(text_lines))