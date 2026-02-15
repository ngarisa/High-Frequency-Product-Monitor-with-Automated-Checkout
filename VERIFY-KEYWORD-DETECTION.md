# 🔍 Keyword Detection Verification Guide

## ⚠️ **Why No Matches After 2 Days?**

Your client's keyword list contains **HIGHLY ALLOCATED** bottles that are extremely rare:

- Pappy Van Winkle (all variants)
- Blanton's (all variants)
- Colonel E.H. Taylor
- George T. Stagg
- William Larue Weller
- Buffalo Trace Antique Collection
- Old Fitzgerald
- Eagle Rare 17 Year
- etc.

**Reality:** These bottles are **ALMOST NEVER in stock** on FWGS. They sell out in **seconds to minutes** when they drop (usually once or twice per year).

---

## 🎯 **Two Possible Scenarios:**

### **Scenario 1: Items Are Out of Stock (MOST LIKELY)**

✅ **This is NORMAL!**

**Why:**
- Pappy Van Winkle drops ~1-2 times per year
- Blanton's drops sporadically (every few weeks to months)
- BTAC (Buffalo Trace Antique Collection) drops once per year (fall)
- These items sell out in **seconds** once listed

**Your monitor is working correctly - there's just nothing to detect!**

---

### **Scenario 2: Monitor Not Detecting (UNLIKELY)**

❌ **Something is wrong with the system**

**Possible Issues:**
1. Monitor service is stopped
2. Scanners are disabled
3. Keywords aren't configured properly
4. Monitor is running in dry-run mode only

---

## 🧪 **How to Test if Monitor is Working:**

### **Test 1: Check Monitor Status**

Run this command:
```bash
docker compose logs monitor --tail 100
```

**What to look for:**
```
[INFO] 🔍 Front page scanner: Starting scan (interval=2s)
[INFO] Front page scanner: Found 243 items
[INFO] ✅ Front page scanner: Scan completed, sleeping for 2s

[INFO] 🔍 Keyword Product scanner: Starting scan (interval=5s)
[INFO] Keyword Product scanner: Found 1847 total products in catalog
[INFO] Keyword Product scanner: 23 products are available (in stock)
[INFO] Keyword Product scanner: No keyword matches found in this scan
[INFO] ✅ Keyword Product scanner: Scan completed, sleeping for 5s
```

**Good signs:**
- ✅ "Starting scan" messages every 2-5 seconds
- ✅ "Found X items" shows it's pulling data
- ✅ "No keyword matches found" means it's checking, just nothing matches

**Bad signs:**
- ❌ No logs at all → Monitor is stopped
- ❌ Errors about connections → Network issues
- ❌ "Monitor disabled" → Scanners are off

---

### **Test 2: Check if Scanners Are Enabled**

Run this command:
```bash
docker compose exec monitor cat /app/product-monitor-service/.env | grep ENABLE
```

**Expected output:**
```bash
ENABLE_FRONT_PAGE_SCANNER=true
ENABLE_KEYWORD_PRODUCT_SCANNER=true
ENABLE_WATCHLIST=true
ENABLE_RELEASE_SCANNER=true
ENABLE_COMING_SOON_TRANSITION_SCANNER=true
AUTO_CHECKOUT_ENABLED=true
```

**If any are `false`, the scanner is disabled!**

---

### **Test 3: Check Keywords Are Loaded**

Run this command:
```bash
docker compose exec monitor cat /app/product-monitor-service/.env | grep AUTO_CHECKOUT_INCLUDE_KEYWORDS
```

**Expected output:**
```bash
AUTO_CHECKOUT_INCLUDE_KEYWORDS=1792 Straight Bourbon 12 Year Old,Blanton's Gold Bourbon,Pappy Van Winkle's Family Reserve Straight Bourbon 23 Year Old,...
```

**If empty or missing, keywords aren't configured!**

---

### **Test 4: Check Recent Discord Notifications**

Look at your Discord channel:

**Recent notifications?**
- ✅ YES → Monitor is working, but keyword items aren't in stock
- ❌ NO → Monitor might be stopped or broken

**Types of notifications:**
- "🆕 New Product" or "🔄 Back in Stock" → Regular items detected
- "🔮 Coming Soon" → Future releases found
- "📢 New Release Posted" → Release page updates

**If you see ANY notifications, the monitor is working!**

---

## 🎯 **Test with a Common Item (Recommended)**

To verify the system is actually working, add a **TEST KEYWORD** for an item that's currently in stock:

### **Step 1: Add Test Keyword**

Go to FWGS website and find an item that's **IN STOCK** right now. For example:
- "Jim Beam"
- "Maker's Mark"
- "Buffalo Trace" (regular, not single barrel)
- "Evan Williams"

### **Step 2: Add to Keywords via UI**

1. Go to Settings Panel
2. Add the test keyword to "Include Keywords"
3. Click "Apply to Container"
4. Run: `docker compose up -d --force-recreate monitor`

### **Step 3: Wait 2-5 Seconds**

Check Discord/Email - you should get:
```
🆕 New Product - [Test Item Name]
🤖 Auto-checkout enabled (keyword match)
```

**If you get this notification → ✅ System is working perfectly!**

**If you DON'T get this notification → ❌ Something is broken**

---

## 📊 **Verify Keywords Are Actually Matching**

