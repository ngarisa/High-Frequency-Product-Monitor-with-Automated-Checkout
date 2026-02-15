# ⚡ Quick Fix: Remote Access & Instant Checkout

## 🎯 **Goal**
1. Access UI from another device to edit keywords
2. Fix instant checkout from UI on remote devices

---

## 📋 **Step-by-Step Fix**

### **Step 1: Find Your Server's IP Address**

On the Windows laptop running the containers, open PowerShell:

```powershell
ipconfig
```

Look for your active network adapter (usually "Ethernet adapter" or "Wireless LAN adapter") and note the **IPv4 Address**:

```
IPv4 Address. . . . . . . . . . . . : 192.168.1.100
```

**Write this down!** (Example: `192.168.1.100`)

---

### **Step 2: Update Docker Compose Configuration**

Edit `compose.yaml` and replace the UI service environment variables:

**FIND THIS (around line 66-70):**
```yaml
ui:
  environment:
    - NODE_ENV=production
    # Frontend uses localhost because calls are made from browser
    - VITE_API_BASE=http://localhost:8000
    - VITE_SIMPLE_CHECKOUT_BASE=http://localhost:3001
    - TZ=America/New_York
```

**REPLACE WITH (use your IP from Step 1):**
```yaml
ui:
  environment:
    - NODE_ENV=production
    # Frontend uses server IP for remote access
    - VITE_API_BASE=http://192.168.1.100:8000
    - VITE_SIMPLE_CHECKOUT_BASE=http://192.168.1.100:3001
    - TZ=America/New_York
```

**Replace `192.168.1.100` with YOUR actual IP address!**

---

### **Step 3: Update Fast Checkout Base URL**

Edit `product-monitor-service-main 4/.env` and add or update:

```bash
# Fast checkout server base URL (use server IP for remote access)
FAST_CHECKOUT_BASE=http://192.168.1.100:3001
```

**Again, replace `192.168.1.100` with YOUR actual IP address!**

---

### **Step 4: Allow Windows Firewall Ports**

On the Windows laptop, open PowerShell as Administrator:

```powershell
# Allow UI port
New-NetFirewallRule -DisplayName "FWGS UI" -Direction Inbound -LocalPort 8080 -Protocol TCP -Action Allow

# Allow API port
New-NetFirewallRule -DisplayName "FWGS API" -Direction Inbound -LocalPort 8000 -Protocol TCP -Action Allow

# Allow Checkout port
New-NetFirewallRule -DisplayName "FWGS Checkout" -Direction Inbound -LocalPort 3001 -Protocol TCP -Action Allow
```

---

### **Step 5: Rebuild and Restart Containers**

Navigate to your project directory and run:

```bash
docker compose down
docker compose up --build -d
```

Wait for containers to start (about 1-2 minutes).

---

### **Step 6: Test from Another Device**

From another device on the **same network**:

1. **Open browser** and go to:
   ```
   http://192.168.1.100:8080
   ```
   (Replace with your IP from Step 1)

2. **You should see:**
   - ✅ UI loads successfully
   - ✅ Can navigate to Settings → Monitor
   - ✅ Can edit keywords
   - ✅ Can see payment settings

3. **Test Instant Checkout:**
   - Go to Dashboard tab
   - Click "Test Checkout" button
   - Should trigger checkout on the server

---

## 🔍 **Verify It's Working**

### **Check 1: Containers Running**
```bash
docker compose ps
```

Should show all 3 containers (ui, backend, monitor) as "Up".

### **Check 2: Can Access from Remote Device**
From another device, test these URLs:
- `http://YOUR-IP:8080` - Should load UI
- `http://YOUR-IP:8000/docs` - Should show API docs
- `http://YOUR-IP:3001/status` - Should show `{"ok":true}`

### **Check 3: Checkout Links Use Correct IP**
1. Get a Discord notification with checkout link
2. Check the URL - should be `http://YOUR-IP:3001/checkout?pid=...`
3. NOT `http://127.0.0.1:3001` or `http://localhost:3001`

---

## ⚠️ **Important Notes**

### **If Your IP Address Changes:**

If your server gets a new IP address from DHCP:

1. **Find new IP:** `ipconfig`
2. **Update:** `compose.yaml` and `.env` file with new IP
3. **Rebuild:** `docker compose down && docker compose up --build -d`

### **For More Permanent Solution:**

Consider:
- Setting a **static IP** on your server
- Using a **hostname** instead of IP
- Setting up **VPN** for remote access

---

## 🐛 **Troubleshooting**

### **"Connection Refused" or Can't Connect**

**Check 1: Firewall**
```powershell
# Verify rules exist
Get-NetFirewallRule -DisplayName "FWGS*"
```

**Check 2: Containers Running**
```bash
docker compose ps
```

**Check 3: Correct IP Address**
- Make sure you're using the server's IP, not the client's IP
- Both devices must be on the same network

### **UI Loads But Can't Edit Keywords**

**Check 1: Backend API Accessible**
From remote device: `http://YOUR-IP:8000/docs`

**Check 2: API URL in Browser Console**
1. Open browser DevTools (F12)
2. Check Console tab for errors
3. Should see API calls to `http://YOUR-IP:8000`

### **Instant Checkout Still Not Working**

**Check 1: FAST_CHECKOUT_BASE in .env**
```bash
# Verify it's set correctly
grep FAST_CHECKOUT_BASE product-monitor-service-main\ 4/.env
```

**Check 2: Monitor Service Restarted**
```bash
docker compose restart monitor
```

**Check 3: Check Logs**
```bash
docker compose logs monitor | grep -i checkout
```

---

## ✅ **What This Fixes**

### **Before:**
- ❌ UI only accessible from server (localhost)
- ❌ Keywords can't be edited from other devices
- ❌ Instant checkout from UI fails on remote devices
- ✅ Discord checkout links work (sometimes, if on same network)

### **After:**
- ✅ UI accessible from any device on same network
- ✅ Keywords can be edited from any device
- ✅ Payment settings accessible from any device
- ✅ Instant checkout works from UI on any device
- ✅ Discord checkout links work from any device

---

## 🎉 **Success!**

Once you've completed these steps:

1. **Access UI from any device:** `http://YOUR-IP:8080`
2. **Edit keywords remotely:** Settings → Monitor tab
3. **Use instant checkout:** Works from both UI and Discord
4. **All features work:** Dashboard, Activity, Settings

**Remember:** Your server must be running and both devices must be on the same network!

