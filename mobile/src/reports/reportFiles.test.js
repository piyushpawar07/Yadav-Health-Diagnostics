import * as Sharing from 'expo-sharing';
import { clearReportFiles, openReport, ReportFileError, saveReportToDevice } from './reportFiles';

// A stand-in for the native file system that records what the app does with each file
const mockState = { files: [], canPreview: true, pickFolder: null };
jest.mock('expo-file-system', () => {
  class Directory {
    constructor(...parts) {
      this.uri = parts.map(part => part.uri ?? part).join('/');
      this.exists = false;
    }
    create() {
      this.exists = true;
    }
    delete() {
      mockState.files.length = 0;
    }
    createFile(name, mimeType) {
      const file = new File(this, name);
      file.mimeType = mimeType;
      return file;
    }
    static pickDirectoryAsync() {
      return mockState.pickFolder();
    }
  }
  class File {
    constructor(folder, name) {
      this.uri = `${folder.uri}/${name}`;
      this.write = jest.fn(async () => {});
      this.preview = jest.fn(async () => {});
      this.canPreview = jest.fn(async () => mockState.canPreview);
      mockState.files.push(this);
    }
    create() {}
  }
  return { Directory, File, Paths: { cache: { uri: 'cache' } } };
});
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(async () => true), shareAsync: jest.fn(async () => {}) }));

const PDF_BASE64 = Buffer.from('%PDF-1.4').toString('base64');
const pdfReport = { id: 'rep_1', reportFileName: 'CBC report.pdf', reportFileUrl: `data:application/pdf;base64,${PDF_BASE64}` };

beforeEach(() => {
  mockState.files.length = 0;
  mockState.canPreview = true;
  jest.clearAllMocks();
});

describe('openReport', () => {
  it('writes the decoded file to the private cache and opens it in a viewer app', async () => {
    await expect(openReport(pdfReport)).resolves.toBe('opened');
    const file = mockState.files.at(-1);
    expect(file.uri).toBe('cache/reports/CBC report.pdf');
    expect(file.write).toHaveBeenCalledWith(PDF_BASE64, { encoding: 'base64' });
    expect(file.preview).toHaveBeenCalledWith({ mimeType: 'application/pdf', title: 'CBC report.pdf' });
  });

  it('offers the share sheet when no viewer app is installed', async () => {
    mockState.canPreview = false;
    await expect(openReport(pdfReport)).resolves.toBe('shared');
    expect(Sharing.shareAsync).toHaveBeenCalledWith('cache/reports/CBC report.pdf', { mimeType: 'application/pdf', dialogTitle: 'CBC report.pdf' });
  });

  it('never writes or opens a file of another type', async () => {
    const htmlReport = { ...pdfReport, reportFileUrl: 'data:text/html;base64,PGgxPg==' };
    await expect(openReport(htmlReport)).rejects.toBeInstanceOf(ReportFileError);
    expect(mockState.files).toHaveLength(0);
  });
});

describe('saveReportToDevice', () => {
  it('saves into the folder the patient picks', async () => {
    const { Directory } = jest.requireMock('expo-file-system');
    mockState.pickFolder = async () => new Directory('content://downloads');
    await expect(saveReportToDevice(pdfReport)).resolves.toBe('saved');
    const saved = mockState.files.at(-1);
    expect(saved).toMatchObject({ uri: 'content://downloads/CBC report.pdf', mimeType: 'application/pdf' });
    expect(saved.write).toHaveBeenCalledWith(PDF_BASE64, { encoding: 'base64' });
  });

  it('treats closing the folder picker as a cancel, not an error', async () => {
    mockState.pickFolder = async () => {
      throw new Error('The file picker was cancelled by the user');
    };
    await expect(saveReportToDevice(pdfReport)).resolves.toBe('cancelled');
  });
});

describe('clearReportFiles', () => {
  it('does nothing when nothing is cached', () => {
    expect(() => clearReportFiles()).not.toThrow();
  });
});
