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
import { languageScreenOptions, TAB_BACK_BEHAVIOR, tabIcon, tabScreenOptions } from './screenOptions';
import { useTranslation } from '../i18n';

const Tab = createBottomTabNavigator();

const headerTitle = () => <BrandHeaderTitle />;

// The website's admin dashboard tabs. Lab settings and Patients sit under "More" because a phone
// tab bar fits five items comfortably.
export function AdminTabs() {
  const { t, i18n } = useTranslation();
  return (
    <Tab.Navigator backBehavior={TAB_BACK_BEHAVIOR} screenOptions={{ ...tabScreenOptions, ...languageScreenOptions(i18n.language, { tabs: true }), headerTitle }}>
      <Tab.Screen name="AdminOrders" component={AdminOrdersScreen} options={{ title: t('admin.tabs.orders'), tabBarIcon: tabIcon(ClipboardList) }} />
      <Tab.Screen name="AdminTests" component={AdminTestsScreen} options={{ title: t('common.tests'), tabBarIcon: tabIcon(FlaskConical) }} />
      <Tab.Screen name="AdminOffers" component={AdminOffersScreen} options={{ title: t('admin.tabs.offers'), tabBarIcon: tabIcon(BadgePercent) }} />
      <Tab.Screen name="AdminAnalytics" component={AdminAnalyticsScreen} options={{ title: t('admin.tabs.analytics'), tabBarIcon: tabIcon(ChartColumn) }} />
      <Tab.Screen name="AdminMore" component={AdminMoreScreen} options={{ title: t('admin.tabs.more'), tabBarIcon: tabIcon(Ellipsis) }} />
    </Tab.Navigator>
  );
}
