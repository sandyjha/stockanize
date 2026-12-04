const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  const hashedPassword = await bcrypt.hash('Admin@123', 10);

  // 1. Ensure SUPER_ADMIN role exists
  let role = null;
  if (prisma.role) {
    role = await prisma.role.findFirst({
      where: { name: 'SUPER_ADMIN' }
    });

    if (!role) {
      role = await prisma.role.create({
        data: {
          name: 'SUPER_ADMIN',
          description: 'Super Administrator with full access'
        }
      }).catch(async () => {
        // Fallback if role schema uses code/title
        return await prisma.role.create({
          data: {
            code: 'SUPER_ADMIN',
            name: 'Super Admin'
          }
        }).catch(() => null);
      });
    }
  }

  const roleId = role ? role.id : 'SUPER_ADMIN';

  // 2. Create or Update the Super Admin user
  const user = await prisma.user.upsert({
    where: { email: 'admin@stockanize.com' },
    update: {
      passwordHash: hashedPassword,
      fullName: 'Super Admin',
      status: 'ACTIVE',
      roleId: roleId,
      isDeleted: false
    },
    create: {
      email: 'admin@stockanize.com',
      passwordHash: hashedPassword,
      fullName: 'Super Admin',
      status: 'ACTIVE',
      roleId: roleId,
      isDeleted: false
    }
  });

  console.log('✅ Super Admin user seeded successfully!');
  console.log('   Email:', user.email);
  console.log('   Full Name:', user.fullName);
  console.log('   Role ID:', user.roleId);
}

main()
  .catch((e) => {
    console.error('❌ Error seeding admin user:', e.message);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
