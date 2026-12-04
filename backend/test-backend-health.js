const http = require('http');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function runHealthCheck() {
  console.log('--- 1. Testing MySQL Connection via Prisma ---');
  try {
    await prisma.$queryRaw`SELECT 1`;
    console.log('✅ Database: Connected to MySQL (stockanize_dev) successfully.');
  } catch (err) {
    console.error('❌ Database connection failed:', err.message);
  }

  console.log('\n--- 2. Checking Seeded Users ---');
  try {
    if (prisma.superAdmin) {
      const adminCount = await prisma.superAdmin.count();
      console.log(`ℹ️  SuperAdmin accounts found: ${adminCount}`);
    }
    if (prisma.warehouseUser) {
      const whUserCount = await prisma.warehouseUser.count();
      console.log(`ℹ️  WarehouseUser accounts found: ${whUserCount}`);
    }
    if (prisma.user) {
      const userCount = await prisma.user.count();
      console.log(`ℹ️  User accounts found: ${userCount}`);
    }
  } catch (err) {
    console.error('⚠️ User query check:', err.message);
  }

  console.log('\n--- 3. Testing Backend HTTP Server (Port 5000) ---');
  const req = http.request(
    {
      hostname: '127.0.0.1',
      port: 5000,
      path: '/api/docs',
      method: 'GET',
    },
    (res) => {
      console.log(`✅ Backend HTTP Server: Responding (Status ${res.statusCode})`);
      process.exit(0);
    }
  );

  req.on('error', (err) => {
    console.error('❌ Backend server unreachable on port 5000:', err.message);
    console.log('👉 Make sure "npm start" is actively running in another terminal window.');
    process.exit(1);
  });

  req.end();
}

runHealthCheck()
  .catch((e) => console.error(e))
  .finally(() => prisma.$disconnect());
