// Server data cache (TanStack Query). It retries failures that are worth retrying, refreshes data when
// the app comes back to the foreground, and pauses requests while the phone is offline.
import NetInfo from '@react-native-community/netinfo';
import { QueryClient, focusManager, onlineManager } from '@tanstack/react-query';
import { AppState } from 'react-native';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Network problems, timeouts and server errors get two more tries; "not allowed" or "not found" do not
      retry: (failureCount, error) => error?.retryable === true && failureCount < 2,
      staleTime: 30 * 1000,
    },
    // Repeating a booking or a payment by accident would be worse than showing an error
    mutations: { retry: false },
  },
});

// isConnected is null until NetInfo knows, and requests should not wait for that
onlineManager.setEventListener(setOnline =>
  NetInfo.addEventListener(state => setOnline(state.isConnected !== false))
);

// Call once when the app starts. Returns a function that stops listening.
export function syncQueriesWithAppState() {
  const subscription = AppState.addEventListener('change', status => focusManager.setFocused(status === 'active'));
  return () => subscription.remove();
}
