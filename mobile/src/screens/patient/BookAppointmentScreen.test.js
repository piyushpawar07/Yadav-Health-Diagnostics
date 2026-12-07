import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { createBookingRequest } from '../../api/bookings';
import { ApiError } from '../../api/errors';
import { queryKeys } from '../../api/queryKeys';
import { BOOKING_MESSAGES } from '../../booking/bookingRules';
import { BookingDraftProvider } from '../../booking/BookingDraftProvider';
import { upcomingDays } from '../../booking/schedule';
import { CartProvider } from '../../cart/CartProvider';
import { LAB_INFO, PACKAGE, renderWithData, slotsFor, TESTS } from '../../test-utils/fixtures';
import { cartStorage } from '../../cart/cartStorage';
import { BookAppointmentScreen } from './BookAppointmentScreen';

jest.mock('@react-navigation/native', () => ({ ...jest.requireActual('@react-navigation/native'), useIsFocused: () => true }));
jest.mock('../../auth/AuthProvider', () => ({
  useAuth: () => ({ status: 'signedIn', isSignedIn: true, user: { id: 'u_a', role: 'patient', phone: '9000000002', address: '' } }),
}));
jest.mock('../../cart/cartStorage', () => ({ cartStorage: { load: jest.fn(async () => ['t_cbc', 't_lipid']), save: jest.fn() } }));
jest.mock('../../api/bookings', () => ({ ...jest.requireActual('../../api/bookings'), createBookingRequest: jest.fn() }));
jest.mock('../../location/currentLocation', () => ({ getCurrentLocation: jest.fn() }));

const navigation = { navigate: jest.fn(), reset: jest.fn(), goBack: jest.fn() };
const tomorrow = upcomingDays(7)[1];
const SLOT = '09:00 AM - 11:00 AM';

async function renderBooking() {
  const view = await renderWithData(
    <CartProvider>
      <BookingDraftProvider>
        <BookAppointmentScreen navigation={navigation} />
      </BookingDraftProvider>
    </CartProvider>,
    [
      [queryKeys.catalog, { tests: TESTS, activeOffer: null }],
      [queryKeys.labInfo, LAB_INFO],
      [queryKeys.slots(tomorrow.date), slotsFor(3)],
    ]
  );
  // The saved cart is restored first
  await waitFor(() => expect(screen.getByText('• Lipid Profile (Cholesterol Panel)')).toBeTruthy());
  return view;
}

async function chooseLabVisitTomorrow() {
  await fireEvent.press(screen.getByLabelText(`${tomorrow.weekday} ${tomorrow.day} ${tomorrow.month}`));
  await fireEvent.press(screen.getByText(SLOT));
  await fireEvent.press(screen.getByText('Walk-in lab visit'));
}

