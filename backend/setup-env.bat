@echo off
echo Creating .env file for backend...

(
echo # Backend Environment Configuration
echo PORT=3000
echo NODE_ENV=development
echo.
echo # MongoDB - Using local instance
echo MONGODB_URI=mongodb://localhost:27017/ecommerce-integration
echo.
echo # Redis - Using local instance
echo REDIS_URL=redis://localhost:6379
echo.
echo # Security - Random encryption key generated
echo MASTER_ENCRYPTION_KEY=CHANGE-ME-32-CHAR-ENCRYPTION-KEY-12345
echo.
echo # Payment Gateways ^(Optional^)
echo # STRIPE_SECRET_KEY=sk_test_your_key
echo # MERCADOPAGO_ACCESS_TOKEN=your_token
) > .env

echo.
echo ✅ .env file created successfully!
echo.
echo ⚠️  IMPORTANT: You need to:
echo 1. Change the MASTER_ENCRYPTION_KEY to a secure random 32-character string
echo 2. Ensure MongoDB is running on localhost:27017
echo 3. Ensure Redis is running on localhost:6379
echo.
echo Or you can run without external dependencies - just set MASTER_ENCRYPTION_KEY!
pause
