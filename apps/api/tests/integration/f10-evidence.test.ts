import { createHash } from 'node:crypto';
import { prisma } from '@workproof/db';
import { afterAll, describe, expect, it } from 'vitest';
import { ORIGIN } from '../helpers';
import { jobSetup, move, newJob, type Client, type Setup } from '../jobs-fixture';

const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.from('a tiny test image body'),
]);
const PDF = Buffer.from('%PDF-1.7 not really a picture');

/** F10 evidence over HTTP against Postgres (DB_TESTS=1), with the local storage driver. */
describe.skipIf(process.env.DB_TESTS !== '1')('F10 evidence', () => {
  afterAll(() => prisma.$disconnect());

  async function workingJob(extra: Record<string, unknown> = {}) {
    const s = await jobSetup();
    const job = await newJob(s, { assigneeIds: [s.staff.userId], ...extra });
    await move(s.staff, job.id, 'ACCEPTED');
    await move(s.staff, job.id, 'IN_PROGRESS');
    return { s, job };
  }

  /** The three steps the app does: ask for a link, upload the bytes, confirm. */
  async function upload(
    c: Client,
    jobId: string,
    bytes: Buffer,
    o: { mediaType?: string; fileName?: string; [k: string]: unknown } = {},
  ) {
    const { mediaType = 'image/png', fileName = 'lobby.png', ...rest } = o;
    const link = await c.post(`/api/v1/jobs/${jobId}/evidence/upload-url`, {
      fileName,
      mediaType,
      sizeBytes: bytes.length,
      evidenceType: 'AFTER',
      ...rest,
    });
    if (link.status !== 201) return { link };
    const put = await c.agent
      .put(link.body.data.upload.url)
      .set('Origin', ORIGIN)
      .set('Content-Type', mediaType)
      .send(bytes);
    const done = await c.post(`/api/v1/jobs/${jobId}/evidence/complete`, {
      evidenceId: link.body.data.evidenceId,
    });
    return { link, put, done };
  }

  describe('AC-05 / AC-06: upload with the server’s own receipt time and hash', () => {
    it('stores the file, hashes it, and labels device metadata as untrusted', async () => {
      const { s, job } = await workingJob();
      const { put, done } = await upload(s.staff, job.id, PNG, {
        caption: 'Lobby after cleaning',
        visibility: 'CUSTOMER_VISIBLE',
        clientCapturedAt: '2030-01-07T04:00:00.000Z',
        captureSource: 'CAMERA',
      });
      expect(put!.status).toBe(200);
      expect(done!.status).toBe(200);
      const e = done!.body.data;
      expect(e).toMatchObject({
        mediaType: 'image/png',
        sizeBytes: PNG.length,
        sha256Hash: createHash('sha256').update(PNG).digest('hex'),
        visibility: 'CUSTOMER_VISIBLE',
        caption: 'Lobby after cleaning',
        uploadedBy: { id: s.staff.userId },
        deviceReported: { capturedAt: '2030-01-07T04:00:00.000Z', source: 'CAMERA' },
      });
      // Server receipt time is now, whatever the device said.
      expect(Math.abs(Date.parse(e.receivedAt) - Date.now())).toBeLessThan(60_000);

      // The view link serves the exact bytes, never as a page.
      const file = await s.owner.agent.get(e.url).buffer(true);
      expect(file.status).toBe(200);
      expect(Buffer.from(file.body)).toEqual(PNG);
      expect(file.headers['x-content-type-options']).toBe('nosniff');
      expect(file.headers['content-security-policy']).toContain('sandbox');

      const list = (await s.owner.get(`/api/v1/jobs/${job.id}/evidence`)).body.data;
      expect(list.map((x: { id: string }) => x.id)).toEqual([e.id]);
      const log = (await s.owner.get(`/api/v1/jobs/${job.id}/activity`)).body.data;
      expect(log[0]).toMatchObject({
        action: 'evidence.uploaded',
        metadata: { evidenceId: e.id, sha256Hash: e.sha256Hash, captureSource: 'CAMERA' },
      });
    });

    it('uploaded evidence counts towards the job’s required evidence', async () => {
      const { s, job } = await workingJob({
        requiredEvidence: [{ type: 'photo', minimumCount: 1, visibility: 'customer' }],
      });
      expect((await move(s.staff, job.id, 'SUBMITTED')).status).toBe(409);
      await upload(s.staff, job.id, PNG, { visibility: 'INTERNAL' });
      // Internal-only does not satisfy a customer-visible rule.
      expect((await move(s.staff, job.id, 'SUBMITTED')).status).toBe(409);
      await upload(s.staff, job.id, PNG, { visibility: 'CUSTOMER_VISIBLE' });
      expect((await move(s.staff, job.id, 'SUBMITTED')).body.data.status).toBe('SUBMITTED');
    });
  });

  describe('malicious uploads (spec §19)', () => {
    it('refuses types not on the allowlist, wrong extensions and oversized files up front', async () => {
      const { s, job } = await workingJob();
      const ask = (o: object) =>
        s.staff.post(`/api/v1/jobs/${job.id}/evidence/upload-url`, {
          fileName: 'x.png',
          mediaType: 'image/png',
          sizeBytes: 100,
          ...o,
        });
      expect(
        (await ask({ fileName: 'run.exe', mediaType: 'application/x-msdownload' })).body.error
          .details[0].issue,
      ).toBe('type_not_allowed');
      expect((await ask({ fileName: 'photo.pdf' })).body.error.details[0].issue).toBe(
        'extension_mismatch',
      );
      expect((await ask({ sizeBytes: 30 * 1024 * 1024 })).body.error.details[0].issue).toBe(
        'too_large',
      );
      expect(
        (await ask({ fileName: 'clip.mp4', mediaType: 'video/mp4', sizeBytes: 30 * 1024 * 1024 }))
          .status,
      ).toBe(201);
    });

    it('catches a file whose bytes are not what its name says, and never lists it', async () => {
      const { s, job } = await workingJob();
      const { done } = await upload(s.staff, job.id, PDF, { mediaType: 'image/png' });
      expect(done!.status).toBe(400);
      expect(done!.body.error.details[0].issue).toBe('content_mismatch');
      expect((await s.owner.get(`/api/v1/jobs/${job.id}/evidence`)).body.data).toEqual([]);
    });

    it('upload links are single-file, typed, signed and never overwrite an original', async () => {
      const { s, job } = await workingJob();
      const link = (
        await s.staff.post(`/api/v1/jobs/${job.id}/evidence/upload-url`, {
          fileName: 'a.png',
          mediaType: 'image/png',
          sizeBytes: PNG.length,
        })
      ).body.data;
      const send = (url: string, type = 'image/png') =>
        s.staff.agent.put(url).set('Origin', ORIGIN).set('Content-Type', type).send(PNG);
      expect((await send(link.upload.url, 'text/html')).status).toBe(400);
      expect((await send(`${link.upload.url}x`)).status).toBe(403);
      expect((await send(link.upload.url)).status).toBe(200);
      expect((await send(link.upload.url)).status).toBe(409);
      // Confirming before the file arrived is refused, not faked.
      const early = (
        await s.staff.post(`/api/v1/jobs/${job.id}/evidence/upload-url`, {
          fileName: 'b.png',
          mediaType: 'image/png',
          sizeBytes: PNG.length,
        })
      ).body.data;
      expect(
        (
          await s.staff.post(`/api/v1/jobs/${job.id}/evidence/complete`, {
            evidenceId: early.evidenceId,
          })
        ).status,
      ).toBe(409);
    });
  });

  describe('who may add and see evidence', () => {
    it('only assigned staff, only while working; other staff cannot even see the job', async () => {
      const s = await jobSetup();
      const job = await newJob(s, { assigneeIds: [s.staff.userId] });
      expect((await upload(s.staff, job.id, PNG)).link.status).toBe(409); // not started yet
      const other: Setup = await jobSetup();
      const elsewhere = await newJob(other, {});
      expect((await upload(s.staff, elsewhere.id, PNG)).link.status).toBe(404);
      expect((await s.staff.get(`/api/v1/jobs/${elsewhere.id}/evidence`)).status).toBe(404);
    });
  });

  describe('visibility and deletion requests are audited (spec §20)', () => {
    it('managers change visibility; deletion is a request, then a decision, and the record stays', async () => {
      const { s, job } = await workingJob();
      const e = (await upload(s.staff, job.id, PNG)).done!.body.data;
      expect(
        (
          await s.staff.patch(`/api/v1/jobs/${job.id}/evidence/${e.id}`, {
            visibility: 'CUSTOMER_VISIBLE',
          })
        ).status,
      ).toBe(403);
      expect(
        (await s.staff.patch(`/api/v1/jobs/${job.id}/evidence/${e.id}`, { caption: 'Mine to fix' }))
          .status,
      ).toBe(200);
      const shown = await s.owner.patch(`/api/v1/jobs/${job.id}/evidence/${e.id}`, {
        visibility: 'CUSTOMER_VISIBLE',
      });
      expect(shown.body.data.visibility).toBe('CUSTOMER_VISIBLE');

      expect(
        (
          await s.staff.post(`/api/v1/jobs/${job.id}/evidence/${e.id}/deletion-request`, {
            reason: 'Wrong photo',
          })
        ).status,
      ).toBe(403);
      const asked = await s.owner.post(`/api/v1/jobs/${job.id}/evidence/${e.id}/deletion-request`, {
        reason: 'Shows a customer’s face',
      });
      expect(asked.body.data.deletionRequest).toMatchObject({ reason: 'Shows a customer’s face' });
      const decided = await s.owner.post(
        `/api/v1/jobs/${job.id}/evidence/${e.id}/deletion-decision`,
        {
          approve: true,
        },
      );
      expect(decided.body.data).toEqual([]);

      const actions = (await s.owner.get(`/api/v1/jobs/${job.id}/activity`)).body.data.map(
        (x: { action: string }) => x.action,
      );
      expect(actions.slice(0, 4)).toEqual([
        'evidence.deleted',
        'evidence.deletion_requested',
        'evidence.visibility_changed',
        'evidence.caption_changed',
      ]);
      // Soft deleted: the record and its hash are kept.
      const tenantId = (await s.owner.get('/api/v1/auth/me')).body.data.activeTenant.id;
      const kept = await prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT set_config('app.tenant_id', ${tenantId}, true)`;
        return tx.evidenceFile.findUnique({ where: { id: e.id } });
      });
      expect(kept).toMatchObject({ sha256Hash: e.sha256Hash });
      expect(kept?.deletedAt).not.toBeNull();
    });

    it('the database refuses to change a received original, even directly', async () => {
      const { s, job } = await workingJob();
      const e = (await upload(s.staff, job.id, PNG)).done!.body.data;
      const tenantId = (await s.owner.get('/api/v1/auth/me')).body.data.activeTenant.id;
      await expect(
        prisma.$transaction(async (tx) => {
          await tx.$executeRaw`SELECT set_config('app.tenant_id', ${tenantId}, true)`;
          await tx.$executeRaw`UPDATE evidence_files SET sha256_hash = ${'0'.repeat(64)} WHERE id = ${e.id}::uuid`;
        }),
      ).rejects.toThrow();
      await expect(
        prisma.$transaction(async (tx) => {
          await tx.$executeRaw`SELECT set_config('app.tenant_id', ${tenantId}, true)`;
          await tx.$executeRaw`DELETE FROM evidence_files WHERE id = ${e.id}::uuid`;
        }),
      ).rejects.toThrow();
    });
  });
});