const deferred = () => {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

beforeEach(() => jest.clearAllMocks());

describe('BookAppointmentScreen', () => {
  it('shows the total from server prices', async () => {
    await renderBooking();
    expect(screen.getByText('₹719')).toBeTruthy(); // 299 + 420
  });

  it('explains what is missing instead of sending an incomplete booking', async () => {
    await renderBooking();
    await fireEvent.press(screen.getByLabelText('Book appointment'));
    expect(screen.getAllByText(BOOKING_MESSAGES.date).length).toBeGreaterThan(0);
    expect(createBookingRequest).not.toHaveBeenCalled();
  });

  it('asks for the home visit details and a confirmed pin', async () => {
    await renderBooking();
    await fireEvent.press(screen.getByLabelText(`${tomorrow.weekday} ${tomorrow.day} ${tomorrow.month}`));
    await fireEvent.press(screen.getByText(SLOT));
    await fireEvent.press(screen.getByLabelText('Book appointment'));
    // Shown under the field, and as the first problem above the button
    expect(screen.getAllByText(BOOKING_MESSAGES.address).length).toBeGreaterThan(0);
    expect(screen.getByText(BOOKING_MESSAGES.location)).toBeTruthy();
    expect(createBookingRequest).not.toHaveBeenCalled();
  });

  it('sends only test IDs, books once even if tapped twice, then shows the confirmation', async () => {
    const pending = deferred();
    createBookingRequest.mockReturnValue(pending.promise);
    await renderBooking();
    await chooseLabVisitTomorrow();

    // fireEvent waits for the tap's handler, which waits for the server, so the first tap is not awaited
    const firstTap = fireEvent.press(screen.getByLabelText('Book appointment'));
    await waitFor(() => expect(screen.getByLabelText('Booking…')).toBeTruthy());
    await fireEvent.press(screen.getByLabelText('Booking…'));
    expect(createBookingRequest).toHaveBeenCalledTimes(1);
    expect(createBookingRequest).toHaveBeenCalledWith({
      tests: ['t_cbc', 't_lipid'],
      appointmentDate: tomorrow.date,
      appointmentTime: SLOT,
      visitType: 'lab_visit',
    });

    const booking = { id: 'b_1', totalAmount: 719, tests: [], appointmentDate: tomorrow.date, appointmentTime: SLOT, status: 'pending', visitType: 'lab_visit' };
    await act(async () => {
      pending.resolve(booking);
      await firstTap;
    });
    expect(navigation.reset).toHaveBeenCalledWith({
      index: 1,
      routes: [
        { name: 'MainTabs', params: { screen: 'Bookings' } },
        { name: 'BookingConfirmed', params: { booking, priceChanged: false } },
      ],
    });
  });

  it('tells the patient when the server charged a different total', async () => {
    createBookingRequest.mockResolvedValue({ id: 'b_2', totalAmount: 650, tests: [], status: 'pending' });
    await renderBooking();
    await chooseLabVisitTomorrow();
    await fireEvent.press(screen.getByLabelText('Book appointment'));
    await waitFor(() => expect(navigation.reset).toHaveBeenCalled());
    expect(navigation.reset.mock.calls[0][0].routes[1].params.priceChanged).toBe(true);
  });

  it("shows the server's reason when a booking is refused, and allows another try", async () => {
    createBookingRequest.mockRejectedValue(
      new ApiError({ kind: 'http', status: 400, message: `The physical slot '${SLOT}' is fully booked. Please reserve another time interval.` })
    );
    await renderBooking();
    await chooseLabVisitTomorrow();
    await fireEvent.press(screen.getByLabelText('Book appointment'));
    await waitFor(() => expect(screen.getByText(/is fully booked/)).toBeTruthy());
    expect(screen.getByLabelText('Book appointment')).toBeTruthy();
    expect(navigation.reset).not.toHaveBeenCalled();
  });

  it('warns that the booking may exist when the connection drops mid-way', async () => {
    createBookingRequest.mockRejectedValue(new ApiError({ kind: 'network', message: 'offline' }));
    await renderBooking();
    await chooseLabVisitTomorrow();
    await fireEvent.press(screen.getByLabelText('Book appointment'));
    await waitFor(() => expect(screen.getByText(/check My Bookings before trying again/)).toBeTruthy());
  });
});

describe('BookAppointmentScreen for a health package', () => {
  async function renderPackageBooking(packages = [PACKAGE]) {
    const view = await renderWithData(
      <CartProvider>
        <BookingDraftProvider>
          <BookAppointmentScreen navigation={navigation} route={{ params: { packageId: PACKAGE.id } }} />
        </BookingDraftProvider>
      </CartProvider>,
      [
        [queryKeys.catalog, { tests: TESTS, activeOffer: null, packages }],
        [queryKeys.labInfo, LAB_INFO],
        [queryKeys.slots(tomorrow.date), slotsFor(3)],
      ]
    );
    return view;
  }

  it('shows the package price, regular price and savings, and keeps the cart', async () => {
    await renderPackageBooking();
    // The saved cart (2 tests) is restored and left alone
    await waitFor(() => expect(screen.getByText(/Your cart still has 2 tests/)).toBeTruthy());
    expect(screen.getByText('₹719')).toBeTruthy(); // regular price
    expect(screen.getByText('-₹120')).toBeTruthy();
    expect(screen.getByText('₹599')).toBeTruthy();
    expect(screen.getByLabelText('Book package for ₹599')).toBeTruthy();
  });

  it('sends only the package ID and leaves the cart as it was', async () => {
    const booking = { id: 'b_pkg', totalAmount: 599, tests: [], appointmentDate: tomorrow.date, appointmentTime: SLOT, status: 'pending', visitType: 'lab_visit' };
    createBookingRequest.mockResolvedValue(booking);
    await renderPackageBooking();
    await waitFor(() => expect(screen.getByText(/Your cart still has 2 tests/)).toBeTruthy());
    cartStorage.save.mockClear();
    await chooseLabVisitTomorrow();
    await fireEvent.press(screen.getByLabelText('Book package for ₹599'));
    await waitFor(() => expect(navigation.reset).toHaveBeenCalled());
    expect(createBookingRequest).toHaveBeenCalledWith({ packageId: PACKAGE.id, appointmentDate: tomorrow.date, appointmentTime: SLOT, visitType: 'lab_visit' });
    expect(navigation.reset.mock.calls[0][0].routes[1].params).toEqual({ booking, priceChanged: false });
    expect(cartStorage.save).not.toHaveBeenCalledWith(expect.anything(), []);
    expect(cartStorage.save).not.toHaveBeenCalledWith([]);
  });

  it('explains when the package is no longer available', async () => {
    await renderPackageBooking([]);
    expect(screen.getByText('Package not available')).toBeTruthy();
    expect(createBookingRequest).not.toHaveBeenCalled();
  });
});
