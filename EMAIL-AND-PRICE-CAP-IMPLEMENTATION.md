# 📧💰 Email Notifications & Price Cap Implementation Plan

## 🎯 Requirements Summary

### 1. ✅ Payment Info Persistence (Already Working)
- ✅ Saved payment info works for manual checkout
- ✅ Saved payment info works for auto-checkout
- ✅ Test checkout uses hardcoded test data (security fix)

### 2. 📧 Email Notifications (To Implement)
**Requirements:**
- Send email for EVERY product event (like Discord)
- Skip email flood on first container start
- Use SMTP settings from UI
- Save email settings to container
- Test email button should work

**Current Issues:**
- "Failed to fetch" error when testing email
- Email settings not persisting to .env
- No email notifications for product events

### 3. 💰 Price Cap Feature (To Implement)
**Requirements:**
- Auto-checkout should NOT trigger if price > $800
- Price cap should be configurable in UI
- Price cap should persist to container
- Apply to auto-checkout only (not manual)

---

## 📋 Implementation Checklist

### Phase 1: Fix Email Test Endpoint ✅
**Issue:** CORS or connectivity problem

**Files to modify:**
1. `backend/main.py` - Fix CORS headers for `/api/test-email`
2. Check frontend API call in `SettingsPanel.tsx`

**Expected result:** Test email button works

---

### Phase 2: Add Email Settings Persistence ✅
**Files to modify:**
1. `backend/main.py` - Add `/api/settings/email` endpoint
2. `.env` file structure - Add email settings keys
3. `src/components/monitor/SettingsPanel.tsx` - Wire up save button

**New .env keys:**
```bash
EMAIL_ENABLED=true
EMAIL_MODE=SMTP
EMAIL_SMTP_HOST=smtp.gmail.com
EMAIL_SMTP_PORT=587
EMAIL_SMTP_USERNAME=user@gmail.com
EMAIL_SMTP_PASSWORD=app_password
EMAIL_FROM=user@gmail.com
EMAIL_TO=user@gmail.com
```

---

### Phase 3: Implement Email Notifications for Products ✅
**Files to modify:**
1. `product-monitor-service-main 4/product_monitor_service/emailer.py` - Already exists!
2. `product-monitor-service-main 4/product_monitor_service/main.py` - Enable email calls
3. `product-monitor-service-main 4/product_monitor_service/config.py` - Load email settings

**Logic:**
```python
# In main.py scrape_once():
if new_products and not is_first_scrape:
    # Send Discord notification
    notifier.send_notifications(new_products)
    
    # NEW: Send email notification
    if config.EMAIL_ENABLED:
        for product in new_products:
            emailer.send_product_event(product, "new")

for p in restocked:
    # Send Discord
    notifier.send_product_event(p, "available")
    
    # NEW: Send email
    if config.EMAIL_ENABLED:
        emailer.send_product_event(p, "available")
```

---

### Phase 4: Skip Email Flood on Startup ✅
**Already implemented!**

**File:** `product-monitor-service-main 4/product_monitor_service/main.py`

**Lines 320-325:**
```python
# SKIP notifications on first scrape to avoid flood
if is_first_scrape:
    logger.info("⏭️  Skipping notifications for first scrape...")
    # This applies to BOTH Discord and Email!
else:
    # Send notifications (Discord + Email)
```

**Result:** First scrape populates DB but sends NO notifications (email or Discord)

---

### Phase 5: Implement Price Cap for Auto-Checkout ✅
**Files to modify:**
1. `product-monitor-service-main 4/product_monitor_service/autocheckout.py`
2. `product-monitor-service-main 4/product_monitor_service/config.py`
3. `backend/main.py` - Add price cap to settings API

**Logic:**
```python
# In autocheckout.py _should_attempt_auto():
def _should_attempt_auto(product: Product, event_type: str) -> bool:
    if not config.AUTO_CHECKOUT_ENABLED:
        return False
    if event_type not in config.AUTO_CHECKOUT_EVENTS:
        return False
    if product.quantity < config.AUTO_CHECKOUT_MIN_QTY:
        return False
    if product.price <= 0:
        return False
    
    # NEW: Price cap check
    if config.AUTO_CHECKOUT_MAX_PRICE > 0 and product.price > config.AUTO_CHECKOUT_MAX_PRICE:
        logger.info("⛔ Product %s price $%.2f exceeds cap $%.2f - skipping auto-checkout", 
                   product.name, product.price, config.AUTO_CHECKOUT_MAX_PRICE)
        return False
    
    # Keyword check
    if not _matches_keywords(product):
        return False
    
    return True
```

