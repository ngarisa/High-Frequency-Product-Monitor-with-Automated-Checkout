# 🔍 Diagnostic Commands - Debug Coming Soon & Release Scanner

## ❓ **Problem Summary**
- ✅ `ENABLE_COMING_SOON_MONITOR=true` is set
- ❌ No "Coming Soon" notifications received
- ❌ Release items still showing "n/a" instead of regular notifications with checkout links

---

## 🛠️ **Step 1: Check Docker Logs**

### **Check if Coming Soon Monitor Started:**
```bash
docker logs monitor 2>&1 | grep -i "coming soon"
```

**Expected output:**
```
Starting Coming Soon monitor (interval=300s)
📋 First run will send ALL coming soon items to Discord for client review
```

**If you see "Coming Soon monitor disabled":**
- The `.env` file isn't being read correctly
- You need to force recreate: `docker compose up -d --force-recreate monitor`

---

### **Check if Release Scanner Started:**
```bash
docker logs monitor 2>&1 | grep -i "release"
```

**Expected output:**
```
Starting release page scanner...
```

---

### **Check for Coming Soon Items Found:**
```bash
docker logs monitor 2>&1 | grep "ComingSoon assembler"
```

**If you see:**
```
ComingSoon assembler-postfilter returned 0
```
**This means:** FWGS currently has **NO** coming soon items! This is normal if they haven't announced anything yet.

---

### **Check for Release Scanner "n/a" Detection:**
```bash
docker logs monitor 2>&1 | grep "🔍 Release item"
```

**Expected output (if live release detected):**
```
🔍 Release item 'Kentucky Owl' is LIVE (qty=100) - treating as regular product
```

**If you DON'T see this:**
- The release items might have actual status values (not "n/a" or empty)
- OR the product ID extraction is failing

---

## 🔍 **Step 2: Manual Coming Soon API Test**

Run this to see if FWGS has any coming soon items right now:

```bash
curl "https://www.finewineandgoodspirits.com/ccstore/v1/assembler/pages/Default/osf/catalog?N=4036262580&Nrpp=12&No=0&Ns=B2CProduct.b2c_comingSoon|1" \
  -H "User-Agent: Mozilla/5.0" \
  | jq '.results.records[] | select(.attributes.b2c_comingSoon == true) | {id: .attributes.repositoryId, name: .attributes.displayName, comingSoon: .attributes.b2c_comingSoon}'
```

**If this returns nothing:**
- FWGS has **no coming soon items** right now (this is normal!)
- The monitor is working correctly, just waiting for items

---

## 🔍 **Step 3: Check Release Scanner Status Values**

Let's see what status values are actually in the release cards:

```bash
docker exec monitor python3 -c "
import sys
sys.path.insert(0, '/app/product_monitor_service')
from scraper import fetch_release_cards
from config import RELEASE_PAGE_URL, BASE_URL

cards = fetch_release_cards(RELEASE_PAGE_URL, BASE_URL)
for c in cards[:10]:  # First 10 items
    print(f'Title: {c.title}')
    print(f'Status: [{c.status}]')  # Brackets show if empty
    print(f'URL: {c.url}')
    print('---')
"
```

**Look for:**
- `Status: []` ← Empty (should trigger live check)
- `Status: [n/a]` ← Should trigger live check
- `Status: [Coming Soon]` ← Should NOT trigger live check (correct!)
- `Status: [Available]` ← Should NOT trigger live check

---

## 🔍 **Step 4: Force Coming Soon Scan (Manual Test)**

Run this inside the container to manually trigger a coming soon scan:

```bash
docker exec -it monitor python3 -c "
import sys
sys.path.insert(0, '/app/product_monitor_service')
from scraper import fetch_coming_soon_items
from config import CATEGORY_ID, BASE_URL

items = fetch_coming_soon_items(CATEGORY_ID, BASE_URL)
print(f'Found {len(items)} coming soon items:')
for item in items:
    print(f'  - {item.get(\"displayName\")} (ID: {item.get(\"repositoryId\")})')
"
```

**If this returns 0 items:**
- FWGS **genuinely has no coming soon items** right now
- The system is working correctly, just waiting for FWGS to add items

---

## 🎯 **Step 5: Verify .env is Being Read**

Check if the monitor container sees the env variable:

```bash
docker exec monitor printenv | grep ENABLE_COMING_SOON_MONITOR
```

**Expected:**
```
ENABLE_COMING_SOON_MONITOR=true
```

**If you see `false` or nothing:**
```bash
# Force recreate to reload .env
docker compose up -d --force-recreate monitor
```

---

## 📊 **Step 6: Check Database for Coming Soon Tracking**

```bash
docker exec monitor python3 -c "
import sys
sys.path.insert(0, '/app/product_monitor_service')
import db

db.init_db()
ids = db.get_active_coming_soon_ids()
print(f'Tracked coming soon IDs in database: {len(ids)}')
for id in ids:
    print(f'  - {id}')
"
```

---

## 🚨 **Most Likely Scenarios**

### **Scenario A: FWGS Has No Coming Soon Items (Normal!)**
```
✅ Monitor started correctly
✅ Code is working
⏳ Waiting for FWGS to add coming soon items
```

**What to do:** Wait for FWGS to add coming soon announcements. The system will automatically detect and notify!

---

### **Scenario B: Release Items Have Different Status Values**
```
❌ Release cards have status like "Coming Soon" (not empty/n/a)
❌ Our code only checks for empty or "n/a"
```

**Fix:** We need to update the condition to handle other status values.

---

### **Scenario C: .env Not Being Read**
```
❌ ENABLE_COMING_SOON_MONITOR shows as 'false'
❌ Need to force recreate container
```

**Fix:**
```bash
docker compose down monitor
docker compose up -d --force-recreate monitor
```

---

## 📝 **Next Steps**

Run **Step 1** and **Step 5** first, then share the output with me so I can diagnose exactly what's happening!

