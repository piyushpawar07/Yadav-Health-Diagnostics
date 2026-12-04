import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { CalendarDays, CircleUser, FileText, FlaskConical, House } from 'lucide-react-native';
import { BrandHeaderTitle } from '../components/brand/BrandHeaderTitle';
import { CartButton } from '../components/cart/CartButton';
import { AccountScreen } from '../screens/patient/AccountScreen';
import { BookingsScreen } from '../screens/patient/BookingsScreen';
import { HomeScreen } from '../screens/patient/HomeScreen';
import { ReportsScreen } from '../screens/patient/ReportsScreen';
import { TestsScreen } from '../screens/patient/TestsScreen';
import { TAB_BACK_BEHAVIOR, tabIcon, tabScreenOptions } from './screenOptions';

const Tab = createBottomTabNavigator();

// The website's top menu (Home, Search Blood Tests, My Bookings, My Bio-Reports) as Android bottom tabs,
// with the cart in the header. Visitors see the same tabs; Bookings and Reports ask them to sign in.
const headerTitle = () => <BrandHeaderTitle staffGate />;
const headerRight = () => <CartButton />;

export function PatientTabs() {
  return (
    <Tab.Navigator backBehavior={TAB_BACK_BEHAVIOR} screenOptions={{ ...tabScreenOptions, headerTitle, headerRight }}>
      <Tab.Screen name="Home" component={HomeScreen} options={{ tabBarIcon: tabIcon(House) }} />
      <Tab.Screen name="Tests" component={TestsScreen} options={{ tabBarIcon: tabIcon(FlaskConical) }} />
      <Tab.Screen name="Bookings" component={BookingsScreen} options={{ tabBarIcon: tabIcon(CalendarDays) }} />
      <Tab.Screen name="Reports" component={ReportsScreen} options={{ tabBarIcon: tabIcon(FileText) }} />
      <Tab.Screen name="Account" component={AccountScreen} options={{ tabBarIcon: tabIcon(CircleUser) }} />
    </Tab.Navigator>
  );
}
