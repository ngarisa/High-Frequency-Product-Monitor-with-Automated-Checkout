"""FastAPI backend wrapper for product-monitor-service."""

import asyncio
import hashlib
import json
import logging
import os
import smtplib
import subprocess
import sys
import threading
import uuid
from datetime import datetime
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from typing import Any, Dict, List, Optional

import requests
from cryptography.fernet import Fernet
from fastapi import BackgroundTasks, Depends, FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

# Add the product-monitor-service to the path
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "product-monitor-service-main 4"))

from product_monitor_service import config, db, main as monitor_main, notifier, scraper

app = FastAPI(title="Product Monitor API", version="1.0.0")
security = HTTPBearer()

# CORS configuration
DASHBOARD_ORIGIN = os.getenv("DASHBOARD_ORIGIN", "http://localhost:5173")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[DASHBOARD_ORIGIN, "http://localhost:3000", "http://localhost:5173", "http://localhost:8080"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Global state
monitor_task: Optional[asyncio.Task] = None
monitor_running = False
monitor_logs: List[str] = []
MAX_LOGS = 200

# Security
DASHBOARD_API_KEY = os.getenv("DASHBOARD_API_KEY", "demo-api-key")
PAYMENT_VAULT_KEY = os.getenv("PAYMENT_VAULT_KEY")

if PAYMENT_VAULT_KEY:
    try:
        cipher_suite = Fernet(PAYMENT_VAULT_KEY.encode())
    except Exception:
        cipher_suite = None
else:
    cipher_suite = None

# Helper functions
def _mask_card(card_number: str) -> str:
    """Mask card number to show only last 4 digits."""
    if not card_number:
        return ""
    # Remove any spaces or dashes
    clean = card_number.replace(" ", "").replace("-", "")
    if len(clean) >= 4:
        return f"****{clean[-4:]}"
    return "****"

# Pydantic models
class StatusResponse(BaseModel):
    state: str
    lastRunAt: Optional[str] = None
    nextRunEta: Optional[str] = None
    pid: Optional[int] = None
    health: str

class NotifyRequest(BaseModel):
    to: List[str]
    subject: str
    message: str

class TestNotificationResponse(BaseModel):
    provider: str
    status: int
    requestId: str
    responseSnippet: Optional[str] = None
    timestamp: str

class SettingsRequest(BaseModel):
    categoryId: str
    scrapeInterval: int
    includeKeywords: List[str]
    excludeKeywords: List[str]
    priceCap: float
    minInventory: int
    zipCode: str
    comingSoonDetection: bool
    dryRunMode: bool
    enableWatchlist: bool
    enableFrontPageScanner: bool
    enableReleaseScanner: bool
    watchlistIds: List[str]
    notifyVia: str
    backendApiBase: str
    dashboardApiKey: str
    discordWebhookUrl: str
    emailMode: str
    emailFrom: str
    emailTo: List[str]
    smtpHost: str
    smtpPort: int
    smtpUsername: str
    smtpPassword: str
    sendgridApiKey: str
    paymentToken: str
    cardholderName: str
    billingAddress: str
    billingCity: str
    billingZip: str
    baseUrl: str
    concurrency: int
    retries: int
    backoff: float
    logLevel: str

class KeywordRequest(BaseModel):
    word: str
    type: str  # 'include' or 'exclude'

class PaymentTokenRequest(BaseModel):
    token: str

# Dependency for API key authentication
async def verify_api_key(credentials: HTTPAuthorizationCredentials = Depends(security)):
    if credentials.credentials != DASHBOARD_API_KEY:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid API key"
        )
    return credentials.credentials

# Logging setup
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Shared log file path
LOG_FILE_PATH = os.path.join(os.path.dirname(__file__), "..", "shared_monitor.log")

class LogHandler(logging.Handler):
    def emit(self, record):
        global monitor_logs
        log_entry = self.format(record)
        monitor_logs.append(f"{datetime.now().isoformat()} {log_entry}")
        if len(monitor_logs) > MAX_LOGS:
            monitor_logs = monitor_logs[-MAX_LOGS:]

log_handler = LogHandler()
log_handler.setFormatter(logging.Formatter('%(levelname)s %(name)s: %(message)s'))
logging.getLogger().addHandler(log_handler)

