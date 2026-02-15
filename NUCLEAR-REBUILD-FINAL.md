# 🚀 Nuclear Rebuild - Final Commands

## ✅ **All Fixes Applied:**
1. ✅ Coming Soon scanner - trusts sort order instead of filtering by flag
2. ✅ Enhanced Release Scanner - detects live "n/a" releases
3. ✅ Removed invalid `status` parameter from Product initialization
4. ✅ Duplicate auto-checkout trigger removed
5. ✅ Price cap ($800)
6. ✅ Email notifications
7. ✅ Test checkout safety

---

## 📝 **Pre-Rebuild Checklist**

### **1. Verify .env File**
Ensure `product-monitor-service-main 4/.env` has:
```bash
# Coming Soon Monitor
ENABLE_COMING_SOON_MONITOR=true

# Release Scanner
ENABLE_RELEASE_SCANNER=true
RELEASE_PAGE_URL=https://www.finewineandgoodspirits.com/new-whiskey-releases/151

# Email (optional)
EMAIL_ENABLED=false  # or true if configured

# Auto-Checkout
AUTO_CHECKOUT_ENABLED=true
AUTO_CHECKOUT_DRY_RUN=false
AUTO_CHECKOUT_MAX_PRICE=800
```

### **2. Push Latest Code**
```bash
git push origin main
```

---

## 🔥 **Nuclear Rebuild Commands (Windows)**

### **On Client Machine:**

```powershell
# Navigate to project directory
cd C:\path\to\project  # Adjust to your actual path

# Stop all containers
docker compose down

# Remove ALL images (nuclear option)
docker rmi $(docker images -q)

# Optional: Clean build cache
docker builder prune -a -f

# Pull latest code
git pull origin main

# Rebuild everything from scratch
docker compose up --build --force-recreate -d

# Wait 30 seconds for startup
Start-Sleep -Seconds 30

# Monitor logs
docker logs monitor -f
```

---

## 📊 **Expected Logs (Within 60 Seconds)**

### **1. Coming Soon Monitor Started:**
```
[INFO] __main__: Starting Coming Soon monitor (interval=300s)
[INFO] __main__: 📋 First run will send ALL coming soon items to Discord for client review
```

### **2. Coming Soon Items Found:**
```
[INFO] product_monitor_service.scraper: ComingSoon assembler scan kept 100 items (from 100 total records)
[INFO] __main__: 🆕 FIRST RUN: Sending 100 coming soon items to Discord for client review
[INFO] __main__: 📋 Client can search Discord for 'Coming Soon' and add desired keywords
```

### **3. Notifications Sent:**
```
[INFO] __main__: 📢 Coming Soon notification sent: Tullamore Dew Irish Whiskey 2x750 mL Multipack
[INFO] __main__: 📢 Coming Soon notification sent: Angels Envy Bottled In Bond Straight Bourbon
[INFO] __main__: 📢 Coming Soon notification sent: Jack Daniel's Heritage Barrel Single Barrel Tennessee Whiskey
... (97 more)
```

### **4. Regular Scanner (No Flood):**
```
[INFO] __main__: 🆕 FIRST SCRAPE for category N=4036262580 - will populate DB but skip notifications to avoid flood
[INFO] __main__: Fetched 1983 total products (full catalog) for N=4036262580
[INFO] __main__: ⏭️  Skipping notifications for first scrape - 1983 new, 0 restocked items catalogued
```

### **5. Release Scanner:**
```
[INFO] __main__: Starting release scanner (interval=10s) at https://www.finewineandgoodspirits.com/new-whiskey-releases/151
[INFO] __main__: 🔍 Release item 'Kentucky Owl' is LIVE (qty=100) - treating as regular product
```

---

## ❌ **If You See Errors:**

### **Error: `status` keyword argument**
```
Product.__init__() got an unexpected keyword argument 'status'
```
**Solution:** Code wasn't pushed or pulled. Run `git pull origin main` and rebuild.

### **Error: ComingSoon returns 0 items**
```
ComingSoon assembler-postfilter returned 0
```
**Solution:** This is the OLD buggy code. Make sure latest code is pulled.

### **Error: No "Starting Coming Soon monitor"**
```
Coming Soon monitor disabled
```
**Solution:** Check `.env` file has `ENABLE_COMING_SOON_MONITOR=true`

---

## ✅ **Success Indicators**

### **In Logs:**
- ✅ "Starting Coming Soon monitor"
- ✅ "ComingSoon assembler scan kept 100 items"
- ✅ "FIRST RUN: Sending 100 coming soon items"
- ✅ Multiple "📢 Coming Soon notification sent"
- ✅ No `status` parameter errors

### **In Discord:**
- ✅ ~100 notifications with "Coming Soon: ..." prefix
- ✅ Each has product name, price, image
- ✅ Each has link to FWGS product page
- ✅ Can search "Coming Soon" to see all

### **Test a Link:**
1. Click any "Coming Soon: ..." notification link
2. Should go to FWGS product page
3. Should see disabled button: "Coming Soon"
4. Should see product image and details

---

## 🎯 **After Successful Rebuild**

### **1. Verify in Discord:**
```
Search: "Coming Soon"
Expected: ~100 results
```

### **2. Add Keywords:**
```
1. Review coming soon products
2. Identify desired items (e.g., "Tullamore", "Angels Envy")
3. Go to UI → Keywords tab
4. Add: "tullamore, angels envy, jack daniel heritage"
5. Click "Apply Settings to Container"
6. Run: docker compose up -d --force-recreate monitor
```

### **3. Confirm Auto-Checkout Ready:**
```
When "Tullamore Dew" goes live:
  → Regular scanner detects (new product)
  → Keywords match
  → Price check ($54.99 < $800)
  → Auto-checkout triggers! 🎉
```

---

## 📞 **If Still Failing**

Share these outputs:
```powershell
# 1. Check if monitor is running
docker ps

# 2. Check last 100 log lines
docker logs monitor --tail 100

# 3. Check for errors
docker logs monitor 2>&1 | Select-String "ERROR|WARNING|Failed|status"

# 4. Verify env variable
docker exec monitor printenv | Select-String "ENABLE_COMING_SOON_MONITOR"

# 5. Manual test (run inside container)
docker exec monitor python3 -c "
import sys
sys.path.insert(0, '/app/product_monitor_service')
from scraper import fetch_coming_soon_items
from config import CATEGORY_ID, BASE_URL
items = fetch_coming_soon_items(CATEGORY_ID, BASE_URL)
print(f'Found {len(items)} coming soon items')
for item in items[:5]:
    print(f'  - {item.get(\"displayName\")}')
"
```

---

## 🎉 **Expected Final State**

- ✅ Monitor running without errors
- ✅ ~100 coming soon items in Discord
- ✅ Can search "Coming Soon" successfully
- ✅ All links work and show disabled buttons
- ✅ Auto-checkout ready for keyword matches
- ✅ Price cap active ($800)
- ✅ Email notifications working (if enabled)

**Good luck with the rebuild!** 🚀

