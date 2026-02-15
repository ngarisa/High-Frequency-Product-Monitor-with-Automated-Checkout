# ☁️ Cloudflare Tunnel Setup Guide - Complete Step-by-Step

## 🎯 **What This Does**

After setup, your Discord checkout links will work from:
- ✅ **Any device** (mobile, laptop, tablet)
- ✅ **Any network** (different WiFi, mobile data, anywhere in the world)
- ✅ **No restart needed** when you move to different WiFi networks
- ✅ **One container only** - keeps your setup simple

---

## 📋 **Prerequisites**

Before starting, make sure:
- ✅ Docker containers are running (`docker compose ps` shows all 3 containers "Up")
- ✅ You have a free Cloudflare account (we'll create one in Step 2)
- ✅ Windows laptop is connected to internet

---

## 🔧 **Step-by-Step Setup**

### **STEP 1: Download Cloudflare Tunnel**

1. **Open PowerShell** (Windows Key + X → "Windows PowerShell")

2. **Navigate to your Desktop:**
   ```powershell
   cd Desktop
   ```

3. **Create a folder for Cloudflare:**
   ```powershell
   New-Item -ItemType Directory -Path "C:\cloudflared" -Force
   ```

4. **Download cloudflared:**
   ```powershell
   Invoke-WebRequest -Uri "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe" -OutFile "C:\cloudflared\cloudflared.exe"
   ```

5. **Verify download:**
   ```powershell
   C:\cloudflared\cloudflared.exe --version
   ```
   
   You should see version information. ✅

---

### **STEP 2: Create Cloudflare Account (Free)**

1. **Open browser** and go to: https://one.dash.cloudflare.com/

2. **Click "Sign up"** (or "Log in" if you already have an account)

3. **Sign up with:**
   - Email address
   - Password
   - **No credit card required** ✅

4. **Complete email verification** if prompted

5. **You'll see the Cloudflare dashboard** - you're ready!

---

### **STEP 3: Log In to Cloudflare from Your Computer**

1. **Open PowerShell** (as regular user, not admin)

2. **Navigate to Cloudflare folder:**
   ```powershell
   cd C:\cloudflared
   ```

3. **Authenticate:**
   ```powershell
   .\cloudflared.exe tunnel login
   ```

4. **A browser window will open automatically:**
   - Click "Authorize" or "Allow"
   - You'll see "Success!" message
   - Close the browser window

5. **Back in PowerShell, you should see:**
   ```
   You have successfully logged in.
   ```
   ✅ **Step complete!**

---

### **STEP 4: Create the Tunnel**

1. **Still in PowerShell** (in `C:\cloudflared` folder):

2. **Create tunnel:**
   ```powershell
   .\cloudflared.exe tunnel create fwgs-checkout
   ```

3. **You'll see output like:**
   ```
   Created tunnel fwgs-checkout with id abc123-def456-ghi789
   ```
   
   **Write down the ID!** (or just remember it starts with letters/numbers)

4. **A file was created:** `C:\cloudflared\<TUNNEL-ID>.json`
   - This file contains your tunnel credentials
   - We'll use it in the next step

---

### **STEP 5: Configure the Tunnel**

1. **Find your tunnel credentials file:**
   ```powershell
   Get-ChildItem C:\cloudflared\*.json
   ```
   
   You'll see a file like: `abc123-def456-ghi789.json`
   **Copy this filename!**

2. **Create config file:**
   ```powershell
   notepad C:\cloudflared\config.yml
   ```

3. **When Notepad opens, paste this:**
   ```yaml
   tunnel: fwgs-checkout
   credentials-file: C:\cloudflared\<YOUR-TUNNEL-ID>.json
   
   ingress:
     - hostname: fwgs-checkout.trycloudflare.com
       service: http://localhost:3001
     - service: http_status:404
   ```

4. **Replace `<YOUR-TUNNEL-ID>` with your actual filename:**
   - Example: If file is `abc123-def456-ghi789.json`
   - Use: `credentials-file: C:\cloudflared\abc123-def456-ghi789.json`

5. **Save the file:**
   - Press `Ctrl + S`
   - Close Notepad

---

### **STEP 6: Test the Tunnel (Quick Test)**

1. **Still in PowerShell** (in `C:\cloudflared` folder):

2. **Run the tunnel:**
   ```powershell
   .\cloudflared.exe tunnel run fwgs-checkout
   ```

3. **You'll see output like:**
   ```
   +--------------------------------------------------------------------------------------------+
   |  Your quick Tunnel has been created! Visit it at (it may take some time to be reachable): |
   |  https://fwgs-checkout-abc123-def456.trycloudflare.com                                    |
   +--------------------------------------------------------------------------------------------+
   ```

4. **Copy the URL shown!** (the `https://fwgs-checkout-...` one)
   **This is your permanent checkout URL!** ✅

5. **Test it in browser:**
   - Open a new browser window
   - Go to: `https://YOUR-URL/status`
   - Should see: `{"ok":true}`
   - ✅ **If this works, setup is correct!**

6. **Press `Ctrl + C` in PowerShell to stop the tunnel** (we'll make it run automatically next)

---

### **STEP 7: Make Tunnel Run Automatically (Windows Service)**

1. **Close the PowerShell window** (if tunnel is still running)

2. **Open PowerShell as Administrator:**
   - Right-click Start button
   - Click "Windows PowerShell (Admin)" or "Terminal (Admin)"
   - Click "Yes" when prompted

3. **Navigate to Cloudflare folder:**
   ```powershell
   cd C:\cloudflared
   ```

4. **Install as Windows Service:**
   ```powershell
   .\cloudflared.exe service install
   ```

5. **Start the service:**
   ```powershell
   net start cloudflared
   ```

6. **Verify it's running:**
   ```powershell
   Get-Service cloudflared
   ```
   
   Should show: `Status: Running` ✅

7. **Test again:**
   - Open browser
   - Go to: `https://YOUR-URL/status`
   - Should still work!
   - ✅ **Tunnel is now running automatically!**

---

### **STEP 8: Update Your Application Configuration**

1. **Navigate to your project folder:**
   ```powershell
   cd "C:\Users\$env:USERNAME\Desktop\FWGS\e6a9928a-c7b9-498d-b946-f48ba65d5711\product-monitor-service-main 4"
   ```

2. **Open the `.env` file:**
   ```powershell
   notepad .env
   ```

3. **Find or add this line:**
   ```bash
   FAST_CHECKOUT_BASE=http://127.0.0.1:3001
   ```

4. **Replace it with your Cloudflare URL:**
   ```bash
   # Fast checkout server - Cloudflare Tunnel for remote access
   FAST_CHECKOUT_BASE=https://fwgs-checkout-abc123-def456.trycloudflare.com
   ```
   
   **Use YOUR actual URL from Step 6!**

5. **Remove the `http://` part if you see it - use `https://` instead**

6. **Save the file:**
   - Press `Ctrl + S`
   - Close Notepad

---

### **STEP 9: Restart Monitor Service**

1. **Open PowerShell** (regular, not admin)

2. **Navigate to your project:**
   ```powershell
   cd "C:\Users\$env:USERNAME\Desktop\FWGS\e6a9928a-c7b9-498d-b946-f48ba65d5711"
   ```

3. **Restart monitor service:**
   ```powershell
   docker compose restart monitor
   ```

4. **Verify it's running:**
   ```powershell
   docker compose ps
   ```
   
   Should show all 3 containers (ui, backend, monitor) as "Up" ✅

---

### **STEP 10: Test Everything**

1. **Wait for a new Discord notification** OR trigger a test notification

2. **Check the checkout link in Discord:**
   - Should show: `https://fwgs-checkout-abc123-def456.trycloudflare.com/checkout?pid=...`
   - NOT: `http://127.0.0.1:3001/checkout?pid=...`

3. **Test from same computer:**
   - Click the link
   - Should trigger checkout ✅

4. **Test from different device (mobile/other laptop):**
   - **Make sure it's on a DIFFERENT network** (mobile data, different WiFi)
   - Click the Discord checkout link
   - Should work! ✅

5. **Test the status endpoint:**
   - From any device: `https://YOUR-URL/status`
   - Should see: `{"ok":true}` ✅

---

## ✅ **Setup Complete!**

**What you've accomplished:**
- ✅ Cloudflare Tunnel installed and running
- ✅ Checkout accessible from anywhere in the world
- ✅ Discord links work from any device/network
- ✅ Automatic startup on boot

---

## 🌐 **WiFi Network Changes: What Happens?**

### **Question: Do I need to restart when moving to different WiFi?**

### **Answer: NO! ✅ You do NOT need to restart anything!**

**Here's why:**
- Cloudflare Tunnel creates a **public URL** on the internet
- This URL doesn't depend on your local WiFi IP address
- When you move to different WiFi:
  - ✅ Tunnel service keeps running
  - ✅ Container keeps running
  - ✅ Discord links keep working
  - ✅ No changes needed!

**Example:**
1. Setup at home WiFi → URL: `https://fwgs-checkout-abc123.trycloudflare.com`
2. Move to coffee shop WiFi → Same URL still works!
3. Move to friend's house WiFi → Same URL still works!
4. Use mobile hotspot → Same URL still works!

**No restart needed!** The tunnel handles everything automatically.

---

## 🔄 **When DO You Need to Restart?**

**Only restart if:**
1. You change the `.env` file (like updating `FAST_CHECKOUT_BASE`)
2. You stop/start Docker containers manually
3. You restart your computer (but everything auto-starts!)

**You do NOT need to restart for:**
- ❌ WiFi network changes
- ❌ Moving to different locations
- ❌ IP address changes
- ❌ Network changes

---

## 🛠️ **Managing the Tunnel**

### **Check if Tunnel is Running:**

```powershell
Get-Service cloudflared
```

Should show: `Status: Running`

### **Start Tunnel (if stopped):**

```powershell
net start cloudflared
```

### **Stop Tunnel:**

```powershell
net stop cloudflared
```

### **View Tunnel Logs:**

```powershell
Get-Content C:\cloudflared\cloudflared.log -Tail 50
```

---

## 🐛 **Troubleshooting**

### **Problem: Can't Access Cloudflare URL**

**Check 1: Is tunnel running?**
```powershell
Get-Service cloudflared
```

If not running:
```powershell
net start cloudflared
```

**Check 2: Is monitor container running?**
```powershell
docker compose ps monitor
```

If not running:
```powershell
docker compose restart monitor
```

**Check 3: Test locally first:**
```powershell
curl http://localhost:3001/status
```

Should return: `{"ok":true}`

If this doesn't work, your monitor service isn't running correctly.

---

### **Problem: Discord Links Still Show `127.0.0.1`**

**Check 1: Verify .env file:**
```powershell
Get-Content "product-monitor-service-main 4\.env" | Select-String "FAST_CHECKOUT_BASE"
```

Should show your Cloudflare URL (with `https://`)

**Check 2: Did you restart monitor?**
```powershell
docker compose restart monitor
```

**Check 3: Wait for new notification:**
- Old Discord notifications still have old links
- New notifications will have the Cloudflare URL
- Trigger a test notification to verify

---

### **Problem: Tunnel Service Won't Start**

**Check 1: Verify config file exists:**
```powershell
Test-Path C:\cloudflared\config.yml
```

Should return: `True`

**Check 2: Check config file format:**
```powershell
Get-Content C:\cloudflared\config.yml
```

Make sure:
- No typos in `tunnel:` name
- Credentials file path is correct
- YAML formatting is correct (spaces, not tabs)

**Check 3: Reinstall service:**
```powershell
cd C:\cloudflared
.\cloudflared.exe service uninstall
.\cloudflared.exe service install
net start cloudflared
```

---

### **Problem: URL Changed After Restart**

**This shouldn't happen** if you're using the same tunnel.

**If it does:**
1. Check if you're using the same tunnel name: `fwgs-checkout`
2. Verify config file hasn't changed
3. The URL should stay the same if everything is configured correctly

**If URL keeps changing:**
- Make sure you're using `tunnel run fwgs-checkout` (not creating new tunnels)
- Check that config file has correct tunnel name

---

## 📝 **Quick Reference**

### **Your Cloudflare URL:**
```
https://fwgs-checkout-abc123-def456.trycloudflare.com
```
(Replace with YOUR actual URL)

### **Important Files:**
- Config: `C:\cloudflared\config.yml`
- Credentials: `C:\cloudflared\<TUNNEL-ID>.json`
- .env file: `product-monitor-service-main 4\.env`

### **Key Commands:**
```powershell
# Check tunnel status
Get-Service cloudflared

# Start tunnel
net start cloudflared

# Stop tunnel
net stop cloudflared

# Restart monitor
docker compose restart monitor
```

---

## ✅ **Complete Setup Checklist**

Use this to verify everything is done:

- [ ] Cloudflare account created
- [ ] cloudflared downloaded to `C:\cloudflared`
- [ ] Logged in with `cloudflared tunnel login`
- [ ] Tunnel created: `fwgs-checkout`
- [ ] Config file created: `C:\cloudflared\config.yml`
- [ ] Tunnel tested manually (got URL)
- [ ] Windows service installed and started
- [ ] `.env` file updated with Cloudflare URL
- [ ] Monitor service restarted
- [ ] Tested from same computer - works
- [ ] Tested from different network/device - works
- [ ] Discord notification has correct URL

---

## 🎉 **You're All Set!**

**What works now:**
- ✅ Discord checkout links work from anywhere
- ✅ Mobile, laptop, tablet - all devices work
- ✅ Different WiFi networks - all work
- ✅ Mobile data - works
- ✅ Different cities - works
- ✅ **One container** - simple setup maintained
- ✅ **No restart needed** when changing WiFi

**Your setup:**
- One Docker container running (monitor, backend, ui)
- One Cloudflare Tunnel running as Windows service
- Discord links use Cloudflare URL (works globally)
- Everything auto-starts on boot

**Enjoy seamless checkout from anywhere in the world!** 🌍🚀

---

## 💡 **Pro Tips**

1. **Keep Cloudflare service running:**
   - It auto-starts on boot, but if you stop it, checkout won't work remotely
   - Check with `Get-Service cloudflared` if having issues

2. **Your URL is permanent:**
   - Once setup, the URL stays the same
   - Don't recreate tunnels (you'll get new URLs)

3. **Monitor both services:**
   - Docker containers: `docker compose ps`
   - Cloudflare Tunnel: `Get-Service cloudflared`
   - Both should be running

4. **Test regularly:**
   - Check `https://YOUR-URL/status` from different devices
   - Should always return `{"ok":true}`

---

**Questions? Check the troubleshooting section above or verify your setup matches the checklist!**