**New config.py:**
```python
AUTO_CHECKOUT_MAX_PRICE = float(os.getenv("AUTO_CHECKOUT_MAX_PRICE", "0"))  # 0 = no limit
```

---

## 🔧 Detailed Implementation

### File 1: `backend/main.py` - Email Settings API

**Add new endpoints:**

```python
# Email settings model
class EmailSettings(BaseModel):
    enabled: bool = False
    mode: str = "SMTP"  # or "SENDGRID"
    smtp_host: str = "smtp.gmail.com"
    smtp_port: int = 587
    smtp_username: str = ""
    smtp_password: str = ""
    from_email: str = ""
    to_emails: str = ""  # Comma-separated

# GET email settings
@app.get("/api/settings/email")
async def get_email_settings():
    """Get current email settings from .env."""
    env_file_path = "/app/product-monitor-service/.env"
    env_vars = {}
    
    if os.path.exists(env_file_path):
        with open(env_file_path, 'r') as f:
            for line in f:
                if '=' in line and not line.startswith('#'):
                    key, value = line.strip().split('=', 1)
                    env_vars[key.strip()] = value.strip().strip('"').strip("'")
    
    return {
        "enabled": env_vars.get("EMAIL_ENABLED", "false").lower() == "true",
        "mode": env_vars.get("EMAIL_MODE", "SMTP"),
        "smtp_host": env_vars.get("EMAIL_SMTP_HOST", "smtp.gmail.com"),
        "smtp_port": int(env_vars.get("EMAIL_SMTP_PORT", "587")),
        "smtp_username": env_vars.get("EMAIL_USERNAME", ""),
        "smtp_password": "***" if env_vars.get("EMAIL_PASSWORD") else "",  # Masked
        "from_email": env_vars.get("EMAIL_FROM", ""),
        "to_emails": env_vars.get("EMAIL_TO", "")
    }

# POST email settings
@app.post("/api/settings/email")
async def save_email_settings(settings: EmailSettings, api_key: str = Depends(verify_api_key)):
    """Save email settings to .env file."""
    env_file_path = "/app/product-monitor-service/.env"
    
    # Read existing .env
    env_vars = {}
    if os.path.exists(env_file_path):
        with open(env_file_path, 'r') as f:
            for line in f:
                if '=' in line and not line.startswith('#'):
                    key, value = line.strip().split('=', 1)
                    env_vars[key.strip()] = value.strip()
    
    # Update email settings
    env_vars["EMAIL_ENABLED"] = str(settings.enabled).lower()
    env_vars["EMAIL_MODE"] = settings.mode
    env_vars["EMAIL_SMTP_HOST"] = settings.smtp_host
    env_vars["EMAIL_SMTP_PORT"] = str(settings.smtp_port)
    env_vars["EMAIL_USERNAME"] = settings.smtp_username
    if settings.smtp_password and settings.smtp_password != "***":
        env_vars["EMAIL_PASSWORD"] = settings.smtp_password
    env_vars["EMAIL_FROM"] = settings.from_email
    env_vars["EMAIL_TO"] = settings.to_emails
    
    # Write back to .env
    with open(env_file_path, 'w') as f:
        for key, value in env_vars.items():
            f.write(f"{key}={value}\n")
    
    return {
        "success": True,
        "message": "Email settings saved. Please run: docker compose up -d --force-recreate monitor"
    }
```

---

### File 2: `product-monitor-service-main 4/product_monitor_service/autocheckout.py` - Price Cap

**Add price cap check:**

```python
# Line ~110 in _should_attempt_auto()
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
    
    # NEW: Check price cap (if configured)
    if hasattr(config, 'AUTO_CHECKOUT_MAX_PRICE') and config.AUTO_CHECKOUT_MAX_PRICE > 0:
        if product.price is not None and float(product.price) > float(config.AUTO_CHECKOUT_MAX_PRICE):
            log.info("⛔ Product %s ($%.2f) exceeds price cap ($%.2f) - skipping auto-checkout", 
                    product.name, product.price, config.AUTO_CHECKOUT_MAX_PRICE)
            return False
    
    # KEY CHANGE: Only auto-checkout if keywords match
    if not _matches_keywords(product):
        return False
    return True
```

---

### File 3: `product-monitor-service-main 4/product_monitor_service/config.py` - Add Price Cap Config

