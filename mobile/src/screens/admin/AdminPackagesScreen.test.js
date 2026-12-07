import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { AdminPackagesScreen } from './AdminPackagesScreen';
import { pickUpload } from './adminFiles';

let mockReplies;
const mockWrite = jest.fn();
jest.mock('../../api/admin', () => ({ useAdminData: kind => mockReplies[kind], useAdminWrite: () => mockWrite }));
jest.mock('./adminFiles', () => ({ pickUpload: jest.fn() }));
jest.mock('@react-native-community/datetimepicker', () => ({ DateTimePickerAndroid: { open: jest.fn() } }));

const ready = data => ({ data, isPending: false, isError: false, refetch: jest.fn(), isRefetching: false });
const adminTest = (id, testName, sellingPrice, basePrice, isActive = true) => ({ id, testName, category: 'Blood', description: '', preparationInstructions: '', sampleType: 'Blood', reportTime: '24h', basePrice, sellingPrice, isActive });
const TESTS = [adminTest('t1', 'CBC', 299, 180), adminTest('t2', 'Lipid', 420, 250), adminTest('t3', 'Thyroid', 550, 300), adminTest('t4', 'Old test', 280, 150, false)];
const future = '2099-01-01T00:00:00.000Z';
const running = {
  id: 'pkg_000000000001', name: 'Full Body', description: 'Yearly', testIds: ['t1', 't2'], packagePrice: 599, startsAt: '2026-01-01T00:00:00.000Z', endsAt: future,
  isActive: true, posterUpdatedAt: null, status: 'running', regularTotal: 719, savings: 120,
  tests: [{ id: 't1', testName: 'CBC', sellingPrice: 299, basePrice: 180, isActive: true }, { id: 't2', testName: 'Lipid', sellingPrice: 420, basePrice: 250, isActive: true }],
  issues: [], festivalWarning: { offerName: 'Diwali', festivalTotal: 575 },
};
const broken = {
  ...running, id: 'pkg_000000000002', name: 'Vitamin Care', testIds: ['t1', 't4'], status: 'needs_attention', festivalWarning: null,
  tests: [running.tests[0], { id: 't4', testName: 'Old test', sellingPrice: 280, basePrice: 150, isActive: false }],
  issues: [{ code: 'TEST_INACTIVE', testId: 't4', testName: 'Old test' }],
};

beforeEach(() => {
  jest.clearAllMocks();
  mockWrite.mockImplementation(async (method, path) => ({ package: { ...running, id: path.includes('pkg_') ? path.split('/')[4] : 'pkg_000000000009' } }));
  mockReplies = { packages: ready({ packages: [running, broken] }), tests: ready({ tests: TESTS }) };
});

it('lists packages with status, prices, problems that hide them and the festival warning', async () => {
  await render(<AdminPackagesScreen />);
  expect(screen.getByText('Running')).toBeTruthy();
  expect(screen.getByText('Needs attention')).toBeTruthy();
  expect(screen.getAllByText('Saves ₹120').length).toBe(2);
  expect(screen.getByText('Hidden from patients until fixed:')).toBeTruthy();
  expect(screen.getByText(/"Old test" is inactive/)).toBeTruthy();
  expect(screen.getByText(/While "Diwali" runs, these tests cost ₹575/)).toBeTruthy();
});

it('switches a package off, and asks before deleting one', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await render(<AdminPackagesScreen />);
  await fireEvent.press(screen.getAllByLabelText('Switch off')[0]);
  await waitFor(() => expect(mockWrite).toHaveBeenCalledWith('put', '/api/admin/packages/pkg_000000000001', { isActive: false }));
  await fireEvent.press(screen.getAllByLabelText('Delete')[0]);
  expect(alert).toHaveBeenCalledWith('Delete this package?', expect.stringContaining('Full Body'), expect.any(Array));
  expect(mockWrite).not.toHaveBeenCalledWith('delete', expect.anything());
  alert.mockRestore();
});

