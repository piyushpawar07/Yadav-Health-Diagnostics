import { Download, ExternalLink, FileText, Share2 } from 'lucide-react-native';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, radius, spacing } from '../../theme';
import { formatDate, formatDateTime } from '../../utils/format';
import { AppText } from '../ui/AppText';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { useTranslation } from '../../i18n';

// One report with its actions. busyAction names the action in progress for this report, if any.
export const ReportCard = memo(function ReportCard({ report, booking, busyAction, onOpen, onSave, onShare }) {
  const { t } = useTranslation();
  const busy = Boolean(busyAction);
  return (
    <Card>
      <View style={styles.header}>
        <View style={styles.icon}>
          <FileText color={colors.accent} size={22} />
        </View>
        <View style={styles.texts}>
          <AppText variant="bodyStrong" numberOfLines={2}>
            {report.reportFileName || t('common.labReport')}
          </AppText>
          <AppText variant="small" color="textSecondary">
            {t('reports.uploadedLabel')} {formatDateTime(report.uploadedAt)}
          </AppText>
          {booking ? (
            <AppText variant="small" color="textMuted" numberOfLines={2}>
              {formatDate(booking.appointmentDate)} · {booking.tests.map(test => test.testName).join(', ')}
            </AppText>
          ) : null}
        </View>
      </View>
      <Button title={t('common.openReport')} icon={ExternalLink} loading={busyAction === 'open'} disabled={busy} onPress={() => onOpen(report)} />
      <View style={styles.row}>
        <Button
          title={t('common.save')}
          icon={Download}
          variant="secondary"
          compact
          loading={busyAction === 'save'}
          disabled={busy}
          onPress={() => onSave(report)}
          accessibilityHint={t('reports.saveHint')}
          style={styles.flex}
        />
        <Button
          title={t('common.share')}
          icon={Share2}
          variant="secondary"
          compact
          loading={busyAction === 'share'}
          disabled={busy}
          onPress={() => onShare(report)}
          style={styles.flex}
        />
      </View>
    </Card>
  );
});

const styles = StyleSheet.create({
  header: { flexDirection: 'row', gap: spacing.md },
  icon: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accentBorder,
  },
  texts: { flex: 1, gap: spacing.xxs },
  row: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
});