```python
# Add after line 232 (after AUTO_CHECKOUT_DRY_RUN)

# Maximum price for auto-checkout (0 = no limit)
AUTO_CHECKOUT_MAX_PRICE = float(os.getenv("AUTO_CHECKOUT_MAX_PRICE", "0"))
```

---

### File 4: `product-monitor-service-main 4/product_monitor_service/main.py` - Enable Email Notifications

**Find existing email calls and make sure they're enabled:**

```python
# Around line 333-336 (in scrape_once, new products)
if new_products:
    for product in new_products:
        try:
            token = sign_checkout_token(product.page_url, ttl_seconds=600)
            checkout_link = f"{PUBLIC_BASE_URL}/api/checkout/activate?token={token}"
            
            # Send email notification
            if config.EMAIL_ENABLED:  # ← Make sure this check exists
                emailer.send_new_product_email(product, checkout_link)
        except Exception as e:
            logging.getLogger(__name__).warning("email failed for %s: %s", product.name, e)

# Around line 352-354 (in scrape_once, restocked)
for p in restocked:
    notifier.send_product_event(p, event_type="available")
    
    # Send email notification
    if config.EMAIL_ENABLED:  # ← Make sure this check exists
        emailer.send_product_event(p, event_type="available")
```

---

## 🧪 Testing Checklist

### Email Test:
1. ✅ Fill in email settings in UI
2. ✅ Click "Test Email"
3. ✅ Should receive test email
4. ✅ Click "Save to Container"
5. ✅ Run: `docker compose up -d --force-recreate monitor`
6. ✅ Check logs: `docker compose logs monitor | grep -i email`

### Price Cap Test:
1. ✅ Set price cap to $800 in UI
2. ✅ Save to container
3. ✅ Restart monitor
4. ✅ When product >$800 detected, check logs for:
   ```
   ⛔ Product Expensive Whiskey ($950.00) exceeds price cap ($800.00) - skipping auto-checkout
   ```
5. ✅ Product <$800 should still trigger auto-checkout

### Email Notifications Test:
1. ✅ Wait for product detection
2. ✅ Check email inbox for notification
3. ✅ Should NOT flood on first startup
4. ✅ Should send email for EVERY subsequent restock/new product

---

## 📝 .env File Example

```bash
# Email Settings
EMAIL_ENABLED=true
EMAIL_MODE=SMTP
EMAIL_SMTP_HOST=smtp.gmail.com
EMAIL_SMTP_PORT=587
EMAIL_USERNAME=lambjames0203@gmail.com
EMAIL_PASSWORD=your_app_password_here
EMAIL_FROM=lambjames0203@gmail.com
EMAIL_TO=lambjames0203@gmail.com
EMAIL_SUBJECT_PREFIX=[FWGS]

# Auto-Checkout Settings
AUTO_CHECKOUT_ENABLED=true
AUTO_CHECKOUT_DRY_RUN=false
AUTO_CHECKOUT_MAX_PRICE=800.00
AUTO_CHECKOUT_INCLUDE_KEYWORDS=weller,blantons,pappy,eagle rare
```

---

## 🚀 Deployment Steps

1. Implement code changes (all files listed above)
2. Commit and push to GitHub
3. On client machine:
   ```bash
   git pull origin main
   docker compose down
   docker compose build --no-cache
   docker compose up -d --force-recreate
   ```
4. Test email settings in UI
5. Test price cap with sample product
6. Monitor logs for email sends

---

## ⚠️ Important Notes

### Gmail SMTP Setup:
- Use "App Password" not regular password
- Enable 2FA on Gmail account first
- Generate App Password: Google Account → Security → 2-Step Verification → App Passwords
- Use the 16-character app password in EMAIL_PASSWORD

### Price Cap:
- Only affects AUTO-checkout
- Manual checkout links will still work
- Set to 0 to disable price cap
- Logged when product exceeds cap

### Email Flood Prevention:
- First scrape (container start) = NO emails sent
- Subsequent scrapes = emails sent normally
- Same logic as Discord notifications

---

## ✅ Success Criteria

1. ✅ Email test button works in UI
2. ✅ Email settings persist to container
3. ✅ Emails sent for product events (new/restock)
4. ✅ No email flood on startup
5. ✅ Price cap prevents auto-checkout >$800
6. ✅ Price cap configurable and persistent
7. ✅ Payment info works for auto/manual checkout
8. ✅ Test checkout still uses safe test data

**Everything should work end-to-end after implementation! 🎉**

