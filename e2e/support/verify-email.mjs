// Test support only: marks an e2e account's email as confirmed, standing in for
// clicking the emailed link (browser tests cannot read email; the API
// integration tests cover the real link). Uses DATABASE_URL like the API does.
//
//   node e2e/support/verify-email.mjs owner@example.com
import { createRequire } from 'node:module';

const require = createRequire(new URL('../../packages/db/package.json', import.meta.url));
const { PrismaClient } = require('@prisma/client');

const email = process.argv[2];
if (!email || !email.endsWith('@example.com')) {
  console.error('Refusing: only e2e test addresses (@example.com) can be verified this way.');
  process.exit(1);
}

const prisma = new PrismaClient();
try {
  const { count } = await prisma.user.updateMany({
    where: { email, emailVerifiedAt: null },
    data: { emailVerifiedAt: new Date() },
  });
  console.warn(`verified ${count} account(s)`);
} finally {
  await prisma.$disconnect();
}
