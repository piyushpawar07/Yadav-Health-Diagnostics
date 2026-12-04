// The booking form while the patient fills it in. It is shared because the map screen sets the home-visit
// location. Like the website, the contact phone and address start from the patient's profile.
// Signing out clears it, so the next person on the phone never sees someone else's address.
import { createContext, useCallback, useContext, useMemo, useReducer, useState } from 'react';
import { useAuth } from '../auth/AuthProvider';

const BookingDraftContext = createContext(null);

const emptyDetails = { contactPhone: '', visitAddress: '', visitArea: '', visitPincode: '', visitLandmark: '' };

const initialState = { date: null, time: null, visitType: 'home_visit', details: emptyDetails, location: null };

function reducer(state, action) {
  switch (action.type) {
    case 'date':
      // A new date means the earlier time slot may not be free, so it is chosen again
      return action.date === state.date ? state : { ...state, date: action.date, time: null };
    case 'time':
      return { ...state, time: action.time };
    case 'visitType':
      return { ...state, visitType: action.visitType };
    case 'detail':
      return { ...state, details: { ...state.details, [action.field]: action.value } };
    case 'location':
      return { ...state, location: action.location };
    case 'prefill':
      return {
        ...state,
        details: {
          ...state.details,
          contactPhone: state.details.contactPhone || action.phone || '',
          visitAddress: state.details.visitAddress || action.address || '',
        },
      };
    case 'booked':
      // Keeps the contact details for the next booking, as the website does
      return { ...state, time: null, location: null };
    case 'reset':
      return initialState;
    default:
      return state;
  }
}

export function BookingDraftProvider({ children }) {
  const { user } = useAuth();
  const [state, dispatch] = useReducer(reducer, initialState);

  // Reset or prefill as soon as the signed-in person changes, before anything is drawn
  const [trackedUser, setTrackedUser] = useState(null);
  if ((trackedUser?.id ?? null) !== (user?.id ?? null)) {
    setTrackedUser(user);
    dispatch({ type: 'reset' });
    if (user) dispatch({ type: 'prefill', phone: user.phone, address: user.address });
  }

  const setDate = useCallback(date => dispatch({ type: 'date', date }), []);
  const setTime = useCallback(time => dispatch({ type: 'time', time }), []);
  const setVisitType = useCallback(visitType => dispatch({ type: 'visitType', visitType }), []);
  const setDetail = useCallback((field, value) => dispatch({ type: 'detail', field, value }), []);
  const setLocation = useCallback(location => dispatch({ type: 'location', location }), []);
  const markBooked = useCallback(() => dispatch({ type: 'booked' }), []);

  const value = useMemo(
    () => ({ ...state, setDate, setTime, setVisitType, setDetail, setLocation, markBooked }),
    [state, setDate, setTime, setVisitType, setDetail, setLocation, markBooked]
  );

  return <BookingDraftContext.Provider value={value}>{children}</BookingDraftContext.Provider>;
}

export function useBookingDraft() {
  const value = useContext(BookingDraftContext);
  if (!value) throw new Error('useBookingDraft must be used inside <BookingDraftProvider>.');
  return value;
}
