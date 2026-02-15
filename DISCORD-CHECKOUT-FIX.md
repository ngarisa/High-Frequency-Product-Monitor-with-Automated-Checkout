# ✅ Fix Discord Instant Checkout from Any Device

## 🎯 **Goal**
Make Discord checkout links work from any device (mobile, other laptops, etc.) - not just the container host.

---

## 🔍 **The Problem**

**Current behavior:**
- Discord notifications contain links like: `http://127.0.0.1:3001/checkout?pid=12345`
- When clicked from another device, `127.0.0.1` refers to **that device's** localhost, not the server
- Result: ❌ Checkout fails from other devices

**Why it worked on mobile:**
- Likely your phone was on the same network and the link resolved correctly
- Or Discord handled it differently
- Inconsistent behavior

---

## ✅ **The Solution**

Set `FAST_CHECKOUT_BASE` to your server's IP address or hostname instead of `127.0.0.1`.

---

## 📋 **Step-by-Step Fix**

### **Option A: Use IP Address (Quick Fix)**

**Step 1: Find Your Server's IP Address**

On the Windows laptop running the container, open PowerShell:

```powershell
ipconfig
```

Look for your active network adapter and note the **IPv4 Address**:
```
IPv4 Address. . . . . . . . . . . . : 192.168.1.100
```

**Step 2: Update Environment Variable**

Edit `product-monitor-service-main 4/.env` and add or update:

```bash
# Fast checkout server - use server IP so links work from any device
FAST_CHECKOUT_BASE=http://192.168.1.100:3001
```

**Replace `192.168.1.100` with YOUR actual IP address!**

**Step 3: Allow Firewall Port**

On the Windows laptop, open PowerShell as Administrator:

```powershell
# Allow checkout port through firewall
New-NetFirewallRule -DisplayName "FWGS Checkout" -Direction Inbound -LocalPort 3001 -Protocol TCP -Action Allow
```

**Step 4: Restart Monitor Service**

```bash
docker compose restart monitor
```

**Step 5: Test**

1. Wait for next Discord notification (or trigger test notification)
2. Check the checkout link - should be: `http://192.168.1.100:3001/checkout?pid=...`
3. Click from another device - should work! ✅

---

### **Option B: Use Hostname (Better for WiFi Changes)**

If your IP changes when you switch WiFi networks, use a hostname instead:

**Step 1: Set Computer Hostname (Windows)**

1. Open "System Properties"
2. Click "Change settings"
3. Click "Change..." next to Computer Name
4. Set a simple name like `FWGS-SERVER`
5. Restart if prompted

**Step 2: Update Environment Variable**

Edit `product-monitor-service-main 4/.env`:

```bash
# Fast checkout server - use hostname so it works across WiFi changes
FAST_CHECKOUT_BASE=http://FWGS-SERVER:3001
```

**Replace `FWGS-SERVER` with YOUR computer's hostname!**

**Step 3: Restart Monitor Service**

```bash
docker compose restart monitor
```

**Step 4: Test**

Same as Option A - checkout links will now use hostname instead of IP.

**Note:** Other devices must be on the same network to resolve the hostname.

---

## 🌐 **WiFi Network Changes - What Happens?**

### **If Using IP Address (Option A):**

**When you switch WiFi networks:**
- ❌ Your IP address will likely change (e.g., from `192.168.1.100` to `192.168.2.50`)
- ❌ Discord checkout links will break (point to old IP)
- ✅ **Container does NOT need restart** - it will keep running
- ⚠️ **But you need to:**
  1. Get new IP: `ipconfig`
  2. Update `.env` file: `FAST_CHECKOUT_BASE=http://NEW-IP:3001`
  3. Restart monitor: `docker compose restart monitor`

**How to Avoid IP Changes:**
- Set a **static IP** on your Windows laptop (in network adapter settings)
- Then IP won't change when switching WiFi networks

---

### **If Using Hostname (Option B - Recommended):**

**When you switch WiFi networks:**
- ✅ Hostname stays the same (`FWGS-SERVER`)
- ✅ Discord checkout links continue working
- ✅ **No container restart needed**
- ✅ **No config changes needed**
- ⚠️ **BUT:** Other devices must be on the same network to resolve the hostname

**Best Practice:** Use hostname for stability across network changes!

---

## 📝 **Summary**

### **Quick Fix (IP Address):**
1. Get server IP: `ipconfig`
2. Add to `.env`: `FAST_CHECKOUT_BASE=http://YOUR-IP:3001`
3. Allow firewall port 3001
4. Restart: `docker compose restart monitor`
5. ✅ Discord links now work from any device

### **Best Practice (Hostname):**
1. Set computer hostname (e.g., `FWGS-SERVER`)
2. Add to `.env`: `FAST_CHECKOUT_BASE=http://FWGS-SERVER:3001`
3. Restart: `docker compose restart monitor`
4. ✅ Works across WiFi changes without updates

### **WiFi Changes:**
- **Container:** Does NOT need restart when WiFi changes
- **Using IP:** Need to update IP in `.env` and restart monitor when IP changes
- **Using Hostname:** No changes needed - just works! ✅

---

## 🐛 **Troubleshooting**

### **Checkout link still doesn't work from other device**

**Check 1: Verify FAST_CHECKOUT_BASE is set**
```bash
# Check if it's in .env
grep FAST_CHECKOUT_BASE product-monitor-service-main\ 4/.env
```

**Check 2: Verify it's not using 127.0.0.1**
```bash
# Should NOT see 127.0.0.1
docker compose logs monitor | grep -i "checkout"
```

**Check 3: Test direct access**
From another device, try: `http://YOUR-IP:3001/status`
- Should return: `{"ok":true}`
- If connection refused, check firewall

**Check 4: Verify firewall rule exists**
```powershell
Get-NetFirewallRule -DisplayName "FWGS Checkout"
```

---

## ✅ **What This Fixes**

**Before:**
- ❌ Discord checkout links use `127.0.0.1:3001`
- ❌ Only works when clicked from container host
- ❌ Fails from other laptops/devices
- ⚠️ Sometimes works on mobile (inconsistent)

**After:**
- ✅ Discord checkout links use server IP/hostname
- ✅ Works from any device on the network
- ✅ Works from mobile
- ✅ Works from other laptops
- ✅ Consistent behavior

---

## 📌 **Important Notes**

1. **Keywords Editing:** Still only from `localhost:8080` on the container host (as you wanted)
2. **One Container Only:** This fix doesn't change that - still one container approach
3. **Network Access:** Both devices must be on the same network (local network or VPN)
4. **Firewall:** Must allow port 3001 through Windows Firewall
5. **WiFi Changes:** Using hostname avoids needing updates when IP changes

---

## 🎉 **Done!**

After applying this fix:
- Discord notifications will have checkout links that work from any device
- No need to access UI from other devices (keywords editing stays localhost-only)
- Container doesn't need restart for WiFi changes (if using hostname)