# Also add file handler for shared logs
file_handler = logging.FileHandler(LOG_FILE_PATH)
file_handler.setFormatter(logging.Formatter('%(asctime)s [%(levelname)s] %(name)s: %(message)s'))
logging.getLogger().addHandler(file_handler)

@app.on_event("startup")
async def startup_event():
    """Initialize database on startup."""
    db.init_db()
    logger.info("FastAPI backend started")

@app.get("/api/status")
async def get_status():
    """Get current monitor status."""
    global monitor_task, monitor_running
    
    state = "running" if monitor_running and monitor_task and not monitor_task.done() else "stopped"
    health = "healthy" if state == "running" else "idle"
    
    # Get last run info from logs or database
    last_run = None
    next_eta = None
    
    if monitor_running:
        # Get actual scanner intervals from config
        regular_interval = config.SCRAPE_INTERVAL_MINUTES
        front_page_interval = 2  # seconds
        release_interval = int(get_env('RELEASE_CHECK_INTERVAL_SECONDS', '15'))
        watchlist_interval = int(get_env('WATCHLIST_INTERVAL_SECONDS', '5'))
        keyword_interval = int(get_env('KEYWORD_PRODUCT_SCANNER_INTERVAL_SECONDS', '5'))
        
        # Show the fastest scanner interval (keyword scanner is usually fastest)
        if get_env('ENABLE_KEYWORD_PRODUCT_SCANNER', 'false').lower() == 'true':
            next_eta = f"Keyword: {keyword_interval}s, Regular: {regular_interval}m"
        elif get_env('ENABLE_FRONT_PAGE_SCANNER', 'false').lower() == 'true':
            next_eta = f"Front Page: {front_page_interval}s, Regular: {regular_interval}m"
        elif get_env('ENABLE_WATCHLIST', 'false').lower() == 'true':
            next_eta = f"Watchlist: {watchlist_interval}s, Regular: {regular_interval}m"
        elif get_env('ENABLE_RELEASE_SCANNER', 'false').lower() == 'true':
            next_eta = f"Release: {release_interval}s, Regular: {regular_interval}m"
        else:
            next_eta = f"{regular_interval} minutes"
    
    return StatusResponse(
        state=state,
        lastRunAt=last_run,
        nextRunEta=next_eta,
        pid=os.getpid() if monitor_running else None,
        health=health
    )

@app.post("/api/start")
async def start_monitor(background_tasks: BackgroundTasks, api_key: str = Depends(verify_api_key)):
    """Start the background monitor process."""
    global monitor_task, monitor_running
    
    if monitor_running and monitor_task and not monitor_task.done():
        raise HTTPException(status_code=400, detail="Monitor is already running")
    
    async def run_monitor():
        global monitor_running
        monitor_running = True
        try:
            # Run the monitor in a thread to avoid blocking the event loop
            def monitor_thread():
                try:
                    monitor_main.main()
                except Exception as e:
                    logger.error(f"Monitor error: {e}")
                finally:
                    global monitor_running
                    monitor_running = False
            
            thread = threading.Thread(target=monitor_thread, daemon=True)
            thread.start()
            
            # Keep the task alive while the thread runs
            while monitor_running and thread.is_alive():
                await asyncio.sleep(1)
                
        except Exception as e:
            logger.error(f"Monitor task error: {e}")
            monitor_running = False
    
    monitor_task = asyncio.create_task(run_monitor())
    return {"message": "Monitor started", "status": "running"}

@app.post("/api/stop")
async def stop_monitor(api_key: str = Depends(verify_api_key)):
    """Stop the background monitor process."""
    global monitor_task, monitor_running
    
    if monitor_task and not monitor_task.done():
        monitor_task.cancel()
        try:
            await monitor_task
        except asyncio.CancelledError:
            pass
    
    monitor_running = False
    return {"message": "Monitor stopped", "status": "stopped"}

@app.post("/api/run-once")
async def run_once(api_key: str = Depends(verify_api_key)):
    """Perform a single scrape cycle."""
    request_id = str(uuid.uuid4())[:8]
    logger.info(f"Running single scrape cycle (req: {request_id})")
    
    try:
        # Run scrape in thread to avoid blocking
        def single_scrape():
            for category_id in config.CATEGORY_IDS:
                monitor_main.scrape_once(category_id)
        
        await asyncio.get_event_loop().run_in_executor(None, single_scrape)
        
        return {
            "message": "Single scrape completed", 
            "requestId": request_id,
            "timestamp": datetime.now().isoformat()
        }
    except Exception as e:
        logger.error(f"Single scrape failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/test-discord")
