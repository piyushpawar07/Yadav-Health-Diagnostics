import { RefreshControl } from 'react-native';
import { colors } from '../../theme';

// The pull-down spinner in the app's colours
export function PullToRefresh(props) {
  return (
    <RefreshControl
      tintColor={colors.accent}
      colors={[colors.primary]}
      progressBackgroundColor={colors.surface}
      {...props}
    />
  );
}
