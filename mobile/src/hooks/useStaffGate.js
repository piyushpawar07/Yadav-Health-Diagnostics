import { useCallback, useRef } from 'react';

// Same rule as the website (handleLogoClick in frontend/src/App.tsx): 3 taps, each within 2 seconds of the last
export const STAFF_GATE_TAPS = 3;
export const STAFF_GATE_WINDOW_MS = 2000;

// Returns a tap handler that calls onUnlock after the third quick tap
export function useStaffGate(onUnlock, now = Date.now) {
  const taps = useRef({ count: 0, last: 0 });

  return useCallback(() => {
    const time = now();
    const state = taps.current;
    state.count = time - state.last > STAFF_GATE_WINDOW_MS ? 1 : state.count + 1;
    state.last = time;
    if (state.count >= STAFF_GATE_TAPS) {
      state.count = 0;
      onUnlock();
    }
  }, [onUnlock, now]);
}
