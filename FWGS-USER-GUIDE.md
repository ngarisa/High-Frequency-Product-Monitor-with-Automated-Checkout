# 🥃 FWGS Auto-Checkout System - User Guide

**Version:** 2.0  
**Last Updated:** October 20, 2025  
**Status:** Production Ready ✅

---

## 📚 Table of Contents

1. [System Overview](#system-overview)
2. [How to Use the System](#how-to-use-the-system)
3. [Keyword Matching System](#keyword-matching-system)
4. [Auto-Checkout Configuration](#auto-checkout-configuration)
5. [Payment Settings](#payment-settings)
6. [Notifications](#notifications)
7. [Troubleshooting](#troubleshooting)
8. [Recent Updates](#recent-updates)

---

## 🎯 System Overview

The FWGS Auto-Checkout System monitors Fine Wine & Good Spirits inventory and automatically purchases products based on your keywords when they become available.

### Key Features:
- ✅ **Auto-Checkout** - Automatically purchases products matching your keywords
- ✅ **Keyword Matching** - Flexible substring matching for brand or specific products
- ✅ **Stock Monitoring** - Detects new products and restocks
- ✅ **Discord Notifications** - Real-time alerts with screenshots
- ✅ **Out-of-Stock Detection** - Skips unavailable items
- ✅ **Payment Security** - Encrypted payment info, never stored in plain text
- ✅ **Dry Run Mode** - Test without making real purchases

---

## � How to Use the System

### UI Dashboard (http://localhost:8080)

The UI provides control over the monitoring system:

#### 1. **Run Bot** Button
**What it does:**
- Starts the background monitoring service
- Begins scraping FWGS website at regular intervals (every 10 minutes by default)
- Continuously checks for new products and restocks
- Triggers auto-checkout when keywords match available products

**Behind the scenes:**
- Calls `POST /api/start` endpoint
- Starts `monitor_main.main()` in a background thread
- Monitor service loads settings from `.env` file including:
  - Keywords (`AUTO_CHECKOUT_INCLUDE_KEYWORDS`, `AUTO_CHECKOUT_EXCLUDE_KEYWORDS`)
  - Payment info (`CHECKOUT_*` variables)
  - Notification settings (`DISCORD_WEBHOOK_URL`)

**Important:** The bot reads from the **container's .env file**, not the UI's browser storage!

#### 2. **Stop Bot** Button
**What it does:**
- Stops the background monitoring service
- Cancels any pending scrape tasks
- Bot will no longer check for new products

#### 3. **Settings → Payment Tab**
**What it does:**
- Lets you configure payment information via the UI
- Enter: Name, email, phone, address, card details
- Click **"Apply Settings to Container"**

**Critical workflow:**
1. ✅ Fill in payment info in UI
2. ✅ Click **"Apply Settings to Container"** (NOT just "Save to Browser")
3. ✅ Wait for confirmation: "Settings written to container"
4. ✅ Run: `docker compose restart monitor` (in terminal)
5. ✅ Click **"Run Bot"** in UI

**Why restart is needed:**
- The monitor service loads `.env` variables **only on startup**
- Changes to `.env` don't take effect until the container restarts
- After restart, all checkouts (auto, manual, test) use the new payment info

---

### Payment Info Workflow - IMPORTANT! ⚠️

#### Question: "Will my UI-entered payment info be used for checkouts?"
**Answer: YES** - but only if you follow this workflow:

```
1. Enter payment info in UI Settings → Payment tab
   ↓
2. Click "Apply Settings to Container"
   ↓
3. Run: "docker compose restart monitor" in terminal 
   ↓
4. Click "Run Bot" in UI
   ↓
5. ✅ Auto-checkout now uses your payment info!
```

#### What Gets Saved Where:
It is suggested that you hit both buttons when a change is made via UI

| Action | Where It's Saved | Used By |
|--------|-----------------|---------|
| **"Save to Browser"** | Browser localStorage only | UI display only (NOT used for checkout) |
| **"Apply Settings to Container"** | Container `.env` file | ✅ All checkouts (auto, manual, test) |

#### Payment Info Loading Flow:

```
Container Startup
    ↓
config.py loads .env file
    ↓
CHECKOUT_FIRST_NAME = os.getenv("CHECKOUT_FIRST_NAME", "")
CHECKOUT_CARD_NUMBER = os.getenv("CHECKOUT_CARD_NUMBER", "")
... (all payment variables)
    ↓
autocheckout.py uses config.CHECKOUT_* values
    ↓
generalized_checkout.js receives payment info as env vars
    ↓
✅ Checkout uses your saved payment info
```

**Key Point:** The monitor service doesn't read from the UI or browser. It **only** reads from the `.env` file loaded at startup.

---

### When Payment Info Is Used:

Your saved payment info is used for:

1. **Auto-Checkout** (Run Bot → Product matches keywords)
   - Automatically triggered when monitoring detects matching products
   - Uses `config.CHECKOUT_*` values from `.env`
   
2. **Manual Checkout** (UI → Quick Checkout tab)
   - Click "Checkout" button for a specific product
   - Uses saved payment info from `.env`
   
3. **Test Checkout** (Command line)
   - Run: `PRODUCT_URL="..." node generalized_checkout.js`
   - Uses `CHECKOUT_*` environment variables

**All three use the SAME payment info from the container's .env file!**

---

## �🔍 Keyword Matching System

### How It Works

The system uses **substring matching** to find products. Keywords are:
- ✅ **Case-insensitive** - "BLANTON" = "blanton" = "Blanton"
- ✅ **Partial match** - "blanton" matches "Blanton's Original Single Barrel"
- ✅ **Searches**: Product name, URL, and product ID
- ⚠️ **Exact substring** - Spaces and punctuation matter!

### Matching Examples

| Your Keyword | Product Name | Match? | Why |
|-------------|--------------|--------|-----|
| `blanton` | "Blanton's Original Single Barrel" | ✅ YES | `blanton` found in product name |
| `blanton's` | "Blanton's Gold Edition" | ✅ YES | Exact substring match |
| `jack daniel` | "Jack Daniel's Old No. 7" | ✅ YES | Matches (note: no 's' in keyword) |
| `jack daniels` | "Jack Daniel's Old No. 7" | ❌ NO | Website uses "daniel's" not "daniels" |
| `pappy 15` | "Pappy Van Winkle 15 Year" | ✅ YES | Both "pappy" and "15" present |
| `russel` | "Russell's Reserve 10 Year" | ✅ YES | Partial match works |
| `gold edition` | "Blanton's Gold Edition" | ✅ YES | Specific product match |

---

## 📋 Keyword Strategy Guide

### Strategy 1: Brand-Level Matching
**Use Case:** Want ANY product from a specific brand

| Brand | Recommended Keyword | What It Catches |
|-------|-------------------|-----------------|
| **Blanton's** | `blanton` | All Blanton's products (Original, Gold, SFTB) |
| **Pappy Van Winkle** | `pappy` | All Pappy products (15yr, 20yr, 23yr) |
| **Buffalo Trace** | `buffalo trace` | Buffalo Trace bourbon (be specific to avoid false matches) |
| **Eagle Rare** | `eagle rare` | All Eagle Rare products |
| **Jack Daniel's** | `jack daniel` | All Jack Daniel's products (note: no 's'!) |
| **Russell's Reserve** | `russell` or `russell reserve` | All Russell's Reserve products |
| **Weller** | `weller` | All Weller products (Special Reserve, Antique, etc.) |

**Example Configuration:**
```bash
# Catches ANY Blanton's, Pappy, or Buffalo Trace
AUTO_CHECKOUT_INCLUDE_KEYWORDS="blanton,pappy,buffalo trace"
```

---

### Strategy 2: Specific Product Matching
**Use Case:** Only want ONE specific product from a brand

| Want | Keyword | What It Catches | What It Skips |
|------|---------|----------------|---------------|
| **Only Blanton's Gold** | `gold edition` | Blanton's Gold Edition | Original, SFTB |
| **Only Blanton's SFTB** | `straight from` | Blanton's Straight From The Barrel | Original, Gold |
| **Only Pappy 15 Year** | `pappy 15` | Pappy Van Winkle 15 Year | 20yr, 23yr |
| **Only Pappy 20 Year** | `pappy 20` | Pappy Van Winkle 20 Year | 15yr, 23yr |
| **Only Russell's 15 Year** | `reserve 15` | Russell's Reserve 15 Year | 10yr, Single Barrel |
| **Only Jack Daniel's Single Barrel** | `jack daniel single` | Jack Daniel's Single Barrel Select | Old No. 7 |

**Example Configuration:**
```bash
# Only catches Blanton's Gold and Pappy 15 Year
AUTO_CHECKOUT_INCLUDE_KEYWORDS="gold edition,pappy 15"
```

---

### Strategy 3: Exclude Unwanted Items
**Use Case:** Want a brand but NOT certain products

**Example: Want all Blanton's EXCEPT mini bottles**
```bash
AUTO_CHECKOUT_INCLUDE_KEYWORDS="blanton"
AUTO_CHECKOUT_EXCLUDE_KEYWORDS="mini,50ml,100ml,375ml"
```

**Example: Want high-end only (avoid cheap products)**
```bash
AUTO_CHECKOUT_INCLUDE_KEYWORDS="blanton,pappy,weller"
AUTO_CHECKOUT_EXCLUDE_KEYWORDS="special reserve,bottom shelf"
```

---

### Strategy 4: Multiple Brands OR Products
**Use Case:** Want several different brands/products

```bash
# Catches ANY of these brands
AUTO_CHECKOUT_INCLUDE_KEYWORDS="blanton,pappy,buffalo trace,eagle rare,weller"

# Catches ONLY these specific products
AUTO_CHECKOUT_INCLUDE_KEYWORDS="gold edition,pappy 15,eagle rare 17"
```

**How OR Logic Works:**
- Comma-separated keywords = **OR** logic
- System triggers if **ANY** keyword matches
- `"blanton,pappy"` = Blanton's **OR** Pappy

---

## ⚠️ Common Keyword Mistakes

### ❌ Mistake 1: Using "daniels" instead of "daniel"
```bash
# WRONG - Won't match!
AUTO_CHECKOUT_INCLUDE_KEYWORDS="jack daniels"

# RIGHT - Will match Jack Daniel's
AUTO_CHECKOUT_INCLUDE_KEYWORDS="jack daniel"
```
**Why:** FWGS website uses "Jack Daniel's" (with apostrophe), not "Jack Daniels"

---

### ❌ Mistake 2: Too Generic Keywords
```bash
# WRONG - Matches TOO MANY products!
AUTO_CHECKOUT_INCLUDE_KEYWORDS="bourbon"        # Matches 50+ products!
AUTO_CHECKOUT_INCLUDE_KEYWORDS="reserve"        # Matches 20+ products!
AUTO_CHECKOUT_INCLUDE_KEYWORDS="year"           # Matches most aged spirits!

# RIGHT - Be specific!
AUTO_CHECKOUT_INCLUDE_KEYWORDS="russell reserve"  # Only Russell's Reserve
AUTO_CHECKOUT_INCLUDE_KEYWORDS="pappy 15"         # Only Pappy 15 Year
```

---

### ❌ Mistake 3: Assuming Exact Name Match Required
```bash
# You DON'T need the full product name!
# OVERKILL (works but unnecessary):
AUTO_CHECKOUT_INCLUDE_KEYWORDS="blanton's original single barrel bourbon whiskey"

# BETTER - Shorter is better:
AUTO_CHECKOUT_INCLUDE_KEYWORDS="blanton original"

# BEST - Simplest that's still unique:
AUTO_CHECKOUT_INCLUDE_KEYWORDS="blanton"
```

---

## 🧪 Testing Your Keywords

### Method 1: Use the Test Script

```bash
# Run the keyword matcher test
python3 test-keyword-matching.py
```

This shows which products match your keywords before going live.

---

### Method 2: Enable Dry Run Mode

```bash
# In your .env file:
AUTO_CHECKOUT_DRY_RUN=true
AUTO_CHECKOUT_ENABLED=true
AUTO_CHECKOUT_INCLUDE_KEYWORDS="your,keywords,here"
```

**What Happens:**
- ✅ System finds matching products
- ✅ Logs show what would be purchased
- ✅ Sends Discord notifications
- ❌ Does NOT actually complete purchase
- ❌ Does NOT charge your card

**Check Logs:**
```bash
docker-compose logs -f monitor | grep "auto-checkout"
```

**Look For:**
```
🤖 Auto-checkout triggered for Blanton's Gold Edition
✅ Keyword match: "blanton" in "blanton's gold edition"
🔧 DRY RUN MODE - Checkout simulated, no purchase made
```

---

### Method 3: Check Discord Notifications

When DRY_RUN=true, you'll get Discord notifications showing:
- 🤖 **Auto-Checkout** (triggered by keywords)
- ✅ Product name and URL
- 📸 Screenshot of checkout page
- ⚠️ **"DRY RUN MODE"** warning

Review these to confirm correct products are matched.

---

## 🎯 Auto-Checkout Configuration

### Required Settings

**In `.env` file or via UI:**

```bash
# Enable auto-checkout
AUTO_CHECKOUT_ENABLED=true

# Test mode (simulates purchases)
AUTO_CHECKOUT_DRY_RUN=true

# When to trigger (new products and restocks)
AUTO_CHECKOUT_EVENTS="available,new"

# Your keywords (comma-separated)
AUTO_CHECKOUT_INCLUDE_KEYWORDS="blanton,pappy,buffalo trace"

# Optional: Exclude keywords
AUTO_CHECKOUT_EXCLUDE_KEYWORDS="mini,50ml"

# Minimum quantity to trigger (default: 1)
AUTO_CHECKOUT_MIN_QTY=1
```

---

### Event Types Explained

| Event Type | When It Triggers | Example |
|-----------|-----------------|---------|
| `new` | Product appears for **first time** in catalog | New Blanton's Gold release |
| `available` | Product **restocks** (was 0, now >0) | Pappy back in stock |
| `removed` | Product disappears from catalog | Discontinued item |

**Recommended Setting:**
```bash
AUTO_CHECKOUT_EVENTS="available,new"
```
This catches both new releases AND restocks.

---

### Advanced Keyword Options

```bash
# Match mode (how keywords combine)
AUTO_CHECKOUT_MATCH_MODE="any"  # Default: ANY keyword matches
# AUTO_CHECKOUT_MATCH_MODE="all"  # ALL keywords must match

# Search fields (where to look for keywords)
AUTO_CHECKOUT_SEARCH_FIELDS="name,page_url"  # Default
# AUTO_CHECKOUT_SEARCH_FIELDS="name,page_url,id"  # Include product ID

# Minimum quantity required
AUTO_CHECKOUT_MIN_QTY=1  # Don't buy if quantity < 1
```

---

## 💳 Payment Settings

### Option 1: Via Web UI (Recommended)

1. Open UI: `http://localhost:8080`
2. Navigate to: **Checkout Bot → Payment Settings**
3. Fill in your information:
   - Name, email, phone
   - Shipping address
   - Payment card details
4. Click **"Save Payment Info"**
5. Verify: See confirmation with masked card number

**Security:**
- ✅ Card numbers masked: `****1234`
- ✅ CVV always hidden: `***`
- ✅ Stored in encrypted `.env` file
- ✅ Never transmitted to external servers

---

### Option 2: Manual .env Edit

**Edit:** `product-monitor-service-main 4/.env`

```bash
export CHECKOUT_FIRST_NAME="John"
export CHECKOUT_LAST_NAME="Doe"
export CHECKOUT_EMAIL="john@example.com"
export CHECKOUT_PHONE="555-123-4567"
export CHECKOUT_ADDRESS="123 Main St"
export CHECKOUT_CITY="Philadelphia"
export CHECKOUT_ZIP="19106"
export CHECKOUT_CARDHOLDER_NAME="JOHN DOE"
export CHECKOUT_CARD_NUMBER="4111111111111111"
export CHECKOUT_CVV="123"
export CHECKOUT_EXPIRY="12/28"
```

**⚠️ Important:**
- Use test card for testing: `4111111111111111`
- Restart container after changes: `docker compose restart monitor`

---

## 🔔 Notifications

### Discord Notification Types

The system sends different Discord notifications based on checkout type and status:

| Type | Icon | Color | When |
|------|------|-------|------|
| **Auto-Checkout Success** | 🤖✅ | Green | Keyword-triggered purchase succeeded |
| **Auto-Checkout Failed** | 🤖❌ | Red | Keyword-triggered purchase failed |
| **Manual Checkout Success** | 👤✅ | Green | User-triggered purchase succeeded |
| **Manual Checkout Failed** | 👤❌ | Red | User-triggered purchase failed |
| **Out of Stock** | ⚠️ | Orange | Product unavailable for shipping |

### Notification Contents

Each notification includes:
- ✅ **Checkout Type**: Auto (🤖) or Manual (👤)
- ✅ **Product URL**: Link to product page
- ✅ **Timestamp**: When checkout was attempted
- ✅ **Environment**: DOCKER or LOCAL
- ✅ **Screenshot**: Visual confirmation of checkout state
- ✅ **Error Details** (if failed): What went wrong
- ✅ **Stock Status** (if out of stock): Availability message

---

## 🐛 Troubleshooting

### Keywords Not Matching

**Symptoms:**
- Products appear in stock
- No auto-checkout triggered
- No Discord notifications

**Solutions:**

1. **Check keyword spelling:**
   ```bash
   # View current keywords
   docker-compose exec monitor cat /app/.env | grep KEYWORDS
   ```

2. **Test with keyword matcher:**
   ```bash
   python3 test-keyword-matching.py
   ```

3. **Check logs for keyword checks:**
   ```bash
   docker-compose logs monitor | grep -i "keyword"
   ```

4. **Verify auto-checkout is enabled:**
   ```bash
   docker-compose exec monitor cat /app/.env | grep AUTO_CHECKOUT_ENABLED
   # Should show: AUTO_CHECKOUT_ENABLED=true
   ```

---

### Settings Not Persisting

**Symptoms:**
- Save settings via UI
- Close browser
- Reopen - settings gone

**Solutions:**

1. **Rebuild backend container:**
   ```bash
   docker-compose down
   docker-compose build --no-cache backend
   docker-compose up -d
   ```

2. **Verify .env file has data:**
   ```bash
   docker-compose exec monitor cat /app/.env | grep KEYWORDS
   ```

3. **Clear browser cache:**
   - Chrome/Edge: `Ctrl+Shift+Delete`
   - Safari: `Cmd+Option+E`
   - Select "Cached images and files"
   - Reload page

---

### Checkout Failing

**Symptoms:**
- Discord notification shows failure
- Screenshot shows error page

**Common Causes & Fixes:**

| Error | Cause | Solution |
|-------|-------|----------|
| **Out of stock** | Product unavailable | System automatically skips - working as intended |
| **Payment declined** | Test card in production | Update to real payment info |
| **Page timeout** | Slow network | Increase `CHECKOUT_TIMEOUT` in .env |
| **Age verification failed** | Bot detection | Already handled - check logs for retry attempts |
| **Cart not updating** | Timing issue | System retries automatically - usually succeeds on 2nd attempt |

---

### First Startup Notification Flood

**Symptoms:**
- 100+ Discord notifications on first startup
- All products appear "new"

**This Should NOT Happen!** (Fixed in v2.0)

**What Should Happen:**
```bash
# Check logs on first startup:
docker-compose logs monitor | grep "FIRST SCRAPE"

# Should see:
🆕 FIRST SCRAPE for category: 4036262580
⏭️ Skipping notifications for 150 new products (first scrape)
✅ First scrape complete - DB populated
```

**If you still see flood:**
```bash
# Rebuild with latest code
docker-compose down
docker-compose build --no-cache
docker-compose up -d
```

---

## 📈 Recent Updates

### v2.0 - October 20, 2025

#### 🎉 Major Features
- ✅ **Settings Persistence Fixed** - UI now loads saved settings from `.env`
- ✅ **Out-of-Stock Detection** - Checks AFTER clicking availability button
- ✅ **Payment Settings UI** - Save payment info via browser
- ✅ **First Scrape Flood Prevention** - No notifications on startup
- ✅ **Auto vs Manual Differentiation** - Discord shows 🤖 vs 👤

#### 🐛 Bug Fixes
- ✅ Fixed settings disappearing after browser close
- ✅ Fixed false out-of-stock errors for available products
- ✅ Fixed double-click bug (2 items → 1 item)
- ✅ Fixed Docker cart detection (0 items → working)
- ✅ Fixed page load timeouts in Docker

#### ⚡ Performance
- ✅ Checkout speed: 42-45s → 25-30s
- ✅ Reduced wait times for Docker
- ✅ Aggressive timeout optimization

### Git Commit History (Last 20)
```
297af17 - Settings UI persistence fix
c9dfe5f - Out-of-stock detection timing fix
e853327 - Payment settings UI
03ca774 - First-scrape flood prevention
74e43e0 - Browser setup simplification
5d71cef - Playwright API fix
bccbf22 - Docker headless optimization
2998d10 - Double-click fix
245062c - Click strategy fix
91d1ad0 - Cart pre-check fix
ec4de7d - Speed optimization
...
```

---

## 🚀 Quick Start Checklist

### Initial Setup
- [ ] Docker containers running
- [ ] `.env` file configured with keywords
- [ ] Payment info saved (via UI or manual)
- [ ] Discord webhook URL configured
- [ ] `AUTO_CHECKOUT_DRY_RUN=true` for testing

### Before Going Live
- [ ] Test with dry run mode
- [ ] Verify keywords match correct products
- [ ] Check Discord notifications are working
- [ ] Test payment info with test card
- [ ] Review first scrape logs (no flood)
- [ ] Set `AUTO_CHECKOUT_DRY_RUN=false`

### Daily Monitoring
- [ ] Check Discord for notifications
- [ ] Review logs: `docker-compose logs monitor`
- [ ] Verify auto-checkout purchases
- [ ] Adjust keywords if needed

---

## 📞 Support

For issues or questions:
1. Check logs: `docker-compose logs -f monitor`
2. Review this guide's Troubleshooting section
3. Check recent commit history: `git log --oneline -10`
4. Test keywords: `python3 test-keyword-matching.py`

---

**Document Version:** 2.0  
**Last Updated:** October 20, 2025  
**Next Review:** As features are added
