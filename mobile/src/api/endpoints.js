// Every backend route the app may call, copied from backend/routes/*.ts. Add a route here before using it,
// and never add one the backend does not have. Paths keep the /api prefix, like the website and the server's own links.
const id = value => encodeURIComponent(String(value));

export const endpoints = {
  health: '/api/test',
  auth: {
    register: '/api/auth/register',
    login: '/api/auth/login',
    me: '/api/auth/me',
    logout: '/api/auth/logout',
    google: '/api/auth/google',
    googleComplete: '/api/auth/google/complete',
    googleLink: '/api/auth/google/link',
    forgotPassword: '/api/auth/forgot-password',
    validateResetToken: '/api/auth/validate-token',
    resetPassword: '/api/auth/reset-password',
  },
  tests: {
    list: '/api/tests',
    detail: testId => `/api/tests/${id(testId)}`,
  },
  bookings: {
    create: '/api/bookings',
    mine: '/api/bookings/my-bookings',
  },
  slots: {
    availability: '/api/slots/availability',
  },
  reports: {
    mine: '/api/reports/my-reports',
  },
  lab: {
    info: '/api/lab-info',
  },
  offers: {
    poster: '/api/offers/poster',
  },
  // A package's poster. The catalogue gives each package its posterUrl (this path plus a version).
  packages: {
    poster: packageId => `/api/packages/${id(packageId)}/poster`,
  },
  // Admin routes. The backend checks the admin role on every one of them.
  admin: {
    analytics: '/api/admin/analytics',
    report: reportId => `/api/admin/reports/${id(reportId)}`,
    tests: '/api/admin/tests',
    test: testId => `/api/admin/tests/${id(testId)}`,
    bookings: '/api/admin/bookings',
    bookingStatus: bookingId => `/api/admin/bookings/${id(bookingId)}/status`,
    uploadReport: '/api/admin/reports/upload',
    reports: '/api/admin/reports',
    patients: '/api/admin/patients',
    labInfo: '/api/admin/lab-info',
    offer: '/api/admin/offer',
    offerPoster: '/api/admin/offer/poster',
    packages: '/api/admin/packages',
    package: packageId => `/api/admin/packages/${id(packageId)}`,
    packagePoster: packageId => `/api/admin/packages/${id(packageId)}/poster`,
  },
};
