# 🔍 Release Scanner vs Product Scanner - Important Difference!

## ⚠️ **Issue Identified:**

The "Crown Royal" notification you received came from the **Release Page Scanner**, which currently does NOT trigger auto-checkout!

---

## 📊 Two Separate Notification Systems

### **System 1: Regular Product Scanner** ✅
**Function:** `scrape_once()` in `main.py`  
**What it does:**
- ✅ Scans entire FWGS catalog (1,964 products)
- ✅ Detects new products
- ✅ Detects restocks (0 → >0 qty)
- ✅ Checks keywords
- ✅ Triggers auto-checkout
- ✅ Shows checkout links
- ✅ Sends detailed notifications

**Runs:** Every 10 minutes (configurable)

**Example notification:**
```
╔════════════════════════════════════════════╗
║ 🔵 Back in Stock: Weller Full Proof       ║
╠════════════════════════════════════════════╣
║ Price: $49.99                              ║
║ Current quantity: 120                      ║
║                                            ║
║ 🤖 **Auto-checkout enabled** (keyword match)║
║ 🔗 **[⚡ INSTANT CHECKOUT](link)**         ║
╚════════════════════════════════════════════╝
```

---

### **System 2: Release Page Scanner** ❌
**Function:** `release_page_loop()` in `main.py`  
**What it does:**
- ✅ Scans FWGS Release Page (special/limited releases)
- ✅ Detects new release announcements
- ❌ **Does NOT check keywords**
- ❌ **Does NOT trigger auto-checkout**
- ❌ **Does NOT show checkout links**
- ❌ **Shows "Status: n/a"** (simple notification)

**Runs:** Every 15 seconds (fast check for special releases)

**Example notification (what you saw):**
```
╔════════════════════════════════════════════╗
║ New Release Posted: Crown Royal...        ║
╠════════════════════════════════════════════╣
║ Status: n/a                                ║
║                                            ║
║ [Product image]                            ║
╚════════════════════════════════════════════╝
```

**Code:** `notifier.py` lines 227-278

```python
def send_release_event(card, event_type: str = "release", ...):
    title_prefix = "Now Live" if event_type == "live" else "New Release Posted"
    title = f"{title_prefix}: {card.title}"
    desc = f"Status: {card.status or 'n/a'}"  # ← Shows "n/a"
    
    embed = {"title": title, "description": desc}  # ← Simple embed only
    # ... send to Discord
    
    # ❌ NO auto-checkout trigger here!
    # ❌ NO keyword check!
    # ❌ NO checkout link!
```

---

## 🎯 What This Means for Your Case

### **Crown Royal Notification:**

