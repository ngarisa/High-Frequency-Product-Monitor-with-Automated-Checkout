# 🔍 Multi-Container Analysis: Duplicate Notifications & Auto-Checkout

## ❗ CRITICAL FINDING: YES, You Will Get Duplicates!

**If you run two containers simultaneously on different devices, you WILL experience:**

### 1. ✅ **DOUBLE DISCORD NOTIFICATIONS**

**Why:**
- Each container has its **own separate SQLite database** (`monitor.db`)
- The database tracks "seen" products to prevent duplicate notifications
- Container A doesn't know what Container B has already notified about
- Both containers will detect the same new/restocked product and each will send a notification

**Example Flow:**
```
Time 0:00 - Product "Blanton's Gold" becomes available
Time 0:01 - Container A detects it (not in its DB) → Sends Discord notification #1
Time 0:01 - Container B detects it (not in its DB) → Sends Discord notification #2
Result: TWO notifications for the same product!
```

**Code Evidence:**
- File: `product-monitor-service-main 4/product_monitor_service/main.py:354`
- Each container calls `db.mark_seen()` on its own database
- No shared state between containers

---

### 2. ✅ **DOUBLE AUTO-CHECKOUT ATTEMPTS**

**Why:**
- Each container has its **own database** to check if a product has been "seen"
- Auto-checkout cooldown is stored **in-memory only** (not in database)
- Both containers will independently:
  1. Detect the keyword match
  2. Check their own database (`has_seen()` returns False because it's new to them)
  3. Trigger auto-checkout
  4. Send checkout notifications

**Example Flow:**
```
Time 0:00 - "Blanton's Gold" (matches keywords) becomes available
Time 0:01 - Container A: Detects match → Not in DB → Triggers auto-checkout #1
Time 0:01 - Container B: Detects match → Not in DB → Triggers auto-checkout #2
Result: TWO checkout attempts, possibly TWO purchases!
```

**Code Evidence:**
- File: `product-monitor-service-main 4/product_monitor_service/autocheckout.py:20`
- Cooldown tracking: `_autocheckout_cooldown: dict[str, datetime] = {}` (in-memory only!)
- File: `product-monitor-service-main 4/product_monitor_service/main.py:675`
- Each container checks `db.has_seen(product.id)` against its own database

---

## 🗄️ Database Architecture

**Current Setup:**
- **Location**: `/app/monitor.db` inside each container
- **Storage**: Docker volume `monitor_data` (local to each container)
- **Type**: SQLite (file-based, not network-accessible)

**Problem:**
```
Machine A: Container A → monitor_data volume A → monitor.db (A's data)
Machine B: Container B → monitor_data volume B → monitor.db (B's data)
                                        ↓
                            NO SHARED STATE!
```

**What Each Container Tracks:**
- `seen_products` table: Which products have been notified about
- `products` table: Product catalog
- `coming_soon` table: Coming soon items
- `watchlist` table: Watchlisted products

**What's NOT Shared:**
- ✅ In-memory auto-checkout cooldown (`_autocheckout_cooldown`)
- ✅ "Seen" product tracking (`has_seen()`)
- ✅ Product catalog state
- ✅ Coming soon items

---

## 🛡️ Solutions to Prevent Duplicates

### **Option 1: Only Run One Container (Simplest)**
- **Pros**: No code changes needed, no duplicates
- **Cons**: Single point of failure, no redundancy

### **Option 2: Use Shared Database (Recommended)**
- **Approach**: Mount a shared SQLite file or use PostgreSQL
- **Implementation**: 
  - Use a network-mounted volume (NFS, CIFS)
  - Or switch to PostgreSQL with shared connection string
- **Pros**: Prevents duplicates, maintains redundancy
- **Cons**: Requires network storage setup

### **Option 3: Add Distributed Locking**
- **Approach**: Use Redis or database locks before processing
- **Implementation**: Check/acquire lock before notifications/checkout
- **Pros**: Prevents race conditions
- **Cons**: Adds complexity, requires Redis/PostgreSQL

### **Option 4: Leader Election Pattern**
- **Approach**: Only one container is "active" at a time
- **Implementation**: Use etcd, Consul, or database-based leader election
- **Pros**: Clean separation, automatic failover
- **Cons**: Complex setup, requires additional services

---

## 📊 Impact Assessment

### **Notification Duplicates**
- **Impact**: Medium
- **User Experience**: Annoying but not critical
- **Frequency**: Every new/restocked product
- **Fix Urgency**: Low (cosmetic issue)

### **Auto-Checkout Duplicates**
- **Impact**: **CRITICAL** ⚠️
- **User Experience**: Could result in duplicate purchases!
- **Frequency**: Every keyword-matched product
- **Fix Urgency**: **HIGH** (financial impact)

---

## 🔧 Recommended Immediate Actions

1. **For Now**: Advise client to run only ONE container at a time
2. **Short Term**: Add warning in installation guide about duplicates
3. **Long Term**: Implement shared database solution (PostgreSQL or shared SQLite)

---

## 📝 Installation Guide Review

See separate document: `INSTALLATION-GUIDE-REVIEW.md`

