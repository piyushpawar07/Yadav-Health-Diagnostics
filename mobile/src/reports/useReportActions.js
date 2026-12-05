import { useCallback, useMemo, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { translate } from '../i18n';
import { openReport, REPORT_MESSAGES, ReportFileError, saveReportToDevice, shareReport } from './reportFiles';

const FAILURE_TITLES = { open: 'reports.couldNotOpen', save: 'reports.couldNotSave', share: 'reports.couldNotShare' };

// Open, save and share for report cards. One action runs at a time, so a double tap never opens the
// same file twice. busy tells a card which of its buttons to show as working.
export function useReportActions() {
  const [busy, setBusy] = useState(null);
  const running = useRef(false);

  const run = useCallback(async (action, report) => {
    if (running.current) return;
    running.current = true;
    setBusy({ reportId: report.id, action });
    try {
      if (action === 'open') await openReport(report);
      else if (action === 'share') await shareReport(report);
      else if ((await saveReportToDevice(report)) === 'saved') {
        Alert.alert(translate('reports.saved'), translate('reports.savedText'));
      }
    } catch (error) {
      Alert.alert(translate(FAILURE_TITLES[action]), error instanceof ReportFileError ? error.message : REPORT_MESSAGES.failed);
    } finally {
      running.current = false;
      setBusy(null);
    }
  }, []);

  return useMemo(
    () => ({
      busyActionFor: reportId => (busy?.reportId === reportId ? busy.action : null),
      open: report => run('open', report),
      save: report => run('save', report),
      share: report => run('share', report),
    }),
    [busy, run]
  );
}
