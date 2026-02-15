# product_monitor_service/simple_checkout_api.py
import os, json, subprocess, logging
from fastapi import FastAPI, HTTPException, Body, Query
import uvicorn

logger = logging.getLogger(__name__)

app = FastAPI(title="Simple Checkout API")

from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allow all origins for Cloudflare tunnel mobile access
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

PAYMENT_FILE = os.getenv("PAYMENT_FILE", "payment.json")
NODE = os.getenv("AUTO_CHECKOUT_NODE", "node")
SCRIPT = os.getenv("AUTO_CHECKOUT_SCRIPT", "product_monitor_service/generalized_checkout.js")
AUTO_DIR = os.getenv("AUTO_CHECKOUT_DIR", os.getcwd())
BASE_URL = os.getenv("BASE_URL", "https://www.finewineandgoodspirits.com")
HEADLESS = os.getenv("CHECKOUT_HEADLESS", "false").lower() == "true"

REQUIRED_FIELDS = [
    "first_name","last_name","email","address","city","zip",
    "cardholder_name","card_number","cvv","expiry"
]

@app.post("/settings/payment")
def save_payment(payload: dict = Body(...)):
    # minimal validation
    missing = [k for k in REQUIRED_FIELDS if not payload.get(k)]
    if missing:
        raise HTTPException(400, f"Missing fields: {', '.join(missing)}")
    with open(PAYMENT_FILE, "w") as f:
        json.dump(payload, f)
    masked = f"•••• {payload['card_number'][-4:]}"
    return {"ok": True, "masked_card": masked}

def _load_payment():
    if not os.path.exists(PAYMENT_FILE):
        raise HTTPException(400, "No payment on file. Save it in the UI first.")
    with open(PAYMENT_FILE) as f:
        return json.load(f)

@app.get("/checkout")
def checkout(pid: str | None = Query(default=None), url: str | None = Query(default=None)):
    # Handle test checkout (product ID 000004291) with safe test data
    if pid == "000004291":
        return _handle_test_checkout()
    
    # Regular checkout requires payment.json
    try:
        pay = _load_payment()
    except HTTPException:
        raise HTTPException(400, "No payment on file. Save payment settings in the UI first, or use test checkout with pid=000004291")
    
    product_url = url
    if not product_url:
        if not pid:
            raise HTTPException(400, "Provide either ?url=... or ?pid=...")
        product_url = f"{BASE_URL}/product/{pid}"

    env = os.environ.copy()
    env.update({
        "PRODUCT_URL": product_url,
        "CHECKOUT_FIRST_NAME": pay["first_name"],
        "CHECKOUT_LAST_NAME":  pay["last_name"],
        "CHECKOUT_EMAIL":      pay["email"],
        "CHECKOUT_PHONE":      pay.get("phone",""),
        "CHECKOUT_ADDRESS":    pay["address"],
        "CHECKOUT_CITY":       pay["city"],
        "CHECKOUT_ZIP":        pay["zip"],
        "CHECKOUT_CARDHOLDER_NAME": pay["cardholder_name"],
        "CHECKOUT_CARD_NUMBER":     pay["card_number"],
        "CHECKOUT_CVV":             pay["cvv"],
        "CHECKOUT_EXPIRY":          pay["expiry"],
        "CHECKOUT_HEADLESS": "true" if HEADLESS else "false",
    })

    # Spawn the Node bot (Patchright/Playwright)
    try:
        p = subprocess.Popen([NODE, SCRIPT, product_url], cwd=AUTO_DIR, env=env)
        logger.info("✅ Checkout started for product %s (PID: %s)", pid or url, p.pid)
        return {"ok": True, "pid": pid, "url": product_url, "spawned": p.pid}
    except Exception as e:
        logger.error("❌ Failed to start checkout: %s", e, exc_info=True)
        raise HTTPException(500, f"Failed to start checkout: {str(e)}")

