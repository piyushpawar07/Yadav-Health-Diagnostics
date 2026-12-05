// Checks an uploaded report before it is saved. Only real PDF, JPEG, PNG or WebP files are accepted,
// checked by the bytes at the start of the file and not only by the name the browser gives it.

// The API accepts 10 MB of JSON, and base64 makes a file about a third bigger
export const MAX_REPORT_BYTES = 7 * 1024 * 1024;
const MAX_FILE_NAME_LENGTH = 120;

const SIGNATURES: Record<string, (d: Buffer) => boolean> = {
  'application/pdf': d => d.subarray(0, 5).toString('ascii') === '%PDF-',
  'image/jpeg': d => d[0] === 0xff && d[1] === 0xd8 && d[2] === 0xff,
  'image/png': d => d.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  'image/webp': d => d.subarray(0, 4).toString('ascii') === 'RIFF' && d.subarray(8, 12).toString('ascii') === 'WEBP',
};

export const checkReportFile = (dataUrl: unknown): string | null => {
  const match = /^data:(application\/pdf|image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl ?? ''));
  if (!match) {
    return 'The report must be a PDF, JPEG, PNG or WebP file.';
  }
  const data = Buffer.from(match[2], 'base64');
  if (data.length === 0 || data.length > MAX_REPORT_BYTES) {
    return `The report file must be smaller than ${MAX_REPORT_BYTES / 1024 / 1024} MB.`;
  }
  if (!SIGNATURES[match[1]](data)) {
    return 'The report file is damaged or is not the type it claims to be.';
  }
  return null;
};

// Keeps the name readable and safe to use as a download file name
export const cleanReportFileName = (name: unknown, fallback: string): string => {
  const cleaned = String(name ?? '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '').replace(/\s+/g, ' ').trim();
  return (cleaned || fallback).slice(0, MAX_FILE_NAME_LENGTH);
};
