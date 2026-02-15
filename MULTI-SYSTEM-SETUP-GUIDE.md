# Multi-System Setup Guide

## Running the Bot on Multiple Systems (Different Users)

**Use Case:** Client wants to run the bot on his system AND his dad's system, each with different payment info and Discord notifications.

---

## Overview

### ✅ What's Shared Between Systems:
- **Keywords** - Both systems monitor the same products
- **GitHub repository** - Both pull from the same codebase
- **Monitoring logic** - Same scraping and detection

### 🔀 What's Different Per System:
- **Payment information** - Different credit cards, billing addresses
- **Email addresses** - Different notification emails
- **Discord webhooks** - **Separate channels recommended** (see why below)
- **Databases** - Each system has its own local SQLite database
- **Cloudflare tunnels** - Each system would need its own tunnel (optional)

---

## Why Use Separate Discord Webhooks?

### ✅ Recommended: Separate Discord Channels

**Benefits:**
- Clear separation: "Dad's purchases" vs "My purchases"
- No confusion about who got what item
- Independent notification settings per person
- Easier to track success/failures per user

**Setup:**
```
Client's System → #fwgs-client channel
Dad's System    → #fwgs-dad channel
```

### ❌ Not Recommended: Same Discord Channel

**Problems:**
- Mixed notifications: "Which checkout was mine?"
- Confusing success/failure messages
- Hard to track who's purchasing what

---

## Step-by-Step Setup for Dad's System

### Prerequisites

Dad's computer needs:
- Windows 10/11
- Internet connection
- Admin access

### Part 1: Create Separate Discord Webhook (Recommended)

**Option A: Separate Channel (Recommended)**

1. **Create new Discord channel:**
   - Open Discord server
   - Right-click → Create Channel
   - Name: `fwgs-dad` (or any name)
   - Set permissions (private if needed)

2. **Get webhook URL:**
   - Click channel settings (gear icon)
   - Integrations → Webhooks
   - New Webhook
   - Name it: "FWGS Dad Bot"
   - Copy Webhook URL
   - Save it for later

**Option B: Same Channel (Not Recommended)**

If you want both notifications in the same channel:
- Use the same `DISCORD_WEBHOOK_URL` from client's setup
- ⚠️ Warning: All notifications will be mixed together

---

### Part 2: Install Git and Docker on Dad's System

Follow the standard installation:

1. **Install Git:**
   - Download: https://gitforwindows.org/
   - Run installer with defaults

2. **Install Docker Desktop:**
   - Download: https://docs.docker.com/desktop/setup/install/windows-install/
   - Run installer
   - Restart computer if prompted
   - Open Docker Desktop and let it start

3. **Verify installations:**
   ```bash
   git --version
   docker --version
   ```

---

### Part 3: Clone Repository on Dad's System

1. **Create folder:**
   ```bash
   mkdir C:\Users\[DAD_USERNAME]\Desktop\FWGS
   cd C:\Users\[DAD_USERNAME]\Desktop\FWGS
   ```

2. **Clone repository:**
   ```bash
   git clone https://github.com/ngarisa/e6a9928a-c7b9-498d-b946-f48ba65d5711.git
   cd e6a9928a-c7b9-498d-b946-f48ba65d5711
   ```

---

### Part 4: Configure .env Files for Dad's System

There are **TWO** `.env` files that need to be configured differently:

#### File 1: Root `.env` File

**Location:** `C:\Users\[DAD_USERNAME]\Desktop\FWGS\e6a9928a-c7b9-498d-b946-f48ba65d5711\.env`

**What to change:**

