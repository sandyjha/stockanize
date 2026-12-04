const app = require('./app');
const config = require('./config');
const prisma = require('./config/prisma');
const { initSocket } = require('./realtime/socket');

const port = parseInt(process.env.PORT || config.port, 10);
const host = process.env.HOST || '0.0.0.0';

const server = app.listen(port, '127.0.0.1', () => {
  console.log(`[wms-backend] listening on http://127.0.0.1:${port} (${config.env})`);
  console.log(`[wms-backend] Swagger UI:  http://127.0.0.1:${port}${config.apiPrefix}/docs`);
});
const io = initSocket(server, config.corsOrigins);

async function shutdown(signal) {
  console.log(`[wms-backend] received ${signal}, shutting down...`);
  server.close(async () => {
    try {
      await prisma.$disconnect();
    } catch (e) {
      console.error('[wms-backend] prisma disconnect error:', e.message);
    }
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

process.on('unhandledRejection', (reason) => {
  console.error('[unhandledRejection]', reason);
});
process.on('uncaughtException', (err) => {
  console.error('[uncaughtException]', err);
});