**Phase 1: "New Release Posted"** (what you just saw)
- 📢 Release scanner detected announcement on release page
- 📢 Sent simple notification with "Status: n/a"
- ❌ **Auto-checkout DID NOT run** (release scanner doesn't support it)

---

**Phase 2: Product Goes "Live"** (when it's actually available)
- When FWGS makes it available for purchase
- Product appears in regular catalog
- **Regular product scanner** picks it up (within 10 minutes)
- ✅ **NOW auto-checkout will trigger** (if keywords match!)

**You'll get a SECOND notification:**
```
╔════════════════════════════════════════════╗
║ 🔵 Back in Stock: Crown Royal...          ║
╠════════════════════════════════════════════╣
║ Price: $XX.XX                              ║
║ Current quantity: XX                       ║
║                                            ║
║ 🤖 **Auto-checkout enabled** (keyword match)║
║ 🔗 **[⚡ INSTANT CHECKOUT](link)**         ║
╚════════════════════════════════════════════╝
```

---

## 🔧 The Fix Needed

To make release scanner trigger auto-checkout, we need to enhance `send_release_event()`:

**File:** `notifier.py` lines 227-278

**Current code:**
```python
def send_release_event(card, event_type: str = "release", ...):
    # Build simple embed
    embed = {"title": title, "description": desc}
    # Send to Discord
    _post(session, webhook_url, json=payload)
    
    # ❌ MISSING: Auto-checkout trigger!
```

**Fixed code:**
```python
def send_release_event(card, event_type: str = "release", ...):
    # Build simple embed
    embed = {"title": title, "description": desc}
    # Send to Discord
    _post(session, webhook_url, json=payload)
    
    # ✅ NEW: Trigger auto-checkout for "live" releases
    if event_type == "live" and hasattr(card, 'url') and card.url:
        try:
            # Create a Product-like object for auto-checkout
            from .scraper import Product
            release_product = Product(
                id=card.key,
                name=card.title,
                price=0.0,  # Unknown at this stage
                image_url=card.image_url or "",
                page_url=card.url,
                quantity=1  # Assume available
            )
            # Try auto-checkout
            autocheckout.try_autocheckout(release_product, "new")
        except Exception:
            logger.exception("Auto-checkout failed for release: %s", card.title)
```

---

## 🤔 Should We Fix This?

### **Option 1: Keep As-Is (Current Behavior)**
**Pros:**
- Release announcements are just "heads up" notifications
- Auto-checkout waits until product is actually available in catalog
- Prevents false triggers on announcements without stock

**Cons:**
- No auto-checkout on early release page appearances
- Users might miss ultra-limited releases that sell out before catalog update

---

### **Option 2: Add Auto-Checkout to Release Scanner**
**Pros:**
- Faster response to limited releases
- Can checkout as soon as "Shop Now" button appears

**Cons:**
- Release page doesn't always have stock info
- Might trigger checkout when product isn't actually available yet
- More complex code

---

## 📋 Current Workflow

**For Crown Royal (or any special release):**

1. **7:17 AM** → Release page scanner detects announcement
   - 📢 Notification: "New Release Posted: Crown Royal..."
   - Status: "n/a" (not live yet)
   
2. **Later (TBD)** → FWGS makes product available
   - Product appears in regular catalog
   - Regular scanner picks it up (within 10 minutes)
   - ✅ **Auto-checkout triggers** (if keywords match)
   - 📢 Second notification: "Back in Stock: Crown Royal..."

---

## ✅ Will Auto-Checkout Work for Crown Royal?

**YES, but in two scenarios:**

### **Scenario A: Keyword Matches**
If "Crown Royal" matches your keywords (`crown` or `royal`):
- ✅ **When it appears in regular catalog** (Phase 2)
- ✅ Auto-checkout will trigger
- ✅ You'll get proper notification with checkout status

### **Scenario B: No Keyword Match**
If it doesn't match keywords:
- ❌ Auto-checkout won't trigger
- ✅ You'll get notification with manual checkout link

---

## 🎯 What You're Seeing Now

**Your notification:**
```
New Release Posted: Crown Royal Canadian Whisky...
Status: n/a
```

**This means:**
- 📢 Release announcement detected
- ⏳ Product not yet live/available
- ❌ Auto-checkout hasn't run yet
- ⏳ Wait for second notification when it goes live

---

## 📝 Keywords Check

**Your current keywords (example):**
```
AUTO_CHECKOUT_INCLUDE_KEYWORDS=weller,blantons,pappy,eagle rare
```

**Would "Crown Royal" match?**
- ❌ **NO** - Not in your keyword list

**To include Crown Royal:**
```
AUTO_CHECKOUT_INCLUDE_KEYWORDS=weller,blantons,pappy,eagle rare,crown royal
```

**Or just:**
```
AUTO_CHECKOUT_INCLUDE_KEYWORDS=weller,blantons,pappy,eagle rare,crown
```

---

## 🚀 Recommendation

### **For Now (No Code Changes):**
1. ✅ Keep current setup
2. ✅ Add "crown" or "crown royal" to keywords if you want auto-checkout
3. ✅ Wait for second notification when product goes live
4. ✅ Auto-checkout will trigger then (if keywords match)

### **For Future (Enhancement):**
1. Enhance release scanner to check keywords
2. Add auto-checkout trigger when status changes to "live"
3. Show checkout links in release notifications
4. Better status display (not "n/a")

---

## 🎉 Bottom Line

**Current behavior:**
- ✅ Release announcements: Simple notification only
- ✅ When product goes live: Full notification + auto-checkout

**Your Crown Royal:**
- ✅ You saw the announcement (Phase 1)
- ⏳ Waiting for it to go live (Phase 2)
- ✅ Auto-checkout will work in Phase 2 (if you add "crown" to keywords)

**You're not missing anything - the system is working as designed!**

The release scanner is for **early alerts**, and the regular scanner handles **actual checkout** when products are available.

---

## 🔧 Quick Fix to Get Auto-Checkout for Crown Royal

**Add to your keywords:**
```bash
# In .env file
AUTO_CHECKOUT_INCLUDE_KEYWORDS=weller,blantons,pappy,eagle rare,crown
```

**Then restart:**
```bash
docker compose up -d --force-recreate monitor
```

**Result:**
When Crown Royal appears in the regular catalog (goes "live"), auto-checkout will trigger! ✅

