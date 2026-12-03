// Test support only: gives a fresh customer approval link for a job, standing in
// for opening the emailed one (browser tests cannot read email; the API
// integration tests cover the real email). Prints the token. Uses DATABASE_URL.
//
//   node e2e/support/approval-link.mjs <tenantId> <jobId>
import { createHash, randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';

const require = createRequire(new URL('../../packages/db/package.json', import.meta.url));
const { PrismaClient } = require('@prisma/client');

const [tenantId, jobId] = process.argv.slice(2);
const UUID = /^[0-9a-f-]{36}$/i;
if (!UUID.test(tenantId ?? '') || !UUID.test(jobId ?? '')) {
  console.error('Usage: node e2e/support/approval-link.mjs <tenantId> <jobId>');
  process.exit(1);
}

const prisma = new PrismaClient();
try {
  const token = await prisma.$transaction(async (tx) => {
    // Row-level security: the same company setting the API uses.
    await tx.$executeRaw`SELECT set_config('app.tenant_id', ${tenantId}, true)`;
    const approval = await tx.approval.findFirst({
      where: { jobId, approverType: 'CUSTOMER', status: 'PENDING' },
    });
    if (!approval) throw new Error('No waiting customer approval for that job.');
    if (!approval.approverEmail?.endsWith('@example.com')) {
      throw new Error('Refusing: only e2e test addresses (@example.com) get links this way.');
    }
    const t = randomBytes(32).toString('base64url');
    await tx.approvalLink.deleteMany({ where: { approvalId: approval.id } });
    await tx.approvalLink.create({
      data: {
        tokenHash: createHash('sha256').update(t).digest('hex'),
        tenantId,
        approvalId: approval.id,
        expiresAt: new Date(Date.now() + 86_400_000),
      },
    });
    return t;
  });
  process.stdout.write(token);
} finally {
  await prisma.$disconnect();
}
