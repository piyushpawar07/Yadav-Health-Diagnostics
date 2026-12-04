import { act, render, screen, waitFor } from '@testing-library/react-native';
import { useEffect } from 'react';
import { Text } from 'react-native';
import { cartStorage } from './cartStorage';
import { CartProvider, useCart } from './CartProvider';

let mockAuth;
jest.mock('../auth/AuthProvider', () => ({ useAuth: () => mockAuth }));
jest.mock('./cartStorage', () => ({ cartStorage: { load: jest.fn(), save: jest.fn() } }));

const signedOut = { status: 'signedOut', user: null };
const patient = id => ({ status: 'signedIn', user: { id, role: 'patient' } });

// The latest cart, captured after each render so the tests can call its actions
const latest = { cart: null };
function Probe() {
  const value = useCart();
  useEffect(() => {
    latest.cart = value;
  });
  return <Text testID="ids">{value.ids.join(',')}</Text>;
}
const cart = {
  add: id => latest.cart.add(id),
  remove: id => latest.cart.remove(id),
};
const ids = () => screen.getByTestId('ids').props.children;

beforeEach(() => {
  jest.clearAllMocks();
  cartStorage.load.mockResolvedValue([]);
});

describe('CartProvider', () => {
  it('lets a visitor fill a cart, each test once', async () => {
    mockAuth = signedOut;
    await render(<CartProvider><Probe /></CartProvider>);
    await act(async () => {
      cart.add('t1');
      cart.add('t2');
      cart.add('t1');
    });
    expect(ids()).toBe('t1,t2');
    expect(cartStorage.save).not.toHaveBeenCalled();
  });

  it("restores the patient's saved cart at sign-in and keeps what the visitor added", async () => {
    mockAuth = signedOut;
    const view = await render(<CartProvider><Probe /></CartProvider>);
    await act(async () => cart.add('t3'));

    cartStorage.load.mockResolvedValue(['t1', 't3']);
    mockAuth = patient('u_a');
    await view.rerender(<CartProvider><Probe /></CartProvider>);

    await waitFor(() => expect(ids()).toBe('t1,t3'));
    expect(cartStorage.load).toHaveBeenCalledWith('u_a');
    await waitFor(() => expect(cartStorage.save).toHaveBeenLastCalledWith('u_a', ['t1', 't3']));
  });

  it('saves every change for a signed-in patient', async () => {
    mockAuth = patient('u_a');
    await render(<CartProvider><Probe /></CartProvider>);
    await waitFor(() => expect(cartStorage.save).toHaveBeenCalledWith('u_a', []));
    await act(async () => cart.add('t9'));
    await waitFor(() => expect(cartStorage.save).toHaveBeenLastCalledWith('u_a', ['t9']));
    await act(async () => cart.remove('t9'));
    await waitFor(() => expect(cartStorage.save).toHaveBeenLastCalledWith('u_a', []));
  });

  it('clears the cart from the screen at sign-out without deleting the saved one', async () => {
    cartStorage.load.mockResolvedValue(['t1']);
    mockAuth = patient('u_a');
    const view = await render(<CartProvider><Probe /></CartProvider>);
    await waitFor(() => expect(ids()).toBe('t1'));
    const savesBefore = cartStorage.save.mock.calls.length;

    mockAuth = signedOut;
    await view.rerender(<CartProvider><Probe /></CartProvider>);
    expect(ids()).toBe('');
    expect(cartStorage.save.mock.calls.length).toBe(savesBefore);
  });

  it('gives admins no cart storage', async () => {
    mockAuth = { status: 'signedIn', user: { id: 'u_admin', role: 'admin' } };
    await render(<CartProvider><Probe /></CartProvider>);
    expect(cartStorage.load).not.toHaveBeenCalled();
  });
});
