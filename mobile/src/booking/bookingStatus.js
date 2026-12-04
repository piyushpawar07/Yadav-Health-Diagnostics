// How each booking status is shown. The statuses and their meaning come from the backend; the colours
// follow the website's My Bookings badges.
import { colors, palette, withAlpha } from '../theme';

export const STATUS_DETAILS = {
  pending: {
    label: 'Pending',
    description: 'Booking received. The lab will confirm it soon.',
    color: palette.slate[300],
    background: palette.slate[800],
    border: palette.slate[700],
  },
  confirmed: {
    label: 'Confirmed',
    description: 'The lab has confirmed your appointment.',
    color: palette.amber[400],
    background: withAlpha(palette.amber[500], 0.1),
    border: withAlpha(palette.amber[500], 0.25),
  },
  sample_collected: {
    label: 'Sample collected',
    description: 'Your sample has been collected and is being tested.',
    color: palette.sky[400],
    background: withAlpha(palette.sky[400], 0.1),
    border: withAlpha(palette.sky[400], 0.25),
  },
  report_uploaded: {
    label: 'Report ready',
    description: 'Your report is ready to view.',
    color: colors.accent,
    background: colors.accentSoft,
    border: colors.accentBorder,
  },
  completed: {
    label: 'Completed',
    description: 'This booking is complete.',
    color: colors.accent,
    background: colors.accentSoft,
    border: colors.accentBorder,
  },
  cancelled: {
    label: 'Cancelled',
    description: 'This booking was cancelled.',
    color: colors.dangerText,
    background: colors.dangerSoft,
    border: colors.dangerBorder,
  },
};

// The website offers the report once the lab has uploaded it
export const hasReportStage = status => status === 'report_uploaded' || status === 'completed';

export const VISIT_TYPE_LABELS = {
  home_visit: 'Home sample collection',
  lab_visit: 'Walk-in lab visit',
};
