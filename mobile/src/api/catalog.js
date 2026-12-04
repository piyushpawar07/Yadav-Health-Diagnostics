import { useQuery } from '@tanstack/react-query';
import { apiClient } from './client';
import { endpoints } from './endpoints';
import { parseReply } from './parseReply';
import { queryKeys } from './queryKeys';
import { catalogReplySchema } from './schemas';

// The active tests with the server's prices and the running festival offer, if any
export async function fetchCatalog() {
  const { data } = await apiClient.get(endpoints.tests.list);
  return parseReply(catalogReplySchema, data, 'test catalogue');
}

// One shared copy for every screen that shows tests or prices. Price and offer changes made by the
// admin appear within a minute, when the app comes back to the front, or at once on pull-to-refresh.
export function useCatalog(options = {}) {
  return useQuery({ queryKey: queryKeys.catalog, queryFn: fetchCatalog, staleTime: 60 * 1000, ...options });
}
