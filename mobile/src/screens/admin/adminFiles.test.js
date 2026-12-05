import { File } from 'expo-file-system';
import { pickUpload } from './adminFiles';

jest.mock('expo-file-system', () => ({ File: { pickFileAsync: jest.fn() } }));
beforeEach(() => jest.clearAllMocks());
it('returns nothing on native picker cancellation', async () => {
  File.pickFileAsync.mockResolvedValue({ canceled: true, result: null });
  expect(await pickUpload()).toBeNull();
});
it('reads the selected PDF and keeps its filename for publishing', async () => {
  File.pickFileAsync.mockResolvedValue({ canceled: false, result: { name: 'Patient.pdf', type: 'application/pdf', size: 12, base64: async () => 'JVBERi0=' } });
  expect(await pickUpload()).toEqual({ name: 'Patient.pdf', data: 'data:application/pdf;base64,JVBERi0=' });
});
it('rejects oversized reports before reading their contents', async () => {
  const base64 = jest.fn(); File.pickFileAsync.mockResolvedValue({ canceled: false, result: { name: 'big.pdf', size: 8 * 1024 * 1024, base64 } });
  await expect(pickUpload()).rejects.toThrow('7 MB'); expect(base64).not.toHaveBeenCalled();
});
it('rejects PDFs as posters and propagates picker errors', async () => {
  File.pickFileAsync.mockResolvedValue({ canceled: false, result: { name: 'report.pdf', type: 'application/pdf', size: 12 } });
  await expect(pickUpload(true)).rejects.toThrow('Unsupported file type');
  File.pickFileAsync.mockRejectedValue(new Error('Access denied'));
  await expect(pickUpload()).rejects.toThrow('Access denied');
});
