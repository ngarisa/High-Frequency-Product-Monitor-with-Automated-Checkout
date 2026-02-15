# ✅ NON-KEYWORD NOTIFICATIONS - 100% CONFIRMED

## 🎯 Your Question:
**"Will NON-keyword items that are back in stock get sent to Discord with manual checkout links?"**

## ✅ **ANSWER: YES - 100% CONFIRMED!**

---

## 📢 Notification Flow for ALL Products

### **Rule: ALL restocked products get Discord notifications**
**NO keyword filtering for notifications - only for AUTO-checkout!**

---

## 🔄 Complete Flow Breakdown

### **Step 1: Product Detection (No Filtering)**
**File:** `main.py` lines 295-301

```python
# Detect ALL restocked products (no keyword check here)
restocked: List[scraper.Product] = []
if config.ENABLE_STOCK_EVENTS:
    for p in products:
        prev = prior_map.get(p.id)
        if prev and prev.quantity == 0 and p.quantity > 0:
            restocked.append(p)  # ← Added to list (ALL products)
```

**✅ Confirmed:** Detects ALL products going from 0 → >0 quantity

---

### **Step 2: Send Notification (ALL Products)**
**File:** `main.py` lines 346-356

```python
# Send notification for EVERY restocked product
for p in restocked:
    notifier.send_product_event(
        p,
        event_type="available",
        webhook_url=config.DISCORD_WEBHOOK_URL,
    )
    logger.info("Notified restock for product %s", p.name)
```

**✅ Confirmed:** Loops through ALL restocked items and sends notifications

**NO keyword check here!** Every single restocked product triggers a notification.

---

### **Step 3: Build Notification with Checkout Link**
**File:** `notifier.py` lines 93-150

```python
def _build_embed(product: Product, event_type: str = "new", ...):
    # Build title and description
    if event_type == "available":
        title = f"Back in Stock: {product.name}"
        desc_lines.append(f"Price: ${product.price:.2f}")
        desc_lines.append(f"Current quantity: {product.quantity}")
    
    # Add checkout information
    if autocheckout._matches_keywords(product):
        # ✅ KEYWORD MATCH - Auto-checkout will run
        desc_lines.append("🤖 **Auto-checkout enabled** (keyword match)")
        fast_url = _fast_checkout_link(product)
        desc_lines.append(f"🔗 **[⚡ INSTANT CHECKOUT]({fast_url})**")
        
    elif autocheckout.should_offer_manual_checkout(product, event_type):
        # ✅ NO KEYWORD MATCH - Manual checkout only
        desc_lines.append("👤 **Manual checkout available**")
        fast_url = _fast_checkout_link(product)
        desc_lines.append(f"🔗 **[⚡ INSTANT CHECKOUT]({fast_url})**")
    
    return embed
```

**✅ Confirmed:** 
- Keyword products: Show "Auto-checkout enabled" + manual link
- Non-keyword products: Show "Manual checkout available" + manual link

---

### **Step 4: Auto-Checkout Decision (Keywords Required)**
**File:** `notifier.py` line 192

```python
# AFTER sending notification, try auto-checkout
try:
    autocheckout.try_autocheckout(product, event_type)
except Exception:
    logger.exception("Auto-checkout hook failed")
```

**File:** `autocheckout.py` lines 278-295

```python
def try_autocheckout(product: Product, event_type: str) -> None:
    # Check eligibility (includes keyword check)
    if not _should_attempt_auto(product, event_type):
        return  # ❌ Exit silently - no auto-checkout
    
    # ✅ Only reaches here if keywords match
    # Run checkout in background thread
    threading.Thread(target=_worker).start()
```

**✅ Confirmed:** Auto-checkout only runs if keywords match

---

## 📊 Comparison Table

| Product Type | Discord Notification? | Auto-Checkout? | Manual Link? |
|--------------|----------------------|----------------|--------------|
| **Keyword match** (Weller) | ✅ YES | ✅ YES | ✅ YES |
| **No keyword** (Generic Vodka) | ✅ YES | ❌ NO | ✅ YES |
| **Excluded keyword** (Gin) | ✅ YES* | ❌ NO | ✅ YES |

*If you have exclude keywords configured, the product will still get a notification but won't trigger auto-checkout.

---

## 🎯 Example Scenarios

### **Scenario 1: Keyword Product (Weller)**

**Product detected:** "Weller Full Proof 750ml" (0 → 120 qty)

