import { ErrorState } from '../../components/feedback/ErrorState';
import { Screen } from '../../components/ui/Screen';
import { useTranslation } from '../../i18n';

// Shown instead of the app when the build settings are wrong (see mobile/.env.example)
export function ConfigErrorScreen({ message }) {
  const { t } = useTranslation();
  return (
    <Screen edges={['top', 'bottom']}>
      <ErrorState title={t('feedback.notSetUp')} message={message} />
    </Screen>
  );
}