```bash
# ==========================================
# DAD'S PAYMENT INFORMATION (CHANGE THESE!)
# ==========================================

# Dad's personal info
CHECKOUT_FIRST_NAME=Dad_FirstName
CHECKOUT_LAST_NAME=Dad_LastName
CHECKOUT_EMAIL=dad@email.com
CHECKOUT_PHONE=5551234567

# Dad's shipping address
CHECKOUT_ADDRESS=Dad's Street Address
CHECKOUT_CITY=Dad's City
CHECKOUT_ZIP=Dad's ZIP

# Dad's payment info
CHECKOUT_CARDHOLDER_NAME=Name on Dad's Card
CHECKOUT_CARD_NUMBER=Dad's Card Number
CHECKOUT_CVV=Dad's CVV
CHECKOUT_EXPIRY=MM/YY

# ==========================================
# KEEP THESE THE SAME AS CLIENT'S SYSTEM
# ==========================================

# Keywords (shared - monitoring same products)
AUTO_CHECKOUT_KEYWORDS=blanton,pappy,weller,eagle rare
AUTO_CHECKOUT_EXCLUDE=gift set,collection

# Scraping settings (same)
SCRAPE_INTERVAL_MINUTES=5
BASE_URL=https://www.finewineandgoodspirits.com

# Auto-checkout settings (same)
AUTO_CHECKOUT_ENABLED=true
AUTO_CHECKOUT_MIN_QTY=1
AUTO_CHECKOUT_MAX_RETRIES=3
AUTO_CHECKOUT_RETRY_DELAY_SECONDS=5
AUTO_CHECKOUT_MAX_PRICE=500
AUTO_CHECKOUT_DRY_RUN=false
```

#### File 2: Monitor Service `.env` File

**Location:** `C:\Users\[DAD_USERNAME]\Desktop\FWGS\e6a9928a-c7b9-498d-b946-f48ba65d5711\product-monitor-service-main 4\.env`

**What to change:**

```bash
# ==========================================
# DAD'S DISCORD WEBHOOK (CHANGE THIS!)
# ==========================================

DISCORD_WEBHOOK_URL=https://discord.com/api/webhooks/[DAD_WEBHOOK_ID]/[DAD_WEBHOOK_TOKEN]

# ==========================================
# DAD'S EMAIL NOTIFICATIONS (OPTIONAL)
# ==========================================

# If dad wants email notifications
NOTIFICATION_EMAIL=dad@email.com
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=dad@gmail.com
SMTP_PASSWORD=dad_app_password

# ==========================================
# DAD'S CLOUDFLARE TUNNEL (OPTIONAL)
# ==========================================

# If setting up remote checkout for dad
FAST_CHECKOUT_BASE=https://dad-fwgs-checkout.trycloudflare.com

# ==========================================
# KEEP THESE THE SAME AS CLIENT'S SYSTEM
# ==========================================

# Keywords (shared)
AUTO_CHECKOUT_KEYWORDS=blanton,pappy,weller,eagle rare
AUTO_CHECKOUT_EXCLUDE=gift set,collection

# Settings (same)
BASE_URL=https://www.finewineandgoodspirits.com
SCRAPE_INTERVAL_MINUTES=5
AUTO_CHECKOUT_ENABLED=true
AUTO_CHECKOUT_MIN_QTY=1
AUTO_CHECKOUT_MAX_RETRIES=3
AUTO_CHECKOUT_RETRY_DELAY_SECONDS=5
AUTO_CHECKOUT_MAX_PRICE=500
AUTO_CHECKOUT_DRY_RUN=false
DISCORD_ATTACH_IMAGES=true
```

---

### Part 5: Quick Config Summary

**Things That MUST Be Different:**

