# 🔧 Test Checkout Troubleshooting Guide

## Issue: "No matches found" when calling test checkout

### Possible Causes:

1. **Service Not Running**
   - Port 3001 service (`fast_checkout.py`) isn't started
   - Check if the monitor service is running

2. **Endpoint Not Found**
   - The `/checkout` endpoint might not be registered
   - Check if the service is listening on port 3001

3. **Query Parameter Parsing**
   - The `pid` parameter might not be parsed correctly
   - Try using `?id=000004291` instead of `?pid=000004291`

---

## ✅ Solutions

### **Solution 1: Verify Service is Running**

Check if the service is running:
```bash
# Check if port 3001 is listening
curl http://127.0.0.1:3001/status

# Should return:
# {"status": "running", ...}
```

If it fails, the service isn't running. Start it:
```bash
# If using Docker Compose
docker compose up -d monitor

# If running directly
python -m product_monitor_service.main
```

---

### **Solution 2: Check Endpoint Routing**

The `fast_checkout.py` service handles:
- `/checkout?pid=PRODUCT_ID` ✅
- `/checkout?id=PRODUCT_ID` ✅
- `/status` ✅
- `/health` ✅

Test the endpoint:
```bash
# Test with pid parameter
curl "http://127.0.0.1:3001/checkout?pid=000004291"

# Test with id parameter (alternative)
curl "http://127.0.0.1:3001/checkout?id=000004291"

# Test status endpoint
curl "http://127.0.0.1:3001/status"
```

---

### **Solution 3: Check Response Format**

The service now returns JSON responses (updated in latest fix):
```json
{
  "ok": true,
  "pid": "000004291",
  "url": null,
  "spawned": true,
  "test": true
}
```

If you get a 204 No Content, the service needs to be restarted to pick up the changes.

---

### **Solution 4: Check Logs**

Check the service logs for errors:
```bash
# Docker Compose
docker compose logs monitor | grep -i checkout

# Direct run
# Check console output for checkout-related messages
```

Look for:
- `🧪 Test checkout requested - using safe test data`
- `✅ Test checkout launched (PID: ...)`
- `❌ Test checkout failed: ...`

---

### **Solution 5: Verify Test Checkout Logic**

The test checkout is triggered when:
- Product ID is exactly `"000004291"`
- Request is to `/checkout` endpoint
- Query parameter is `pid=000004291` or `id=000004291`

The test checkout:
- Uses safe test data (John Doe, test card)
- Forces `AUTO_CHECKOUT_DRY_RUN=true`
- Doesn't require `payment.json`

---

## 🔍 Debugging Steps

1. **Check Service Status**
   ```bash
   curl http://127.0.0.1:3001/status
   ```

2. **Test Checkout Endpoint**
   ```bash
   curl -v "http://127.0.0.1:3001/checkout?pid=000004291"
   ```

3. **Check Logs**
   ```bash
   docker compose logs monitor
   ```

4. **Verify Test Checkout Function**
   - Should see: `🧪 Test checkout requested`
   - Should see: `✅ Test checkout launched`

---

## 📝 Expected Behavior

When test checkout works correctly:

1. **Request:** `GET /checkout?pid=000004291`
2. **Response:** JSON with `{"ok": true, "test": true, ...}`
3. **Logs:** Test checkout process starts
4. **Browser:** Checkout automation runs (if headless=false)

---

## ⚠️ Common Issues

### Issue: "Connection refused"
**Cause:** Service not running on port 3001
**Fix:** Start the monitor service

### Issue: "404 Not Found"
**Cause:** Endpoint path doesn't match
**Fix:** Use `/checkout` (not `/checkout/`)

### Issue: "Missing product ID"
**Cause:** Query parameter not parsed
**Fix:** Use `?pid=000004291` or `?id=000004291`

### Issue: "No matches found"
**Cause:** Service not responding or endpoint not found
**Fix:** Check service is running and endpoint is correct

---

## 🚀 Quick Fix

If test checkout still doesn't work:

1. **Restart the service:**
   ```bash
   docker compose restart monitor
   ```

2. **Test the endpoint:**
   ```bash
   curl "http://127.0.0.1:3001/checkout?pid=000004291"
   ```

3. **Check the response:**
   - Should return JSON (not 204 No Content)
   - Should have `"ok": true` and `"test": true`

4. **Check logs for errors:**
   ```bash
   docker compose logs monitor | tail -50
   ```
