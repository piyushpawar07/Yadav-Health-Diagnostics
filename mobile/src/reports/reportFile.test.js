import { isImageReport, parseReportFile, reportFileName } from './reportFile';

const PDF = `data:application/pdf;base64,${Buffer.from('%PDF-1.4').toString('base64')}`;

describe('parseReportFile', () => {
  it('accepts the four file types the lab can upload', () => {
    expect(parseReportFile(PDF)).toMatchObject({ mimeType: 'application/pdf', extension: 'pdf' });
    expect(parseReportFile('data:image/png;base64,AAAA').extension).toBe('png');
    expect(parseReportFile('data:image/jpeg;base64,AAAA').extension).toBe('jpg');
    expect(parseReportFile('data:image/webp;base64,AAAA').extension).toBe('webp');
  });

  it.each([
    ['a web page', 'data:text/html;base64,PGgxPg=='],
    ['an SVG image (can run scripts)', 'data:image/svg+xml;base64,PHN2Zz4='],
    ['a link instead of a file', 'https://example.com/report.pdf'],
    ['damaged data', 'data:application/pdf;base64,<script>'],
    ['the old placeholder text', 'DATA_64_PDF_ENCODED_CLINICAL_VALUES'],
    ['nothing', undefined],
  ])('refuses %s', (_, value) => {
    expect(parseReportFile(value)).toBeNull();
  });

  it('tells images from PDFs', () => {
    expect(isImageReport('image/png')).toBe(true);
    expect(isImageReport('application/pdf')).toBe(false);
  });
});

describe('reportFileName', () => {
  it('uses the real file type as the extension', () => {
    expect(reportFileName({ id: 'rep_1', reportFileName: 'CBC report.png' }, 'pdf')).toBe('CBC report.pdf');
  });

  it('removes characters that are not allowed in file names', () => {
    expect(reportFileName({ id: 'rep_1', reportFileName: 'a/b:c*?.pdf' }, 'pdf')).toBe('abc.pdf');
  });

  it('falls back to the report ID when there is no name', () => {
    expect(reportFileName({ id: 'rep_abc123', reportFileName: '' }, 'pdf')).toBe('Report abc123.pdf');
  });
});