| Setting | Location | Why |
|---------|----------|-----|
| `CHECKOUT_FIRST_NAME` | Root `.env` | Dad's name |
| `CHECKOUT_LAST_NAME` | Root `.env` | Dad's name |
| `CHECKOUT_EMAIL` | Root `.env` | Dad's email |
| `CHECKOUT_PHONE` | Root `.env` | Dad's phone |
| `CHECKOUT_ADDRESS` | Root `.env` | Dad's address |
| `CHECKOUT_CITY` | Root `.env` | Dad's city |
| `CHECKOUT_ZIP` | Root `.env` | Dad's ZIP |
| `CHECKOUT_CARDHOLDER_NAME` | Root `.env` | Name on dad's card |
| `CHECKOUT_CARD_NUMBER` | Root `.env` | Dad's card number |
| `CHECKOUT_CVV` | Root `.env` | Dad's CVV |
| `CHECKOUT_EXPIRY` | Root `.env` | Dad's card expiry |
| `DISCORD_WEBHOOK_URL` | Monitor `.env` | Dad's Discord channel |
| `NOTIFICATION_EMAIL` | Monitor `.env` | Dad's email (optional) |
| `FAST_CHECKOUT_BASE` | Monitor `.env` | Dad's tunnel (optional) |

**Things That Should Be THE SAME:**

| Setting | Why |
|---------|-----|
| `AUTO_CHECKOUT_KEYWORDS` | Both monitoring same products |
| `AUTO_CHECKOUT_EXCLUDE` | Same exclusions |
| `SCRAPE_INTERVAL_MINUTES` | Same monitoring frequency |
| `BASE_URL` | Same website |
| `AUTO_CHECKOUT_ENABLED` | Same behavior |
| `AUTO_CHECKOUT_MIN_QTY` | Same logic |
| `AUTO_CHECKOUT_MAX_RETRIES` | Same retry behavior |
| `AUTO_CHECKOUT_MAX_PRICE` | Same price cap |

---

### Part 6: Start Dad's Bot

1. **Navigate to directory:**
   ```bash
   cd C:\Users\[DAD_USERNAME]\Desktop\FWGS\e6a9928a-c7b9-498d-b946-f48ba65d5711
   ```

2. **Start the containers:**
   ```bash
   docker compose up -d --build
   ```

3. **Wait 2-3 minutes** for build to complete

4. **Verify containers are running:**
   ```bash
   docker compose ps
   ```

   You should see:
   ```
   NAME                 STATUS
   backend              Up
   monitor              Up
   ui                   Up
   ```

5. **Check logs:**
   ```bash
   docker compose logs --tail=50 monitor
   ```

   Look for:
   - ✅ Keywords loaded
   - ✅ Monitoring started
   - ✅ Discord webhook configured

---

### Part 7: Test Dad's Setup

#### Test 1: Test Notification

1. **Access UI:**
   - Open browser: `http://localhost:8080`

2. **Click "Test Notification"**

3. **Check Discord:**
   - Should appear in **dad's Discord channel**
   - Verify it's NOT in client's channel

#### Test 2: Test Checkout

1. **In UI, click "Test Checkout"**

2. **Check Discord notification:**
   - Should show dad's name and address in screenshot
   - Should appear in dad's channel

3. **Verify payment info:**
   - Screenshot should show dad's cardholder name
   - Address should be dad's address

---

## Managing Both Systems

### Keeping Keywords in Sync

Both systems pull from the same GitHub repo, so keyword updates are easy:

**On either system:**

1. **Update keywords in UI:**
   - Go to Settings → Monitor tab
   - Edit keywords
   - Save

2. **Commit changes:**
   ```bash
   git add .
   git commit -m "Update keywords"
   git push origin main
   ```

3. **Pull on other system:**
   ```bash
   git pull origin main
   docker compose up -d --force-recreate monitor
   ```

### Separate Notifications Example

**Client's system finds Blanton's:**
```
📬 #fwgs-client channel:
"🥃 Back in Stock: Blanton's Original
🤖 Auto-checkout enabled (keyword match)
⚡ INSTANT CHECKOUT
[Client's checkout link]"
```

**Dad's system finds same Blanton's:**
```
📬 #fwgs-dad channel:
"🥃 Back in Stock: Blanton's Original
🤖 Auto-checkout enabled (keyword match)
⚡ INSTANT CHECKOUT
[Dad's checkout link]"
```

