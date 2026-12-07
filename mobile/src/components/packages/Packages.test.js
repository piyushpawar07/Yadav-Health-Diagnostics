import { fireEvent, render, screen } from '@testing-library/react-native';
import { BookingCard } from '../bookings/BookingCard';
import { PACKAGE } from '../../test-utils/fixtures';
import { PackagePosterRow } from './PackagePosterRow';

describe('PackagePosterRow', () => {
  it('shows nothing when no package is running', async () => {
    await render(<PackagePosterRow packages={[]} onOpen={jest.fn()} />);
    expect(screen.queryByText('Health packages')).toBeNull();
  });

  it('shows every running package, with a text card when there is no poster, and opens the tapped one', async () => {
    const onOpen = jest.fn();
    const second = { ...PACKAGE, id: 'pkg_000000000002', name: 'Thyroid Care', posterUrl: '/api/packages/pkg_000000000002/poster?v=1' };
    await render(<PackagePosterRow packages={[PACKAGE, second]} onOpen={onOpen} />);
    expect(screen.getByText('Health packages')).toBeTruthy();
    expect(screen.getAllByText('Full Body Checkup').length).toBe(2); // text card and footer
    await fireEvent.press(screen.getByLabelText('Thyroid Care, ₹599. Opens the package in Tests'));
    expect(onOpen).toHaveBeenCalledWith('pkg_000000000002');
  });
});

describe('BookingCard for a package booking', () => {
  const booking = {
    id: 'b_pkg', patientId: 'u_1', totalAmount: 599, appointmentDate: '2026-11-09', appointmentTime: '09:00 AM - 11:00 AM',
    status: 'pending', visitType: 'lab_visit', createdAt: '2026-11-08',
    tests: [{ id: 't_cbc', testName: 'Complete Blood Count (CBC)', sellingPrice: 299 }, { id: 't_lipid', testName: 'Lipid Profile (Cholesterol Panel)', sellingPrice: 420 }],
    package: { id: PACKAGE.id, name: 'Full Body Checkup', description: '', packagePrice: 599, regularTotal: 719, tests: [] },
  };

  it('names the package and shows the amount charged with the saving against the regular price', async () => {
    await render(<BookingCard booking={booking} onOpen={jest.fn()} />);
    expect(screen.getByText('Full Body Checkup')).toBeTruthy();
    expect(screen.getByText('₹599')).toBeTruthy();
    expect(screen.getByText('Saved ₹120 on the regular price')).toBeTruthy();
  });
});