async def test_discord(api_key: str = Depends(verify_api_key)):
    """Test Discord webhook notification."""
    request_id = str(uuid.uuid4())[:8]
    timestamp = datetime.now().isoformat()
    
    webhook_url = config.DISCORD_WEBHOOK_URL
    if not webhook_url:
        raise HTTPException(status_code=400, detail="Discord webhook URL not configured")
    
    test_content = f"🔧 **FWGS Monitor Test** • {timestamp} • req:{request_id}\n\nIf you're reading this, your Discord integration is working correctly!"
    
    try:
        response = requests.post(
            webhook_url,
            json={"content": test_content},
            headers={"Content-Type": "application/json"},
            timeout=10
        )
        
        response_snippet = response.text[:200] if response.text else ""
        
        return TestNotificationResponse(
            provider="discord",
            status=response.status_code,
            requestId=request_id,
            responseSnippet=response_snippet,
            timestamp=timestamp
        )
        
    except Exception as e:
        logger.error(f"Discord test failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/test-email")
async def test_email(api_key: str = Depends(verify_api_key)):
    """Test email notification."""
    request_id = str(uuid.uuid4())[:8]
    timestamp = datetime.now().isoformat()
    
    email_mode = os.getenv("EMAIL_MODE", "SMTP")
    
    if email_mode.upper() == "SENDGRID":
        return await _test_sendgrid_email(request_id, timestamp)
    else:
        return await _test_smtp_email(request_id, timestamp)

