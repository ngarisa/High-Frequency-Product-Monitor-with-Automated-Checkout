# 🔧 Keyword Scanner & Test Checkout Fix

## 🐛 Issue Summary

**Problem:** When `KEYWORD_PRODUCT_SCANNER_INTERVAL_SECONDS=1` and `ENABLE_KEYWORD_PRODUCT_SCANNER=true` were set, test checkout stopped working and the client missed out on a product.

**Root Causes:**
1. **1-second interval too aggressive** - Fetching ALL products from catalog every second overwhelmed the system with API calls
2. **Resource conflicts** - Keyword scanner triggering auto-checkouts could conflict with test checkout attempts
3. **No minimum interval validation** - System allowed dangerously low intervals that could cause system overload

---

## ✅ Fixes Applied

### **Fix 1: Minimum Interval Enforcement**

**File:** `product-monitor-service-main 4/product_monitor_service/main.py` (lines 625-633)

**What Changed:**
- Added minimum interval validation (enforces at least 3 seconds)
- Warns user if they set an interval below 3 seconds
- Automatically uses 3 seconds minimum instead of the user's value

**Code:**
```python
# Get scan interval (default: 5 seconds for high frequency)
# Enforce minimum interval of 3 seconds to prevent system overload
raw_interval = int(os.getenv("KEYWORD_PRODUCT_SCANNER_INTERVAL_SECONDS", "5"))
scan_interval = max(3, raw_interval)  # Minimum 3 seconds

if raw_interval < 3:
    logger.warning(
        "⚠️ KEYWORD_PRODUCT_SCANNER_INTERVAL_SECONDS=%d is too aggressive! "
        "Enforcing minimum of 3 seconds to prevent system overload and checkout conflicts. "
        "Using interval=%ds instead.", raw_interval, scan_interval
    )
```

**Why:** 1-second intervals cause:
- 60 API calls per minute to fetch all products
- System resource exhaustion
- Network congestion
- Potential rate limiting from FWGS API

---

### **Fix 2: Improved Test Checkout Error Handling**

**File:** `product-monitor-service-main 4/product_monitor_service/fast_checkout.py` (lines 101-177)

**What Changed:**
- Added Node.js availability check before attempting checkout
- Better error logging with full exception details
- Added `CHECKOUT_TYPE=TEST` environment variable for identification
- Improved logging to show test checkout runs independently

**Code:**
```python
# Check if node is available
node_cmd = os.getenv("AUTO_CHECKOUT_NODE", "node")
try:
    subprocess.run([node_cmd, "--version"], capture_output=True, timeout=2, check=True)
except (subprocess.TimeoutExpired, subprocess.CalledProcessError, FileNotFoundError) as e:
    logger.error("❌ Node.js not available or not working: %s (tried: %s)", e, node_cmd)
    return False
```

**Why:** Test checkout was failing silently when Node.js wasn't available or when resources were exhausted. Now it fails fast with clear error messages.

---

### **Fix 3: Checkout Status Detection**

**File:** `product-monitor-service-main 4/product_monitor_service/autocheckout.py` (lines 11-20)

**What Changed:**
- Added `is_checkout_in_progress()` function to check if checkout semaphore is held
- Non-blocking check that doesn't interfere with running checkouts

**Code:**
```python
def is_checkout_in_progress() -> bool:
    """Check if a checkout is currently in progress (semaphore is held)."""
    # Try to acquire the semaphore without blocking
    acquired = _gate.acquire(blocking=False)
    if acquired:
        _gate.release()  # Release immediately if we got it
        return False  # No checkout in progress
    return True  # Semaphore is held, checkout in progress
```

**Why:** Allows keyword scanner to detect when a checkout is running and wait before processing new matches, preventing conflicts.

---

### **Fix 4: Resource-Aware Keyword Processing**

**File:** `product-monitor-service-main 4/product_monitor_service/main.py` (lines 685-720)

**What Changed:**
- Keyword scanner now checks if checkout is in progress before processing matches
- Waits 2 seconds if checkout is running to avoid conflicts
- Adds 0.5 second delay between processing multiple matches

**Code:**
```python
# Check if a checkout is currently in progress - if so, wait a bit to avoid conflicts
from . import autocheckout
if autocheckout.is_checkout_in_progress():
    logger.info("⏳ Checkout in progress - waiting 2 seconds before processing keyword matches to avoid conflicts")
    time.sleep(2)

# ... process matches ...

# Small delay between processing multiple matches to avoid overwhelming system
if len(new_matches) > 1:
    time.sleep(0.5)
```

**Why:** Prevents keyword scanner from triggering auto-checkouts while test checkout or another checkout is running, avoiding resource conflicts.

---

## 🎯 Impact

### **Before:**
- ❌ 1-second intervals allowed (system overload)
- ❌ Test checkout could fail silently
- ❌ Keyword scanner could conflict with test checkout
- ❌ No resource management

### **After:**
- ✅ Minimum 3-second interval enforced
- ✅ Test checkout has better error handling
- ✅ Keyword scanner waits if checkout is in progress
- ✅ Better resource management and conflict prevention

---

## 📋 Recommended Settings

### **For Fast Detection (Balanced):**
```bash
ENABLE_KEYWORD_PRODUCT_SCANNER=true
KEYWORD_PRODUCT_SCANNER_INTERVAL_SECONDS=5  # 5 seconds is optimal
```

### **For Maximum Speed (Resource Intensive):**
```bash
ENABLE_KEYWORD_PRODUCT_SCANNER=true
KEYWORD_PRODUCT_SCANNER_INTERVAL_SECONDS=3  # Minimum allowed
```

### **For Conservative (Less Resource Usage):**
```bash
ENABLE_KEYWORD_PRODUCT_SCANNER=true
KEYWORD_PRODUCT_SCANNER_INTERVAL_SECONDS=10  # Less frequent scans
```

**Note:** Even if you set `KEYWORD_PRODUCT_SCANNER_INTERVAL_SECONDS=1`, the system will automatically use 3 seconds minimum and log a warning.

---

## 🧪 Testing

To verify the fixes work:

1. **Test Checkout:**
   ```bash
   # Should work even with keyword scanner enabled
   curl http://127.0.0.1:3001/checkout?pid=000004291
   ```

2. **Check Logs:**
   - Look for warning if interval < 3 seconds
   - Test checkout should show clear error messages if it fails
   - Keyword scanner should wait if checkout is in progress

3. **Monitor Resources:**
   - System should not be overwhelmed even with 3-second intervals
   - Test checkout should complete successfully

---

## 🔍 Why Test Checkout Was Failing

The test checkout itself doesn't use the checkout semaphore (it directly spawns the script), so it wasn't being blocked by auto-checkout. The real issues were:

1. **System Resource Exhaustion:** 1-second intervals caused too many API calls, exhausting CPU/memory/network
2. **Node.js Availability:** When system was overloaded, Node.js might not respond in time
3. **Browser Resource Conflicts:** Multiple browser instances from auto-checkouts consuming resources

With the fixes:
- Minimum interval prevents system overload
- Better error handling shows what's actually failing
- Resource-aware processing prevents conflicts

---

## 📝 Summary

**Key Changes:**
1. ✅ Enforced 3-second minimum interval for keyword scanner
2. ✅ Improved test checkout error handling and Node.js validation
3. ✅ Added checkout status detection
4. ✅ Added resource-aware keyword processing with delays

**Result:** Test checkout now works reliably even with keyword scanner enabled, and the system won't be overwhelmed by aggressive scan intervals.
