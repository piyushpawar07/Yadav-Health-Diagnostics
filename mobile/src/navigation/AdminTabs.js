import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { BadgePercent, ChartColumn, ClipboardList, Ellipsis, FlaskConical } from 'lucide-react-native';
import { BrandHeaderTitle } from '../components/brand/BrandHeaderTitle';
import { AdminMoreScreen } from '../screens/admin/AdminMoreScreen';
import {
  AdminAnalyticsScreen,
  AdminOffersScreen,
  AdminOrdersScreen,
  AdminTestsScreen,
} from '../screens/admin/AdminSectionScreens';
import { TAB_BACK_BEHAVIOR, tabIcon, tabScreenOptions } from './screenOptions';

const Tab = createBottomTabNavigator();

const headerTitle = () => <BrandHeaderTitle />;

// The website's admin dashboard tabs. Lab settings and Patients sit under "More" because a phone
// tab bar fits five items comfortably.
export function AdminTabs() {
  return (
    <Tab.Navigator backBehavior={TAB_BACK_BEHAVIOR} screenOptions={{ ...tabScreenOptions, headerTitle }}>
      <Tab.Screen name="AdminOrders" component={AdminOrdersScreen} options={{ title: 'Orders', tabBarIcon: tabIcon(ClipboardList) }} />
      <Tab.Screen name="AdminTests" component={AdminTestsScreen} options={{ title: 'Tests', tabBarIcon: tabIcon(FlaskConical) }} />
      <Tab.Screen name="AdminOffers" component={AdminOffersScreen} options={{ title: 'Offers', tabBarIcon: tabIcon(BadgePercent) }} />
      <Tab.Screen name="AdminAnalytics" component={AdminAnalyticsScreen} options={{ title: 'Analytics', tabBarIcon: tabIcon(ChartColumn) }} />
      <Tab.Screen name="AdminMore" component={AdminMoreScreen} options={{ title: 'More', tabBarIcon: tabIcon(Ellipsis) }} />
    </Tab.Navigator>
  );
}