def _handle_test_checkout():
    """Handle test checkout with safe test data (no payment.json required)."""
    logger.info("🧪 Test checkout requested - using safe test data")
    
    from pathlib import Path
    
    # Test product URL
    test_product_url = f"{BASE_URL}/product/000004291"
    
    # Set up test environment variables with safe test data
    test_env = os.environ.copy()
    test_env.update({
        "PRODUCT_URL": test_product_url,
        "CHECKOUT_FIRST_NAME": "John",
        "CHECKOUT_LAST_NAME": "Doe",
        "CHECKOUT_EMAIL": "john@example.com",
        "CHECKOUT_PHONE": "555-123-4567",
        "CHECKOUT_ADDRESS": "123 Main St",
        "CHECKOUT_CITY": "Philadelphia",
        "CHECKOUT_ZIP": "19127",
        "CHECKOUT_CARDHOLDER_NAME": "John Doe",
        "CHECKOUT_CARD_NUMBER": "4111111111111111",  # Test card
        "CHECKOUT_CVV": "123",
        "CHECKOUT_EXPIRY": "12/27",
        "CHECKOUT_HEADLESS": "true" if HEADLESS else "false",
        "AUTO_CHECKOUT_DRY_RUN": "true",  # Force dry run for test
        "CHECKOUT_DEBUG": "true",  # Enable detailed logging
        "CHECKOUT_TYPE": "TEST",  # Mark as test checkout
    })
    
    # Verify script exists
    script_path = Path(AUTO_DIR) / SCRIPT
    if not script_path.exists():
        logger.error("❌ Test checkout script not found: %s", script_path)
        raise HTTPException(500, f"Checkout script not found: {SCRIPT}")
    
    # Verify Node.js is available
    try:
        result = subprocess.run([NODE, "--version"], capture_output=True, timeout=2, check=True, text=True)
        logger.info("✅ Node.js available: %s", result.stdout.strip())
    except (subprocess.TimeoutExpired, subprocess.CalledProcessError, FileNotFoundError) as e:
        logger.error("❌ Node.js not available or not working: %s (tried: %s)", e, NODE)
        raise HTTPException(500, f"Node.js not available: {NODE}. Error: {str(e)}")
    
    # Spawn the Node bot
    try:
        logger.info("🚀 Starting test checkout with safe test data...")
        p = subprocess.Popen(
            [NODE, str(script_path), test_product_url],
            cwd=AUTO_DIR,
            env=test_env,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True
        )
        logger.info("✅ Test checkout launched (PID: %s)", p.pid)
        return {"ok": True, "pid": "000004291", "url": test_product_url, "spawned": p.pid, "test": True}
    except Exception as e:
        logger.error("❌ Failed to start test checkout: %s", e, exc_info=True)
        raise HTTPException(500, f"Failed to start test checkout: {str(e)}")

@app.get("/status")
def status():
    """Health check endpoint - accessible via Cloudflare tunnel."""
    return {"ok": True, "service": "simple_checkout_api", "port": 3001}

@app.on_event("startup")
async def startup_event():
    """Log startup information for debugging Cloudflare tunnel access."""
    cloudflare_url = os.getenv("CLOUDFLARE_TUNNEL_URL", "").strip()
    fast_checkout_base = os.getenv("FAST_CHECKOUT_BASE", "").strip()
    
    if cloudflare_url:
        logger.info("🌐 Cloudflare tunnel URL configured: %s", cloudflare_url)
        logger.info("   Instant checkout should be accessible at: %s/checkout?pid=PRODUCT_ID", cloudflare_url)
    elif fast_checkout_base:
        logger.info("🌐 FAST_CHECKOUT_BASE configured: %s", fast_checkout_base)
    else:
        logger.warning(
            "⚠️ No Cloudflare tunnel URL or FAST_CHECKOUT_BASE set! "
            "Instant checkout links will use http://127.0.0.1:3001 which won't work from remote devices. "
            "Set CLOUDFLARE_TUNNEL_URL or FAST_CHECKOUT_BASE environment variable."
        )
    
    logger.info("✅ Simple Checkout API started on port 3001 (accessible via Cloudflare tunnel if configured)")

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=3001)