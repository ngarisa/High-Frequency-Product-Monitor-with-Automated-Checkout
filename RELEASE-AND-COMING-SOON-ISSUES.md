# 🔍 Release Page & Coming Soon Notification Issues

## 📋 **Current Issues**

### Issue 1: Release Page Notifications Show "n/a" and No Manual Checkout

**What You're Seeing:**
```
Discord Notification:
┌─────────────────────────────────────┐
│ New Release Posted: Canadian Royal  │
│ Status: n/a                         │
│ [No price, no quantity, no link]    │
└─────────────────────────────────────┘
```

**Root Cause:**
The Release Page Scanner (`release_page_loop()`) uses a **separate notification system** that:
- ❌ Doesn't include price/quantity (release cards don't have this data yet)
- ❌ Doesn't offer manual checkout link
- ❌ Doesn't send emails
- ❌ Doesn't trigger auto-checkout
- ❌ Only shows "Status: n/a" or "Status: live"

**Why This Happens:**
- Release page cards are **announcements** of upcoming products
- They don't have actual product data (no price, no inventory) until they go "live"
- They use `send_release_event()` instead of `send_product_event()`

**Code Location:**
- `product-monitor-service-main 4/product_monitor_service/main.py` lines 452-504
- `product-monitor-service-main 4/product_monitor_service/notifier.py` lines 227-278

---

### Issue 2: Coming Soon Items - Are They Monitored?

**Question:** "Would be nice to search in Discord general tab which products are 'coming soon'"

**Answer:** ⚠️ **PARTIALLY IMPLEMENTED BUT NOT ACTIVE**

**Current State:**
- ✅ Code exists to scrape "coming soon" items (`fetch_coming_soon_items()`)
- ✅ Database table exists (`coming_soon` table)
- ✅ Discord notification supports `event_type="coming_soon"`
- ❌ **NO active loop monitoring coming soon items**
- ❌ **NO coming soon notifications being sent**

**Why:**
There's NO `coming_soon_loop()` function in `main.py` - the feature is built but not activated!

---

## 🛠️ **Proposed Solutions**

### Solution 1A: Improve Release Notifications (Quick Fix)

