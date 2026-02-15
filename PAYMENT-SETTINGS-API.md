# Payment Settings API Documentation

## Overview

The payment settings feature allows you to securely save and manage payment information through the UI instead of manually editing the `.env` file.

## Security Features

✅ **Masked Sensitive Data**: Card numbers and CVV are masked when retrieved  
✅ **Validation**: Card numbers, CVV, and required fields are validated  
✅ **Local Storage**: Data is stored in `.env` file (never sent to external servers)  
✅ **CORS Enabled**: Works with the React UI on different ports  

## API Endpoints

### 1. GET `/settings/payment`

Retrieves current payment settings with masked sensitive data.

**Example Request:**
```bash
curl -X GET http://127.0.0.1:3001/settings/payment
```

**Example Response:**
```json
{
  "first_name": "John",
  "last_name": "Doe",
  "email": "john.doe@example.com",
  "phone": "555-123-4567",
  "address": "123 Test Street",
  "city": "Philadelphia",
  "zip": "19106",
  "cardholder_name": "JOHN DOE",
  "card_number": "****1111",
  "cvv": "***",
  "expiry": "12/28"
}
```

### 2. POST `/settings/payment`

Saves payment settings to the `.env` file.

**Example Request:**
```bash
curl -X POST http://127.0.0.1:3001/settings/payment \
  -H "Content-Type: application/json" \
  -d '{
    "first_name": "John",
    "last_name": "Doe",
    "email": "john.doe@example.com",
    "phone": "555-123-4567",
    "address": "123 Test Street",
    "city": "Philadelphia",
    "zip": "19106",
    "cardholder_name": "JOHN DOE",
    "card_number": "4111111111111111",
    "cvv": "123",
    "expiry": "12/28"
  }'
```

**Success Response:**
```json
{
  "status": "success",
  "masked_card": "****1111"
}
```

**Error Response:**
```json
{
  "status": "error",
  "message": "Missing required field: email"
}
```

## Validation Rules

| Field | Rules |
|-------|-------|
| **first_name** | Required |
| **last_name** | Required |
| **email** | Required |
| **phone** | Optional |
| **address** | Required |
| **city** | Required |
| **zip** | Required |
| **cardholder_name** | Required |
| **card_number** | Required, 13-19 digits only |
| **cvv** | Required, 3-4 digits only |
| **expiry** | Required |

## How It Works

### Backend Flow

1. **Receive Request** → `do_POST()` handler receives JSON data
2. **Validate** → `_save_payment_settings()` validates all fields
3. **Read .env** → Existing `.env` file is read line by line
4. **Update** → Payment fields are updated or added
5. **Write Back** → `.env` file is rewritten with new values
6. **Respond** → Returns success with masked card number

### UI Flow

1. **Component Mounts** → `useEffect()` calls GET `/settings/payment`
2. **Load Data** → Form is populated with existing values (masked)
3. **User Edits** → User updates payment information
4. **Save** → POST `/settings/payment` sends data to backend
5. **Confirmation** → Success message shows masked card number
6. **Auto-Mask** → Card number and CVV are masked in the form

## File Structure

```
product-monitor-service-main 4/
├── .env                                    # Payment data stored here
├── product_monitor_service/
│   ├── fast_checkout.py                    # Backend API endpoints
│   └── config.py                           # Reads from .env
└── src/
    └── components/
        └── PaymentSettings.tsx              # UI component
```

## Environment Variables Written

The following variables are written to `.env`:

```bash
export CHECKOUT_FIRST_NAME="..."
export CHECKOUT_LAST_NAME="..."
export CHECKOUT_EMAIL="..."
export CHECKOUT_PHONE="..."
export CHECKOUT_ADDRESS="..."
export CHECKOUT_CITY="..."
export CHECKOUT_ZIP="..."
export CHECKOUT_CARDHOLDER_NAME="..."
export CHECKOUT_CARD_NUMBER="..."
export CHECKOUT_CVV="..."
export CHECKOUT_EXPIRY="..."
```

## Testing

### Option 1: Using the UI

1. Start the backend server (should already be running on port 3001)
2. Open the UI and navigate to "Checkout Bot" → "Payment Settings"
3. Fill in the form and click "Save Payment Info"
4. Verify success message appears

### Option 2: Using the Test Script

```bash
# Run the automated test script
./test-payment-api.sh
```

This will:
- Test GET endpoint
- Test POST endpoint with sample data
- Verify data was written to .env
- Test GET again to verify masking

### Option 3: Manual cURL Testing

```bash
# Save settings
curl -X POST http://127.0.0.1:3001/settings/payment \
  -H "Content-Type: application/json" \
  -d @payment-data.json

# Load settings
curl -X GET http://127.0.0.1:3001/settings/payment

# Verify in .env file
grep "CHECKOUT_" "product-monitor-service-main 4/.env"
```

## Security Best Practices

### ⚠️ CRITICAL: Protect Your .env File

1. **Add to .gitignore:**
   ```bash
   echo "product-monitor-service-main 4/.env" >> .gitignore
   ```

2. **Never commit payment data:**
   ```bash
   git status  # Verify .env is not staged
   ```

3. **Use test cards for testing:**
   - Visa: `4111111111111111`
   - Mastercard: `5555555555554444`
   - Amex: `378282246310005`

4. **Enable DRY_RUN first:**
   ```bash
   export AUTO_CHECKOUT_DRY_RUN=true  # Test without real purchases
   ```

## Troubleshooting

### "Server not responding"
- Check if fast_checkout server is running on port 3001
- Verify no firewall blocking localhost connections

### "Settings not saving"
- Check .env file permissions (should be writable)
- Check server logs for error messages
- Verify JSON format in POST request

### "Card number validation failed"
- Remove spaces and dashes from card number
- Ensure 13-19 digits only
- Check for test card numbers vs real cards

### "CORS error in browser"
- Server includes CORS headers by default
- Check browser console for specific error
- Verify API_BASE URL in PaymentSettings.tsx

## Next Steps

1. ✅ Test the API endpoints
2. ✅ Fill in your real payment information via UI
3. ⚠️ Add `.env` to `.gitignore` 
4. ⚠️ Set `AUTO_CHECKOUT_DRY_RUN=true` for testing
5. ✅ Test auto-checkout with test products first
