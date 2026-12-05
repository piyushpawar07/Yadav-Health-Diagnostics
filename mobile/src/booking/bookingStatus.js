// How each booking status is shown. The statuses and their meaning come from the backend; the colours
// follow the website's My Bookings badges.
import { translate, translatedMap } from '../i18n';
import { colors, palette, withAlpha } from '../theme';

export const STATUS_DETAILS = {
  pending: {
    get label() { return translate('status.pending'); },
    get description() { return translate('statusText.pending'); },
    color: palette.slate[300],
    background: palette.slate[800],
    border: palette.slate[700],
  },
  confirmed: {
    get label() { return translate('status.confirmed'); },
    get description() { return translate('statusText.confirmed'); },
    color: palette.amber[400],
    background: withAlpha(palette.amber[500], 0.1),
    border: withAlpha(palette.amber[500], 0.25),
  },
  sample_collected: {
    get label() { return translate('status.sample_collected'); },
    get description() { return translate('statusText.sample_collected'); },
    color: palette.sky[400],
    background: withAlpha(palette.sky[400], 0.1),
    border: withAlpha(palette.sky[400], 0.25),
  },
  report_uploaded: {
    get label() { return translate('status.report_uploaded'); },
    get description() { return translate('statusText.report_uploaded'); },
    color: colors.accent,
    background: colors.accentSoft,
    border: colors.accentBorder,
  },
  completed: {
    get label() { return translate('status.completed'); },
    get description() { return translate('statusText.completed'); },
    color: colors.accent,
    background: colors.accentSoft,
    border: colors.accentBorder,
  },
  cancelled: {
    get label() { return translate('status.cancelled'); },
    get description() { return translate('statusText.cancelled'); },
    color: colors.dangerText,
    background: colors.dangerSoft,
    border: colors.dangerBorder,
  },
};

// The website offers the report once the lab has uploaded it
export const hasReportStage = status => status === 'report_uploaded' || status === 'completed';

export const VISIT_TYPE_LABELS = translatedMap({
  home_visit: 'visitType.home_visit',
  lab_visit: 'visitType.lab_visit',
});
