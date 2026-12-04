import { useCallback, useState } from 'react';

// Pull-to-refresh state. The spinner shows only for a refresh the patient started, not for the quiet
// background refreshes, so the screen does not flicker. `refresh` should keep its identity
// (TanStack Query's refetch does, or wrap several in useCallback).
export function usePullToRefresh(refresh) {
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refresh();
    } finally {
      setRefreshing(false);
    }
  }, [refresh]);
  return { refreshing, onRefresh };
}
