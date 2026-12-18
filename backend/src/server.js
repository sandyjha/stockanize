const app = require('./app');
const config = require('./config');
const prisma = require('./config/prisma');
const { initSocket } = require('./realtime/socket');

const port = parseInt(process.env.PORT || config.port, 10);

const server = app.listen(port, () => {
  console.log(`[wms-backend] listening on port ${port} (${config.env})`);
  console.log(`[wms-backend] Swagger UI:  http://localhost:${port}${config.apiPrefix}/docs`);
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
