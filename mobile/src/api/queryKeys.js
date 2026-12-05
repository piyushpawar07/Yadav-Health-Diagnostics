// Names of the cached server data. Signing out clears all of it (AuthProvider), so one patient's
// bookings or reports are never shown to the next person who signs in on the same phone.
export const queryKeys = {
  catalog: ['catalog'],
  labInfo: ['lab-info'],
  slots: date => ['slots', date],
  myBookings: ['my-bookings'],
  myReports: ['my-reports'],
};
