# 🖥️ Complete Hostname Setup Guide for Discord Checkout

## 🎯 **Goal**
Set up your Windows computer to use a hostname for checkout links, so Discord checkout works from any device and survives WiFi network changes.

---

## 📋 **Part 1: Find Your Current Computer Hostname**

### **Method 1: Using PowerShell (Easiest)**

1. **Open PowerShell:**
   - Press `Windows Key + X`
   - Click "Windows PowerShell" or "Terminal"
   - Or search "PowerShell" in Start menu

2. **Run this command:**
   ```powershell
   $env:COMPUTERNAME
   ```

3. **You'll see something like:**
   ```
   DESKTOP-ABC123
   ```
   **This is your current hostname!** ✅

### **Method 2: Using Command Prompt**

1. **Open Command Prompt:**
   - Press `Windows Key + R`
   - Type `cmd` and press Enter

2. **Run this command:**
   ```cmd
   hostname
   ```

3. **You'll see your hostname:**
   ```
   DESKTOP-ABC123
   ```

### **Method 3: Using System Properties (GUI)**

1. **Open System Properties:**
   - Press `Windows Key + X`
   - Click "System"
   - Or: Right-click "This PC" → "Properties"

2. **Look for "Computer name":**
   - You'll see something like: `DESKTOP-ABC123`
   - This is your current hostname

---

## ✏️ **Part 2: Set or Change Your Hostname (Optional)**

**Note:** You can use your existing hostname (like `DESKTOP-ABC123`), or set a simpler one (like `FWGS-SERVER`).

### **Option A: Keep Your Current Hostname**

If your current hostname is fine (e.g., `DESKTOP-ABC123`), you can use it as-is. Just write it down!

**Pros:**
- ✅ No changes needed
- ✅ Works immediately

**Cons:**
- ❌ Hostname might be long or confusing
- ❌ Harder to remember

### **Option B: Set a Simple Hostname (Recommended)**

**Step 1: Open System Properties**

1. Press `Windows Key + X`
2. Click "System"
3. Click "Rename this PC" (or "Advanced system settings" → "Change")

**Alternative Method:**
1. Press `Windows Key + R`
2. Type `sysdm.cpl` and press Enter
3. Click "Change..." button next to "Computer name"

**Step 2: Change Computer Name**

1. You'll see your current computer name (e.g., `DESKTOP-ABC123`)
2. Type a new name (e.g., `FWGS-SERVER` or `FWGS-LAPTOP`)
   - **Rules:**
     - Max 15 characters
     - Only letters, numbers, and hyphens
     - No spaces or special characters
     - Examples: `FWGS-SERVER`, `FWGS-LAPTOP`, `MY-FWGS-PC`
3. Click "OK"

**Step 3: Restart Computer**

1. Windows will prompt you to restart
2. Click "Restart Now"
3. Wait for computer to restart

**Step 4: Verify New Hostname**

After restart, open PowerShell and run:
```powershell
$env:COMPUTERNAME
```

You should see your new hostname!

---

## ⚙️ **Part 3: Configure the Application**

### **Step 1: Open the .env File**

1. Navigate to your project folder:
   ```
   C:\Users\[YOUR USER]\Desktop\FWGS\e6a9928a-c7b9-498d-b946-f48ba65d5711\product-monitor-service-main 4
   ```

2. **Open `.env` file:**
   - Right-click `.env`
   - Select "Open with" → "Notepad" (or any text editor)

### **Step 2: Add or Update FAST_CHECKOUT_BASE**

**Find or add this line:**

```bash
# Fast checkout server - use hostname so it works from any device and survives WiFi changes
FAST_CHECKOUT_BASE=http://FWGS-SERVER:3001
```

**Replace `FWGS-SERVER` with YOUR actual hostname!**

**Examples:**
- If your hostname is `DESKTOP-ABC123`:
  ```bash
  FAST_CHECKOUT_BASE=http://DESKTOP-ABC123:3001
  ```

- If your hostname is `FWGS-LAPTOP`:
  ```bash
  FAST_CHECKOUT_BASE=http://FWGS-LAPTOP:3001
  ```

### **Step 3: Save the File**

1. Press `Ctrl + S` to save
2. Close the file

---

## 🔥 **Part 4: Configure Windows Firewall**

### **Step 1: Open PowerShell as Administrator**

1. **Right-click Start button** (or press `Windows Key + X`)
2. Click **"Windows PowerShell (Admin)"** or **"Terminal (Admin)"**
3. Click **"Yes"** when prompted for permission

### **Step 2: Allow Port 3001 Through Firewall**

Run this command:
```powershell
New-NetFirewallRule -DisplayName "FWGS Checkout" -Direction Inbound -LocalPort 3001 -Protocol TCP -Action Allow
```

**You should see:**
```
Name                  : FWGS Checkout
DisplayName           : FWGS Checkout
Description           :
DisplayGroup          :
Group                 :
Enabled               : True
Platform              : {}
Profile               : Any
Direction             : Inbound
...
```

