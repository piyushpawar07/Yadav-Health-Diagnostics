import { act, render } from '@testing-library/react-native';
import { useEffect } from 'react';
import { BookingDraftProvider, useBookingDraft } from './BookingDraftProvider';

let mockAuth;
jest.mock('../auth/AuthProvider', () => ({ useAuth: () => mockAuth }));

// The latest draft, captured after each render so the tests can read it and call its actions
const latest = { draft: null };
function Probe() {
  const value = useBookingDraft();
  useEffect(() => {
    latest.draft = value;
  });
  return null;
}
const current = () => latest.draft;
const tree = () => (
  <BookingDraftProvider>
    <Probe />
  </BookingDraftProvider>
);
const pin = { latitude: 1, longitude: 2, accuracy: 3, pinConfirmed: true };

describe('BookingDraftProvider', () => {
  it("starts the contact details from the patient's profile, like the website", async () => {
    mockAuth = { user: { id: 'u_a', phone: '9000000002', address: 'Flat 1, Test Road' } };
    await render(tree());
    expect(current().details).toMatchObject({ contactPhone: '9000000002', visitAddress: 'Flat 1, Test Road' });
    expect(current().visitType).toBe('home_visit');
  });

  it('chooses the time again when the date changes', async () => {
    mockAuth = { user: null };
    await render(tree());
    await act(async () => current().setDate('2026-11-09'));
    await act(async () => current().setTime('09:00 AM - 11:00 AM'));
    await act(async () => current().setDate('2026-11-10'));
    expect(current()).toMatchObject({ date: '2026-11-10', time: null });
  });

  it('forgets the address and location when the patient signs out', async () => {
    mockAuth = { user: { id: 'u_a', phone: '9000000002', address: 'Flat 1, Test Road' } };
    const view = await render(tree());
    await act(async () => current().setLocation(pin));

    mockAuth = { user: null };
    await view.rerender(tree());
    expect(current().details.visitAddress).toBe('');
    expect(current().location).toBeNull();
  });

  it('keeps the contact details but clears the slot and pin after a booking', async () => {
    mockAuth = { user: { id: 'u_a', phone: '9000000002', address: 'Flat 1, Test Road' } };
    await render(tree());
    await act(async () => current().setDate('2026-11-09'));
    await act(async () => current().setTime('09:00 AM - 11:00 AM'));
    await act(async () => current().setLocation(pin));
    await act(async () => current().markBooked());
    expect(current()).toMatchObject({ time: null, location: null, details: { contactPhone: '9000000002' } });
  });
});
