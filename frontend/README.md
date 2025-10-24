# Enterprise Logistics Frontend

React-based frontend application for the Enterprise Logistics Platform with LLM integration.

## 🚀 Features

- **Dashboard**: Real-time metrics, order analytics, and LLM cost monitoring
- **Order Management**: Create, view, and track orders with full lifecycle management
- **Shipment Tracking**: Real-time tracking with 3PL integration and anomaly detection
- **Invoice Management**: Invoice generation, payment tracking, and AI-powered summaries
- **Analytics & Reports**: Business intelligence with revenue trends and performance metrics
- **LLM Playground**: Interactive interface to test AI-powered features
- **Cost Monitoring**: Detailed LLM cost tracking, budget management, and optimization recommendations

## 📋 Prerequisites

- Node.js 16+ and npm
- Backend API running on http://localhost:5000

## 🛠️ Installation

```bash
cd frontend
npm install
```

## 🏃 Running the Application

### Development Mode
```bash
npm start
```

The application will open at http://localhost:3000

### Production Build
```bash
npm run build
```

This creates an optimized build in the `build` folder.

## 📦 Dependencies

### Core
- **React 18.2.0**: UI library
- **React Router 6.20.0**: Client-side routing
- **Material-UI 5.14.20**: Component library

### State Management
- **React Query 3.39.3**: Server state management
- **Zustand 4.4.7**: Client state management

### Data Visualization
- **Recharts 2.10.3**: Charts and graphs

### Utilities
- **Axios 1.6.2**: HTTP client
- **date-fns 2.30.0**: Date formatting
- **react-hot-toast 2.4.1**: Toast notifications
- **react-markdown 9.0.1**: Markdown rendering

## 🏗️ Project Structure

```
frontend/
├── public/
│   └── index.html
├── src/
│   ├── components/
│   │   └── Layout/
│   │       └── Layout.js          # Main layout with navigation
│   ├── pages/
│   │   ├── Dashboard.js           # Main dashboard
│   │   ├── Orders.js              # Orders list
│   │   ├── OrderDetail.js         # Order detail view
│   │   ├── Shipments.js           # Shipments list
│   │   ├── ShipmentDetail.js      # Shipment detail with timeline
│   │   ├── Invoices.js            # Invoices list
│   │   ├── InvoiceDetail.js       # Invoice detail with AI summary
│   │   ├── Analytics.js           # Business analytics
│   │   ├── LLMPlayground.js       # LLM testing interface
│   │   └── CostMonitoring.js      # LLM cost dashboard
│   ├── services/
│   │   └── api.js                 # API client and endpoints
│   ├── store/
│   │   └── authStore.js           # Authentication state
│   ├── App.js                     # Main app component
│   ├── index.js                   # App entry point
│   └── index.css                  # Global styles
├── package.json
└── README.md
```

## 🎨 UI Components

### Layout
- **Responsive Drawer**: Collapsible sidebar navigation (240px width)
- **App Bar**: Top bar with menu toggle and user profile
- **Navigation**: 7 main sections with active route highlighting

### Pages

#### Dashboard
- 4 stat cards (Orders, Shipments, Revenue, LLM Cost)
- Budget warning alert (>80% usage)
- Order status pie chart
- Invoice status bar chart
- LLM metrics (requests, cache hit rate, cost per request)

#### Orders
- Searchable table with filters
- Status chips (pending, confirmed, shipped, delivered, cancelled)
- Priority indicators (urgent, high)
- Create order dialog
- Auto-refresh every 30s

#### Order Detail
- Full order information
- Customer and shipping details
- Line items table
- Financial summary

#### Shipments
- Tracking number search
- Status and carrier filters
- Anomaly detection indicators
- Current location display
- Estimated delivery dates

#### Shipment Detail
- Material-UI Timeline for tracking events
- Detailed shipment information
- Delivery address
- Anomaly detection card
- LLM analysis recommendations

#### Invoices
- Searchable invoice list
- Status filters
- Overdue highlighting (red background)
- Balance tracking
- Payment status

