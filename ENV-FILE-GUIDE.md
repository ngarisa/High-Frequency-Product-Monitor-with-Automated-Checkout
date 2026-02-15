# 📝 .env File Guide - Where to Put Settings

## **There Are TWO .env Files:**

### **1. Main Project .env** (Don't use this one)
```
/Users/alanwu/Desktop/e6a9928a-c7b9-498d-b946-f48ba65d5711/.env
```
**❌ Don't edit this one** - It's for the frontend/backend, not the monitor

---

### **2. Monitor Service .env** (✅ USE THIS ONE!)
```
/Users/alanwu/Desktop/e6a9928a-c7b9-498d-b946-f48ba65d5711/product-monitor-service-main 4/.env
```
**✅ This is the one you need to edit!**

---

## **Settings to Add**

Open: `product-monitor-service-main 4/.env`

Add these lines:

```bash
# === SCANNER SETTINGS ===
ENABLE_RELEASE_SCANNER=true
ENABLE_COMING_SOON_MONITOR=true

# === PRICE CAP ===
AUTO_CHECKOUT_MAX_PRICE=800.00

# === EMAIL SETTINGS ===
EMAIL_ENABLED=true
EMAIL_MODE=SMTP
EMAIL_SMTP_HOST=smtp.gmail.com
EMAIL_SMTP_PORT=587
EMAIL_USERNAME=lambjames0203@gmail.com
EMAIL_PASSWORD=your_16_char_app_password_here
EMAIL_FROM=lambjames0203@gmail.com
EMAIL_TO=lambjames0203@gmail.com
```

---

## **After Editing**

**Restart the monitor container:**
```bash
docker compose up -d --force-recreate monitor
```

**Check if settings loaded:**
```bash
docker compose logs monitor | head -30
```

**Should see:**
```
INFO  Starting product monitor...
INFO  Price cap configured: $800.00
INFO  Email notifications: enabled
INFO  Release scanner enabled
INFO  Coming Soon monitor enabled
```

---

## **Quick Reference Table**

| Setting | File | Default | Purpose |
|---------|------|---------|---------|
| `ENABLE_RELEASE_SCANNER` | monitor .env | false | Scan release page for announcements |
| `ENABLE_COMING_SOON_MONITOR` | monitor .env | false | Scan for coming soon items |
| `AUTO_CHECKOUT_MAX_PRICE` | monitor .env | 0 | Price cap for auto-checkout |
| `EMAIL_ENABLED` | monitor .env | false | Enable email notifications |
| `AUTO_CHECKOUT_INCLUDE_KEYWORDS` | monitor .env | "" | Keywords for auto-checkout |

---

## **The File Path on Client's Windows Machine**

When you deploy to client's machine, the path will be:
```
C:\path\to\repo\product-monitor-service-main 4\.env
```

Or navigate in Windows Explorer:
```
repo folder → product-monitor-service-main 4 → .env
```

**✅ Always edit the .env inside `product-monitor-service-main 4/` folder!**

