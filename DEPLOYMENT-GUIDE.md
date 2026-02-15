# Deployment Guide - Test Checkout Fixes

## For Developer (Your Machine - Mac)

### 1. Commit and Push Changes

```bash
# Navigate to project directory
cd /Users/alanwu/Desktop/e6a9928a-c7b9-498d-b946-f48ba65d5711

# Stage ONLY the bugfix files (excluding venv and BUGFIX-TEST-CHECKOUT.md)
git add backend/Dockerfile backend/main.py
git add "product-monitor-service-main 4/product_monitor_service/fast_checkout.py"
git add "product-monitor-service-main 4/product_monitor_service/generalized_checkout.js"

# Commit with descriptive message
git commit -m "Fix test checkout: Discord notifications & reduce logging spam

- Fixed critical bug in generalized_checkout.js where Discord notifications failed due to undefined 'data' variable
- Reduced excessive logging in fast_checkout.py (skip /status and /health endpoints)
- Updated uvicorn logging to minimize access log spam in Docker
- All fixes are backward compatible and don't affect production behavior"

# Push to GitHub
git push origin main
```

---

## For Client's Machine (Windows)

### 1. Navigate to Project Directory
```powershell
# Open PowerShell or Command Prompt
cd C:\path\to\your\project
```

### 2. Pull Latest Changes
```powershell
# Pull the fixes from GitHub
git pull origin main
```

### 3. Stop Running Containers
```powershell
# Stop all running containers
docker-compose down
```

### 4. Rebuild Containers (IMPORTANT!)
```powershell
# Rebuild with no cache to ensure changes are picked up
docker-compose build --no-cache
```

This step is **critical** because:
- Docker needs to rebuild with the new Dockerfile CMD flags
- Python and Node files need to be copied into fresh containers
- Without `--no-cache`, Docker might use old cached layers

### 5. Start Containers
```powershell
# Start all services
docker-compose up
```

Or run in detached mode (background):
```powershell
docker-compose up -d
```

### 6. Verify the Fixes

#### A. Check Logs (Clean Output)
```powershell
# View logs - should be clean now (no spam)
docker-compose logs -f
```

You should see **clean logs** without constant "GET /status 200 OK" spam.

#### B. Test Checkout Button
1. Open browser: `http://localhost:8080`
2. Click **"Test Checkout"** button
3. Watch terminal for checkout process
4. **Check Discord** - you should now see:
   - Success/failure message
   - Screenshot attached
   - Timestamp and product info

---

## Troubleshooting

### If Discord Notifications Still Don't Work

1. **Check webhook URL is set:**
   ```powershell
   # Check if DISCORD_WEBHOOK_URL exists in .env file
   type "product-monitor-service-main 4\.env" | findstr DISCORD_WEBHOOK_URL
   ```

2. **Verify environment variable in container:**
   ```powershell
   docker-compose exec monitor env | findstr DISCORD_WEBHOOK_URL
   ```

3. **Check logs for Discord-related messages:**
   ```powershell
   docker-compose logs | findstr "Discord"
   ```

### If Changes Aren't Applied

**Symptom**: Still seeing log spam or Discord not working

**Solution**: Docker is using cached layers. Force complete rebuild:
```powershell
# Nuclear option - removes all cached layers
docker-compose down -v
docker-compose build --no-cache --pull
docker-compose up
```

### If Containers Won't Start

**Check for port conflicts:**
```powershell
# Check if ports are already in use
netstat -ano | findstr "8000 8080 3001"
```

**Solution**: Stop conflicting processes or change ports in `compose.yaml`

---

## What Changed (Technical Summary)

### Files Modified:
1. ✅ `backend/Dockerfile` - Added `--log-level warning --no-access-log` flags
2. ✅ `backend/main.py` - Set uvicorn to use `log_level="warning", access_log=False`
3. ✅ `product-monitor-service-main 4/product_monitor_service/fast_checkout.py` - Skip logging for /status and /health
4. ✅ `product-monitor-service-main 4/product_monitor_service/generalized_checkout.js` - Fixed Discord notification function parameters

### Expected Results:
- ✅ Discord notifications work with screenshots
- ✅ Terminal shows clean logs (no spam)
- ✅ Test checkout button functional
- ✅ All backward compatible

---

## Quick Reference Commands

### On Windows Client Machine:

```powershell
# 1. Pull latest code
git pull origin main

# 2. Rebuild and restart
docker-compose down
docker-compose build --no-cache
docker-compose up

# 3. View logs
docker-compose logs -f

# 4. Stop containers
docker-compose down
```

### Common Issues:

| Issue | Solution |
|-------|----------|
| Still seeing log spam | Run `docker-compose build --no-cache` |
| Discord not working | Check `DISCORD_WEBHOOK_URL` in `.env` |
| Port already in use | Use `netstat -ano` to find conflicting process |
| Changes not applied | Run `docker-compose down -v` then rebuild |

---

## Notes

- The `--no-cache` flag ensures Docker doesn't use old cached layers
- Always check `.env` file has `DISCORD_WEBHOOK_URL` set
- Test checkout uses dry-run mode (won't actually complete purchase)
- All changes are backward compatible - won't affect production checkouts
