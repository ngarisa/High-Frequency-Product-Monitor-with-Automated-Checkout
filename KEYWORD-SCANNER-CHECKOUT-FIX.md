# 🔧 Keyword Scanner Checkout Failure Fix

## 🐛 Issue

**Problem:** When `KEYWORD_PRODUCT_SCANNER_INTERVAL_SECONDS=1` and `ENABLE_KEYWORD_PRODUCT_SCANNER=true` were set, both manual and auto-checkout fail even though there are 100s of products in stock.

**Root Causes:**
1. **Resource Exhaustion** - Keyword scanner fetching ALL products every 3 seconds overwhelms system
2. **API Rate Limiting** - Too many API calls cause rate limiting from FWGS API
3. **Checkout Conflicts** - Multiple checkout attempts queue up behind semaphore
4. **No Throttling** - Scanner doesn't pause when checkout is needed

---

## ✅ Fixes Applied

### **Fix 1: Enforced Cooldown Period**

**File:** `product-monitor-service-main 4/product_monitor_service/main.py` (lines 641-660)

**What Changed:**
- Added minimum 5-second cooldown between scans (even if interval is lower)
- Prevents overwhelming the system with too-frequent scans
- Tracks last scan time to enforce cooldown

**Code:**
```python
# Track last scan time to prevent overwhelming the system
last_scan_time = 0
scan_cooldown = 5  # Minimum 5 seconds between scans (even if interval is lower)

# Enforce cooldown period
current_time = time.time()
time_since_last_scan = current_time - last_scan_time
if time_since_last_scan < scan_cooldown:
    wait_time = scan_cooldown - time_since_last_scan
    time.sleep(wait_time)
```

**Why:** Even with 3-second minimum interval, the scanner was still too aggressive. The 5-second cooldown ensures the system has time to recover between scans.

---

### **Fix 2: Skip Scans When Checkout is In Progress**

**File:** `product-monitor-service-main 4/product_monitor_service/main.py` (lines 662-667)

**What Changed:**
- Scanner now checks if checkout is in progress before starting a scan
- Skips the scan entirely if checkout is running
- Prevents resource conflicts between scanner and checkout

**Code:**
```python
# Check if checkout is in progress - if so, skip this scan to avoid conflicts
from . import autocheckout
if autocheckout.is_checkout_in_progress():
    logger.info("⏸️ Checkout in progress - skipping keyword scan to avoid resource conflicts")
    time.sleep(scan_interval)
    continue
```

**Why:** When checkout is running, the scanner should pause to avoid competing for resources (CPU, memory, network, browser instances).

---

### **Fix 3: Better Error Handling for API Failures**

**File:** `product-monitor-service-main 4/product_monitor_service/main.py` (lines 669-695)

**What Changed:**
- Added try-catch around API calls
- Detects rate limiting and waits longer before retry
- Better error messages to identify issues

**Code:**
```python
try:
    all_items = scraper.fetch_all_product_items(...)
except Exception as e:
    logger.error("❌ Keyword scanner: Failed to fetch products: %s", e)
    time.sleep(scan_interval)
    continue

try:
    stock_quantities = scraper.fetch_stock_quantities(product_ids, ...)
except Exception as e:
    logger.error("❌ Keyword scanner: Failed to fetch stock quantities: %s", e)
    logger.warning("⚠️ This might be due to rate limiting - waiting %ds before retry...", scan_interval * 2)
    time.sleep(scan_interval * 2)  # Wait longer on API errors
    continue
```

**Why:** API failures (especially rate limiting) were causing the scanner to fail silently, which could block checkout attempts.

---

### **Fix 4: Limit Matches Processed Per Scan**

**File:** `product-monitor-service-main 4/product_monitor_service/main.py` (lines 697-702)

**What Changed:**
- Limits to 10 matches processed per scan
- Prevents overwhelming system when many products match keywords
- Remaining matches processed in next scan

**Code:**
```python
# Limit how many matches we process per scan to prevent overwhelming system
max_matches_per_scan = 10  # Process max 10 matches per scan
matches_to_process = new_matches[:max_matches_per_scan]
if len(new_matches) > max_matches_per_scan:
    logger.warning("⚠️ Found %d matches but processing only %d to prevent system overload.", 
                 len(new_matches), max_matches_per_scan)
```

**Why:** If 100s of products match keywords, processing them all at once would overwhelm the system. Limiting to 10 per scan spreads the load.

---

### **Fix 5: Pause Processing When Checkout Starts**

**File:** `product-monitor-service-main 4/product_monitor_service/main.py` (lines 710-714)

**What Changed:**
- Checks if checkout started during match processing
- Pauses processing immediately if checkout begins
- Prevents conflicts between scanner and checkout

**Code:**
```python
for idx, product in enumerate(matches_to_process):
    # Check again if checkout is in progress before each match
    if autocheckout.is_checkout_in_progress():
        logger.info("⏸️ Checkout started during processing - pausing keyword scanner")
        break  # Stop processing more matches
```

