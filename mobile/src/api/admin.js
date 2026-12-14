import { useIsFocused } from '@react-navigation/native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { useAuth } from '../auth/AuthProvider';
import { apiClient } from './client';
import { endpoints } from './endpoints';
import { parseReply } from './parseReply';
import { adminAnalyticsSchema, adminBookingSchema, adminLabSchema, adminOfferSchema, adminPackageSchema, adminTestSchema, catalogOptionsSchema, reportSchema, userSchema } from './schemas';

const replies = {
  // An older server sends no catalogOptions; the test form then falls back to typed text
  tests: z.object({ tests: z.array(adminTestSchema), catalogOptions: catalogOptionsSchema.nullable().catch(null).default(null) }),
  bookings: z.object({ bookings: z.array(adminBookingSchema) }),
  patients: z.object({ patients: z.array(userSchema) }),
  reports: z.object({ reports: z.array(reportSchema) }),
  offer: z.object({ offer: adminOfferSchema.nullable() }),
  packages: z.object({ packages: z.array(adminPackageSchema) }),
  labInfo: z.object({ labInfo: adminLabSchema }),
  analytics: adminAnalyticsSchema,
};
export function useAdminData(kind, bookingId) {
  const { isAdmin } = useAuth();
  const focused = useIsFocused();
  return useQuery({
    queryKey: ['admin', kind, bookingId ?? null], enabled: isAdmin, subscribed: focused,
    queryFn: async () => {
      const path = kind === 'labInfo' ? endpoints.lab.info : endpoints.admin[kind];
      const { data } = await apiClient.get(path, { params: bookingId ? { bookingId } : undefined });
      return parseReply(replies[kind], data, `admin ${kind}`);
    },
    staleTime: 10000, refetchInterval: 60000,
  });
}
export function useAdminWrite() {
  const client = useQueryClient();
  return async (method, path, body) => {
    const { data } = await apiClient.request({ method, url: path, data: body });
    await client.invalidateQueries();
    return data;
  };
}