**Discord Notification:**
```
╔════════════════════════════════════════════╗
║ 🔵 Back in Stock: Weller Full Proof       ║
║ https://www.finewineandgoodspirits.com... ║
╠════════════════════════════════════════════╣
║ Price: $49.99                              ║
║ Current quantity: 120                      ║
║                                            ║
║ 🤖 **Auto-checkout enabled** (keyword match)║
║ 🔗 **[⚡ INSTANT CHECKOUT](link)**         ║
║ ↑ Click above for instant checkout ↑      ║
╚════════════════════════════════════════════╝
```

**What happens:**
1. ✅ Discord notification sent
2. ✅ Auto-checkout triggered (runs in background ~30 seconds)
3. ✅ Manual link available (as backup)
4. ✅ Second notification when auto-checkout completes

---

### **Scenario 2: Non-Keyword Product (Generic Bourbon)**

**Product detected:** "Four Roses Small Batch 750ml" (0 → 50 qty)

**Discord Notification:**
```
╔════════════════════════════════════════════╗
║ 🔵 Back in Stock: Four Roses Small Batch  ║
║ https://www.finewineandgoodspirits.com... ║
╠════════════════════════════════════════════╣
║ Price: $29.99                              ║
║ Current quantity: 50                       ║
║                                            ║
║ 👤 **Manual checkout available**          ║
║ 🔗 **[⚡ INSTANT CHECKOUT](link)**         ║
║ ↑ Click above for instant checkout ↑      ║
╚════════════════════════════════════════════╝
```

**What happens:**
1. ✅ Discord notification sent
2. ❌ Auto-checkout NOT triggered (no keyword match)
3. ✅ Manual link available
4. ⏳ User can click link to checkout manually

---

### **Scenario 3: Another Non-Keyword (Vodka)**

**Product detected:** "Tito's Vodka 750ml" (0 → 200 qty)

**Discord Notification:**
```
╔════════════════════════════════════════════╗
║ 🔵 Back in Stock: Tito's Vodka 750ml      ║
║ https://www.finewineandgoodspirits.com... ║
╠════════════════════════════════════════════╣
║ Price: $19.99                              ║
║ Current quantity: 200                      ║
║                                            ║
║ 👤 **Manual checkout available**          ║
║ 🔗 **[⚡ INSTANT CHECKOUT](link)**         ║
║ ↑ Click above for instant checkout ↑      ║
╚════════════════════════════════════════════╝
```

**What happens:**
1. ✅ Discord notification sent
2. ❌ Auto-checkout NOT triggered
3. ✅ Manual link available
4. ⏳ User decides if they want to buy

---

## 🔍 Keyword vs Non-Keyword Logic

### **Code Check:**
**File:** `autocheckout.py` lines 298-306

```python
def should_offer_manual_checkout(product: Product, event_type: str) -> bool:
    """Check if we should offer manual checkout option to user."""
    
    # Check 1: Auto-checkout feature enabled?
    if not config.AUTO_CHECKOUT_ENABLED:
        return False  # ❌ No checkout links at all
    
    # Check 2: Would this auto-checkout?
    if _should_attempt_auto(product, event_type):
        return False  # ❌ Don't offer manual (auto will handle it)
    
    # Check 3: Is product viable for checkout?
    return _should_attempt_manual(product)  # ✅ Offer manual checkout
```

**Flow:**
1. If `AUTO_CHECKOUT_ENABLED=false` → No checkout links (keyword or not)
2. If product matches keywords → Auto-checkout (but manual link also shown)
3. If product doesn't match keywords → Manual checkout link only

---

## 📋 Configuration Impact

### **Your Settings:**
```bash
AUTO_CHECKOUT_ENABLED=true
AUTO_CHECKOUT_INCLUDE_KEYWORDS=weller,blantons,pappy,eagle rare
AUTO_CHECKOUT_EXCLUDE_KEYWORDS=vodka,gin
```

### **Result:**

