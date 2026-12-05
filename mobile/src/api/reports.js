import { useQuery } from '@tanstack/react-query';
import { apiClient } from './client';
import { endpoints } from './endpoints';
import { parseReply } from './parseReply';
import { queryKeys } from './queryKeys';
import { myReportsReplySchema } from './schemas';

const newestFirst = (a, b) => (b.uploadedAt ?? '').localeCompare(a.uploadedAt ?? '');

// The signed-in patient's own reports, each with its file. The server only returns the caller's reports.
export async function fetchMyReports() {
  const { data } = await apiClient.get(endpoints.reports.mine);
  return parseReply(myReportsReplySchema, data, 'my reports').reports.sort(newestFirst);
}

// The reply carries every report file, so it is fetched less often than bookings, and only by screens
// that need it (enabled)
export function useMyReports({ subscribed = true, enabled = true } = {}) {
  return useQuery({ queryKey: queryKeys.myReports, queryFn: fetchMyReports, staleTime: 60 * 1000, subscribed, enabled });
}
