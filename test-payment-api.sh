#!/bin/bash
# Test script for payment settings API

API_BASE="http://127.0.0.1:3001"

echo "🧪 Testing Payment Settings API"
echo "================================"
echo ""

echo "1️⃣ Testing GET /settings/payment (load current settings)"
echo "-----------------------------------------------------------"
curl -s -X GET "$API_BASE/settings/payment" | python3 -m json.tool 2>/dev/null
if [ $? -eq 0 ]; then
    echo "✅ GET request successful"
else
    echo "⚠️  Server might not be running or no settings exist yet"
fi
echo ""

echo "2️⃣ Testing POST /settings/payment (save new settings)"
echo "-----------------------------------------------------------"
RESPONSE=$(curl -s -X POST "$API_BASE/settings/payment" \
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
    }')

echo "$RESPONSE" | python3 -m json.tool 2>/dev/null
if echo "$RESPONSE" | grep -q "success"; then
    echo "✅ POST request successful"
else
    echo "❌ POST request failed"
fi
echo ""

echo "3️⃣ Verifying settings were saved to .env file"
echo "-----------------------------------------------------------"
cd "/Users/alanwu/Desktop/e6a9928a-c7b9-498d-b946-f48ba65d5711/product-monitor-service-main 4"
if grep -q "CHECKOUT_FIRST_NAME" .env; then
    echo "✅ Settings found in .env file:"
    grep "^export CHECKOUT_" .env | head -5
else
    echo "❌ Settings not found in .env"
fi
echo ""

echo "4️⃣ Testing GET again to verify masked data"
echo "-----------------------------------------------------------"
curl -s -X GET "$API_BASE/settings/payment" | python3 -m json.tool 2>/dev/null
echo ""

echo "✅ Test complete!"