#### Invoice Detail
- AI-generated invoice summary (purple card)
- Detailed line items
- Financial breakdown
- Payment history table

#### Analytics
- Key performance metrics
- Order & revenue trends (AreaChart)
- Order status distribution (PieChart)
- Revenue breakdown (BarChart)
- Invoice status (horizontal BarChart)
- Performance indicators (delivery rate, collection rate, cancellation rate)

#### LLM Playground
- Interactive prompt interface
- Budget status display
- Example prompts
- Markdown response rendering
- Metadata display (model, cost, tokens, cache status, processing time)

#### Cost Monitoring
- Budget status with progress bar
- Cost by feature (BarChart)
- Cost by model (PieChart)
- Detailed cost breakdown table
- Cache hit rate tracking
- Optimization recommendations

## 🔐 Authentication

The app uses JWT-based authentication:

1. User logs in via `/login` endpoint
2. JWT token stored in localStorage
3. Token automatically attached to all API requests
4. 401 responses redirect to login page

## 🌐 API Integration

All API calls go through `src/services/api.js`:

```javascript
// Example usage
import { ordersAPI } from '../services/api';

const orders = await ordersAPI.getAll({ status: 'pending' });
const order = await ordersAPI.getById(orderId);
await ordersAPI.create(orderData);
await ordersAPI.updateStatus(orderId, 'shipped');
```

### Available APIs
- `ordersAPI`: Order CRUD operations
- `shipmentsAPI`: Shipment tracking and management
- `invoicesAPI`: Invoice generation and payments
- `llmAPI`: AI-powered features
- `healthAPI`: System health checks

## 📊 Data Fetching

Uses React Query for server state management:

```javascript
const { data, isLoading, error } = useQuery(
  'orders',
  () => ordersAPI.getAll(),
  {
    refetchInterval: 30000, // Auto-refresh every 30s
    staleTime: 5 * 60 * 1000, // 5 minutes
  }
);
```

## 🎨 Theming

Custom Material-UI theme:
- Primary color: `#1976d2` (blue)
- Secondary color: `#9c27b0` (purple)
- Responsive breakpoints
- Custom component overrides

## 🔧 Available Scripts

- `npm start`: Start development server
- `npm run build`: Create production build
- `npm test`: Run test suite
- `npm run lint`: Run ESLint
- `npm run format`: Format code with Prettier

## 📱 Responsive Design

- **Mobile** (<600px): Temporary drawer, stacked layouts
- **Tablet** (600-960px): Optimized grid layouts
- **Desktop** (>960px): Permanent drawer, multi-column layouts

## 🚀 Deployment

### Docker

```bash
# Build image
docker build -t logistics-frontend .

# Run container
docker run -p 3000:80 logistics-frontend
```

### Manual Deployment

```bash
# Build production bundle
npm run build

# Deploy build folder to web server
# Ensure web server redirects all routes to index.html for SPA routing
```

### Environment Variables

Create `.env` file:

```env
REACT_APP_API_URL=http://localhost:5000
```

## 🐛 Troubleshooting

### CORS Issues
Ensure backend has CORS enabled for frontend origin:
```javascript
// backend/src/app.js
app.use(cors({
  origin: 'http://localhost:3000'
}));
```

### API Connection Failed
- Verify backend is running on http://localhost:5000
- Check `package.json` proxy setting
- Inspect browser console for errors

### Charts Not Rendering
- Ensure data format matches Recharts requirements
- Check ResponsiveContainer has proper parent height
- Verify data is not empty array

## 📚 Additional Resources

- [React Documentation](https://react.dev/)
- [Material-UI](https://mui.com/)
- [React Query](https://tanstack.com/query/latest)
- [Recharts](https://recharts.org/)
- [React Router](https://reactrouter.com/)

## 🤝 Contributing

1. Follow React best practices
2. Use functional components with hooks
3. Implement proper error boundaries
4. Add loading states for async operations
5. Maintain consistent styling with Material-UI theme

## 📄 License

MIT
