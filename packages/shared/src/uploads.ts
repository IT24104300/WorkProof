/**
 * File upload policy (spec §13 file endpoints, §19 malicious uploads): an
 * allowlist of types, matching extensions and a size cap. The web app checks
 * before uploading (fast feedback); the API checks again before issuing a signed
 * upload URL, and F10 re-checks the stored object's real bytes and scan status.
 */
export interface UploadPolicy {
  /** MIME type -> extensions allowed for it. */
  types: Readonly<Record<string, readonly string[]>>;
  maxBytes: number;
  /** A different cap for some types, e.g. videos. */
  maxBytesByType?: Readonly<Record<string, number>>;
}

const MB = 1024 * 1024;

/** Photos, short videos and documents attached to jobs as evidence (F10). */
export const EVIDENCE_UPLOAD_POLICY: UploadPolicy = {
  types: {
    'image/jpeg': ['jpg', 'jpeg'],
    'image/png': ['png'],
    'image/webp': ['webp'],
    'image/heic': ['heic'],
    'application/pdf': ['pdf'],
    'video/mp4': ['mp4'],
    'video/quicktime': ['mov'],
    'video/webm': ['webm'],
  },
  maxBytes: 25 * MB,
  maxBytesByType: { 'video/mp4': 200 * MB, 'video/quicktime': 200 * MB, 'video/webm': 200 * MB },
};

/** Company logo and profile pictures. No SVG: it can carry scripts. */
export const IMAGE_UPLOAD_POLICY: UploadPolicy = {
  types: {
    'image/jpeg': ['jpg', 'jpeg'],
    'image/png': ['png'],
    'image/webp': ['webp'],
  },
  maxBytes: 5 * MB,
};

export type UploadProblem = 'type_not_allowed' | 'extension_mismatch' | 'too_large' | 'empty';

export interface UploadCandidate {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}

/** Returns null when the file is allowed, otherwise the first problem found. */
export function checkUpload(file: UploadCandidate, policy: UploadPolicy): UploadProblem | null {
  const mime = file.mimeType.toLowerCase().split(';')[0]!.trim();
  const allowedExts = policy.types[mime];
  if (!allowedExts) return 'type_not_allowed';

  const dot = file.fileName.lastIndexOf('.');
  const ext = dot > 0 ? file.fileName.slice(dot + 1).toLowerCase() : '';
  // The extension must match the declared type, so "invoice.pdf.exe" or a PNG
  // labelled as PDF is refused.
  if (!allowedExts.includes(ext)) return 'extension_mismatch';

  if (!Number.isInteger(file.sizeBytes) || file.sizeBytes <= 0) return 'empty';
  if (file.sizeBytes > (policy.maxBytesByType?.[mime] ?? policy.maxBytes)) return 'too_large';
  return null;
}
