// What each colour is for. The website has a dark theme only, so the app does too.
import { palette, withAlpha } from './palette';

export const colors = {
  // Page background, from frontend/src/index.css
  background: '#020617',
  surface: palette.slate[900],
  surfaceRaised: palette.slate[800],
  inputBackground: palette.slate[950],
  border: palette.slate[800],
  borderSubtle: palette.slate[900],

  text: palette.slate[100],
  textStrong: palette.slate[200],
  // The website often uses slate-500 for small text, but it is too faint for small text on a phone
  // (below WCAG AA contrast), so secondary text uses slate-400.
  textSecondary: palette.slate[400],
  textMuted: palette.slate[500],
  placeholder: palette.slate[600],

  primary: palette.emerald[500],
  onPrimary: palette.slate[950],
  accent: palette.emerald[400],
  accentSoft: withAlpha(palette.emerald[500], 0.1),
  accentBorder: withAlpha(palette.emerald[500], 0.25),
  brandSecondary: palette.indigo[400],

  danger: palette.rose[500],
  dangerText: palette.rose[400],
  dangerSoft: withAlpha(palette.rose[500], 0.1),
  dangerBorder: withAlpha(palette.rose[500], 0.3),
  warningText: palette.amber[400],
  warningSoft: withAlpha(palette.amber[500], 0.1),
  warningBorder: withAlpha(palette.amber[500], 0.3),
  infoText: palette.sky[400],
  infoSoft: withAlpha(palette.sky[400], 0.1),
  infoBorder: withAlpha(palette.sky[400], 0.3),

  ripple: withAlpha(palette.slate[100], 0.12),
  overlay: withAlpha(palette.slate[950], 0.85),
};

// Website gradients: the logo tile and the "Yadav Diagnostics" header title
export const gradients = {
  logoTile: [palette.emerald[500], palette.indigo[600]],
  wordmark: [palette.slate[100], palette.emerald[100], palette.indigo[400]],
};
