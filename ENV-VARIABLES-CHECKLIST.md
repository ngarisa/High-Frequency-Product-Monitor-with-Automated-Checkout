# 🔧 .ENV Variables Checklist - All New Features

## 📍 Which `.env` File?
**Edit this file:** `product-monitor-service-main 4/.env`

This is the ONLY `.env` file that matters for the monitor service!

---

## ✅ Required Variables for New Features

### 1️⃣ **Coming Soon Monitor** (NEW)
```bash
ENABLE_COMING_SOON_MONITOR=true
```
- ✅ **You already added this!**
- Enables monitoring of "Coming Soon" items
- Sends Discord notifications with "Coming Soon: Product Name"
- First run will flood Discord with all existing items (intentional)

---

### 2️⃣ **Enhanced Release Scanner** (ALREADY ENABLED)
```bash
ENABLE_RELEASE_SCANNER=true
```
- ✅ **Should already be in your .env**
- Now detects live "n/a" status releases
- Triggers auto-checkout if keywords match

---

### 3️⃣ **Email Notifications** (NEW - Optional but Recommended)
```bash
# Enable email notifications
EMAIL_ENABLED=true

# SMTP Server Settings
EMAIL_SMTP_HOST=smtp.gmail.com
EMAIL_SMTP_PORT=587
EMAIL_USE_TLS=true

# Credentials (App Password for Gmail)
EMAIL_USERNAME=your-email@gmail.com
EMAIL_PASSWORD=your-app-password-here

# Email addresses
EMAIL_FROM=FWGS Monitor <your-email@gmail.com>
EMAIL_TO=recipient@example.com

# Optional prefix for email subjects
EMAIL_SUBJECT_PREFIX=[FWGS]
```

**If you're NOT using email yet:**
```bash
EMAIL_ENABLED=false
```

---

### 4️⃣ **Price Cap for Auto-Checkout** (NEW)
```bash
AUTO_CHECKOUT_MAX_PRICE=800
```
- ✅ **Configurable via UI in Keywords tab**
- Prevents auto-checkout for items over $800
- Set to `0` for no limit
- Can be updated via UI and saved to container

---

### 5️⃣ **Auto-Checkout Settings** (Already Configured)
```bash
AUTO_CHECKOUT_ENABLED=true
AUTO_CHECKOUT_DRY_RUN=false
AUTO_CHECKOUT_EVENTS=new,available

# Keywords (managed via UI)
AUTO_CHECKOUT_INCLUDE_KEYWORDS=canadian,pappy,blanton
AUTO_CHECKOUT_EXCLUDE_KEYWORDS=gift set,miniature
```

---

## 🎯 **QUICK CHECKLIST - What You Need to Add**

### **Minimum Required (Already Done):**
- ✅ `ENABLE_COMING_SOON_MONITOR=true` ← **You added this!**

### **Recommended (If Using Email):**
- ⬜ `EMAIL_ENABLED=true`
- ⬜ `EMAIL_SMTP_HOST=smtp.gmail.com`
- ⬜ `EMAIL_SMTP_PORT=587`
- ⬜ `EMAIL_USE_TLS=true`
- ⬜ `EMAIL_USERNAME=your-email@gmail.com`
- ⬜ `EMAIL_PASSWORD=your-app-password`
- ⬜ `EMAIL_FROM=FWGS Monitor <your-email@gmail.com>`
- ⬜ `EMAIL_TO=recipient@example.com`

### **Optional (Managed via UI):**
- ⬜ `AUTO_CHECKOUT_MAX_PRICE=800` ← **Can be set in UI**

---

## 📝 **Sample Complete .env File**

```bash
# ===== COMING SOON MONITOR =====
ENABLE_COMING_SOON_MONITOR=true

# ===== RELEASE SCANNER =====
ENABLE_RELEASE_SCANNER=true
RELEASE_PAGE_URL=https://www.finewineandgoodspirits.com/new-whiskey-releases/151

# ===== EMAIL NOTIFICATIONS =====
EMAIL_ENABLED=true
EMAIL_SMTP_HOST=smtp.gmail.com
EMAIL_SMTP_PORT=587
EMAIL_USE_TLS=true
EMAIL_USERNAME=your-email@gmail.com
EMAIL_PASSWORD=your-gmail-app-password
EMAIL_FROM=FWGS Monitor <your-email@gmail.com>
EMAIL_TO=client-email@example.com
EMAIL_SUBJECT_PREFIX=[FWGS]

# ===== AUTO-CHECKOUT =====
AUTO_CHECKOUT_ENABLED=true
AUTO_CHECKOUT_DRY_RUN=false
AUTO_CHECKOUT_EVENTS=new,available
AUTO_CHECKOUT_MAX_PRICE=800

# Keywords (managed via UI - or set here)
AUTO_CHECKOUT_INCLUDE_KEYWORDS=canadian,pappy,blanton,weller
AUTO_CHECKOUT_EXCLUDE_KEYWORDS=gift set,miniature

# ===== PAYMENT INFO (set via UI) =====
CHECKOUT_FIRST_NAME=John
CHECKOUT_LAST_NAME=Doe
# ... (rest of payment fields)

# ===== DISCORD =====
DISCORD_WEBHOOK_URL=https://discord.com/api/webhooks/...
```

---

## 🚀 **After Editing .env**

**DON'T** use `docker compose restart monitor` ❌

**DO** use this command: ✅
```bash
docker compose up -d --force-recreate monitor
```

This ensures the `.env` file is re-read!

---

## 🎯 **What You Need to Do NOW**

Since you already added `ENABLE_COMING_SOON_MONITOR=true`:

**Option 1: Enable Email (Recommended)**
1. Add all `EMAIL_*` variables to `.env`
2. Use Gmail App Password (not regular password)
3. Test via UI "Notifications" tab → "Test Email"

**Option 2: Skip Email (Discord Only)**
1. Add `EMAIL_ENABLED=false` to `.env`
2. You're already done! 🎉

**Then:**
```bash
# Nuclear rebuild on client machine
docker compose down
docker rmi $(docker images -q)
docker compose up --build --force-recreate -d
```