**Result:** Both systems independently attempt to purchase. Whoever's checkout completes first gets the item!

---

## Important Notes

### Database Independence

✅ **Each system has its own database** - No conflicts!
- Client's system: Own `seen_products` tracking
- Dad's system: Own `seen_products` tracking
- **They don't share data** - both will try to checkout the same items

### Cooldown Independence

✅ **Each system has independent cooldowns**
- If client's system fails and enters cooldown
- Dad's system can still attempt checkout
- No shared cooldown state

### Both Systems Will Compete

⚠️ **Important:** If both systems are running:
- Both will detect the same products
- Both will attempt auto-checkout
- Whoever checks out first gets the item
- The other will get "out of stock" error

This is **intentional** - doubles your chances of getting rare items!

---

## Cloudflare Tunnel Setup (Optional)

If you want dad to have remote instant checkout access:

### Option 1: Separate Tunnel (Recommended)

Follow the same Cloudflare setup guide, but:
- Create a new tunnel named "FWGS-Dad"
- Use a different subdomain: `dad-fwgs-checkout.trycloudflare.com`
- Set `FAST_CHECKOUT_BASE=https://dad-fwgs-checkout.trycloudflare.com`

### Option 2: Share Tunnel (Not Recommended)

- Use the same Cloudflare tunnel URL for both
- ⚠️ Problem: Instant checkout would only work when client's system is online
- Dad's instant checkout wouldn't work if client's computer is off

---

## Troubleshooting

### Issue: Both systems getting same notifications

**Cause:** Using the same Discord webhook URL

**Fix:** 
- Create separate webhooks for each system
- Update `DISCORD_WEBHOOK_URL` in monitor `.env` files

### Issue: Dad's checkout using client's payment info

**Cause:** `.env` files weren't updated properly

**Fix:**
1. Stop containers: `docker compose down`
2. Edit both `.env` files with dad's info
3. Rebuild: `docker compose up -d --build`

### Issue: Keywords out of sync

**Cause:** One system didn't pull latest changes

**Fix:**
```bash
git pull origin main
docker compose up -d --force-recreate monitor
```

---

## Quick Setup Checklist for Dad's System

- [ ] Install Git
- [ ] Install Docker Desktop
- [ ] Clone repository
- [ ] Create dad's Discord webhook
- [ ] Edit root `.env` with dad's payment info
- [ ] Edit monitor `.env` with dad's Discord webhook
- [ ] Start containers: `docker compose up -d --build`
- [ ] Test notification → check dad's Discord channel
- [ ] Test checkout → verify dad's payment info in screenshot
- [ ] (Optional) Set up dad's Cloudflare tunnel for remote checkout

---

## Cost Considerations

**Running on 2 systems:**
- ✅ No additional cost - uses same free services
- ✅ No shared resources - each system independent
- ✅ Cloudflare tunnels - free for both systems

**Double the chances:**
- If item has 2 in stock, you might get both!
- If item has 1 in stock, whoever's system is faster gets it

---

## Summary

**Client's System:**
- Uses client's payment info
- Sends to #fwgs-client Discord channel
- Own database and cooldowns
- Own Cloudflare tunnel (optional)

**Dad's System:**
- Uses dad's payment info
- Sends to #fwgs-dad Discord channel
- Own database and cooldowns
- Own Cloudflare tunnel (optional)

**Both systems:**
- Monitor same products (shared keywords)
- Independently attempt checkout
- No conflicts or interference
- Double the chances of success!

---

## Need Help?

Common issues:
1. **Wrong payment info showing:** Check both `.env` files are updated
2. **Notifications in wrong channel:** Check `DISCORD_WEBHOOK_URL` is different
3. **Keywords not matching:** Make sure both systems pulled latest changes
4. **Containers not starting:** Check Docker Desktop is running

For more help, check the logs:
```bash
docker compose logs --tail=100 monitor
```

