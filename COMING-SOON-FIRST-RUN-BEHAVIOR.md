# 📋 Coming Soon Monitor - First Run Behavior

## ✅ **INTENTIONAL: All Items Sent on First Startup**

### **What Happens on First Container Startup**

When you enable `ENABLE_COMING_SOON_MONITOR=true` and start the container for the first time:

```
Container starts → Coming Soon scanner runs
                 ↓
Fetches ALL coming soon items from FWGS
(e.g., 25 items with b2c_comingSoon=true)
                 ↓
Database is empty (no previous_ids)
                 ↓
Treats ALL 25 items as "new"
                 ↓
🔔 Sends ALL 25 to Discord with "Coming Soon: [Product Name]"
                 ↓
✅ Client can now search and browse!
```

---

## 🎯 **Why This Is Good (Intentional Design)**

### **The Client Workflow:**

**Step 1: Container Starts**
```
Discord receives 25 notifications:
┌──────────────────────────────────────────┐
│ Coming Soon: Pappy Van Winkle 23 Year    │
│ Expected Price: $2,999.99                │
│ https://...product/000012345/...         │
└──────────────────────────────────────────┘

┌──────────────────────────────────────────┐
│ Coming Soon: Weller Full Proof           │
│ Expected Price: $49.99                   │
│ https://...product/000023456/...         │
└──────────────────────────────────────────┘

┌──────────────────────────────────────────┐
│ Coming Soon: Blanton's Single Barrel     │
│ Expected Price: $69.99                   │
│ https://...product/000034567/...         │
└──────────────────────────────────────────┘

... (22 more items)
```

**Step 2: Client Searches Discord**
```
Search box: "Coming Soon"
Results: All 25 coming soon products
```

**Step 3: Client Browses and Chooses**
```
Client reviews list:
✅ "Coming Soon: Pappy Van Winkle" → Want this!
✅ "Coming Soon: Weller Full Proof" → Want this!
❌ "Coming Soon: Jack Daniel's" → Don't want
❌ "Coming Soon: Jim Beam" → Don't want
```

**Step 4: Client Adds Keywords**
```
UI → Settings → Keywords
Include: pappy, weller, blanton
Exclude: jack, jim
Save to Container
```

**Step 5: Items Drop (Go Live)**
```
Pappy Van Winkle drops → Auto-checkout ✅
Weller Full Proof drops → Auto-checkout ✅
Jack Daniel's drops → No action (not in keywords)
```

---

## 🔍 **Product URLs and "Coming Soon" Button**

### **What You'll See on Product Pages:**

When you click a "Coming Soon" product link from Discord:

**URL Example:**
```
https://www.finewineandgoodspirits.com/tullamore-dew-irish-whiskey-2x750-ml-multipack/product/100036440
```

**Page Content:**
```html
<button type="button" 
        class="add-to-cart-button button full-width false" 
        disabled="">
    Coming Soon
</button>
```

