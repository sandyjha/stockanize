require('dotenv').config();

const config = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || process.env.NODE_PORT || '8002', 10),
  apiPrefix: process.env.API_PREFIX || '/api',

  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET,
    refreshSecret: process.env.JWT_REFRESH_SECRET,
    resetSecret: process.env.JWT_RESET_SECRET || process.env.JWT_ACCESS_SECRET,
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '1d',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '30d',
    resetExpiresIn: process.env.JWT_RESET_EXPIRES_IN || '1h',
  },

  bcryptSaltRounds: parseInt(process.env.BCRYPT_SALT_ROUNDS || '10', 10),

  superAdmin: {
    email: process.env.SUPER_ADMIN_EMAIL,
    password: process.env.SUPER_ADMIN_PASSWORD,
    name: process.env.SUPER_ADMIN_NAME || 'Super Admin',
  },

  billing: {
    defaultCostPerCustomer: parseFloat(process.env.DEFAULT_COST_PER_CUSTOMER || '500'),
    defaultGstPercent: parseFloat(process.env.DEFAULT_GST_PERCENT || '18'),
  },

  urls: {
    appWeb: process.env.APP_WEB_URL,
    mobileDownload: process.env.APP_MOBILE_DOWNLOAD_URL,
    warehouseLogin: process.env.WAREHOUSE_LOGIN_URL,
    superAdminLogin: process.env.SUPER_ADMIN_LOGIN_URL,
  },

  smtp: {
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT || '587', 10),
    secure: (process.env.SMTP_SECURE || 'false') === 'true',
    user: process.env.SMTP_USER,
    password: process.env.SMTP_PASSWORD,
    fromEmail: process.env.SMTP_FROM_EMAIL,
    fromName: process.env.SMTP_FROM_NAME || 'Stockanize WMS',
  },
firebase: {
    projectId: process.env.FIREBASE_PROJECT_ID,
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
    privateKey: process.env.FIREBASE_PRIVATE_KEY
      ? process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n')
      : undefined,
  },
  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000', 10),
    max: parseInt(process.env.RATE_LIMIT_MAX || '200', 10),
    authMax: parseInt(process.env.AUTH_RATE_LIMIT_MAX || '20', 10),
  },

  uploads: {
    dir: process.env.UPLOAD_DIR || '/app/backend/uploads',
    maxMB: parseInt(process.env.MAX_UPLOAD_SIZE_MB || '5', 10),
  },
};

module.exports = config;
