// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const globals = require('globals');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', '.expo/*', '.test-backend/*', 'src/maps/leafletAssets.generated.js'],
  },
  {
    // Tests run in Node, so Node's globals (such as Buffer) exist there
    files: ['**/*.test.js', 'jest.setup.js', 'src/test-utils/**'],
    languageOptions: { globals: { ...globals.jest, ...globals.node } },
  },
  {
    files: ['scripts/**/*.mjs', 'app.config.js', 'metro.config.js', 'eslint.config.js'],
    languageOptions: { globals: globals.node },
  },
]);