**Key points:**
- ✅ Button shows "Coming Soon" text
- ✅ Button is `disabled=""` (can't click it)
- ✅ URL is valid and permanent
- ✅ No cart functionality yet
- ✅ Price might be shown
- ✅ Product image visible

**This confirms:**
1. Product exists in FWGS system
2. Product is not yet available for purchase
3. URL will work when product goes live
4. Client can bookmark/save the link

---

## 📊 **First Run vs. Subsequent Runs**

### **First Run (Container just started):**
```
Coming Soon Scanner:
- Fetches 25 items
- Database has 0 previous items
- Treats all 25 as "new"
- Sends all 25 to Discord ✅
- Logs: "🆕 FIRST RUN: Sending 25 coming soon items to Discord"
```

### **Second Run (5 minutes later):**
```
Coming Soon Scanner:
- Fetches 25 items
- Database has 25 previous items
- No new items detected
- Sends 0 notifications ✅
- Logs: "Coming Soon: No new items"
```

### **Third Run (New item added by FWGS):**
```
Coming Soon Scanner:
- Fetches 26 items
- Database has 25 previous items
- 1 new item: "Elijah Craig Barrel Proof"
- Sends 1 notification ✅
- Logs: "📢 Coming Soon notification sent: Elijah Craig Barrel Proof"
```

### **When Item Goes Live:**
```
FWGS removes b2c_comingSoon flag
Regular Product Scanner:
- Detects "New Product: Pappy Van Winkle"
- Keywords match ("pappy") ✅
- Price check ($2,999 < $800) ❌ Blocked!
- Sends notification with checkout link
- Client can manually checkout
```

---

## ⚙️ **Logs to Watch**

**First startup logs:**
```powershell
docker compose logs -f monitor | Select-String "Coming Soon"
```

**Expected output on first run:**
```
INFO  Starting Coming Soon monitor (interval=300s)
INFO  📋 First run will send ALL coming soon items to Discord for client review
INFO  🆕 FIRST RUN: Sending 25 coming soon items to Discord for client review
INFO  📋 Client can search Discord for 'Coming Soon' and add desired keywords
INFO  📢 Coming Soon notification sent: Pappy Van Winkle 23 Year
INFO  📢 Coming Soon notification sent: Weller Full Proof
INFO  📢 Coming Soon notification sent: Blanton's Single Barrel
... (22 more)
INFO  Coming Soon: found 25 new items
```

**Subsequent runs:**
```
INFO  Coming Soon: No new items
```

**When new item added:**
```
INFO  📢 Coming Soon notification sent: Elijah Craig Barrel Proof
INFO  Coming Soon: found 1 new items
```

---

## 🎯 **Client Instructions After First Startup**

**What to do when you see the Coming Soon flood:**

1. **Don't Panic!** ✅ This is intentional and happens only once

2. **Search Discord:**
   - Type: `Coming Soon`
   - Browse all upcoming products

3. **Pick Your Favorites:**
   - Note product names you want
   - Example: "Pappy Van Winkle", "Weller", "Blanton's"

4. **Add Keywords:**
   - UI → Settings → Keywords tab
   - Include keywords: `pappy, weller, blanton`
   - Exclude keywords: `vodka, gin, jack, jim`
   - Save to Container

5. **Wait for Items to Drop:**
   - Monitor will detect when they go live
   - Auto-checkout triggers if keywords match
   - You'll get "New Product" notification with checkout link

6. **Optional: Click Links to Verify:**
   - Click Coming Soon product links
   - Confirm button shows "Coming Soon" (disabled)
   - Bookmark products you want
   - Check again later to see when they go live

---

## 📋 **Complete Example Workflow**

### **Day 1: Container Starts**

**9:00 AM - Container startup**
```
Discord: 25 "Coming Soon" notifications flood in
```

**9:05 AM - Client reviews**
```
Search: "Coming Soon"
Finds: Pappy, Weller, Blanton's, Eagle Rare, etc.
Decides: Wants Pappy and Weller
```

**9:10 AM - Client adds keywords**
```
UI → Keywords: pappy, weller
Save to Container
```

### **Day 1-7: Monitoring**

**Every 5 minutes:**
```
Coming Soon scanner checks
No new items
No notifications sent ✅
```

### **Day 8: New Item Announced**

**FWGS adds new coming soon item:**
```
Discord: "Coming Soon: Elijah Craig Barrel Proof"
Client: "Hmm, don't want this one"
Action: None (doesn't add to keywords)
```

### **Day 10: Pappy Goes Live!**

**FWGS removes coming soon flag:**
```
Regular Scanner:
- Detects: "New Product: Pappy Van Winkle 23 Year"
- Keywords: "pappy" ✅ MATCH!
- Price: $2,999 > $800 ❌ BLOCKED!
- Discord: "New Product: Pappy Van Winkle ($2,999)"
- Manual checkout link provided
- Client clicks and buys manually
```

### **Day 12: Weller Goes Live!**

**FWGS removes coming soon flag:**
```
Regular Scanner:
- Detects: "New Product: Weller Full Proof"
- Keywords: "weller" ✅ MATCH!
- Price: $49.99 < $800 ✅ OK!
- 🤖 AUTO-CHECKOUT TRIGGERED!
- 🎉 ORDER PLACED!
- Discord: "Checkout Success: Weller Full Proof"
```

---

## ✅ **Summary**

**First Run Behavior:**
- ✅ **Intentional:** Sends ALL coming soon items to Discord
- ✅ **Purpose:** Let client browse and choose keywords
- ✅ **Happens:** Only on first startup (or after DB reset)
- ✅ **Benefit:** Complete visibility into upcoming products
- ✅ **Result:** Client can make informed decisions about keywords

**This is NOT a bug - it's a feature!** 🎯

The "flood" of notifications is intentional and valuable for the client's workflow.

---

## 🔧 **If You Don't Want the Flood**

If you prefer to start with an empty slate and only see NEW items added after startup:

**Option 1: Start with monitor disabled, let DB populate**
```bash
# First startup - disabled
ENABLE_COMING_SOON_MONITOR=false

# After 1 day, enable it
ENABLE_COMING_SOON_MONITOR=true
# Now only future additions will notify
```

**Option 2: Pre-populate the database**
```bash
# Start container once
# Let it populate coming_soon table (no notifications if disabled)
# Then enable notifications for future items only
```

**But we recommend:** Let it flood! It's a one-time catalog of everything coming soon.

