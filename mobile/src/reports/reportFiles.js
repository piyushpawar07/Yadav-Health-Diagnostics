// Opening, saving and sharing a lab report on the phone.
// - Open: the file is written to the app's private cache and handed to a viewer app (Android ACTION_VIEW),
//   which gets temporary read access only. Android's built-in browser view cannot show PDFs.
// - Save: the patient picks a folder (for example Downloads) and the file is written there.
// - Share: Android's share sheet, for WhatsApp, Drive, email and so on.
// Cached copies are deleted when the patient signs out (clearReportFiles).
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { logger } from '../utils/logger';
import { parseReportFile, reportFileName } from './reportFile';

export class ReportFileError extends Error {
  /** @param {'invalid'|'no-viewer'|'failed'} kind */
  constructor(kind, message) {
    super(message);
    this.name = 'ReportFileError';
    this.kind = kind;
  }
}

export const REPORT_MESSAGES = {
  invalid: 'This report file could not be opened. Please contact the lab and they will send it to you again.',
  noViewer: 'No app on this phone can open this file. Please install a PDF viewer, or use Save to keep the file.',
  failed: 'The report could not be prepared on this phone. Please try again.',
};

const reportsFolder = () => new Directory(Paths.cache, 'reports');

function checkedFile(report) {
  const parsed = parseReportFile(report.reportFileUrl);
  if (!parsed) throw new ReportFileError('invalid', REPORT_MESSAGES.invalid);
  return { ...parsed, name: reportFileName(report, parsed.extension) };
}

async function writeToCache(report) {
  const { base64, mimeType, name } = checkedFile(report);
  try {
    const folder = reportsFolder();
    if (!folder.exists) folder.create({ intermediates: true });
    const file = new File(folder, name);
    file.create({ overwrite: true });
    await file.write(base64, { encoding: 'base64' });
    return { file, mimeType, name };
  } catch (error) {
    logger.warn('A report could not be written to the cache', error);
    throw new ReportFileError('failed', REPORT_MESSAGES.failed);
  }
}

/** @returns {Promise<'opened'|'shared'>} */
export async function openReport(report) {
  const { file, mimeType, name } = await writeToCache(report);
  if (await file.canPreview({ mimeType })) {
    await file.preview({ mimeType, title: name });
    return 'opened';
  }
  // No viewer app for this type: the share sheet still lets the patient send it to one
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: name });
    return 'shared';
  }
  throw new ReportFileError('no-viewer', REPORT_MESSAGES.noViewer);
}

export async function shareReport(report) {
  const { file, mimeType, name } = await writeToCache(report);
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: name });
}

const isCancel = error => /cancel/i.test(String(error?.code ?? '')) || /cancelled by the user/i.test(String(error?.message ?? ''));

/** @returns {Promise<'saved'|'cancelled'>} */
export async function saveReportToDevice(report) {
  const { base64, mimeType, name } = checkedFile(report);
  let folder;
  try {
    folder = await Directory.pickDirectoryAsync();
  } catch (error) {
    if (isCancel(error)) return 'cancelled';
    throw error;
  }
  try {
    const file = folder.createFile(name, mimeType);
    await file.write(base64, { encoding: 'base64' });
    return 'saved';
  } catch (error) {
    logger.warn('A report could not be saved to the chosen folder', error);
    throw new ReportFileError('failed', 'The report could not be saved in that folder. Please choose another folder.');
  }
}

// Removes cached report copies, so the next person to use the phone cannot reach them
export function clearReportFiles() {
  try {
    const folder = reportsFolder();
    if (folder.exists) folder.delete();
  } catch (error) {
    logger.warn('Cached report files could not be removed', error);
  }
}
