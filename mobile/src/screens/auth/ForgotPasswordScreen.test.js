import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { requestPasswordReset } from '../../api/auth';
import { ForgotPasswordScreen } from './ForgotPasswordScreen';
jest.mock('../../api/auth', () => ({ requestPasswordReset: jest.fn() }));
beforeEach(() => jest.clearAllMocks());
afterEach(() => jest.useRealTimers());
it('requests one reset and shows the returned success message', async () => {
  requestPasswordReset.mockResolvedValue('Check your email.');
  await render(<ForgotPasswordScreen navigation={{ goBack: jest.fn() }} />);
  await fireEvent.changeText(screen.getByLabelText('Email address'), 'new@example.test');
  await fireEvent.press(screen.getByText('Send reset link'));
  await waitFor(() => expect(screen.getByText('Check your email.')).toBeTruthy());
  expect(requestPasswordReset).toHaveBeenCalledTimes(1);
  expect(requestPasswordReset).toHaveBeenCalledWith('new@example.test');
});
it('shows the server cooldown, blocks repeated taps, then permits retry', async () => {
  jest.useFakeTimers();
  requestPasswordReset.mockRejectedValue({ message: 'Please wait.', retryAfterSeconds: 65 });
  await render(<ForgotPasswordScreen navigation={{ goBack: jest.fn() }} />);
  await fireEvent.changeText(screen.getByLabelText('Email address'), 'new@example.test');
  await fireEvent.press(screen.getByText('Send reset link'));
  await waitFor(() => expect(screen.getByText('Try again in 1:05')).toBeTruthy());
  await fireEvent.press(screen.getByText('Try again in 1:05'));
  expect(requestPasswordReset).toHaveBeenCalledTimes(1);
  await act(async () => jest.advanceTimersByTime(65000));
  expect(screen.getByText('Send reset link')).toBeTruthy();
});
it('allows a different email after an identifier is throttled', async () => {
  requestPasswordReset.mockRejectedValue({ message: 'Please wait.', retryAfterSeconds: 60 });
  await render(<ForgotPasswordScreen navigation={{ goBack: jest.fn() }} />);
  await fireEvent.changeText(screen.getByLabelText('Email address'), 'old@example.test');
  await fireEvent.press(screen.getByText('Send reset link'));
  await waitFor(() => expect(screen.getByText('Try again in 1:00')).toBeTruthy());
  await fireEvent.changeText(screen.getByLabelText('Email address'), 'fresh@example.test');
  expect(screen.getByText('Send reset link')).toBeTruthy();
});
