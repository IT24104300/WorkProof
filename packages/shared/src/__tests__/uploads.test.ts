import { describe, expect, it } from 'vitest';
import { EVIDENCE_UPLOAD_POLICY, IMAGE_UPLOAD_POLICY, checkUpload } from '../uploads';

const ok = { fileName: 'after-cleaning.JPG', mimeType: 'image/jpeg', sizeBytes: 2_000_000 };

describe('checkUpload', () => {
  it('accepts allowed files, ignoring case and MIME parameters', () => {
    expect(checkUpload(ok, EVIDENCE_UPLOAD_POLICY)).toBeNull();
    expect(
      checkUpload(
        { fileName: 'report.pdf', mimeType: 'application/pdf; charset=binary', sizeBytes: 10 },
        EVIDENCE_UPLOAD_POLICY,
      ),
    ).toBeNull();
  });

  it('refuses types that are not on the allowlist', () => {
    for (const mimeType of ['application/x-msdownload', 'text/html', 'image/svg+xml']) {
      expect(checkUpload({ ...ok, mimeType }, EVIDENCE_UPLOAD_POLICY)).toBe('type_not_allowed');
    }
  });

  it('refuses extensions that do not match the declared type', () => {
    expect(checkUpload({ ...ok, fileName: 'photo.exe' }, EVIDENCE_UPLOAD_POLICY)).toBe(
      'extension_mismatch',
    );
    expect(checkUpload({ ...ok, fileName: 'invoice.pdf.exe' }, EVIDENCE_UPLOAD_POLICY)).toBe(
      'extension_mismatch',
    );
    expect(checkUpload({ ...ok, fileName: 'noextension' }, EVIDENCE_UPLOAD_POLICY)).toBe(
      'extension_mismatch',
    );
  });

  it('enforces the size limit and rejects empty files', () => {
    expect(checkUpload({ ...ok, sizeBytes: 26 * 1024 * 1024 }, EVIDENCE_UPLOAD_POLICY)).toBe(
      'too_large',
    );
    expect(checkUpload({ ...ok, sizeBytes: 6 * 1024 * 1024 }, IMAGE_UPLOAD_POLICY)).toBe(
      'too_large',
    );
    expect(checkUpload({ ...ok, sizeBytes: 0 }, EVIDENCE_UPLOAD_POLICY)).toBe('empty');
  });
});