it('creates a package: test picker, live totals, price split, the same rules as the website, then saves', async () => {
  await render(<AdminPackagesScreen />);
  await fireEvent.press(screen.getByLabelText('Add package'));

  // Inactive tests cannot be picked; search narrows the list
  expect(screen.queryByLabelText('Old test')).toBeNull();
  await fireEvent.changeText(screen.getByLabelText('Search tests'), 'thy');
  expect(screen.queryByLabelText('CBC')).toBeNull();
  await fireEvent.changeText(screen.getByLabelText('Search tests'), '');
  await fireEvent.press(screen.getByLabelText('CBC'));
  await fireEvent.press(screen.getByLabelText('Lipid'));
  await fireEvent.changeText(screen.getByLabelText('Package name *'), '  Heart   Care ');
  await fireEvent.changeText(screen.getByLabelText('Package price (₹) *'), '719');
  expect(screen.getAllByText('₹719').length).toBeGreaterThan(0); // regular total
  expect(screen.getByText("Package price must be lower than the tests' regular total of ₹719.")).toBeTruthy();

  await fireEvent.changeText(screen.getByLabelText('Package price (₹) *'), '400');
  expect(screen.getByText('₹319')).toBeTruthy(); // patient saves
  expect(screen.getByText("The package price is below the tests' total base cost of ₹430.")).toBeTruthy();
  expect(screen.getByText('₹166')).toBeTruthy(); // CBC's share of 400
  expect(screen.getByText('₹234')).toBeTruthy(); // Lipid's share

  // Without dates the local check stops the save, with the website's message
  await fireEvent.press(screen.getByLabelText('Save package'));
  await waitFor(() => expect(screen.getByText('Please choose a valid start and end date and time.')).toBeTruthy());
  expect(mockWrite).not.toHaveBeenCalled();

  // The date and time pickers fill the dates
  DateTimePickerAndroid.open.mockImplementation(({ mode, onValueChange }) => onValueChange({}, mode === 'date' ? new Date('2026-01-01T00:00:00') : new Date('2026-01-01T09:30:00')));
  await fireEvent.press(screen.getAllByLabelText('Choose date and time')[0]);
  DateTimePickerAndroid.open.mockImplementation(({ mode, onValueChange }) => onValueChange({}, mode === 'date' ? new Date('2098-12-31T00:00:00') : new Date('2098-12-31T18:00:00')));
  await fireEvent.press(screen.getByLabelText('Choose date and time'));

  await fireEvent.press(screen.getByLabelText('Save package'));
  await waitFor(() => expect(mockWrite).toHaveBeenCalledWith('post', '/api/admin/packages', expect.objectContaining({
    name: 'Heart Care', testIds: ['t1', 't2'], packagePrice: 400, isActive: true, description: '',
  })));
  const body = mockWrite.mock.calls[0][2];
  expect(new Date(body.endsAt) > new Date(body.startsAt)).toBe(true);
  await waitFor(() => expect(screen.getByText('"Heart Care" saved.')).toBeTruthy());
});

it('edits a package and uploads a new poster for it', async () => {
  pickUpload.mockResolvedValue({ name: 'poster.png', data: 'data:image/png;base64,iVBORw0KGgo=' });
  await render(<AdminPackagesScreen />);
  await fireEvent.press(screen.getAllByLabelText('Edit')[0]);
  await fireEvent.changeText(screen.getByLabelText('Package price (₹) *'), '650');
  await fireEvent.press(screen.getByLabelText('Choose poster'));
  await waitFor(() => expect(screen.getByLabelText('Package poster preview')).toBeTruthy());
  await fireEvent.press(screen.getByLabelText('Save package'));
  await waitFor(() => expect(mockWrite).toHaveBeenCalledWith('put', '/api/admin/packages/pkg_000000000001', expect.objectContaining({ packagePrice: 650, testIds: ['t1', 't2'] })));
  await waitFor(() => expect(mockWrite).toHaveBeenCalledWith('put', '/api/admin/packages/pkg_000000000001/poster', { image: 'data:image/png;base64,iVBORw0KGgo=' }));
});

it('makes the admin remove an inactive test before saving, as the server would', async () => {
  await render(<AdminPackagesScreen />);
  await fireEvent.press(screen.getAllByLabelText('Edit')[1]);
  expect(screen.getByLabelText('Old test (inactive, remove it)')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Save package'));
  await waitFor(() => expect(screen.getByText(/"Old test" is inactive and cannot be included/)).toBeTruthy());
  expect(mockWrite).not.toHaveBeenCalled();
});