**Add to `send_release_event()`:**
1. ✅ Email notifications
2. ✅ Manual checkout link (if URL available)
3. ✅ Better description (explain it's an upcoming release)

**Pros:**
- Quick to implement
- Provides user with actionable link
- Sends emails for releases

**Cons:**
- Still won't have price/quantity (not available in release cards)
- Won't trigger auto-checkout (no product data yet)

---

### Solution 1B: Enhanced Release Monitoring (Better Fix)

**Two-stage approach:**
1. **Release Announcement** → Basic notification (current behavior)
2. **Goes Live** → Fetch full product data → Send complete notification with price/quantity/checkout

**How:**
- When release goes "live", fetch the actual product page
- Extract price, quantity, product ID
- Send a **second notification** with full details + manual checkout link
- Trigger auto-checkout if keywords match

**Pros:**
- ✅ Users get full product info when item goes live
- ✅ Manual checkout link available
- ✅ Auto-checkout triggers for keyword matches
- ✅ Email notifications sent

**Cons:**
- More complex implementation
- Requires fetching product page when status changes to "live"

---

### Solution 2: Activate Coming Soon Monitoring

**Add a `coming_soon_loop()` to `main.py`:**

```python
def coming_soon_loop() -> None:
    """Monitor coming soon items and notify when they become available."""
    logger = logging.getLogger(__name__)
    
    while True:
        try:
            # Fetch current coming soon items
            coming_soon_items = scraper.fetch_coming_soon_items(
                category_id=config.CATEGORY_ID,
                base_url=config.BASE_URL
            )
            
            # Get previously tracked coming soon IDs
            previous_ids = set(db.get_active_coming_soon_ids())
            current_ids = {item['repositoryId'] for item in coming_soon_items}
            
            # New coming soon items
            new_coming_soon = [item for item in coming_soon_items 
                             if item['repositoryId'] not in previous_ids]
            
            # Send notifications for new coming soon items
            for item in new_coming_soon:
                product = Product(
                    id=item['repositoryId'],
                    name=item['displayName'],
                    price=item.get('listPrice'),
                    page_url=f"{config.BASE_URL}{item.get('route', '')}",
                    image_url=item.get('primaryMediumImageURL'),
                    quantity=0,  # Not available yet
                    status="coming soon"
                )
                
                # Send Discord notification
                notifier.send_product_event(
                    product,
                    event_type="coming_soon",
                    webhook_url=config.DISCORD_WEBHOOK_URL
                )
                
                # Send email notification
                if config.EMAIL_ENABLED:
                    emailer.send_product_event(product, event_type="coming_soon")
            
            # Update database
            db.mark_coming_soon(current_ids, active=True)
            
            # Mark items that are no longer coming soon as inactive
            removed_ids = previous_ids - current_ids
            if removed_ids:
                db.mark_coming_soon(removed_ids, active=False)
            
        except Exception:
            logger.exception("Error in coming_soon_loop")
        finally:
            time.sleep(config.COMING_SOON_CHECK_INTERVAL_SECONDS or 300)
```

**Benefits:**
- ✅ Discord notifications for coming soon items
- ✅ Email notifications for coming soon items
- ✅ Users can search Discord for "Coming Soon" to find upcoming products
- ✅ Database tracks which items are coming soon

**Note:** Coming soon items still won't have auto-checkout because they're not available for purchase yet.

---

## 📊 **Comparison Table**

| Feature | Regular Products | Release Page | Coming Soon (if activated) |
|---------|-----------------|--------------|---------------------------|
| Discord Notification | ✅ Yes | ✅ Yes | ✅ Yes (if activated) |
| Email Notification | ✅ Yes | ❌ No | ✅ Yes (if activated) |
| Price Shown | ✅ Yes | ❌ No | ⚠️ Sometimes |
| Quantity Shown | ✅ Yes | ❌ No | ❌ No (always 0) |
| Manual Checkout Link | ✅ Yes | ❌ No | ⚠️ Could add |
| Auto-Checkout | ✅ Yes (if keywords) | ❌ No | ❌ No (not purchasable) |
| Search in Discord | ✅ "Back in Stock" / "New" | ✅ "New Release" | ✅ "Coming Soon" |

---

## ✅ **Recommended Implementation**

### Priority 1: Fix Release Page Notifications
**Quick wins:**
1. ✅ Add email notifications for release events
2. ✅ Add manual checkout link when URL is available
3. ✅ Improve description text

**Implementation:**
- Modify `send_release_event()` in `notifier.py`
- Add email notification call in `release_page_loop()` in `main.py`

### Priority 2: Activate Coming Soon Monitoring
**Benefits:**
- Users can see what's coming
- Searchable in Discord ("Coming Soon: Pappy Van Winkle")
- Email alerts for upcoming products

**Implementation:**
- Create `coming_soon_loop()` in `main.py`
- Start thread in `main()` function
- Add config option `ENABLE_COMING_SOON_MONITOR`

### Priority 3 (Future): Enhanced Release Monitoring
**Advanced feature:**
- Fetch full product data when release goes "live"
- Enable auto-checkout for live releases
- Requires more complex implementation

---

## 🔧 **Quick Fix for NOW**

If you want a **quick improvement right now** without major changes:

### Add Email Notifications for Releases

**File:** `product-monitor-service-main 4/product_monitor_service/main.py`

**Around line 484-489, add:**
```python
for c in cards:
    if not db.has_seen(c.key):
        notifier.send_release_event(
            c,
            event_type="release",
            webhook_url=config.DISCORD_WEBHOOK_URL,
        )
        
        # NEW: Send email notification too
        if config.EMAIL_ENABLED:
            try:
                subject = f"New Release: {c.title}"
                html = f"""
                <h2>New Release Posted</h2>
                <h3>{c.title}</h3>
                <p><strong>Status:</strong> {c.status or 'Announced'}</p>
                {f'<p><a href="{c.url}">View Release Page</a></p>' if c.url else ''}
                {f'<p><img src="{c.image_url}" style="max-width:480px;"></p>' if c.image_url else ''}
                """
                emailer.send_email(subject=subject, html=html)
            except Exception as e:
                logger.warning("Failed to send release email: %s", e)
        
        db.mark_seen([c.key])
```

This gives you **email notifications for releases** immediately!

---

## 📌 **Summary**

**Current Behavior:**
- ✅ Release page notifications work (Discord only, no price/quantity/links)
- ❌ No email notifications for releases
- ❌ No manual checkout links for releases
- ❌ Coming soon monitoring exists but is NOT active
- ❌ No coming soon notifications being sent

**To Answer Client's Questions:**
1. **"Why n/a and no manual checkout?"** → Release cards don't have product data yet, they're just announcements
2. **"Can we search Coming Soon in Discord?"** → Not currently, because coming soon monitoring isn't activated

**Recommended Action:**
1. Add email notifications for releases (quick fix)
2. Activate coming soon monitoring (medium effort, high value)
3. Consider enhanced release monitoring for future (fetch product data when goes live)

Would you like me to implement any of these solutions?

