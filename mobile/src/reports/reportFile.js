// Checks a report file from the server before it is saved or opened. Only PDF, PNG, JPEG and WebP files
// are accepted, the same as the website's viewer and the backend's upload check, so nothing else (for
// example a web page) can ever be opened from the app.

const DATA_URL = /^data:(application\/pdf|image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/;

const EXTENSIONS = {
  'application/pdf': 'pdf',
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
};

/** @returns {{ mimeType: string, base64: string, extension: string } | null} */
export function parseReportFile(dataUrl) {
  const match = DATA_URL.exec(String(dataUrl ?? ''));
  if (!match) return null;
  return { mimeType: match[1], base64: match[2], extension: EXTENSIONS[match[1]] };
}

export const isImageReport = mimeType => mimeType.startsWith('image/');

// A safe file name with the extension that matches the file's real type: "CBC report.pdf"
export function reportFileName(report, extension) {
  const base = String(report.reportFileName ?? '')
    .replace(/\.[A-Za-z0-9]{1,5}$/, '')
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
  return `${base || `Report ${String(report.id).slice(-6)}`}.${extension}`;
}
