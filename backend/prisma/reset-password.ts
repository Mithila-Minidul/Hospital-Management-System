// Development utility only.
// Production password resets must go through the admin API.

import 'dotenv/config';
import * as argon2 from 'argon2';
import { PrismaPg } from '@prisma/adapter-pg';
import { createInterface } from 'node:readline/promises';
import { PrismaClient } from '../generated/prisma/client';

const email = process.argv[2]?.trim().toLowerCase();

async function main() {
  if (!email) {
    throw new Error(
      'Usage: npx ts-node --transpile-only prisma/reset-password.ts <email>',
    );
  }

  const prisma = new PrismaClient({
    adapter: new PrismaPg({
      connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL,
    }),
  });

  const rl = createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  try {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) throw new Error(`User not found: ${email}`);

    const password = await rl.question(`New password for ${email}: `);
    const confirm = await rl.question('Confirm password: ');

    if (password.length < 8) {
      throw new Error('Password must be at least 8 characters.');
    }

    if (password !== confirm) {
      throw new Error('Passwords do not match.');
    }

    const passwordHash = await argon2.hash(password, {
      type: argon2.argon2id,
    });

    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: { passwordHash },
      }),
      prisma.refreshToken.updateMany({
        where: { userId: user.id, revoked: false },
        data: { revoked: true },
      }),
      prisma.auditLog.create({
        data: {
          userId: user.id,
          action: 'USER_PASSWORD_RESET',
          entity: 'User',
          entityId: user.id,
        },
      }),
    ]);

    console.log(`Password updated for ${email}. Existing sessions revoked.`);
  } finally {
    rl.close();
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});