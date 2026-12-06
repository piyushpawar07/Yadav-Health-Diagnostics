import { useQuery } from '@tanstack/react-query';
import { apiClient } from './client';
import { endpoints } from './endpoints';
import { parseReply } from './parseReply';
import { queryKeys } from './queryKeys';
import { labInfoReplySchema } from './schemas';

export async function fetchLabInfo() {
  const { data } = await apiClient.get(endpoints.lab.info);
  return parseReply(labInfoReplySchema, data, 'lab details').labInfo;
}

// Lab details change rarely, so a copy up to 5 minutes old is used before asking the server again
const labInfoQuery = { queryKey: queryKeys.labInfo, queryFn: fetchLabInfo, staleTime: 5 * 60 * 1000 };

export function useLabInfo() {
  return useQuery(labInfoQuery);
}

export const prefetchLabInfo = queryClient => queryClient.prefetchQuery(labInfoQuery);
