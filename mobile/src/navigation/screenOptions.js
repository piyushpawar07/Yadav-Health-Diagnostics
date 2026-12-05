// Shared look for headers and the tab bar, taken from the website's header (slate-950 with a slate-900 line)
import { colors, fontFamily } from '../theme';

export const stackScreenOptions = {
  headerStyle: { backgroundColor: colors.background },
  headerTintColor: colors.text,
  headerTitleStyle: { fontFamily: fontFamily.bold, fontSize: 18 },
  headerShadowVisible: false,
  contentStyle: { backgroundColor: colors.background },
  animation: 'slide_from_right',
};

export const tabScreenOptions = {
  headerStyle: { backgroundColor: colors.background, borderBottomWidth: 1, borderBottomColor: colors.borderSubtle },
  headerShadowVisible: false,
  headerTitleAlign: 'left',
  tabBarActiveTintColor: colors.accent,
  tabBarInactiveTintColor: colors.textMuted,
  tabBarStyle: { backgroundColor: colors.background, borderTopColor: colors.borderSubtle },
  tabBarLabelStyle: { fontFamily: fontFamily.semibold, fontSize: 11 },
  sceneStyle: { backgroundColor: colors.background },
};

// Set on each tab navigator: Android back from any tab returns to the first tab, then leaves the app
export const TAB_BACK_BEHAVIOR = 'firstRoute';

// Draws a lucide icon in a tab bar, a little bolder on the selected tab
export function tabIcon(Icon) {
  return function TabIcon({ color, size, focused }) {
    return <Icon color={color} size={size} strokeWidth={focused ? 2.4 : 2} />;
  };
}
