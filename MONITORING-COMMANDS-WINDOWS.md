# 🖥️ Windows Monitoring Commands for FWGS Auto-Checkout System

Quick reference for monitoring your Docker-based product monitoring system on Windows.

---

## 🔍 Real-Time Monitoring

### **Watch All Activity (Main Command)**
```bash
docker compose logs -f monitor
```
**What you'll see:**
- Product detection events
- Keyword matching decisions
- Auto-checkout triggers
- Discord notifications sent
- Checkout success/failure
- Error messages

**Press `Ctrl+C` to stop**

---

## 📊 View Recent Activity

### **Last 100 Log Lines**
```bash
docker compose logs --tail=100 monitor
```

### **Last 200 Lines with Timestamps**
```bash
docker compose logs --tail=200 --timestamps monitor
```

### **Last 500 Lines (Full Context)**
```bash
docker compose logs --tail=500 monitor
```

---

## 🔎 Filter Logs (PowerShell)

Open PowerShell and use these commands:

### **See Keyword Matching Activity**
```powershell
docker compose logs monitor | Select-String -Pattern "keyword|match"
```

### **See Checkout Events Only**
```powershell
docker compose logs monitor | Select-String -Pattern "checkout"
```

### **See Discord Notifications**
```powershell
docker compose logs monitor | Select-String -Pattern "discord|notification|sending"
```

### **See Errors Only**
```powershell
docker compose logs monitor | Select-String -Pattern "error|failed|exception"
```

### **Live Filtered Monitoring**
```powershell
docker compose logs -f monitor | Select-String -Pattern "keyword|checkout|notification"
```

---

## 🔎 Filter Logs (Command Prompt)

If using `cmd` instead of PowerShell:

### **See Keyword/Checkout Activity**
```cmd
docker compose logs monitor | findstr /i "keyword match checkout notification"
```

### **See Errors Only**
```cmd
docker compose logs monitor | findstr /i "error failed exception"
```

---

## ⚙️ Check Current Configuration

### **View All Environment Variables**
```bash
docker compose exec monitor cat /app/source/.env
```

### **Check Keyword Configuration**
```bash
docker compose exec monitor cat /app/source/.env | findstr /i "AUTO_CHECKOUT_INCLUDE_KEYWORDS AUTO_CHECKOUT_EXCLUDE_KEYWORDS"
```

### **Check Payment Info (Masked)**
```bash
docker compose exec monitor cat /app/source/.env | findstr /i "CHECKOUT_FIRST_NAME CHECKOUT_EMAIL"
```

### **Check Auto-Checkout Status**
```bash
docker compose exec monitor cat /app/source/.env | findstr /i "AUTO_CHECKOUT_ENABLED AUTO_CHECKOUT_DRY_RUN"
```

---

## 🎯 Test Commands

### **Manual Test Checkout**
From the UI, click the "🧪 Test Checkout" button, OR run:
```bash
docker compose exec monitor curl -X POST http://localhost:8001/test-checkout/123456
```
*(Replace `123456` with an actual product ID)*

### **Check if Services are Running**
```bash
docker compose ps
```
Expected output:
```
NAME                        STATUS              PORTS
monitor                     Up (healthy)        0.0.0.0:8001->8001/tcp
backend                     Up (healthy)        0.0.0.0:8000->8000/tcp
```

### **Restart Monitor Service (After .env Changes)**
```bash
docker compose up -d --force-recreate monitor
```
**⚠️ Important:** Always use `--force-recreate` to reload `.env` changes!

---

## 📈 What to Look For in Logs

### **✅ Successful Detection + Auto-Checkout**
```
INFO  Sending available notification for product Weller Full Proof (id=123456)
INFO  🚀 Starting AUTO checkout for Weller Full Proof (123456)
INFO  🤖 Spawned AUTO checkout process pid=7890 (attempt 1)
INFO  CHECKOUT: Navigating to product page...
INFO  CHECKOUT: Adding to cart...
INFO  CHECKOUT: Filling shipping info...
INFO  CHECKOUT: Filling payment info...
INFO  CHECKOUT: ✅ Checkout completed successfully!
INFO  ✅ AUTO checkout SUCCESSFUL for Weller Full Proof after 1 attempts
INFO  ✅ Discord checkout notification sent for Weller Full Proof
```

### **✅ Detection Without Keyword Match (Manual Link Only)**
```
INFO  Sending available notification for product Generic Vodka (id=789012)
INFO  Notification sent with manual checkout link
```
*(No auto-checkout log will appear - user must click link)*

