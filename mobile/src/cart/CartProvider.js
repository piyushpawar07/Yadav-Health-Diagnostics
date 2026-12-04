// The cart, shared by every screen. It works like the website's cart (frontend/src/App.tsx):
// - Visitors can fill a cart before signing in.
// - When a patient signs in, their saved cart is restored and anything added as a visitor is kept.
// - Each test can be added once; the lab books tests, not quantities.
// - Signing out empties the cart on screen; the patient's saved cart waits for their next sign-in.
// Admins have no cart.
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useState } from 'react';
import { useAuth } from '../auth/AuthProvider';
import { cartStorage } from './cartStorage';

const CartContext = createContext(null);

const initialState = { ids: [], ownerId: null };

function reducer(state, action) {
  switch (action.type) {
    case 'add':
      return state.ids.includes(action.id) ? state : { ...state, ids: [...state.ids, action.id] };
    case 'remove':
      return { ...state, ids: state.ids.filter(id => id !== action.id) };
    case 'clear':
      return { ...state, ids: [] };
    case 'restore':
      // Saved tests first, then anything added before signing in, without repeats
      return { ownerId: action.ownerId, ids: [...action.savedIds, ...state.ids.filter(id => !action.savedIds.includes(id))] };
    case 'reset':
      return initialState;
    default:
      return state;
  }
}

export function CartProvider({ children }) {
  const { status, user } = useAuth();
  const patientId = status === 'signedIn' && user?.role === 'patient' ? user.id : null;
  const [state, dispatch] = useReducer(reducer, initialState);

  // When someone signs out (or another account signs in), the previous person's cart leaves the screen
  // at once, before anything is drawn. This is React's pattern for resetting state when an input changes.
  const [trackedPatient, setTrackedPatient] = useState(patientId);
  if (trackedPatient !== patientId) {
    setTrackedPatient(patientId);
    if (trackedPatient !== null || !patientId) dispatch({ type: 'reset' });
  }

  useEffect(() => {
    if (!patientId) return undefined;
    let active = true;
    cartStorage.load(patientId).then(savedIds => {
      if (active) dispatch({ type: 'restore', ownerId: patientId, savedIds });
    });
    return () => {
      active = false;
    };
  }, [patientId]);

  // Saved after every change, but only once the patient's own cart has been restored
  useEffect(() => {
    if (patientId && state.ownerId === patientId) cartStorage.save(patientId, state.ids);
  }, [patientId, state]);

  const add = useCallback(id => dispatch({ type: 'add', id }), []);
  const remove = useCallback(id => dispatch({ type: 'remove', id }), []);
  const clear = useCallback(() => dispatch({ type: 'clear' }), []);

  const value = useMemo(
    () => ({
      ids: state.ids,
      count: state.ids.length,
      has: id => state.ids.includes(id),
      add,
      remove,
      clear,
    }),
    [state.ids, add, remove, clear]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const value = useContext(CartContext);
  if (!value) throw new Error('useCart must be used inside <CartProvider>.');
  return value;
}