### **Step 3: Verify Firewall Rule Was Created**

Run this to check:
```powershell
Get-NetFirewallRule -DisplayName "FWGS Checkout"
```

You should see the rule listed.

---

## 🐳 **Part 5: Restart the Monitor Service**

### **Step 1: Navigate to Project Directory**

Open PowerShell (regular, not admin) and navigate to your project:

```powershell
cd "C:\Users\[YOUR USER]\Desktop\FWGS\e6a9928a-c7b9-498d-b946-f48ba65d5711"
```

### **Step 2: Restart Monitor Service**

```powershell
docker compose restart monitor
```

**You should see:**
```
[+] Restarting monitor ... done
```

### **Step 3: Verify It's Running**

```powershell
docker compose ps
```

You should see all 3 containers (ui, backend, monitor) showing "Up".

---

## 🧪 **Part 6: Test the Setup**

### **Test 1: Verify Hostname is Accessible**

**From the same computer (Windows laptop):**

1. Open browser
2. Go to: `http://FWGS-SERVER:3001/status`
   (Replace `FWGS-SERVER` with your actual hostname)

3. **Expected result:**
   ```json
   {"ok":true}
   ```

**If this works:** ✅ Hostname is set up correctly!

**If this doesn't work:**
- Check that hostname is correct (run `$env:COMPUTERNAME` again)
- Check firewall rule exists
- Try using IP address temporarily to verify port is accessible

### **Test 2: Verify from Another Device**

**From another device on the same network (phone, laptop, etc.):**

1. Open browser
2. Go to: `http://FWGS-SERVER:3001/status`
   (Use the same hostname from your Windows laptop)

3. **Expected result:**
   ```json
   {"ok":true}
   ```

**If this works:** ✅ Perfect! Hostname is accessible from other devices!

**If this doesn't work:**
- Make sure both devices are on the **same WiFi network**
- Check Windows Firewall rule is active
- Try pinging the hostname from the other device to verify network connectivity

### **Test 3: Verify Discord Checkout Links**

1. **Trigger a test notification** or wait for a real product notification
2. **Check the checkout link in Discord:**
   - Should show: `http://FWGS-SERVER:3001/checkout?pid=...`
   - NOT: `http://127.0.0.1:3001/checkout?pid=...`
3. **Click the link from another device**
4. **Expected:** Checkout should trigger on the server!

---

## 🔍 **How It Works: Technical Explanation**

### **What is a Hostname?**

A **hostname** is a human-readable name that identifies your computer on a network. Think of it like a nickname that other devices can use to find your computer.

**Example:**
- Instead of remembering `192.168.1.100` (IP address)
- You can use `FWGS-SERVER` (hostname)
- Much easier to remember!

### **How Does Hostname Resolution Work?**

1. **When you click a link like `http://FWGS-SERVER:3001/checkout`:**
   - Your device asks: "Where is FWGS-SERVER?"
   - Your router/DNS responds: "FWGS-SERVER is at 192.168.1.100"
   - Your device connects to `192.168.1.100:3001`

2. **The IP address can change, but the hostname stays the same:**
   - Today: `FWGS-SERVER` → `192.168.1.100`
   - Tomorrow (different WiFi): `FWGS-SERVER` → `192.168.2.50`
   - The link still works because it uses the hostname!

### **Why Does This Work Across WiFi Changes?**

**With IP Address (breaks when WiFi changes):**
```
Old WiFi: http://192.168.1.100:3001/checkout  ✅ Works
New WiFi: http://192.168.1.100:3001/checkout  ❌ Fails (wrong IP)
```

**With Hostname (works across WiFi changes):**
```
Old WiFi: http://FWGS-SERVER:3001/checkout  ✅ Works
New WiFi: http://FWGS-SERVER:3001/checkout  ✅ Works (finds new IP automatically)
```

The hostname automatically resolves to whatever IP address your computer has on the current network!

### **Network Requirements**

**For hostname to work:**
1. ✅ Both devices must be on the **same local network** (same WiFi/router)
2. ✅ Windows computer must have network discovery enabled (usually enabled by default)
3. ✅ Other devices can resolve Windows hostnames (works automatically on most networks)

**If devices are on different networks:**
- Hostname won't resolve across internet
- Would need VPN or port forwarding (not recommended for security)

---

## 🌐 **WiFi Network Changes: What Happens?**

### **Scenario 1: Switching WiFi Networks**

**Before (using IP address):**
1. Connected to WiFi A: IP = `192.168.1.100`
2. Discord link: `http://192.168.1.100:3001/checkout`
3. Switch to WiFi B: IP = `192.168.2.50`
4. Old Discord link: `http://192.168.1.100:3001/checkout` ❌ **BROKEN**
5. Need to update `.env` and restart monitor

**After (using hostname):**
1. Connected to WiFi A: Hostname = `FWGS-SERVER` → resolves to `192.168.1.100`
2. Discord link: `http://FWGS-SERVER:3001/checkout`
3. Switch to WiFi B: Hostname = `FWGS-SERVER` → resolves to `192.168.2.50`
4. Old Discord link: `http://FWGS-SERVER:3001/checkout` ✅ **STILL WORKS!**
5. No changes needed!

