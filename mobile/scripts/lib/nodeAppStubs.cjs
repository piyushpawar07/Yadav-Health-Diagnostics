// Preloaded by the API check scripts (node --require), never by the app. It lets plain Node load app modules
// that import Expo's native modules, which only exist on a phone. The stand-ins below do nothing: the checks
// use the app's pure logic (schemas, totals, booking rules), not storage or device information.
const Module = require('node:module');

globalThis.__DEV__ ??= false; // React Native's development flag

const stubs = {
  'expo-constants': { __esModule: true, default: { expoConfig: { version: '0.0.0-node-check', extra: {} } } },
  'expo-secure-store': {
    __esModule: true,
    getItemAsync: async () => null,
    setItemAsync: async () => {},
    deleteItemAsync: async () => {},
  },
};

const originalLoad = Module._load;
Module._load = function load(request, ...rest) {
  return Object.prototype.hasOwnProperty.call(stubs, request) ? stubs[request] : originalLoad.call(this, request, ...rest);
};
