import { useEffect, useState } from 'react';

// Becomes true after `active` has stayed true for delayMs. Used to explain a slow first request
// (Render's free server sleeps when unused and takes up to a minute to wake).
export function useDelayedFlag(active, delayMs = 6000) {
  const [elapsed, setElapsed] = useState(false);

  useEffect(() => {
    if (!active) return undefined;
    const timer = setTimeout(() => setElapsed(true), delayMs);
    return () => {
      clearTimeout(timer);
      setElapsed(false);
    };
  }, [active, delayMs]);

  // Inactive always reads false at once, without waiting for the reset to render
  return active && elapsed;
}
