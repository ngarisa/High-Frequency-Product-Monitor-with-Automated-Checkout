# 🌐 Remote Access Solutions

## 📋 Two Issues to Solve:

1. **Access UI from Another Device** (to edit keywords)
2. **Fix Instant Checkout from Another Device** (Discord works, UI doesn't)

---

## 🔍 Root Cause Analysis

### **Issue 1: UI Not Accessible from Remote Devices**

**Problem:**
- Frontend is built with hardcoded `localhost` URLs:
  - `VITE_API_BASE=http://localhost:8000`
  - `VITE_SIMPLE_CHECKOUT_BASE=http://localhost:3001`
- These are baked into the build at **build time**
- When accessed from another device, the browser tries to connect to that device's `localhost`, not the server

**Evidence:**
- `compose.yaml` lines 69-70: Environment variables set to `localhost`
- `src/lib/api.ts` line 1: Defaults to `http://localhost:8000`
- `src/components/QuickCheckout.tsx` line 2: Defaults to `http://127.0.0.1:3001`

---

### **Issue 2: Instant Checkout from UI Fails**

**Problem:**
- Discord notifications work because:
  - Links use `FAST_CHECKOUT_BASE` (defaults to `http://127.0.0.1:3001`)
  - When clicked on phone via Discord, it might be on the same network
  - OR the link is somehow proxied/redirected
- UI checkout fails because:
  - Frontend code uses `VITE_SIMPLE_CHECKOUT_BASE=http://localhost:3001`
  - When accessed from another computer, `localhost` refers to that computer, not the server

**Evidence:**
- `product-monitor-service-main 4/product_monitor_service/notifier.py` line 30:
  ```python
  FAST_CHECKOUT_BASE = os.getenv("FAST_CHECKOUT_BASE", "http://127.0.0.1:3001")
  ```
- Discord links: `http://127.0.0.1:3001/checkout?pid=PRODUCT_ID`
- UI checkout: Uses same base URL but from wrong device context

---

## ✅ **Solution 1: Access UI from Another Device**

### **Option A: Use Server's IP Address (Recommended for Local Network)**

**Step 1: Find Server's IP Address**

On the server (Windows laptop running containers):
```powershell
ipconfig
```

Look for IPv4 address (e.g., `192.168.1.100`)

**Step 2: Update compose.yaml**

Modify the UI service environment variables:

```yaml
ui:
  build:
    context: .
    dockerfile: Dockerfile
  ports:
    - "8080:80"
  environment:
    - NODE_ENV=production
    # Replace localhost with your server's IP address
    - VITE_API_BASE=http://192.168.1.100:8000
    - VITE_SIMPLE_CHECKOUT_BASE=http://192.168.1.100:3001
    - TZ=America/New_York
```

**Step 3: Rebuild and Restart**

```bash
docker compose down
docker compose up --build -d
```

**Step 4: Access from Another Device**

From another device on the same network:
```
http://192.168.1.100:8080
```

**Limitation:** IP address changes if server gets new IP from DHCP. See Option B for dynamic solution.

---

### **Option B: Use Hostname (Better for Static Networks)**

**Step 1: Set Up Hostname (Windows)**

On the server:
1. Open "System Properties"
2. Change Computer Name (e.g., `FWGS-SERVER`)
3. Restart if needed

**Step 2: Update compose.yaml**

```yaml
ui:
  environment:
    - VITE_API_BASE=http://FWGS-SERVER:8000
    - VITE_SIMPLE_CHECKOUT_BASE=http://FWGS-SERVER:3001
```

**Step 3: Access from Another Device**

```
http://FWGS-SERVER:8080
```

**Note:** Other devices must be on the same network and able to resolve the hostname.

---

### **Option C: Use Runtime Environment Variables (Most Flexible)**

This requires code changes to support runtime configuration instead of build-time.

**Implementation:**
1. Create a config endpoint that returns API URLs
2. Frontend fetches config on load
3. No rebuild needed when IP changes

**Trade-off:** More complex, requires code changes.

---

## ✅ **Solution 2: Fix Instant Checkout from Remote Devices**

### **The Problem:**

1. **Discord Links:** Use `FAST_CHECKOUT_BASE` which defaults to `127.0.0.1:3001`
2. **UI Links:** Use `VITE_SIMPLE_CHECKOUT_BASE` which is `localhost:3001`
3. Both fail from remote devices because they point to the client's localhost, not the server

### **Solution: Make FAST_CHECKOUT_BASE Configurable**

**Step 1: Update Environment Variables**

In `product-monitor-service-main 4/.env`, add:

```bash
# Use server's IP address instead of localhost
FAST_CHECKOUT_BASE=http://192.168.1.100:3001
```

**OR** if using hostname:

```bash
FAST_CHECKOUT_BASE=http://FWGS-SERVER:3001
```

**Step 2: Verify in compose.yaml**

The monitor service should already load this:

```yaml
monitor:
  env_file:
    - "./product-monitor-service-main 4/.env"
```

**Step 3: Restart Monitor Service**

```bash
docker compose restart monitor
```

**Step 4: Test**

1. New Discord notifications will have checkout links with the correct IP
2. UI checkout links will also use the correct IP (if you fixed Solution 1)

---

## 🔧 **Complete Setup Guide**

### **For Access from Same Local Network:**

**1. On Server (Running Containers):**
```bash
# Get IP address
ipconfig
# Note the IPv4 address (e.g., 192.168.1.100)
```

**2. Update compose.yaml:**
```yaml
ui:
  environment:
    - VITE_API_BASE=http://192.168.1.100:8000
    - VITE_SIMPLE_CHECKOUT_BASE=http://192.168.1.100:3001
```

**3. Update product-monitor-service-main 4/.env:**
```bash
FAST_CHECKOUT_BASE=http://192.168.1.100:3001
```

**4. Rebuild:**
```bash
docker compose down
docker compose up --build -d
```

**5. From Another Device:**
- Open: `http://192.168.1.100:8080`
- Keywords editing should work
- Instant checkout should work

---

## 🌍 **For Internet Access (Remote/Public Access)**

### **Option 1: Port Forwarding + Dynamic DNS**

**Requirements:**
- Router access to set up port forwarding
- Dynamic DNS service (e.g., No-IP, DuckDNS)

**Setup:**
1. Port forward on router:
   - `8080` → Server IP:8080 (UI)
   - `8000` → Server IP:8000 (Backend)
   - `3001` → Server IP:3001 (Checkout)

2. Set up dynamic DNS:
   - Get domain (e.g., `fwgs-server.ddns.net`)
   - Point to your public IP

3. Update compose.yaml:
   ```yaml
   ui:
     environment:
       - VITE_API_BASE=http://fwgs-server.ddns.net:8000
       - VITE_SIMPLE_CHECKOUT_BASE=http://fwgs-server.ddns.net:3001
   ```

**Security Warning:** Exposing ports to the internet is risky. Use VPN or add authentication!

---

### **Option 2: VPN (Recommended for Security)**

**Setup:**
1. Install VPN server on your network (WireGuard, Tailscale, etc.)
2. Connect devices to VPN
3. Use VPN IP addresses for access
4. Much more secure than port forwarding

---

## 🔒 **Security Considerations**

### **Current Setup (Localhost Only):**
- ✅ Secure (only accessible from server)
- ❌ Not accessible remotely

### **Local Network Access:**
- ✅ Convenient for same network
- ⚠️ Any device on network can access (consider firewall rules)
- ⚠️ No authentication on UI

### **Internet Access:**
- ❌ **HIGH RISK** - Exposes services to internet
- ⚠️ Must add authentication
- ⚠️ Must use HTTPS (reverse proxy with Let's Encrypt)
- ⚠️ Must keep services updated

**Recommendation:** Use VPN for remote access instead of direct internet exposure.

---

## 📝 **Testing Checklist**

After applying fixes:

- [ ] Can access UI from another device: `http://SERVER-IP:8080`
- [ ] Can see and edit keywords in Settings → Monitor
- [ ] Can see payment settings
- [ ] Test "Instant Checkout" button from UI on remote device
- [ ] Test Discord notification checkout link on phone
- [ ] Verify checkout actually runs (browser window opens on server)

---

## 🐛 **Troubleshooting**

### **"Connection Refused" from Remote Device**

**Possible Causes:**
1. Server firewall blocking ports
2. Router firewall blocking ports
3. Wrong IP address

**Fix:**
```powershell
# On Windows server, allow ports through firewall
New-NetFirewallRule -DisplayName "FWGS UI" -Direction Inbound -LocalPort 8080 -Protocol TCP -Action Allow
New-NetFirewallRule -DisplayName "FWGS API" -Direction Inbound -LocalPort 8000 -Protocol TCP -Action Allow
New-NetFirewallRule -DisplayName "FWGS Checkout" -Direction Inbound -LocalPort 3001 -Protocol TCP -Action Allow
```

### **"Can't Connect to API" from Remote Device**

**Check:**
1. Is backend container running? `docker compose ps`
2. Is backend accessible? Try: `http://SERVER-IP:8000/docs` from remote device
3. Are environment variables set correctly? Check container logs: `docker compose logs ui`

### **Checkout Works from Discord but Not UI**

**Check:**
1. Is `FAST_CHECKOUT_BASE` set in `.env`?
2. Is it set to server IP, not localhost?
3. Restart monitor service: `docker compose restart monitor`
4. Check logs: `docker compose logs monitor | grep checkout`

---

## 📚 **Summary**

**Quick Fix for Local Network Access:**

1. Get server IP: `ipconfig` (Windows)
2. Update `compose.yaml` UI environment variables (replace `localhost` with IP)
3. Update `product-monitor-service-main 4/.env`: `FAST_CHECKOUT_BASE=http://SERVER-IP:3001`
4. Rebuild: `docker compose up --build -d`
5. Access from other device: `http://SERVER-IP:8080`

**Both issues are solved by using the server's IP address instead of `localhost`.**

