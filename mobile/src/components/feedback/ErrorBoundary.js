import { Component } from 'react';
import { StyleSheet, View } from 'react-native';
import { translate } from '../../i18n';
import { colors } from '../../theme';
import { logger } from '../../utils/logger';
import { ErrorState } from './ErrorState';

// Catches crashes while drawing the screens, so the user sees a way back instead of a closed app
export class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error, info) {
    // The place to send crash reports to a service such as Sentry later
    logger.error('A screen crashed', { error, componentStack: info?.componentStack });
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <View style={styles.fill}>
        <ErrorState
          title={translate('common.somethingWrong')}
          message={translate('feedback.crashed')}
          onRetry={() => this.setState({ failed: false })}
        />
      </View>
    );
  }
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.background },
});
