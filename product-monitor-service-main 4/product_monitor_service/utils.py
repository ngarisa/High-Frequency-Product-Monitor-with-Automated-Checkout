"""Helper utilities.

This module centralises common helper functions such as creating a
configured HTTP session and applying retry policies to network calls.
"""

from __future__ import annotations

import logging
from typing import Any, Callable, Dict

import requests
from requests import Response
from tenacity import (after_log, retry, retry_if_exception_type,
                      stop_after_attempt, wait_exponential)

import base64, hashlib, hmac, json, time
from typing import Optional
try:
    from .config import SECRET_KEY
except Exception:
    import os, secrets
    SECRET_KEY = os.getenv("SECRET_KEY") or secrets.token_urlsafe(32)

logger = logging.getLogger(__name__)


def get_http_session() -> requests.Session:
    """Return a new HTTP session with sensible defaults.

    The session sets a realistic User‑Agent header and disables
    SSL verification only when necessary.  Caller is responsible for
    closing the session or letting it be garbage collected.
    """
    session = requests.Session()
    session.headers.update(
        {
            "User-Agent": "Mozilla/5.0 (compatible; ProductMonitor/1.0; +https://github.com/)",
            "Accept": "application/json, text/javascript, */*; q=0.01",
        }
    )
    # Respect environment proxies if configured (requests does this by default)
    return session


class HTTPError(Exception):
    """Raised when an HTTP request fails after retries."""


def _raise_for_status(resp: Response) -> None:
    try:
        resp.raise_for_status()
    except requests.RequestException as e:
        raise HTTPError(str(e)) from e


def retryable_request(method: Callable[[requests.Session, str, Dict[str, Any]], Response]) -> Callable[..., Response]:
    """Decorator factory to apply retry logic to HTTP calls.

    The decorated function must accept a `requests.Session` as its first
    argument, followed by URL and optional kwargs, and return a
    `requests.Response`.  Retries are attempted for network errors,
    HTTP errors (status >= 500), and rate limiting (429).  A maximum of 5
    attempts are made with exponential back‑off between 1 and 10 seconds.
    For 429 errors, waits up to 60 seconds (respects Retry-After header if present).
    """

    @retry(
        reraise=True,
        stop=stop_after_attempt(5),
        wait=wait_exponential(multiplier=1, min=1, max=10),
        retry=(
            retry_if_exception_type(requests.RequestException)
            | retry_if_exception_type(HTTPError)
        ),
        after=after_log(logger, logging.WARNING),
    )
    def wrapper(session: requests.Session, url: str, **kwargs: Any) -> Response:
        response = method(session, url, **kwargs)
        
        # Handle 429 (Too Many Requests) with special retry logic
        if response.status_code == 429:
            # Check for Retry-After header
            retry_after = response.headers.get('Retry-After')
            if retry_after:
                try:
                    wait_seconds = int(retry_after)
                    logger.warning("Rate limited (429). Waiting %d seconds as per Retry-After header", wait_seconds)
                    time.sleep(min(wait_seconds, 60))  # Cap at 60 seconds
                except (ValueError, TypeError):
                    logger.warning("Rate limited (429). Retry-After header invalid, using default backoff")
            else:
                logger.warning("Rate limited (429). No Retry-After header, using exponential backoff")
            raise HTTPError(f"Rate limited: Server returned status 429")
        
        # If server returned >= 500, raise to trigger retry
        if response.status_code >= 500:
            raise HTTPError(f"Server returned status {response.status_code}")
        
        _raise_for_status(response)
        return response

    return wrapper


def _b64u(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).decode().rstrip("=")

def _b64u_decode(s: str) -> bytes:
    padding = "=" * (-len(s) % 4)
    return base64.urlsafe_b64decode(s + padding)

def sign_checkout_token(product_url: str, ttl_seconds: int = 600) -> str:
    payload = {"product_url": product_url, "exp": int(time.time()) + ttl_seconds}
    raw = json.dumps(payload, separators=(",", ":")).encode()
    sig = hmac.new(SECRET_KEY.encode(), raw, hashlib.sha256).digest()
    return f"{_b64u(raw)}.{_b64u(sig)}"

def verify_checkout_token(token: str) -> Optional[dict]:
    try:
        raw_b64, sig_b64 = token.split(".", 1)
        raw = _b64u_decode(raw_b64)
        sig = _b64u_decode(sig_b64)
        good = hmac.new(SECRET_KEY.encode(), raw, hashlib.sha256).digest()
        if not hmac.compare_digest(sig, good):
            return None
        data = json.loads(raw.decode())
        if data.get("exp", 0) < time.time():
            return None
        return data
    except Exception:
        return None

__all__ = ["get_http_session", "retryable_request", "HTTPError"]