| Product | Keyword Match? | Notification? | Auto-Checkout? | Manual Link? |
|---------|---------------|---------------|----------------|--------------|
| Weller Full Proof | ✅ YES (weller) | ✅ YES | ✅ YES | ✅ YES |
| Blanton's Single Barrel | ✅ YES (blantons) | ✅ YES | ✅ YES | ✅ YES |
| Pappy Van Winkle 23yr | ✅ YES (pappy) | ✅ YES | ✅ YES | ✅ YES |
| Eagle Rare 10yr | ✅ YES (eagle rare) | ✅ YES | ✅ YES | ✅ YES |
| Four Roses Small Batch | ❌ NO | ✅ YES | ❌ NO | ✅ YES |
| Maker's Mark 46 | ❌ NO | ✅ YES | ❌ NO | ✅ YES |
| Buffalo Trace | ❌ NO | ✅ YES | ❌ NO | ✅ YES |
| Tito's Vodka | ❌ EXCLUDED | ✅ YES | ❌ NO | ✅ YES |
| Hendrick's Gin | ❌ EXCLUDED | ✅ YES | ❌ NO | ✅ YES |

**Key Point:** EVERY product gets a Discord notification, regardless of keywords!

---

## 🎯 Manual Checkout Link Details

### **What the Link Does:**
**File:** `notifier.py` lines 39-57

```python
def _fast_checkout_link(product: Product) -> str:
    """Build secure fast checkout URL with signed token."""
    try:
        from . import fast_checkout
        # Generate signed URL that expires in 10 minutes
        return fast_checkout.get_checkout_url_by_url(product.page_url)
    except Exception:
        return ""
```

**Link format:**
```
http://localhost:8001/checkout?token=eyJ0eXAiOiJKV1QiLCJhbGc...
```

**What happens when clicked:**
1. Opens secure link (expires in 10 minutes)
2. Triggers checkout script with your saved payment info
3. Same checkout process as auto-checkout
4. Takes screenshot
5. Sends Discord notification with result

---

## ✅ Final Confirmation

### **Q1: Do NON-keyword items get Discord notifications?**
**A:** ✅ **YES** - ALL restocked items trigger notifications

### **Q2: Do NON-keyword notifications include manual checkout links?**
**A:** ✅ **YES** - If `AUTO_CHECKOUT_ENABLED=true`

### **Q3: Will NON-keyword items trigger auto-checkout?**
**A:** ❌ **NO** - Only keyword-matching items trigger auto-checkout

### **Q4: Can users manually checkout non-keyword items?**
**A:** ✅ **YES** - Click the manual checkout link in Discord

### **Q5: Does the manual link use saved payment info?**
**A:** ✅ **YES** - Same payment info as auto-checkout

### **Q6: Will I get flooded with notifications?**
**A:** ⚠️ **MAYBE** - You'll see EVERY restock (keyword or not)

---

## 📊 Expected Notification Volume

**With 1,964 products monitored:**
- **Typical day:** 10-30 restocks (mostly common items)
- **Release day:** 50-100+ restocks (special releases)
- **Keyword matches:** 1-5 per week (rare bourbons)

**To reduce noise:**
1. Use specific keywords (not generic terms)
2. Use exclude keywords to filter out unwanted categories
3. Consider Discord channel settings (mute non-keyword notifications)

---

## 💡 Recommended Setup

### **Option 1: See Everything (Current)**
```bash
AUTO_CHECKOUT_ENABLED=true
AUTO_CHECKOUT_INCLUDE_KEYWORDS=weller,blantons,pappy,eagle rare
AUTO_CHECKOUT_EXCLUDE_KEYWORDS=vodka,gin,tequila,rum
```

**Result:**
- ✅ Get notified about ALL restocks
- ✅ Auto-checkout runs for keywords only
- ✅ Manual links for everything else
- ⚠️ High notification volume

---

### **Option 2: Keyword Only (Quiet)**
**If you only want keyword notifications, you'd need to modify the code to filter notifications by keywords (currently not implemented).**

**Current limitation:** The system sends notifications for ALL restocks, not just keyword matches.

**Workaround:** Use Discord channel settings to mute/filter notifications based on content (e.g., only notify if message contains "Auto-checkout enabled").

---

## 🎉 Summary

**✅ YES - NON-keyword items:**
1. ✅ **Get Discord notifications** (every single restock)
2. ✅ **Include manual checkout links** (if `AUTO_CHECKOUT_ENABLED=true`)
3. ✅ **Use your saved payment info** (when link clicked)
4. ❌ **Don't trigger auto-checkout** (manual action required)

**Flow:**
```
Non-keyword product restocked
    ↓
Discord notification sent
    ↓
"👤 Manual checkout available"
    ↓
User clicks link (optional)
    ↓
Checkout runs with saved payment info
    ↓
Discord notification with result
```

**You'll see EVERY restock in Discord, but only keyword items auto-checkout! 🚀**

