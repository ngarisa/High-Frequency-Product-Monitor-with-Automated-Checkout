# 🚨 CRITICAL: Release Scanner Issue - Items Are Actually Live!

## **The Real Problem**

You discovered a critical issue! Those "New Release Posted" notifications showing "Status: n/a" are **actually live products available for purchase**, not coming soon announcements!

### **What's Happening:**

1. **Release Page Scanner** finds items on the release landing page
2. It extracts the product URL and creates a "release card"
3. It checks the card text for status keywords:
   - "shop now", "add to cart", "buy" → status = "live"
   - "coming soon" → status = "coming soon"
   - "sold out" → status = "sold out"
   - **NONE FOUND** → status = "" (empty)

4. When status is empty, it shows as "Status: n/a" in Discord
5. **BUT** when you click the link, there's an "Add to Cart" button!

### **Why This Happens:**

The status detection looks at the **release page card text**, not the actual product page:

```python
def _release_status_from_text(txt: str) -> str:
    t = (txt or "").lower()
    if "shop now" in t or "add to cart" in t or "buy" in t:
        return "live"
    if "coming soon" in t:
        return "coming soon"
    if "sold out" in t or "out of stock" in t:
        return "sold out"
    return ""  # ← Returns empty if no keywords found!
```

**Problem:** The release page cards might not have these exact text keywords, so status comes back empty, but the **actual product page has "Add to Cart"** because it's live!

---

## **Current Behavior vs. Expected**

### **Current (WRONG):**
```
Release Scanner detects: Kentucky Owl Bayou Mardi Gras
Status: "" (empty because card text doesn't say "shop now")
Discord shows: "Status: n/a"
User clicks link: "Add to Cart" button present ← PRODUCT IS LIVE!
Auto-checkout: ❌ Doesn't run (treated as announcement)
Manual checkout link: ❌ Not provided
Email: ✅ Sent (but no checkout link)
```

### **Expected (CORRECT):**
```
Release Scanner detects: Kentucky Owl Bayou Mardi Gras
Realizes product is actually live (has Add to Cart)
Regular Product Scanner picks it up
Discord shows: "Back in Stock" or "New Product" with price/quantity
Auto-checkout: ✅ Runs if keywords match
Manual checkout link: ✅ Provided
Email: ✅ Sent with checkout link
```

---

## **The Fix: Two Options**

### **Option 1: Enhanced Release Scanner (RECOMMENDED)**

When a release card is detected, **fetch the actual product page** to get:
- Real status (is "Add to Cart" button present?)
- Price
- Quantity
- Product ID

Then:
- If product is **live** → Send it to regular product notification system (with checkout links)
- If product is **coming soon** → Send release announcement (no checkout)
- If product is **sold out** → Send sold out notification

### **Option 2: Rely on Regular Product Scanner**

Disable release scanner and let the regular product scanner handle everything:
- It already scrapes the product catalog
- It detects new products
- It provides full data (price, quantity, checkout links)
- Auto-checkout works

**Issue:** Might miss items if they're only on release page and not in catalog yet.

---

## **Recommended Implementation**

### **Step 1: Enhance `send_release_event()` for Live Products**

When status is "live" OR empty (meaning we're not sure), fetch the product page to get real data:

```python
# In release_page_loop()
for c in cards:
    if not db.has_seen(c.key):
        # Check if product is actually live by fetching product page
        is_live, product_data = _check_if_product_live(c.url)
        
        if is_live and product_data:
            # Treat as regular product!
            product = Product(
                id=product_data['id'],
                name=product_data['name'],
                price=product_data['price'],
                quantity=product_data['quantity'],
                page_url=c.url,
                image_url=product_data['image_url']
            )
            
            # Send as regular product event (has checkout links!)
            notifier.send_product_event(
                product,
                event_type="new",
                webhook_url=config.DISCORD_WEBHOOK_URL
            )
            
            # Email with checkout link
            if config.EMAIL_ENABLED:
                token = sign_checkout_token(product.page_url, ttl_seconds=600)
                checkout_link = f"{PUBLIC_BASE_URL}/api/checkout/activate?token={token}"
                emailer.send_new_product_email(product, checkout_link)
            
            # Try auto-checkout if keywords match!
            autocheckout.try_autocheckout(product, "new")
            
        else:
            # Send as release announcement (not yet available)
            notifier.send_release_event(c, event_type="release")
```

### **Step 2: Add Helper Function to Check Product Status**

```python
def _check_if_product_live(product_url: str) -> tuple[bool, Optional[dict]]:
    """
    Fetch product page and check if it's actually live (has Add to Cart).
    Returns: (is_live, product_data_dict or None)
    """
    try:
        # Use existing scraper to fetch product page
        # Extract: product ID, price, quantity, availability
        # If "Add to Cart" present → is_live = True
        # Return product data for notifications
        pass
    except Exception:
        return False, None
```

---

## **Quick Fix for NOW**

If you want a **quick improvement** without major refactoring:

### **Add Product Link to Release Notifications**

Already done! ✅ The release notifications now include the product URL.

But still missing:
- ❌ Price/quantity info
- ❌ Manual checkout button
- ❌ Auto-checkout trigger

### **OR: Disable Release Scanner**

```bash
# In .env
ENABLE_RELEASE_SCANNER=false
```

Then the regular product scanner will handle everything with full data.

**Downside:** Might miss early announcements (but you get full data when they're actually available).

---

## **Root Cause Summary**

**The "Status: n/a" notifications are NOT coming soon items!**

They're **live products** that:
1. Are on the release landing page
2. Have working "Add to Cart" buttons
3. Should trigger auto-checkout (if keywords match)
4. Should have manual checkout links
5. Should show price/quantity

**The release scanner is treating them as announcements when they're actually available products.**

---

## **Recommended Action**

1. **Short term:** Accept that release notifications won't have checkout links (but emails now include the product URL to check manually)

2. **Medium term:** Implement enhanced release scanner that fetches product pages and sends live items through the regular notification system

3. **Alternative:** Disable release scanner (`ENABLE_RELEASE_SCANNER=false`) and rely on regular product scanner to catch everything with full data

---

## **Client Impact**

**Current situation:**
- Client sees "New Release" notifications for items that are actually available
- Has to manually click link and add to cart
- Auto-checkout doesn't run even if keywords match
- No price/quantity shown

**What client probably wants:**
- Auto-checkout should trigger for these items (if keywords match)
- Manual checkout link should be available
- Price and quantity should be shown

**This requires treating these as regular products, not release announcements.**

---

## **Your Call**

Would you like me to:
1. ✅ **Keep it as is** - Release notifications just show the link (done)
2. 🔧 **Implement enhanced scanner** - Fetch product pages and send live items as regular products (30 min work)
3. ⚠️ **Disable release scanner** - Let regular scanner handle everything (2 min change)

Let me know what you prefer!

