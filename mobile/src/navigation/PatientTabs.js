import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { CalendarDays, CircleUser, FileText, FlaskConical, House } from 'lucide-react-native';
import { BrandHeaderTitle } from '../components/brand/BrandHeaderTitle';
import { CartButton } from '../components/cart/CartButton';
import { AccountScreen } from '../screens/patient/AccountScreen';
import { BookingsScreen } from '../screens/patient/BookingsScreen';
import { HomeScreen } from '../screens/patient/HomeScreen';
import { ReportsScreen } from '../screens/patient/ReportsScreen';
import { TestsScreen } from '../screens/patient/TestsScreen';
import { languageScreenOptions, TAB_BACK_BEHAVIOR, tabIcon, tabScreenOptions } from './screenOptions';
import { useTranslation } from '../i18n';

const Tab = createBottomTabNavigator();

// The website's top menu (Home, Search Blood Tests, My Bookings, My Bio-Reports) as Android bottom tabs,
// with the cart in the header. Visitors see the same tabs; Bookings and Reports ask them to sign in.
const headerTitle = () => <BrandHeaderTitle staffGate />;
const headerRight = () => <CartButton />;

export function PatientTabs() {
  const { t, i18n } = useTranslation();
  return (
    <Tab.Navigator backBehavior={TAB_BACK_BEHAVIOR} screenOptions={{ ...tabScreenOptions, ...languageScreenOptions(i18n.language, { tabs: true }), headerTitle, headerRight }}>
      <Tab.Screen name="Home" component={HomeScreen} options={{ title: t('nav.home'), tabBarIcon: tabIcon(House) }} />
      <Tab.Screen name="Tests" component={TestsScreen} options={{ title: t('nav.tests'), tabBarIcon: tabIcon(FlaskConical) }} />
      <Tab.Screen name="Bookings" component={BookingsScreen} options={{ title: t('nav.bookings'), tabBarIcon: tabIcon(CalendarDays) }} />
      <Tab.Screen name="Reports" component={ReportsScreen} options={{ title: t('nav.reports'), tabBarIcon: tabIcon(FileText) }} />
      <Tab.Screen name="Account" component={AccountScreen} options={{ title: t('nav.account'), tabBarIcon: tabIcon(CircleUser) }} />
    </Tab.Navigator>
  );
}