### **⚠️ Auto-Checkout Retry**
```
INFO  🚀 Starting AUTO checkout for Blanton's (456789)
WARNING  ⚠️ AUTO checkout attempt 1 FAILED for Blanton's: timeout
INFO  🔄 Retry attempt 1/3 for Blanton's (456789)
INFO  ⚠️ Discord checkout notification sent (retry 1/3)
```

### **❌ Auto-Checkout Failed (All Attempts)**
```
ERROR  ❌ AUTO checkout FAILED for Pappy Van Winkle after 4 attempts: timeout
ERROR  ❌ Discord checkout notification sent (final failure)
```

### **🔍 Keyword Matching Decision**
```
DEBUG  Checking product: Weller Full Proof 750ml (id=123456)
DEBUG  Haystack: "weller full proof 750ml https://www.finewineandgoodspirits.com/... 123456"
DEBUG  Include keywords: ['weller', 'blantons', 'pappy']
DEBUG  Match found: 'weller' ✅
INFO   Product matches keywords - auto-checkout eligible
```

---

## 🚨 Common Issues

### **No Notifications Being Sent**
**Check:**
1. Discord webhook URL is configured:
   ```bash
   docker compose exec monitor cat /app/source/.env | findstr DISCORD_WEBHOOK_URL
   ```
2. Monitor service is healthy:
   ```bash
   docker compose ps
   ```
3. Look for errors in logs:
   ```bash
   docker compose logs --tail=100 monitor | findstr /i "error webhook discord"
   ```

### **Auto-Checkout Not Triggering**
**Check:**
1. Auto-checkout is enabled:
   ```bash
   docker compose exec monitor cat /app/source/.env | findstr AUTO_CHECKOUT_ENABLED
   ```
   Should show: `AUTO_CHECKOUT_ENABLED=true`

2. Dry run mode is off:
   ```bash
   docker compose exec monitor cat /app/source/.env | findstr AUTO_CHECKOUT_DRY_RUN
   ```
   Should show: `AUTO_CHECKOUT_DRY_RUN=false`

3. Keywords are configured:
   ```bash
   docker compose exec monitor cat /app/source/.env | findstr AUTO_CHECKOUT_INCLUDE_KEYWORDS
   ```
   Should show: `AUTO_CHECKOUT_INCLUDE_KEYWORDS=weller,blantons,...`

### **Payment Info Not Working**
**After updating payment info in UI:**
1. ✅ Click "Save to Container" in UI
2. ✅ Run: `docker compose up -d --force-recreate monitor`
3. ✅ Wait 30 seconds for full restart
4. ✅ Test with "🧪 Test Checkout" button

**Verify payment info is saved:**
```bash
docker compose exec monitor cat /app/source/.env | findstr CHECKOUT_FIRST_NAME
```

---

## 📱 Discord Notification Examples

### **1️⃣ Back in Stock (Keyword Match - Auto-Checkout Enabled)**
```
🟢 Back in Stock: Weller Full Proof
Price: $49.99
Current quantity: 120

🤖 Auto-checkout enabled (keyword match)
🔗 [⚡ INSTANT CHECKOUT](link)
↑ Click above for instant checkout ↑
```
**What happens next:** Auto-checkout runs automatically, you'll get checkout status notifications below ⬇️

---

### **2️⃣ Back in Stock (No Keyword - Manual Only)**
```
🔵 Back in Stock: Tito's Vodka 750ml
Price: $19.99
Current quantity: 500

👤 Manual checkout available
🔗 [⚡ INSTANT CHECKOUT](link)
↑ Click above for instant checkout ↑
```
**What happens next:** Nothing automatic - you must click the link to checkout.

---

### **3️⃣ Auto-Checkout Success (First Attempt) ✅**
```
🎉 Checkout Success - Weller Full Proof
✅ Checkout completed successfully after 1 attempt(s)!

Product: Weller Full Proof
Price: $49.99
Product ID: 123456
URL: https://www.finewineandgoodspirits.com/...
Timestamp: Oct 21, 2025 10:30 AM
```
**Total notifications received: 2**
1. "Back in Stock" (detection)
2. "Checkout Success" (completed)

---

