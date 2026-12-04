const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  const hashedPassword = await bcrypt.hash('Admin@123', 10);
  
  const admin = await prisma.superAdmin.upsert({
    where: { email: 'admin@stockanize.com' },
    update: { password: hashedPassword, isActive: true },
    create: {
      email: 'admin@stockanize.com',
      password: hashedPassword,
      name: 'Super Admin',
      role: 'SUPER_ADMIN',
      isActive: true
    }
  }).catch(async () => {
    return await prisma.user.upsert({
      where: { email: 'admin@stockanize.com' },
      update: { password: hashedPassword, isActive: true },
      create: {
        email: 'admin@stockanize.com',
        password: hashedPassword,
        name: 'Super Admin',
        role: 'SUPER_ADMIN',
        isActive: true
      }
    });
  });

  console.log('✅ Admin user created/updated:', admin.email);
}

main()
  .catch((e) => console.error('Error seeding admin:', e.message))
  .finally(async () => await prisma.$disconnect());
