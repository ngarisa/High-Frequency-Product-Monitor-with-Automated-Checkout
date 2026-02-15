# 🔧 Keyword Scanner Environment Variables

## New Configurable Settings

The following hardcoded values have been made configurable via environment variables:

### **1. KEYWORD_PRODUCT_SCANNER_COOLDOWN_SECONDS**

**Default:** `5`  
**Description:** Minimum cooldown period (in seconds) between keyword scanner scans, even if `KEYWORD_PRODUCT_SCANNER_INTERVAL_SECONDS` is set lower.

**Purpose:** Prevents overwhelming the system with too-frequent scans.

**Example:**
```bash
KEYWORD_PRODUCT_SCANNER_COOLDOWN_SECONDS=5
```

**Note:** This is enforced in addition to `KEYWORD_PRODUCT_SCANNER_INTERVAL_SECONDS`. The scanner will wait at least this long between scans.

---

### **2. KEYWORD_PRODUCT_SCANNER_MAX_MATCHES_PER_SCAN**

**Default:** `10`  
**Description:** Maximum number of keyword matches to process in a single scan.

**Purpose:** Prevents overwhelming the system when many products match keywords. Remaining matches are processed in subsequent scans.

**Example:**
```bash
KEYWORD_PRODUCT_SCANNER_MAX_MATCHES_PER_SCAN=10
```

**Note:** If you have 100s of products matching keywords, only 10 will be processed per scan. Increase this value if you want to process more matches per scan (but be aware of resource usage).

---

### **3. KEYWORD_PRODUCT_SCANNER_MATCH_DELAY_SECONDS**

**Default:** `1`  
**Description:** Delay (in seconds) between processing multiple keyword matches when there are more than 5 matches.

**Purpose:** Spreads the load when processing many matches to avoid overwhelming the system.

**Example:**
```bash
KEYWORD_PRODUCT_SCANNER_MATCH_DELAY_SECONDS=1
```

**Note:** 
- If processing ≤5 matches: delay is `KEYWORD_PRODUCT_SCANNER_MATCH_DELAY_SECONDS / 2` (0.5 seconds by default)
- If processing >5 matches: delay is `KEYWORD_PRODUCT_SCANNER_MATCH_DELAY_SECONDS` (1 second by default)

---

## Complete Environment Variable List

### **Required:**
```bash
ENABLE_KEYWORD_PRODUCT_SCANNER=true
```

### **Recommended:**
```bash
KEYWORD_PRODUCT_SCANNER_INTERVAL_SECONDS=5
KEYWORD_PRODUCT_SCANNER_COOLDOWN_SECONDS=5
KEYWORD_PRODUCT_SCANNER_MAX_MATCHES_PER_SCAN=10
KEYWORD_PRODUCT_SCANNER_MATCH_DELAY_SECONDS=1
```

---

## Example .env Configuration

```bash
# Enable keyword scanner
ENABLE_KEYWORD_PRODUCT_SCANNER=true

# Scan interval (minimum 3 seconds enforced)
KEYWORD_PRODUCT_SCANNER_INTERVAL_SECONDS=5

# Cooldown between scans (minimum 5 seconds)
KEYWORD_PRODUCT_SCANNER_COOLDOWN_SECONDS=5

# Max matches to process per scan
KEYWORD_PRODUCT_SCANNER_MAX_MATCHES_PER_SCAN=10

# Delay between processing matches (seconds)
KEYWORD_PRODUCT_SCANNER_MATCH_DELAY_SECONDS=1
```

---

## Tuning Recommendations

### **For High-Volume Systems (100s of matches):**
```bash
KEYWORD_PRODUCT_SCANNER_INTERVAL_SECONDS=10
KEYWORD_PRODUCT_SCANNER_COOLDOWN_SECONDS=10
KEYWORD_PRODUCT_SCANNER_MAX_MATCHES_PER_SCAN=5
KEYWORD_PRODUCT_SCANNER_MATCH_DELAY_SECONDS=2
```
**Why:** More conservative settings to prevent overwhelming the system.

---

### **For Low-Volume Systems (few matches):**
```bash
KEYWORD_PRODUCT_SCANNER_INTERVAL_SECONDS=5
KEYWORD_PRODUCT_SCANNER_COOLDOWN_SECONDS=5
KEYWORD_PRODUCT_SCANNER_MAX_MATCHES_PER_SCAN=20
KEYWORD_PRODUCT_SCANNER_MATCH_DELAY_SECONDS=0.5
```
**Why:** Can process more matches per scan with shorter delays.

---

### **For Maximum Speed (Resource Intensive):**
```bash
KEYWORD_PRODUCT_SCANNER_INTERVAL_SECONDS=3
KEYWORD_PRODUCT_SCANNER_COOLDOWN_SECONDS=3
KEYWORD_PRODUCT_SCANNER_MAX_MATCHES_PER_SCAN=15
KEYWORD_PRODUCT_SCANNER_MATCH_DELAY_SECONDS=0.5
```
**Why:** Faster processing but uses more resources. Monitor system performance.

---

## How They Work Together

1. **Interval** (`KEYWORD_PRODUCT_SCANNER_INTERVAL_SECONDS`): How often the scanner tries to run
2. **Cooldown** (`KEYWORD_PRODUCT_SCANNER_COOLDOWN_SECONDS`): Minimum time between actual scans (enforced even if interval is lower)
3. **Max Matches** (`KEYWORD_PRODUCT_SCANNER_MAX_MATCHES_PER_SCAN`): How many matches to process per scan
4. **Match Delay** (`KEYWORD_PRODUCT_SCANNER_MATCH_DELAY_SECONDS`): Delay between processing matches

**Example Flow:**
- Scanner tries to run every 5 seconds (interval)
- But waits at least 5 seconds between scans (cooldown)
- Processes up to 10 matches per scan (max matches)
- Waits 1 second between each match when processing many (match delay)

---

## Migration from Hardcoded Values

If you were using the system before, these values were hardcoded:
- Cooldown: 5 seconds
- Max matches: 10
- Match delay: 1 second (or 0.5 for few matches)

Now you can configure them via environment variables. If not set, they use the same defaults as before.