### **Scenario 2: Container Restart**

**Does the container need restart when WiFi changes?**

**Answer: NO!** ✅

**Why:**
- The container keeps running when you switch WiFi
- The hostname resolution happens **outside** the container
- Your device automatically resolves `FWGS-SERVER` to the new IP
- No container restart needed!

**Only restart if:**
- You change the `.env` file (like updating `FAST_CHECKOUT_BASE`)
- You change the hostname on Windows
- Otherwise, no restart needed!

---

## 🐛 **Troubleshooting**

### **Problem: Can't Access `http://FWGS-SERVER:3001/status`**

**Check 1: Verify Hostname**
```powershell
$env:COMPUTERNAME
```
Make sure you're using the exact hostname shown.

**Check 2: Verify Firewall Rule**
```powershell
Get-NetFirewallRule -DisplayName "FWGS Checkout"
```
Should show the rule. If not, create it again.

**Check 3: Try IP Address Instead**
1. Get IP: `ipconfig`
2. Try: `http://YOUR-IP:3001/status`
3. If IP works but hostname doesn't, it's a hostname resolution issue

**Check 4: Enable Network Discovery (Windows)**
1. Open "Network and Sharing Center"
2. Click "Change advanced sharing settings"
3. Enable "Network discovery" for your current network profile
4. Save changes

**Check 5: From Another Device**
- Make sure both devices are on the same WiFi network
- Try pinging the hostname: `ping FWGS-SERVER`
- If ping fails, hostname resolution isn't working on that network

### **Problem: Discord Links Still Show `127.0.0.1`**

**Check 1: Verify .env File**
```powershell
# Check if FAST_CHECKOUT_BASE is set
Get-Content "product-monitor-service-main 4\.env" | Select-String "FAST_CHECKOUT_BASE"
```
Should show: `FAST_CHECKOUT_BASE=http://FWGS-SERVER:3001`

**Check 2: Verify Monitor Service Restarted**
```powershell
docker compose ps monitor
```
Should show "Up" and recent restart time.

**Check 3: Check Monitor Logs**
```powershell
docker compose logs monitor | Select-String "FAST_CHECKOUT_BASE"
```
Should show your hostname URL.

**Check 4: Wait for New Notification**
- Old notifications still have old links
- New notifications will have the correct hostname
- Trigger a test notification to verify

### **Problem: Works on Same Computer, Not from Other Device**

**This is usually a network/firewall issue:**

**Check 1: Same Network?**
- Both devices must be on the same WiFi/router
- Can't work across different networks (unless using VPN)

**Check 2: Windows Firewall**
- Make sure port 3001 is allowed
- Try temporarily disabling firewall to test (then re-enable!)

**Check 3: Router/Firewall**
- Some routers block device-to-device communication
- Check router settings for "AP Isolation" or "Client Isolation"
- Disable if enabled

**Check 4: Windows Network Profile**
- Make sure network is set to "Private" not "Public"
- Open "Network and Sharing Center"
- Check network type

---

## ✅ **Complete Checklist**

Use this checklist to ensure everything is set up:

- [ ] Found current hostname using `$env:COMPUTERNAME`
- [ ] (Optional) Changed hostname to something simpler (e.g., `FWGS-SERVER`)
- [ ] Restarted computer after changing hostname (if changed)
- [ ] Updated `.env` file with `FAST_CHECKOUT_BASE=http://YOUR-HOSTNAME:3001`
- [ ] Saved `.env` file
- [ ] Created Windows Firewall rule for port 3001
- [ ] Restarted monitor service: `docker compose restart monitor`
- [ ] Verified monitor is running: `docker compose ps`
- [ ] Tested from same computer: `http://YOUR-HOSTNAME:3001/status` works
- [ ] Tested from another device: `http://YOUR-HOSTNAME:3001/status` works
- [ ] Received new Discord notification with correct hostname in link
- [ ] Clicked Discord checkout link from another device - works!

---

## 📝 **Quick Reference Commands**

**Find hostname:**
```powershell
$env:COMPUTERNAME
```

**Update .env:**
```bash
FAST_CHECKOUT_BASE=http://YOUR-HOSTNAME:3001
```

**Allow firewall:**
```powershell
New-NetFirewallRule -DisplayName "FWGS Checkout" -Direction Inbound -LocalPort 3001 -Protocol TCP -Action Allow
```

**Restart monitor:**
```powershell
docker compose restart monitor
```

**Test from browser:**
```
http://YOUR-HOSTNAME:3001/status
```

---

## 🎉 **You're Done!**

Once you've completed all steps:

1. ✅ **Discord checkout links work from any device**
2. ✅ **Survives WiFi network changes** (no updates needed)
3. ✅ **Container doesn't need restart** when switching WiFi
4. ✅ **Hostname is easier to remember** than IP address

**Enjoy seamless checkout from any device!** 🚀

