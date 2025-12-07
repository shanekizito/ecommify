# E-commerce Integration Platform - Frontend

Beautiful React frontend for the e-commerce integration platform.

## Features

- 🎨 **Modern UI**: Tailwind CSS with custom animations
- 📱 **Responsive**: Mobile-first design
- ⚡ **Fast**: Vite dev server with HMR
- 🎭 **Animations**: Framer Motion for smooth transitions
- 🔔 **Notifications**: Toast notifications for user feedback
- 🎯 **Type-Safe**: Full backend API integration

## Pages

1. **Homepage** (`/`) - Animated landing page with features showcase
2. **Dashboard** (`/dashboard`) - Real-time system monitoring
3. **Payments** (`/payments`) - Process payments through gateways
4. **Logistics** (`/logistics`) - Freight quotes & tracking
5. **Marketplace** (`/marketplace`) - Product & order management
6. **ERP Sync** (`/erp-sync`) - Monitor automated synchronization jobs

## Tech Stack

- **React 18** - UI library
- **Vite** - Build tool & dev server
- **React Router** - Client-side routing
- **Tailwind CSS** - Utility-first CSS
- **Framer Motion** - Animation library
- **Axios** - HTTP client
- **React Hot Toast** - Notifications
- **Lucide React** - Icon library

## Getting Started

```bash
# Install dependencies
npm install

# Start dev server
npm run dev
```

Visit http://localhost:3001

## Configuration

The frontend automatically proxies API requests to the backend at http://localhost:3000 via Vite config.

## Project Structure

```
src/
├── pages/           Feature pages
├── components/      Reusable components
├── services/        API client & integrations
├── App.jsx          Main app with routing
├── main.jsx         Entry point
└── index.css        Global styles & Tailwind
```

## API Integration

All backend endpoints are available through the API client:

```javascript
import { paymentsAPI, logisticsAPI, marketplaceAPI, healthAPI } from './services/api'

// Usage
const quotes = await logisticsAPI.getFreightQuotes(data)
await paymentsAPI.processPayment(paymentData)
```

## Design System

- **Colors**: Primary (blue), Success (green), Warning (yellow), Danger (red)
- **Typography**: Inter (sans-serif), Outfit (display)
- **Animations**: Fade, slide, scale transitions
- **Components**: Card, Button, Input, Select, StatusBadge

## Build for Production

```bash
npm run build
npm run preview
```

---

**Integrated with Backend**: http://localhost:3000  
**Modern & Responsive**: Built with React + Tailwind  
**Production Ready**: Optimized for performance