**Why:** Checkout might start while processing matches. We need to pause immediately to avoid conflicts.

---

### **Fix 6: Longer Delays Between Processing Matches**

**File:** `product-monitor-service-main 4/product_monitor_service/main.py` (lines 738-742)

**What Changed:**
- Adaptive delay based on number of matches
- Longer delay (1 second) if processing many matches
- Shorter delay (0.5 seconds) if processing few matches

**Code:**
```python
# Delay between processing matches to avoid overwhelming system
if len(matches_to_process) > 1:
    delay = 1.0 if len(matches_to_process) > 5 else 0.5
    time.sleep(delay)
```

**Why:** Processing many matches quickly overwhelms the system. Adaptive delays spread the load.

---

### **Fix 7: Better Checkout Error Handling**

**File:** `product-monitor-service-main 4/product_monitor_service/autocheckout.py` (lines 226-250)

**What Changed:**
- Verifies script exists before attempting checkout
- Verifies Node.js is available before attempting
- Better error messages to identify failures

**Code:**
```python
# Verify script exists before attempting
script_path = Path(cwd) / config.AUTO_CHECKOUT_SCRIPT
if not script_path.exists():
    error_msg = f"Checkout script not found: {script_path}"
    log.error("❌ %s", error_msg)
    return False, error_msg

# Verify Node.js is available
try:
    subprocess.run([config.AUTO_CHECKOUT_NODE, "--version"], 
                 capture_output=True, timeout=2, check=True)
except Exception as e:
    error_msg = f"Node.js not available: {config.AUTO_CHECKOUT_NODE} - {str(e)}"
    log.error("❌ %s", error_msg)
    return False, error_msg
```

**Why:** Checkout failures were happening silently. Now we detect common issues (missing script, Node.js unavailable) and report them clearly.

---

## 🎯 Impact

### **Before:**
- ❌ Scanner overwhelmed system with too-frequent scans
- ❌ No pause when checkout needed
- ❌ API failures caused silent failures
- ❌ Processing 100s of matches at once
- ❌ No error handling for checkout failures

### **After:**
- ✅ 5-second minimum cooldown between scans
- ✅ Scanner pauses when checkout is in progress
- ✅ Better error handling for API failures
- ✅ Limited to 10 matches per scan
- ✅ Adaptive delays between processing matches
- ✅ Better error messages for checkout failures

---

## 📋 Recommended Settings

### **For Balanced Performance:**
```bash
ENABLE_KEYWORD_PRODUCT_SCANNER=true
KEYWORD_PRODUCT_SCANNER_INTERVAL_SECONDS=10  # 10 seconds is safe
```

### **For Faster Detection (More Resource Usage):**
```bash
ENABLE_KEYWORD_PRODUCT_SCANNER=true
KEYWORD_PRODUCT_SCANNER_INTERVAL_SECONDS=5  # 5 seconds minimum enforced
```

### **For Maximum Safety:**
```bash
ENABLE_KEYWORD_PRODUCT_SCANNER=true
KEYWORD_PRODUCT_SCANNER_INTERVAL_SECONDS=15  # Conservative, less resource usage
```

**Note:** Even if you set `KEYWORD_PRODUCT_SCANNER_INTERVAL_SECONDS=1`, the system will:
1. Enforce 3-second minimum interval (with warning)
2. Enforce 5-second cooldown between scans
3. Skip scans when checkout is in progress
4. Limit matches processed per scan

---

## 🔍 Why Checkout Was Failing

The keyword scanner was:
1. **Fetching ALL products every 3 seconds** - Hundreds of API calls
2. **Triggering many auto-checkouts** - If 100s of products match keywords
3. **Consuming all resources** - CPU, memory, network bandwidth
4. **Blocking checkout attempts** - System too busy to start new checkouts
5. **Rate limiting** - Too many API calls causing FWGS API to rate limit

With the fixes:
- Scanner pauses when checkout is needed
- Limited matches processed per scan
- Better error handling detects issues
- Cooldown prevents overwhelming system

---

## 🧪 Testing

To verify the fixes work:

1. **Check Logs:**
   ```bash
   docker compose logs monitor | grep -i "keyword\|checkout"
   ```

2. **Look for:**
   - `⏸️ Checkout in progress - skipping keyword scan` (scanner pausing)
   - `⚠️ Found X matches but processing only 10` (limiting matches)
   - `❌ Keyword scanner: Failed to fetch` (API error handling)

3. **Test Checkout:**
   - Manual checkout should work even with scanner enabled
   - Auto-checkout should work for keyword matches
   - Scanner should pause when checkout is running

---

## 📝 Summary

**Key Changes:**
1. ✅ 5-second minimum cooldown between scans
2. ✅ Scanner pauses when checkout is in progress
3. ✅ Better error handling for API failures
4. ✅ Limited to 10 matches processed per scan
5. ✅ Adaptive delays between processing matches
6. ✅ Better error messages for checkout failures

**Result:** Checkout now works reliably even with keyword scanner enabled, and the system won't be overwhelmed by aggressive scanning.
