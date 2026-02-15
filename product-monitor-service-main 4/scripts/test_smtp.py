#!/usr/bin/env python3
"""Quick SMTP tester that reads EMAIL_* env vars and attempts to send a test message.
Usage: from project root run: python3 scripts/test_smtp.py
This prints detailed exceptions to help diagnose connectivity/credentials issues.
"""
import os
import ssl
import smtplib
from email.message import EmailMessage
try:
    # load .env from project root if python-dotenv is available
    from dotenv import load_dotenv
    repo_root = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
    dotenv_path = os.path.join(repo_root, ".env")
    if os.path.exists(dotenv_path):
        load_dotenv(dotenv_path)
except Exception:
    # ignore missing dotenv; script will fall back to environment
    pass

EMAIL_ENABLED = os.getenv("EMAIL_ENABLED", "false").lower() in ("1","true","yes")
EMAIL_SMTP_HOST = os.getenv("EMAIL_SMTP_HOST", "smtp.gmail.com")
EMAIL_SMTP_PORT = int(os.getenv("EMAIL_SMTP_PORT", "587"))
EMAIL_USE_TLS = os.getenv("EMAIL_USE_TLS", "true").lower() in ("1","true","yes")
EMAIL_USERNAME = os.getenv("EMAIL_USERNAME")
EMAIL_PASSWORD = os.getenv("EMAIL_PASSWORD")
EMAIL_FROM = os.getenv("EMAIL_FROM", EMAIL_USERNAME or "")
EMAIL_TO = [e.strip() for e in (os.getenv("EMAIL_TO", "").split(",") if os.getenv("EMAIL_TO") else []) if e.strip()]

print("SMTP test using:")
print("  host:", EMAIL_SMTP_HOST)
print("  port:", EMAIL_SMTP_PORT)
print("  STARTTLS:", EMAIL_USE_TLS)
print("  username:", EMAIL_USERNAME)
print("  from:", EMAIL_FROM)
print("  to:", EMAIL_TO)

if not EMAIL_TO:
    print("No recipients configured (EMAIL_TO). Aborting.")
    raise SystemExit(1)

if not EMAIL_USERNAME or not EMAIL_PASSWORD:
    print("SMTP username or password not set in ENV (EMAIL_USERNAME/EMAIL_PASSWORD). Aborting.")
    raise SystemExit(1)

msg = EmailMessage()
msg["Subject"] = "SMTP Test Message"
msg["From"] = EMAIL_FROM
msg["To"] = ", ".join(EMAIL_TO)
msg.set_content("This is a test message from scripts/test_smtp.py")

try:
    if EMAIL_USE_TLS and EMAIL_SMTP_PORT == 587:
        with smtplib.SMTP(EMAIL_SMTP_HOST, EMAIL_SMTP_PORT, timeout=20) as s:
            s.set_debuglevel(1)
            s.ehlo()
            s.starttls(context=ssl.create_default_context())
            s.ehlo()
            s.login(EMAIL_USERNAME, EMAIL_PASSWORD)
            s.send_message(msg)
    else:
        with smtplib.SMTP_SSL(EMAIL_SMTP_HOST, EMAIL_SMTP_PORT, context=ssl.create_default_context(), timeout=20) as s:
            s.set_debuglevel(1)
            s.login(EMAIL_USERNAME, EMAIL_PASSWORD)
            s.send_message(msg)
    print("Email send attempted — check inbox and SMTP debug output above for details.")
except Exception as exc:
    print("Failed to send email — exception follows:")
    import traceback
    traceback.print_exc()
    raise
