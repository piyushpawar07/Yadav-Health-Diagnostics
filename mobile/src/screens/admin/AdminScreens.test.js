import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { AdminTestsScreen } from './AdminTestsScreen';
import { AdminOffersScreen } from './AdminOffersScreen';
import { AdminOrdersScreen, AdminBookingDetailsScreen } from './AdminOrdersScreen';
import { AdminPatientsScreen } from './AdminPatientsScreen';
import { AdminLabSettingsScreen } from './AdminLabSettingsScreen';
import { AdminAnalyticsScreen } from './AdminAnalyticsScreen';
import { pickUpload } from './adminFiles';

let mockReplies;
const mockWrite = jest.fn();
jest.mock('../../api/admin', () => ({ useAdminData: kind => mockReplies[kind], useAdminWrite: () => mockWrite }));
jest.mock('./adminFiles', () => ({ pickUpload: jest.fn() }));
jest.mock('../../reports/useReportActions', () => ({ useReportActions: () => ({ busyActionFor: () => null, open: jest.fn(), save: jest.fn(), share: jest.fn() }) }));
const test = { id: 't1', testName: 'CBC', category: 'Blood', description: 'Blood count', basePrice: 80, sellingPrice: 300, sampleType: 'Blood', reportTime: '24h', isActive: true, pricing: { finalPrice: 225, discountPercent: 25 } };
const booking = { id: 'b1', patientId: 'p1', patientName: 'Patient One', patientEmail: 'p@example.test', tests: [test], totalAmount: 225, visitType: 'lab_visit', appointmentDate: '2027-01-01', appointmentTime: '09:00 AM - 11:00 AM', status: 'pending', createdAt: '2027-01-01' };
const ready = data => ({ data, isPending: false, isError: false, refetch: jest.fn(), isRefetching: false });
beforeEach(() => {
  jest.clearAllMocks(); mockWrite.mockResolvedValue({});
  mockReplies = {
    tests: ready({ tests: [test] }), bookings: ready({ bookings: [booking] }), reports: ready({ reports: [] }),
    patients: ready({ patients: [{ id: 'p1', name: 'Patient One', email: 'p@example.test', phone: '9000000001', address: 'Address' }] }),
    offer: ready({ offer: null }), labInfo: ready({ labInfo: { labName: 'Lab', address: 'Address', phone: '9000000001', email: 'lab@example.test', openingHours: '9-5', latitude: 20, longitude: 70, googleMapLink: '', frozenSlots: [], slotCapacities: {} } }),
    analytics: ready({ bookings: 1, patients: 1, pending: 1, completed: 0, year: '2027', monthly: [], yearly: [], ledger: [] }),
  };
});
it('shows internal prices, filters tests, and sends edits to the real API adapter', async () => {
  await render(<AdminTestsScreen />);
  expect(screen.getByText(/Internal base:/)).toBeTruthy();
  await fireEvent.press(screen.getByText('Edit CBC'));
  await fireEvent.changeText(screen.getByLabelText('Selling price'), '350');
  await fireEvent.press(screen.getByText('Save test'));
  await waitFor(() => expect(mockWrite).toHaveBeenCalledWith('put', '/api/admin/tests/t1', expect.objectContaining({ sellingPrice: '350', basePrice: 80 })));
  await fireEvent.changeText(screen.getByLabelText('Search tests'), 'missing');
  expect(screen.getByText('No matching results.')).toBeTruthy();
});
it('requires confirmation before deleting a test', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await render(<AdminTestsScreen />); await fireEvent.press(screen.getByText('Delete CBC'));
  expect(alert).toHaveBeenCalledWith('Delete test?', expect.any(String), expect.any(Array)); expect(mockWrite).not.toHaveBeenCalled(); alert.mockRestore();
});
it('routes booking cards to details and filters by status', async () => {
  const navigation = { navigate: jest.fn() }; await render(<AdminOrdersScreen navigation={navigation} />);
  await fireEvent.press(screen.getByText('Booking details & reports'));
  expect(navigation.navigate).toHaveBeenCalledWith('AdminBookingDetails', { bookingId: 'b1' });
  await fireEvent.press(screen.getByText('Cancelled')); expect(screen.getByText('No matching results.')).toBeTruthy();
});
it('shows booking identity and report selection without a fabricated report', async () => {
  await render(<AdminBookingDetailsScreen route={{ params: { bookingId: 'b1' } }} />);
  expect(screen.getByText('Patient One')).toBeTruthy(); expect(screen.getByText('Choose report file')).toBeTruthy(); expect(screen.getByText('No matching results.')).toBeTruthy();
});
it('stages a named report and publishes it only to the selected booking', async () => {
  pickUpload.mockResolvedValue({ name: 'Lab.pdf', data: 'data:application/pdf;base64,JVBERi0=' });
  await render(<AdminBookingDetailsScreen route={{ params: { bookingId: 'b1' } }} />);
  await fireEvent.press(screen.getByText('Choose report file'));
  await waitFor(() => expect(screen.getByLabelText('Report filename')).toBeTruthy());
  expect(mockWrite).not.toHaveBeenCalled();
  await fireEvent.changeText(screen.getByLabelText('Report filename'), 'Corrected.pdf');
  await fireEvent.press(screen.getByText('Publish report to patient'));
  await waitFor(() => expect(mockWrite).toHaveBeenCalledWith('post', '/api/admin/reports/upload', { bookingId: 'b1', reportFileName: 'Corrected.pdf', reportFileUrl: 'data:application/pdf;base64,JVBERi0=' }));
});
it('searches permitted patient information', async () => {
  await render(<AdminPatientsScreen navigation={{ navigate: jest.fn() }} />);
  await fireEvent.changeText(screen.getByLabelText('Search name, email, phone or patient ID'), 'missing'); expect(screen.queryByText('Patient One')).toBeNull();
});
it('provides offer forms and individual discounts', async () => {
  await render(<AdminOffersScreen />); await fireEvent.press(screen.getByText('Create offer'));
  expect(screen.getByLabelText('CBC (%)')).toBeTruthy(); expect(screen.getByLabelText('Common discount (%)')).toBeTruthy();
});
it('shows recurring and dated slot management', async () => {
  await render(<AdminLabSettingsScreen />); expect(screen.getAllByText('Increase capacity')).toHaveLength(6);
  await fireEvent.changeText(screen.getByLabelText('Date (YYYY-MM-DD); leave blank for every day'), 'invalid'); expect(screen.getByText('Enter a valid date.')).toBeTruthy();
});
it('shows empty analytics without invented revenue', async () => {
  await render(<AdminAnalyticsScreen />); expect(screen.getByText('No completed bookings.')).toBeTruthy();
});
it('surfaces server mutation errors', async () => {
  mockWrite.mockRejectedValue(new Error('Price rejected by server'));
  await render(<AdminTestsScreen />); await fireEvent.press(screen.getByText('Edit CBC')); await fireEvent.press(screen.getByText('Save test'));
  await waitFor(() => expect(screen.getByText('Price rejected by server')).toBeTruthy());
});
it('shows the admin screens in Marathi while filter values and lab data stay unchanged', async () => {
  const i18n = require('../../i18n').default;
  await i18n.changeLanguage('mr');
  try {
    await render(<AdminOrdersScreen navigation={{ navigate: jest.fn() }} />);
    expect(screen.getByText('बुकिंग डॅशबोर्ड')).toBeTruthy();
    expect(screen.getByText('Patient One')).toBeTruthy();
    await fireEvent.press(screen.getByText('रद्द'));
    expect(screen.getByText('जुळणारे निकाल नाहीत.')).toBeTruthy();
    await fireEvent.press(screen.getByText('सर्व'));
    expect(screen.getByText('Patient One')).toBeTruthy();
  } finally {
    await i18n.changeLanguage('en');
  }
});
