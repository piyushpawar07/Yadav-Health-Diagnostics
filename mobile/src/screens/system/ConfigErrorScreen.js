import { ErrorState } from '../../components/feedback/ErrorState';
import { Screen } from '../../components/ui/Screen';

// Shown instead of the app when the build settings are wrong (see mobile/.env.example)
export function ConfigErrorScreen({ message }) {
  return (
    <Screen edges={['top', 'bottom']}>
      <ErrorState title="The app is not set up correctly" message={message} />
    </Screen>
  );
}