### **4️⃣ Auto-Checkout Success (After Retry) ⚠️→✅**
```
⚠️ Checkout Retry 1/3 - Blanton's Single Barrel
Attempt 1 failed: timeout. Retrying in 30s...

Product: Blanton's Single Barrel
Price: $59.99
Product ID: 456789
URL: https://www.finewineandgoodspirits.com/...
Timestamp: Oct 21, 2025 10:31 AM
```
*30 seconds later...*
```
🎉 Checkout Success - Blanton's Single Barrel
✅ Checkout completed successfully after 2 attempt(s)!

Product: Blanton's Single Barrel
Price: $59.99
Product ID: 456789
URL: https://www.finewineandgoodspirits.com/...
Timestamp: Oct 21, 2025 10:31:30 AM
```
**Total notifications received: 3**
1. "Back in Stock" (detection)
2. "Checkout Retry 1/3" (first attempt failed)
3. "Checkout Success" (second attempt succeeded)

---

### **5️⃣ Auto-Checkout Failed (All Attempts) ❌**
```
⚠️ Checkout Retry 1/3 - Pappy Van Winkle 23yr
Attempt 1 failed: Out of stock. Retrying in 30s...
```
*30 seconds later...*
```
⚠️ Checkout Retry 2/3 - Pappy Van Winkle 23yr
Attempt 2 failed: Out of stock. Retrying in 30s...
```
*30 seconds later...*
```
⚠️ Checkout Retry 3/3 - Pappy Van Winkle 23yr
Attempt 3 failed: Out of stock. Retrying in 30s...
```
*30 seconds later...*
```
❌ Checkout Failed - Pappy Van Winkle 23yr
❌ All 4 attempts failed. Final error: Out of stock

Product: Pappy Van Winkle 23yr
Price: $299.99
Product ID: 789012
URL: https://www.finewineandgoodspirits.com/...
Timestamp: Oct 21, 2025 10:33:30 AM
```
**Total notifications received: 5**
1. "Back in Stock" (detection)
2. "Checkout Retry 1/3" (attempt 1 failed)
3. "Checkout Retry 2/3" (attempt 2 failed)
4. "Checkout Retry 3/3" (attempt 3 failed)
5. "Checkout Failed" (all 4 attempts exhausted)

---

## 📊 Complete Auto-Checkout Flow Timeline

**Example: Weller Full Proof detected at 10:30:00 AM**

```
10:30:00 AM  🔍 Monitor detects product back in stock
             └─> Quantity changed: 0 → 120

10:30:01 AM  📢 Discord notification #1: "Back in Stock"
             └─> Includes manual checkout link

10:30:02 AM  🤖 Auto-checkout triggered (keyword match found)
             └─> Starting checkout process...

10:30:15 AM  ❌ Attempt 1 failed (timeout)
             └─> Discord notification #2: "Checkout Retry 1/3"

10:30:45 AM  🔄 Retry after 30s delay
             └─> Starting checkout process...

10:31:02 AM  ❌ Attempt 2 failed (page load error)
             └─> Discord notification #3: "Checkout Retry 2/3"

10:31:32 AM  🔄 Retry after 30s delay
             └─> Starting checkout process...

10:31:55 AM  ✅ Attempt 3 SUCCESSFUL!
             └─> Discord notification #4: "Checkout Success"
             └─> Order placed! 🎉
```

**Total time:** ~2 minutes (including 2 retries)
**Total Discord notifications:** 4 (1 detection + 2 retries + 1 success)

---

## 🔧 Maintenance Commands

### **Restart All Services**
```bash
docker compose restart
```

### **Restart Monitor Only**
```bash
docker compose restart monitor
```

### **Rebuild After Code Changes**
```bash
docker compose up -d --build --force-recreate
```

### **Stop Everything**
```bash
docker compose down
```

### **Start Everything**
```bash
docker compose up -d
```

### **View Resource Usage**
```bash
docker stats
```

---

## 📖 Additional Resources

- **Full Verification:** See `NOTIFICATION-AND-CHECKOUT-FLOW-VERIFICATION.md`
- **User Guide:** See `FWGS-USER-GUIDE.md`
- **Client Setup:** See `CLIENT-SETUP-GUIDE.md`

---

## 💡 Pro Tips

1. **Keep logs running in separate terminal:**
   - Terminal 1: `docker compose logs -f monitor`
   - Terminal 2: Run other commands

2. **Save logs to file (PowerShell):**
   ```powershell
   docker compose logs monitor | Out-File -FilePath monitor-logs.txt
   ```

3. **Search logs for specific product:**
   ```powershell
   docker compose logs monitor | Select-String -Pattern "Weller"
   ```

4. **Monitor multiple services at once:**
   ```bash
   docker compose logs -f monitor backend
   ```

5. **Check last hour of activity:**
   ```bash
   docker compose logs --since 1h monitor
   ```

---

**Happy Monitoring! 🚀**

