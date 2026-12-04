// Test stand-ins for native modules that do not exist in Node, provided by the libraries themselves
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('@react-native-community/netinfo', () => require('@react-native-community/netinfo/jest/netinfo-mock'));

// WebView has no test stand-in of its own; an empty view takes its place and keeps the props (such as
// the page it was given) so tests can check them
jest.mock('react-native-webview', () => {
  const { createElement, forwardRef } = require('react');
  const { View } = require('react-native');
  const WebView = forwardRef(function MockWebView(props, ref) { return createElement(View, { ...props, ref, testID: 'webview' }); });
  return { WebView };
});

// Tests must never reach a real server: the address below does not exist
process.env.EXPO_PUBLIC_API_URL = 'http://backend.invalid';