### **Check Keyword Format in .env**

Keywords should be **comma-separated, no quotes:**

✅ **CORRECT:**
```bash
AUTO_CHECKOUT_INCLUDE_KEYWORDS=Blanton's Gold Bourbon,Pappy Van Winkle,Weller 12 Year Old
```

❌ **WRONG (with quotes):**
```bash
AUTO_CHECKOUT_INCLUDE_KEYWORDS="Blanton's Gold Bourbon","Pappy Van Winkle","Weller 12 Year Old"
```

❌ **WRONG (newlines):**
```bash
AUTO_CHECKOUT_INCLUDE_KEYWORDS=Blanton's Gold Bourbon
Pappy Van Winkle
Weller 12 Year Old
```

---

## 🔍 **Manual Search: Are These Items Even Available?**

### **Check FWGS Website Manually**

Go to: https://www.finewineandgoodspirits.com/

Search for:
1. "Pappy Van Winkle" → Likely **0 results** or "Out of Stock"
2. "Blanton's Gold" → Likely **0 results** or "Out of Stock"
3. "George T Stagg" → Likely **0 results** or "Out of Stock"

**If manual search shows 0 results or all out of stock:**
✅ **Your monitor is working correctly - there's just nothing available!**

---

## 📅 **When Do These Items Typically Drop?**

| Item | Typical Release Schedule |
|------|-------------------------|
| **Pappy Van Winkle** | October-December (once per year) |
| **BTAC (Stagg, Weller, etc.)** | September-November (once per year) |
| **Blanton's** | Random (every 2-8 weeks, sells out in minutes) |
| **Eagle Rare 17 Year** | September-November (once per year) |
| **Old Forester Birthday** | September (once per year) |
| **Four Roses Limited** | September (once per year) |
| **Colonel E.H. Taylor** | Random (every 1-3 months) |

**We're in late October - you JUST MISSED the fall allocation drops!**

Most of these bottles drop in **September-October** and are already sold out.

---

## ✅ **Most Likely Scenario:**

**Your monitor is working perfectly, but:**

1. ✅ All scanners are running (every 2-5 seconds)
2. ✅ Keywords are configured correctly
3. ✅ Auto-checkout is enabled
4. ⚠️ **BUT: None of the keyword items are in stock!**

**This is NORMAL for highly allocated bottles!**

---

## 🎯 **Recommendations:**

### **Option 1: Verify with Test Keyword (5 minutes)**

1. Add "Maker's Mark" to keywords (it's always in stock)
2. Wait 5 seconds
3. Check Discord for notification
4. ✅ If notification arrives → System works!
5. Remove "Maker's Mark" from keywords

### **Option 2: Monitor the Logs (1 hour)**

Run this and watch for 5 minutes:
```bash
docker compose logs monitor -f
```

**Look for:**
- ✅ Scan messages every 2-5 seconds
- ✅ "Found X products" messages
- ✅ "No keyword matches found" (this is GOOD - means it's checking!)

### **Option 3: Enable Email Notifications for ALL Items (Not Recommended)**

To see that the monitor is working, you could temporarily:
1. Remove ALL keywords (leave blank)
2. Monitor will notify about EVERY new/restock item
3. You'll see it's working (but get flooded with notifications)
4. Re-add your keywords after verification

**⚠️ Warning:** This will flood Discord/Email!

---

## 🚨 **Red Flags (Something is Broken):**

If you see ANY of these, the system needs fixing:

1. ❌ No log messages in `docker compose logs monitor`
2. ❌ Container shows as "stopped" in `docker compose ps`
3. ❌ Errors about "connection refused" or "cannot connect"
4. ❌ No Discord notifications AT ALL (even for non-keyword items)
5. ❌ `ENABLE_FRONT_PAGE_SCANNER=false` in `.env`
6. ❌ `AUTO_CHECKOUT_ENABLED=false` in `.env`

---

## 📝 **Quick Diagnostic Commands:**

Run these in order:

```bash
# 1. Check if monitor is running
docker compose ps

# 2. Check recent logs
docker compose logs monitor --tail 50

# 3. Check if scanners are enabled
docker compose exec monitor cat /app/product-monitor-service/.env | grep ENABLE

# 4. Check if keywords are loaded
docker compose exec monitor cat /app/product-monitor-service/.env | grep AUTO_CHECKOUT_INCLUDE_KEYWORDS

# 5. Check if auto-checkout is enabled
docker compose exec monitor cat /app/product-monitor-service/.env | grep AUTO_CHECKOUT_ENABLED

# 6. Check dry run mode
docker compose exec monitor cat /app/product-monitor-service/.env | grep AUTO_CHECKOUT_DRY_RUN
```

**Share the output and I can diagnose if something is wrong!**

---

## ✅ **Most Likely Answer:**

**Your monitor is working perfectly. These bottles are just EXTREMELY rare and out of stock!**

Pappy, Blanton's, and BTAC items:
- Drop 1-4 times per year
- Sell out in seconds/minutes
- Are almost NEVER available

**The monitor will catch them when they drop - just be patient!** 🍾

---

**TL;DR:** Run the test keyword verification with "Maker's Mark" to confirm the system works, then keep monitoring. These rare bottles will trigger auto-checkout the moment they appear! 🎯