async def _test_sendgrid_email(request_id: str, timestamp: str):
    """Test email via SendGrid API."""
    api_key = os.getenv("SENDGRID_API_KEY")
    email_from = os.getenv("EMAIL_FROM")
    email_to = config.EMAIL_TO
    
    if not api_key:
        raise HTTPException(status_code=400, detail="SendGrid API key not configured")
    if not email_from:
        raise HTTPException(status_code=400, detail="EMAIL_FROM not configured")
    if not email_to:
        raise HTTPException(status_code=400, detail="EMAIL_TO not configured")
    
    payload = {
        "personalizations": [{"to": [{"email": addr} for addr in email_to]}],
        "from": {"email": email_from},
        "subject": f"FWGS Monitor Test Email • {timestamp}",
        "content": [{
            "type": "text/html",
            "value": f"""
            <h2>FWGS Monitor Test Email</h2>
            <p>This is a test email from your FWGS Product Monitor.</p>
            <p>If you're reading this, your email integration is working correctly!</p>
            <hr>
            <p><small>Sent at: {timestamp} • req: {request_id}</small></p>
            """
        }],
        "mail_settings": {
            "sandbox_mode": {"enable": False}
        }
    }
    
    try:
        response = requests.post(
            "https://api.sendgrid.com/v3/mail/send",
            json=payload,
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json"
            },
            timeout=10
        )
        
        response_snippet = response.text[:200] if response.text else ""
        x_message_id = response.headers.get("x-message-id")
        
        return TestNotificationResponse(
            provider="sendgrid",
            status=response.status_code,
            requestId=request_id,
            responseSnippet=f"x-message-id: {x_message_id}\n{response_snippet}" if x_message_id else response_snippet,
            timestamp=timestamp
        )
        
    except Exception as e:
        logger.error(f"SendGrid test failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))

async def _test_smtp_email(request_id: str, timestamp: str):
    """Test email via SMTP."""
    # Read SMTP settings from .env file (most up-to-date values)
    env_file_path = "/app/product-monitor-service/.env"
    env_vars = {}
    
    if os.path.exists(env_file_path):
        with open(env_file_path, 'r') as f:
            for line in f:
                line = line.strip()
                if line and not line.startswith('#') and '=' in line:
                    key, value = line.split('=', 1)
                    env_vars[key.strip()] = value.strip().strip('"').strip("'")
    
    # Get SMTP configuration (correct env var names)
    smtp_host = env_vars.get("EMAIL_SMTP_HOST", os.getenv("EMAIL_SMTP_HOST", ""))
    smtp_port_str = env_vars.get("EMAIL_SMTP_PORT", os.getenv("EMAIL_SMTP_PORT", "587"))
    smtp_port = int(smtp_port_str) if smtp_port_str else 587
    smtp_user = env_vars.get("EMAIL_USERNAME", os.getenv("EMAIL_USERNAME", ""))
    smtp_pass = env_vars.get("EMAIL_PASSWORD", os.getenv("EMAIL_PASSWORD", ""))
    email_from = env_vars.get("EMAIL_FROM", os.getenv("EMAIL_FROM", ""))
    email_to_str = env_vars.get("EMAIL_TO", os.getenv("EMAIL_TO", ""))
    email_to = [e.strip() for e in email_to_str.split(',') if e.strip()] if email_to_str else []
    
    # Validate configuration
    if not smtp_host:
        raise HTTPException(status_code=400, detail="EMAIL_SMTP_HOST not configured")
    if not smtp_user:
        raise HTTPException(status_code=400, detail="EMAIL_USERNAME not configured")
    if not smtp_pass:
        raise HTTPException(status_code=400, detail="EMAIL_PASSWORD not configured")
    if not email_from:
        raise HTTPException(status_code=400, detail="EMAIL_FROM not configured")
    if not email_to:
        raise HTTPException(status_code=400, detail="EMAIL_TO not configured")
    
    msg = MIMEMultipart("alternative")
    msg["Subject"] = f"FWGS Monitor Test Email • {timestamp}"
    msg["From"] = email_from
    msg["To"] = ", ".join(email_to)
    
    html_content = f"""
    <h2>FWGS Monitor Test Email</h2>
    <p>This is a test email from your FWGS Product Monitor.</p>
    <p>If you're reading this, your email integration is working correctly!</p>
    <hr>
    <p><small>Sent at: {timestamp} • req: {request_id}</small></p>
    """
    
    msg.attach(MIMEText(html_content, "html"))
    
    try:
        logger.info(f"📧 Testing SMTP connection to {smtp_host}:{smtp_port}")
        logger.info(f"📧 Sending from: {email_from}")
        logger.info(f"📧 Sending to: {', '.join(email_to)}")
        
        with smtplib.SMTP(smtp_host, smtp_port, timeout=30) as server:
            server.set_debuglevel(0)  # Set to 1 for verbose SMTP debugging
            logger.info("📧 Starting TLS...")
            server.starttls()
            logger.info("📧 Logging in...")
            server.login(smtp_user, smtp_pass)
            logger.info("📧 Sending message...")
            server.send_message(msg)
            logger.info("✅ Email sent successfully!")
        
        return TestNotificationResponse(
            provider="smtp",
            status=250,  # SMTP success
            requestId=request_id,
            responseSnippet=f"✅ Email sent successfully to {', '.join(email_to)} via {smtp_host}:{smtp_port}",
            timestamp=timestamp
        )
        
    except smtplib.SMTPAuthenticationError as e:
        error_msg = f"SMTP Authentication failed. Check EMAIL_USERNAME and EMAIL_PASSWORD. Error: {str(e)}"
        logger.error(f"❌ {error_msg}")
        raise HTTPException(status_code=401, detail=error_msg)
    except smtplib.SMTPException as e:
        error_msg = f"SMTP error: {str(e)}"
        logger.error(f"❌ {error_msg}")
        raise HTTPException(status_code=500, detail=error_msg)
    except Exception as e:
        error_msg = f"Failed to send test email: {str(e)}"
        logger.error(f"❌ {error_msg}")
        raise HTTPException(status_code=500, detail=error_msg)

@app.get("/api/logs")
async def get_logs(since: Optional[str] = None):
    """Get recent logs."""
    global monitor_logs
    
    # Read from shared log file if it exists
    all_logs = list(monitor_logs)
    if os.path.exists(LOG_FILE_PATH):
        try:
            with open(LOG_FILE_PATH, 'r') as f:
                file_logs = f.readlines()
                # Add file logs to our list
                for line in file_logs:
                    line = line.strip()
                    if line and line not in all_logs:
                        all_logs.append(line)
        except Exception as e:
            logger.error(f"Failed to read log file: {e}")
    
    # Sort logs by timestamp (newest first)
    all_logs.sort(key=lambda x: x.split(' ')[0] if ' ' in x else '', reverse=True)
    
    # Filter logs by timestamp if 'since' is provided
    if since:
        try:
            since_dt = datetime.fromisoformat(since.replace('Z', '+00:00'))
            filtered_logs = []
            for log in all_logs:
                try:
                    log_time_str = log.split(' ')[0]
                    log_dt = datetime.fromisoformat(log_time_str)
                    if log_dt >= since_dt:
                        filtered_logs.append(log)
                except (ValueError, IndexError):
                    continue
            return {"logs": filtered_logs}
        except ValueError:
            pass
    
    return {"logs": all_logs[:100]}  # Return last 100 logs

@app.get("/api/settings")
async def get_settings():
    """Get current settings from .env file and config."""
    # Read directly from .env file to get the most up-to-date values
    env_file_path = "/app/product-monitor-service/.env"
    env_vars = {}
    
    if os.path.exists(env_file_path):
        with open(env_file_path, 'r') as f:
            for line in f:
                line = line.strip()
                if line and not line.startswith('#') and '=' in line:
                    # Handle 'export KEY=value' format
                    if line.startswith('export '):
                        line = line[7:]  # Remove 'export '
                    
                    key, value = line.split('=', 1)
                    # Remove quotes if present
                    value = value.strip().strip('"').strip("'")
                    env_vars[key.strip()] = value
    
    # Helper function to get env value with fallback
    def get_env(key, default=""):
        return env_vars.get(key, default)
    
    # Parse keyword lists (comma-separated strings to arrays)
    include_keywords_str = get_env('AUTO_CHECKOUT_INCLUDE_KEYWORDS', '')
    exclude_keywords_str = get_env('AUTO_CHECKOUT_EXCLUDE_KEYWORDS', '')
    
    include_keywords = [k.strip() for k in include_keywords_str.split(',') if k.strip()] if include_keywords_str else []
    exclude_keywords = [k.strip() for k in exclude_keywords_str.split(',') if k.strip()] if exclude_keywords_str else []
    
    # Return current configuration with actual .env values
    return {
        "categoryId": get_env('CATEGORY_ID', config.CATEGORY_ID),
        "scrapeInterval": int(get_env('SCRAPE_INTERVAL_MINUTES', str(config.SCRAPE_INTERVAL_MINUTES))),
        "includeKeywords": include_keywords,
        "excludeKeywords": exclude_keywords,
        "priceCap": float(get_env('AUTO_CHECKOUT_MAX_PRICE', '0')),
        "minInventory": 0,
        "zipCode": get_env('CHECKOUT_ZIP', ''),
        "comingSoonDetection": get_env('ENABLE_COMING_SOON_MONITOR', 'false').lower() == 'true',
        "dryRunMode": get_env('AUTO_CHECKOUT_DRY_RUN', 'true').lower() == 'true',
        "enableWatchlist": get_env('ENABLE_WATCHLIST', 'false').lower() == 'true',
        "enableFrontPageScanner": get_env('ENABLE_FRONT_PAGE_SCANNER', 'false').lower() == 'true',
        "enableReleaseScanner": get_env('ENABLE_RELEASE_SCANNER', 'false').lower() == 'true',
        "watchlistIds": [id.strip() for id in get_env('WATCHLIST_IDS', '').split(',') if id.strip()],
        "notifyVia": "backend",
        "backendApiBase": "http://localhost:8000",
        "dashboardApiKey": DASHBOARD_API_KEY,
        "discordWebhookUrl": get_env('DISCORD_WEBHOOK_URL', ''),
        "emailMode": get_env("EMAIL_MODE", "SMTP"),
        "emailFrom": get_env('EMAIL_FROM', ''),
        "emailTo": [email.strip() for email in get_env('EMAIL_TO', '').split(',') if email.strip()],
        "smtpHost": get_env('EMAIL_SMTP_HOST', ''),
        "smtpPort": int(get_env('EMAIL_SMTP_PORT', '587')),
        "smtpUsername": get_env('EMAIL_USERNAME', ''),
        "smtpPassword": "",  # Never return the actual password
        "sendgridApiKey": "",  # Never return the actual key
        "paymentToken": "",  # Never return tokens
        
        # Payment settings - mask sensitive data
        "firstName": get_env('CHECKOUT_FIRST_NAME', ''),
        "lastName": get_env('CHECKOUT_LAST_NAME', ''),
        "email": get_env('CHECKOUT_EMAIL', ''),
        "phone": get_env('CHECKOUT_PHONE', ''),
        "address": get_env('CHECKOUT_ADDRESS', ''),
        "city": get_env('CHECKOUT_CITY', ''),
        "zipCode": get_env('CHECKOUT_ZIP', ''),
        "cardholderName": get_env('CHECKOUT_CARDHOLDER_NAME', ''),
        "cardNumber": _mask_card(get_env('CHECKOUT_CARD_NUMBER', '')),  # Masked ****1234
        "cvv": "***" if get_env('CHECKOUT_CVV', '') else "",  # Always masked
        "expiry": get_env('CHECKOUT_EXPIRY', ''),
        
        # Legacy fields for backwards compatibility
        "billingAddress": get_env('CHECKOUT_ADDRESS', ''),
        "billingCity": get_env('CHECKOUT_CITY', ''),
        "billingZip": get_env('CHECKOUT_ZIP', ''),
        
        "baseUrl": get_env('BASE_URL', config.BASE_URL),
        "concurrency": 1,
        "retries": 3,
        "backoff": 1.0,
        "logLevel": get_env('LOG_LEVEL', config.LOG_LEVEL)
    }

@app.put("/api/settings")
async def update_settings(settings: SettingsRequest, api_key: str = Depends(verify_api_key)):
    """Update settings (note: requires restart to take effect)."""
    # For now, just return success - full implementation would update config
    logger.info("Settings update requested - restart required for changes to take effect")
    return {"message": "Settings updated - restart monitor to apply changes"}

@app.post("/api/settings/apply")
async def apply_settings(settings: dict, api_key: str = Depends(verify_api_key)):
    """Apply settings by writing to .env file and restarting services."""
    try:
        import os
        
        # Path to the product monitor service .env file  
        # Backend mounts product-monitor-service-main 4 to /app/product-monitor-service
        env_file_path = "/app/product-monitor-service/.env"
        
        # Read current .env file
        env_vars = {}
        if os.path.exists(env_file_path):
            with open(env_file_path, 'r') as f:
                for line in f:
                    line = line.strip()
                    if line and not line.startswith('#') and '=' in line:
                        key, value = line.split('=', 1)
                        env_vars[key.strip()] = value.strip()
        
        # Update with new settings
        setting_mappings = {
            'categoryId': 'CATEGORY_ID',
            'scrapeInterval': 'SCRAPE_INTERVAL_MINUTES',
            'includeKeywords': 'AUTO_CHECKOUT_INCLUDE_KEYWORDS',
            'excludeKeywords': 'AUTO_CHECKOUT_EXCLUDE_KEYWORDS',
            'discordWebhook': 'DISCORD_WEBHOOK_URL',
            'smtpHost': 'EMAIL_SMTP_HOST',
            'smtpPort': 'EMAIL_SMTP_PORT', 
            'smtpUsername': 'EMAIL_USERNAME',
            'smtpPassword': 'EMAIL_PASSWORD',
            'emailFrom': 'EMAIL_FROM',
            'emailRecipients': 'EMAIL_TO',
            'dryRunMode': 'AUTO_CHECKOUT_DRY_RUN',
            'priceCap': 'AUTO_CHECKOUT_MAX_PRICE',
            
            # Payment settings
            'firstName': 'CHECKOUT_FIRST_NAME',
            'lastName': 'CHECKOUT_LAST_NAME',
            'email': 'CHECKOUT_EMAIL',
            'phone': 'CHECKOUT_PHONE',
            'address': 'CHECKOUT_ADDRESS',
            'city': 'CHECKOUT_CITY',
            'zipCode': 'CHECKOUT_ZIP',
            'cardholderName': 'CHECKOUT_CARDHOLDER_NAME',
            'cardNumber': 'CHECKOUT_CARD_NUMBER',
            'cvv': 'CHECKOUT_CVV',
            'expiry': 'CHECKOUT_EXPIRY',
        }
        
        for ui_key, env_key in setting_mappings.items():
            if ui_key in settings:
                value = settings[ui_key]
                
                # Skip if value is masked (already saved)
                if ui_key == 'cardNumber' and value and value.startswith('****'):
                    continue  # Don't overwrite with masked value
                if ui_key == 'cvv' and value == '***':
                    continue  # Don't overwrite with masked value
                
                if isinstance(value, list):
                    value = ','.join(value)
                elif isinstance(value, bool):
                    value = 'true' if value else 'false'
                env_vars[env_key] = str(value)
        
        # Helper function to write .env file
        def write_env_file(file_path: str):
            with open(file_path, 'w') as f:
                f.write("# FWGS Auto-Checkout System Configuration\n")
                f.write("# Updated via Apply Settings button\n\n")
                for key, value in env_vars.items():
                    f.write(f"{key}={value}\n")
        
        # Write to the product monitor service .env file
        # This file is used by both auto-checkout and manual checkout
        # The same file is used by both monitor and fast_checkout services
        if os.path.exists(os.path.dirname(env_file_path)):
            write_env_file(env_file_path)
            logger.info(f"✅ Settings applied to {env_file_path}")
        else:
            logger.error(f"❌ Directory not found: {os.path.dirname(env_file_path)}")
            return {
                "message": "Failed to apply settings - directory not found",
                "restart_required": False
            }
        
        # In Docker, we can't easily restart the container from inside
        # So we'll return instructions for the user
        return {
            "message": "Settings applied successfully! Please run: docker compose up -d --force-recreate monitor",
            "restart_required": True
        }
        
    except Exception as e:
        logger.error(f"Failed to apply settings: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to apply settings: {str(e)}")

@app.get("/api/keywords")
async def get_keywords():
    """Get current keywords."""
    # TODO: implement persistent keyword storage
    return {
        "include": [],
        "exclude": []
    }

@app.post("/api/keywords")
async def add_keyword(keyword: KeywordRequest, api_key: str = Depends(verify_api_key)):
    """Add a keyword."""
    # TODO: implement persistent keyword storage
    return {"message": f"Added {keyword.type} keyword: {keyword.word}"}

@app.delete("/api/keywords/{keyword_id}")
async def delete_keyword(keyword_id: str, api_key: str = Depends(verify_api_key)):
    """Delete a keyword."""
    # TODO: implement persistent keyword storage
    return {"message": f"Deleted keyword: {keyword_id}"}

@app.post("/api/keywords/import")
async def import_keywords(api_key: str = Depends(verify_api_key)):
    """Import keywords from CSV."""
    # TODO: implement CSV import
    return {"message": "Keywords imported"}

@app.get("/api/keywords/export")
async def export_keywords():
    """Export keywords to CSV."""
    # TODO: implement CSV export
    return {"data": "word,type\n"}

@app.post("/api/payment/validate-token")
async def validate_payment_token(token_request: PaymentTokenRequest, api_key: str = Depends(verify_api_key)):
    """Validate and encrypt payment token."""
    if not cipher_suite:
        raise HTTPException(status_code=400, detail="Payment vault not configured")
    
    try:
        # Encrypt the token
        encrypted_token = cipher_suite.encrypt(token_request.token.encode())
        return {
            "valid": True,
            "encrypted": encrypted_token.decode(),
            "message": "Token validated and encrypted"
        }
    except Exception as e:
        logger.error(f"Token validation failed: {e}")
        raise HTTPException(status_code=400, detail="Token validation failed")

@app.get("/api/notify/config-check")
async def config_check():
    """Check which notification secrets are configured."""
    def mask_secret(value: Optional[str]) -> str:
        if not value:
            return "❌ Not set"
        return f"✅ Set (...{value[-4:]})" if len(value) > 4 else "✅ Set"
    
    return {
        "discord": {
            "webhookUrl": mask_secret(config.DISCORD_WEBHOOK_URL),
            "source": "environment"
        },
        "email": {
            "mode": os.getenv("EMAIL_MODE", "SMTP"),
            "smtpHost": mask_secret(config.EMAIL_SMTP_HOST),
            "smtpUsername": mask_secret(config.EMAIL_USERNAME),
            "smtpPassword": mask_secret(config.EMAIL_PASSWORD),
            "emailFrom": mask_secret(config.EMAIL_FROM),
            "sendgridApiKey": mask_secret(os.getenv("SENDGRID_API_KEY")),
            "source": "environment"
        },
        "payment": {
            "vaultKey": mask_secret(PAYMENT_VAULT_KEY),
            "source": "environment"
        }
    }

if __name__ == "__main__":
    import uvicorn
    # Reduce noise by setting log_level to warning and disabling access logs for cleaner output
    uvicorn.run(app, host="0.0.0.0", port=8000, log_level="warning", access_log=False)