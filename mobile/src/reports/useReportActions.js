import { useCallback, useMemo, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { openReport, REPORT_MESSAGES, ReportFileError, saveReportToDevice, shareReport } from './reportFiles';

const ACTION_VERBS = { open: 'open', save: 'save', share: 'share' };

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
        Alert.alert('Report saved', 'The report was saved in the folder you chose.');
      }
    } catch (error) {
      Alert.alert(`Could not ${ACTION_VERBS[action]} the report`, error instanceof ReportFileError ? error.message : REPORT_MESSAGES.failed);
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
