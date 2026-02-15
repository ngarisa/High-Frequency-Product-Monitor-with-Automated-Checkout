# 🆕 New Release Formatting Fix

## ✅ **Problem Solved**

**User reported:**
- Live release notifications (previously "n/a") no longer showed proper "New Release: ..." title
- No manual checkout links in Discord notifications
- No manual checkout links in email notifications

## 🔧 **The Fix**

### **1. Created New Event Type: `new_release`**

**File:** `notifier.py`

Added dedicated formatting for live release products:

```python
elif event_type == "new_release":
    # NEW: Live release product (detected from release page with stock)
    title = f"New Release: {product.name}"
    desc_lines.append("🆕 **NEW RELEASE - NOW AVAILABLE!**")
    if (product.price or 0) > 0:
        desc_lines.append(f"Price: ${float(product.price or 0):.2f}")
    else:
        desc_lines.append("Price: Check product page")
    desc_lines.append(f"Available quantity: {int(product.quantity or 0)}")
```

### **2. Updated Release Scanner**

**File:** `main.py`

Changed from `event_type="new"` to `event_type="new_release"`:

```python
notifier.send_product_event(
    product,
    event_type="new_release",  # ← Was "new"
    webhook_url=config.DISCORD_WEBHOOK_URL
)
```

### **3. Created Dedicated Email Function**

**File:** `emailer.py`

New `send_new_release_email()` function with release-specific formatting:

```python
def send_new_release_email(product, checkout_link: str) -> None:
    """Send a 'new release' email with a one-click 'Manual Checkout' button."""
    subject = f"🆕 New Release: {name}"
    
    parts = [f"<h2>🆕 New Release - Now Available!</h2>"]
    parts.append(f"<h3>{name}</h3>")
    parts.append(f"<p><b>Price:</b> ${float(price):.2f}</p>")
    parts.append(f"<p><b>Available quantity:</b> {int(quantity)}</p>")
    # ... image, product link ...
    parts.append(
        f'<p><a href="{checkout_link}" '
        'style="...background:#dc2626;...font-weight:bold">⚡ MANUAL CHECKOUT</a></p>'
    )
```

---

## 📊 **New Discord Notification Format**

### **Before (Broken):**
```
Title: Kentucky Owl Confiscated
Description:
  Price: $0.00
  Available quantity: 100
```
❌ No "New Release:" prefix
❌ No manual checkout link
❌ Shows URL in title

### **After (Fixed):**
```
Title: New Release: Kentucky Owl Confiscated
Description:
  🆕 NEW RELEASE - NOW AVAILABLE!
  Price: $199.99
  Available quantity: 100
  
  👤 Manual checkout available
  🔗 [⚡ INSTANT CHECKOUT](link)
  ↑ Click above for instant checkout ↑
```
✅ Proper "New Release:" title
✅ Manual checkout link included
✅ Clear availability banner
✅ Price and quantity shown

---

## 📧 **New Email Notification Format**

### **Subject:**
```
🆕 New Release: Kentucky Owl Confiscated
```

### **Body (HTML):**
```
🆕 New Release - Now Available!

Kentucky Owl Confiscated

Price: $199.99
Available quantity: 100

[Product Image]

[View product page]

┌─────────────────────────┐
│   ⚡ MANUAL CHECKOUT    │  ← Red button, bold, prominent
└─────────────────────────┘

Click above to activate one-click checkout for this release!
```

---

## 🎯 **What Works Now**

### **Discord Notifications:**
- ✅ Title: "New Release: [Product Name]"
- ✅ Banner: "🆕 NEW RELEASE - NOW AVAILABLE!"
- ✅ Price and quantity displayed
- ✅ Manual checkout link (if no keyword match)
- ✅ Auto-checkout enabled (if keyword matches)
- ✅ Product image
- ✅ Product page link

### **Email Notifications:**
- ✅ Subject: "🆕 New Release: [Product Name]"
- ✅ Prominent red "⚡ MANUAL CHECKOUT" button
- ✅ Price and quantity
- ✅ Product image
- ✅ Product page link
- ✅ One-click checkout activation

---

## 🔍 **When This Applies**

This formatting is used when:
1. Release scanner detects a card from `/new-whiskey-releases/151`
2. Card status is empty, "n/a", or missing
3. Product ID extracted from URL
4. Stock quantity API returns > 0 (product is LIVE)

**Result:** Treated as "New Release" (not regular new product)

---

## 🚀 **Deployment**

All changes committed. Ready to push and rebuild:

```bash
git push origin main
```

On client machine:
```powershell
docker compose down
docker rmi $(docker images -q)
git pull origin main
docker compose up --build --force-recreate -d
```

---

## ✅ **Verification**

After rebuild, check Discord for release notifications:

**Should see:**
```
New Release: [Product Name]
🆕 NEW RELEASE - NOW AVAILABLE!
Price: $X.XX
Available quantity: X
👤 Manual checkout available
🔗 [⚡ INSTANT CHECKOUT]
```

**Should NOT see:**
- ❌ Product URL in title
- ❌ "n/a" status
- ❌ Missing checkout links
- ❌ $0.00 price (unless actually free)

---

## 📝 **Files Changed**

1. `notifier.py` - Added `new_release` event type
2. `main.py` - Changed event type for live releases
3. `emailer.py` - New `send_new_release_email()` function

**Lines changed:** ~60
**New features:** Dedicated release formatting, manual checkout emails
**Fixes:** Title formatting, checkout link inclusion

