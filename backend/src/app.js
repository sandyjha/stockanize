const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const compression = require('compression');
const swaggerUi = require('swagger-ui-express');

const config = require('./config');
const swaggerSpec = require('./config/swagger');
const { globalLimiter } = require('./middlewares/rateLimiter');
const { errorHandler, notFoundHandler } = require('./middlewares/error');
const { auditLogger } = require('./middlewares/audit');

const authRoutes = require('./routes/auth.routes');
const warehouseRoutes = require('./routes/warehouse.routes');
const customerRoutes = require('./routes/customer.routes');
const inventoryRoutes = require('./routes/inventory.routes');
const dispatchRoutes = require('./routes/dispatch.routes');
const invoiceRoutes = require('./routes/invoice.routes');
const platformBillingRoutes = require('./routes/platformBilling.routes');
const customerAppRoutes = require('./routes/customerApp.routes');
const auditRoutes = require('./routes/audit.routes');
const notificationRoutes = require('./routes/notification.routes');
const productMasterRoutes = require('./routes/productMaster.routes');
const chargeMasterRoutes = require("./routes/chargeMaster.routes");
const categoryMasterRoutes = require("./routes/categoryMaster.routes");
const companyMasterRoutes = require("./routes/companyMaster.routes");

const app = express();

// Trust proxy for correct IP behind ingress
app.set('trust proxy', 1);

// CORS configuration
const envOrigins = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const defaultOrigins = [
  'https://app.stockanize.com',
  'https://stockanize.com',
  'http://localhost:3000',
  'http://localhost:5173',
];

const allowedOrigins = Array.from(new Set([...defaultOrigins, ...envOrigins]));

const corsOptions = {
  origin: (origin, callback) => {
    if (!origin || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
      return callback(null, true);
    }
    return callback(null, true);
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "x-csrf-token"],
};

app.use(cors(corsOptions));
app.options("*", cors(corsOptions));
app.options('*', cors(corsOptions));

// Security & parsers
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));
if (config.env !== 'test') app.use(morgan(config.env === 'development' ? 'dev' : 'combined'));

// Rate limiting (global)
app.use(globalLimiter);

// Audit logging
app.use(auditLogger());

// Health check
app.get('/health', (req, res) =>
  res.json({ status: 'ok', service: 'wms-backend', timestamp: new Date().toISOString() })
);

// API namespace
const apiPrefix = config.apiPrefix || '/api';
const api = express.Router();

// Root API
api.get('/', (req, res) =>
  res.json({
    success: true,
    message: 'Stockanize WMS API',
    version: '1.0.0',
    docs: `${apiPrefix}/docs`,
  })
);

// Swagger UI
api.use(
  '/docs',
  swaggerUi.serve,
  swaggerUi.setup(swaggerSpec, {
    customSiteTitle: 'Stockanize WMS API Docs',
    swaggerOptions: { persistAuthorization: true },
  })
);
api.get('/docs.json', (req, res) => res.json(swaggerSpec));

// Routes
api.use('/auth', authRoutes);
api.use('/warehouses', warehouseRoutes);
api.use('/customers', customerRoutes);
api.use('/inventory', inventoryRoutes);
api.use('/products', productMasterRoutes);
api.use('/inventory', inventoryRoutes);
api.use('/products', productMasterRoutes);
api.use('/product-master', productMasterRoutes);
api.use("/charge-masters", chargeMasterRoutes);
api.use("/charge-masters", chargeMasterRoutes);
api.use("/category-masters", categoryMasterRoutes);
api.use("/company-masters", companyMasterRoutes);
api.use('/dispatch-requests', dispatchRoutes);
api.use('/invoices', invoiceRoutes);
api.use('/platform-billing', platformBillingRoutes);
api.use('/customer', customerAppRoutes);
api.use('/audit-logs', auditRoutes);
api.use('/notifications', notificationRoutes);

app.use(apiPrefix, api);

// 404 & error handlers
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
