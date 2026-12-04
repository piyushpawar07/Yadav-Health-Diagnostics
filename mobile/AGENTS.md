This is the Yadav Health Diagnostics Android app: an Expo / React Native app that uses the same backend
as the website in the parent folder (`../backend`, `../frontend`). See README.md for set-up and commands.

## Expo changes often: check the installed version, not memory

This project uses Expo SDK 58. Before using an Expo, EAS or React Native API, confirm it in the installed
package (`node_modules/<package>`, its types or README) or in the matching versioned docs:
https://docs.expo.dev/versions/v58.0.0/

- Add packages with `npx expo install <package>`, which picks versions that match the SDK.
- Run `npm test`, `npm run lint` and `npx expo-doctor` before calling a change done.

## Conventions

- **JavaScript, not TypeScript.** Check server replies with Zod (`src/api/schemas.js`).
- **Navigation is React Navigation 7, not Expo Router.** Screens are registered in `src/navigation/`.
  Admin screens are only registered for admin users; the backend still checks the role on every request.
- **All requests go through `src/api/client.js`**, and every route comes from `src/api/endpoints.js`.
  Never add a route the backend does not have, and never calculate prices or apply discounts in the app:
  the backend's numbers are the ones that count.
- **The sign-in token lives only in SecureStore** (`src/auth/tokenStorage.js`). Never log it, store it in
  AsyncStorage, or store patient data on the phone without a reason.
- **Prices come only from the server** (`pricing` on each test). The app may add them up (`src/cart/cartTotals.js`)
  but never applies discounts itself, and bookings send test IDs only.
- **Rules copied from the backend stay identical to it** (`src/booking/bookingRules.js`, `schedule.js`): same
  limits, same messages, Indian time. `npm run check-patient-api` proves they match; run it after changing either side.
- These modules must not import React Native (directly or through the theme), so the real-backend check can
  load them in Node: `api/schemas.js`, `booking/bookingRules.js`, `booking/schedule.js`, `cart/cartTotals.js`,
  `catalog/catalog.js`, `catalog/healthGoals.js`, `reports/reportFile.js`, `validation/auth.js`,
  `maps/mapPages.js`, `maps/mapUrls.js` (use `theme/colors`, never `theme`).
- **Maps are Leaflet pages** (`maps/mapPages.js`). Google's embedded map refuses to load outside a browser
  iframe and rendered blank in Android's engine when tested, so do not switch back to it without
  checking on a device. Values written into a map page's script go through `scriptJson`.
- **Use the theme** (`src/theme`) for colours and fonts. The colours are the website's Tailwind v4 colours.
- Development and tests must never use the production backend or database. Use `npm run test-backend`.

## Rules

- `android/` and `ios/` are generated (Continuous Native Generation). Do not create or edit them by hand;
  configure native behaviour in `app.config.js` and config plugins.
- Expo Go only includes its bundled native modules. A library with other native code needs a development build.
