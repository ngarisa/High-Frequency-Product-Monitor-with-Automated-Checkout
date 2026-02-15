# 🔍 How to Check FWGS Coming Soon API in Chrome DevTools

## **Step-by-Step Instructions**

### **1. Open FWGS Whiskey Category Page**

Go to:
```
https://www.finewineandgoodspirits.com/whiskey/151
```

### **2. Open Chrome DevTools**

- Press `F12` or `Ctrl+Shift+I` (Windows) or `Cmd+Option+I` (Mac)
- Go to the **Network** tab
- Check the **Fetch/XHR** filter (to see only API calls)

### **3. Reload the Page**

- Press `Ctrl+R` or `Cmd+R` to reload
- Watch the Network tab fill with requests

### **4. Find the Assembler API Call**

Look for a request to:
```
/ccstore/v1/assembler/pages/Default/osf/catalog
```

**Full URL example:**
```
https://www.finewineandgoodspirits.com/ccstore/v1/assembler/pages/Default/osf/catalog?N=4036262580&Nrpp=48&No=0
```

### **5. Click on That Request**

- Click on the `assembler` request in the list
- Go to the **Preview** or **Response** tab
- You'll see a JSON response

### **6. Look for the Coming Soon Field**

Navigate through the JSON:
```
response
  └─ results (or records)
      └─ records (array)
          └─ [0] (first product)
              └─ attributes
                  └─ B2CProduct.b2c_comingSoon: true/false  ← HERE!
```

**Example JSON:**
```json
{
  "results": {
    "records": [
      {
        "attributes": {
          "repositoryId": "000012345",
          "displayName": "Pappy Van Winkle 23 Year",
          "B2CProduct.b2c_comingSoon": true,  ← THIS FIELD!
          "B2CProduct.b2c_inStock": false,
          "listPrice": 2999.99,
          "salePrice": null,
          "primaryMediumImageURL": "/media/catalog/...",
          "route": "/product/000012345/pappy-van-winkle-23-year"
        }
      }
    ]
  }
}
```

### **7. To See Coming Soon Items Specifically**

You can manually call the API with coming soon sorting:

**In DevTools Console, paste this:**
```javascript
fetch('https://www.finewineandgoodspirits.com/ccstore/v1/assembler/pages/Default/osf/catalog?N=4036262580&Ns=B2CProduct.b2c_comingSoon|1&Nrpp=48&No=0')
  .then(r => r.json())
  .then(data => {
    console.log('Coming Soon Items:', data);
    // Filter for only items with coming soon flag
    const comingSoon = data.results?.records?.filter(r => 
      r.attributes?.['B2CProduct.b2c_comingSoon'] === true
    );
    console.log('Filtered Coming Soon:', comingSoon);
  });
```

This will show you all items where `B2CProduct.b2c_comingSoon = true`!

---

## **Other Useful Fields to Check**

While you're looking at the JSON, you'll see other interesting fields:

```json
{
  "attributes": {
    "repositoryId": "000012345",           // Product ID
    "displayName": "Product Name",         // Name
    "listPrice": 49.99,                    // Price
    "salePrice": 44.99,                    // Sale price (if any)
    "B2CProduct.b2c_comingSoon": true,     // ← COMING SOON FLAG
    "B2CProduct.b2c_inStock": false,       // In stock?
    "B2CProduct.b2c_inventoryStatus": 0,   // Inventory count
    "B2CProduct.b2c_availableDate": "...", // When available
    "primaryMediumImageURL": "...",        // Image
    "route": "/product/...",               // URL path
    
    // Other useful flags
    "B2CProduct.b2c_newProduct": false,    // New product flag
    "B2CProduct.b2c_onSale": false,        // On sale flag
    "B2CProduct.b2c_limitedAvailability": false
  }
}
```

---

## **Quick Test Script**

Save this as `test-coming-soon-api.js` and run in DevTools console:

```javascript
// Test the Coming Soon API
async function testComingSoonAPI() {
  const url = 'https://www.finewineandgoodspirits.com/ccstore/v1/assembler/pages/Default/osf/catalog';
  const params = new URLSearchParams({
    N: '4036262580',  // Whiskey category
    Ns: 'B2CProduct.b2c_comingSoon|1',  // Sort by coming soon
    Nrpp: '48',
    No: '0'
  });
  
  try {
    const response = await fetch(`${url}?${params}`);
    const data = await response.json();
    
    console.log('=== API Response ===');
    console.log('Total records:', data.results?.totalNumRecs || 0);
    
    const records = data.results?.records || [];
    const comingSoonItems = records.filter(r => 
      r.attributes?.['B2CProduct.b2c_comingSoon'] === true
    );
    
    console.log('\n=== Coming Soon Items ===');
    console.log('Found:', comingSoonItems.length);
    
    comingSoonItems.forEach((item, i) => {
      const attrs = item.attributes;
      console.log(`\n${i + 1}. ${attrs.displayName}`);
      console.log(`   ID: ${attrs.repositoryId}`);
      console.log(`   Price: $${attrs.listPrice || 'N/A'}`);
      console.log(`   Coming Soon: ${attrs['B2CProduct.b2c_comingSoon']}`);
      console.log(`   In Stock: ${attrs['B2CProduct.b2c_inStock']}`);
      console.log(`   URL: ${attrs.route}`);
    });
    
    return comingSoonItems;
  } catch (error) {
    console.error('Error:', error);
  }
}

// Run it!
testComingSoonAPI();
```

This will show you exactly which items FWGS has marked as "coming soon"!

---

## **Summary**

**To see the `b2c_comingSoon` field:**
1. Open https://www.finewineandgoodspirits.com/whiskey/151
2. Open DevTools (F12) → Network tab
3. Filter by Fetch/XHR
4. Reload page
5. Find `/ccstore/v1/assembler/...` request
6. Click it → Preview/Response tab
7. Navigate to: `results` → `records` → `[0]` → `attributes` → `B2CProduct.b2c_comingSoon`

**The field will show:**
- `true` = Coming soon (not yet available)
- `false` = Available now or not marked as coming soon

This is exactly what the scraper checks! 🎯

