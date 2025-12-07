# E-commerce Integration System - API Examples

Complete API testing guide with curl examples for all endpoints.

## Base URL
```
http://localhost:3000
```

---

## 🔐 Payment Endpoints

### 1. Process Payment
```bash
curl -X POST http://localhost:3000/api/v1/payments \
  -H "Content-Type: application/json" \
  -d '{
    "amount": 100.50,
    "currency": "BRL",
    "method": "credit_card",
    "customer": {
      "name": "João Silva",
      "email": "joao@example.com",
      "document": "12345678900"
    },
    "metadata": {
      "orderId": "ORDER-001"
    }
  }'
```

### 2. Refund Payment
```bash
curl -X POST http://localhost:3000/api/v1/payments/pay_abc123/refund \
  -H "Content-Type: application/json" \
  -d '{
    "amount": 50.00,
    "reason": "Customer request"
  }'
```

### 3. Query Payment
```bash
curl http://localhost:3000/api/v1/payments/stripe/pi_abc123
```

---

## 📦 Logistics Endpoints

### 4. Get Freight Quotes
```bash
curl -X POST http://localhost:3000/api/v1/logistics/quotes \
  -H "Content-Type: application/json" \
  -d '{
    "origin": {
      "street": "Av Paulista",
      "number": "1000",
      "neighborhood": "Bela Vista",
      "city": "São Paulo",
      "state": "SP",
      "zipCode": "01310-100"
    },
    "destination": {
      "street": "Av Atlântica",
      "number": "500",
      "neighborhood": "Copacabana",
      "city": "Rio de Janeiro",
      "state": "RJ",
      "zipCode": "22070-002"
    },
    "dimensions": {
      "length": 30,
      "width": 20,
      "height": 15,
      "weight": 2.5
    }
  }'
```

### 5. Generate Shipping Label
```bash
curl -X POST http://localhost:3000/api/v1/logistics/labels \
  -H "Content-Type: application/json" \
  -d '{
    "orderId": "ORDER-001",
    "carrier": "melhorenvio",
    "service": "SEDEX",
    "origin": {
      "street": "Av Paulista",
      "number": "1000",
      "neighborhood": "Bela Vista",
      "city": "São Paulo",
      "state": "SP",
      "zipCode": "01310-100"
    },
    "destination": {
      "street": "Av Atlântica",
      "number": "500",
      "neighborhood": "Copacabana",
      "city": "Rio de Janeiro",
      "state": "RJ",
      "zipCode": "22070-002"
    },
    "dimensions": {
      "length": 30,
      "width": 20,
      "height": 15,
      "weight": 2.5
    }
  }'
```

### 6. Track Shipment
```bash
curl http://localhost:3000/api/v1/logistics/track/BR123456789BR
```

---

## 🛒 Marketplace Endpoints

### 7. Publish Product to Marketplace
```bash
curl -X POST http://localhost:3000/api/v1/marketplace/publish \
  -H "Content-Type: application/json" \
  -d '{
    "sku": "PROD-001",
    "marketplace": "mercadolivre"
  }'
```

### 8. Update Inventory Across Marketplaces
```bash
curl -X PUT http://localhost:3000/api/v1/marketplace/inventory/PROD-001 \
  -H "Content-Type: application/json" \
  -d '{
    "stock": 50
  }'
```

### 9. Import Orders from Marketplaces
```bash
# Import from all marketplaces
curl -X POST http://localhost:3000/api/v1/marketplace/import-orders

# Import from specific marketplace
curl -X POST "http://localhost:3000/api/v1/marketplace/import-orders?marketplace=shopee"
```

### 10. Bulk Sync Products to Marketplace  
```bash
curl -X POST http://localhost:3000/api/v1/marketplace/sync-all \
  -H "Content-Type: application/json" \
  -d '{
    "marketplace": "mercadolivre"
  }'
```

---

## 🏥 Monitoring & Health Endpoints

### 11. Health Check
```bash
curl http://localhost:3000/api/v1/health
```

**Response:**
```json
{
  "status": "healthy",
  "timestamp": "2024-01-15T10:30:00.000Z",
  "uptime": 3600,
  "services": {
    "database": "connected",
    "redis": "connected",
    "queue": "running"
  }
}
```

### 12. Circuit Breaker Status
```bash
curl http://localhost:3000/api/v1/health/circuit-breakers
```

### 13. Queue Statistics
```bash
curl http://localhost:3000/api/v1/health/queues
```

---

## 🔔 Webhook Endpoint

### 14. Receive Webhooks
```bash
# Stripe webhook
curl -X POST http://localhost:3000/webhooks/stripe \
  -H "Content-Type: application/json" \
  -H "Stripe-Signature: t=..." \
  -d '{
    "type": "payment_intent.succeeded",
    "data": {...}
  }'

# Mercado Pago webhook
curl -X POST http://localhost:3000/webhooks/mercadopago \
  -H "Content-Type: application/json" \
  -d '{
    "action": "payment.updated",
    "data": {...}
  }'
```

---

## 📊 Response Format

All endpoints return responses in this format:

**Success:**
```json
{
  "success": true,
  "data": {...},
  "metadata": {
    "timestamp": "2024-01-15T10:30:00.000Z",
    "requestId": "req_abc123"
  }
}
```

**Error:**
```json
{
  "success": false,
  "error": {
    "code": "INTEGRATION_ERROR",
    "message": "Failed to process request",
    "details": {...}
  },
  "metadata": {
    "timestamp": "2024-01-15T10:30:00.000Z",
    "requestId": "req_abc123"
  }
}
```

---

## 🧪 Testing Workflow

### Complete Order Flow
```bash
# 1. Get freight quotes
QUOTES=$(curl -X POST http://localhost:3000/api/v1/logistics/quotes -H "Content-Type: application/json" -d '{...}')

# 2. Process payment
PAYMENT=$(curl -X POST http://localhost:3000/api/v1/payments -H "Content-Type: application/json" -d '{...}')

# 3. Generate shipping label
LABEL=$(curl -X POST http://localhost:3000/api/v1/logistics/labels -H "Content-Type: application/json" -d '{...}')

# 4. Track shipment
curl http://localhost:3000/api/v1/logistics/track/BR123456789BR
```

### Product Publishing Flow
```bash
# 1. Publish to marketplace
curl -X POST http://localhost:3000/api/v1/marketplace/publish \
  -H "Content-Type: application/json" \
  -d '{"sku": "PROD-001", "marketplace": "mercadolivre"}'

# 2. Update inventory
curl -X PUT http://localhost:3000/api/v1/marketplace/inventory/PROD-001 \
  -H "Content-Type: application/json" \
  -d '{"stock": 100}'

# 3. Import orders
curl -X POST http://localhost:3000/api/v1/marketplace/import-orders
```

---

## 🔑 Authentication

Currently, the API doesn't require authentication. For production:
1. Add API key authentication
2. Implement rate limiting per key
3. Use JWT tokens for session management

---

## 📝 Notes

- All timestamps are in ISO 8601 format (UTC)
- Currency amounts are in decimal format (e.g., 100.50)
- SKUs must be unique across the system
- Webhook signatures should always be validated
