import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuth } from '../auth/AuthProvider';
import { AdminLabSettingsScreen, AdminPatientsScreen } from '../screens/admin/AdminSectionScreens';
import { AdminBookingDetailsScreen } from '../screens/admin/AdminOrdersScreen';
import { ForgotPasswordScreen } from '../screens/auth/ForgotPasswordScreen';
import { LoginScreen } from '../screens/auth/LoginScreen';
import { RegisterScreen } from '../screens/auth/RegisterScreen';
import { StaffLoginScreen } from '../screens/auth/StaffLoginScreen';
import { BookAppointmentScreen } from '../screens/patient/BookAppointmentScreen';
import { BookingConfirmedScreen } from '../screens/patient/BookingConfirmedScreen';
import { BookingDetailsScreen } from '../screens/patient/BookingDetailsScreen';
import { CartScreen } from '../screens/patient/CartScreen';
import { LabInfoScreen } from '../screens/patient/LabInfoScreen';
import { PinPickerScreen } from '../screens/patient/PinPickerScreen';
import { TestDetailsScreen } from '../screens/patient/TestDetailsScreen';
import { BootScreen } from '../screens/system/BootScreen';
import { navigationTheme } from '../theme';
import { AdminTabs } from './AdminTabs';
import { PatientTabs } from './PatientTabs';
import { stackScreenOptions } from './screenOptions';

const Stack = createNativeStackNavigator();

// Picks the screens for the current user. Admin screens are only registered for an admin, and booking
// screens only for a signed-in patient, so a route to them does not exist otherwise. This is a second
// layer: the backend checks the role and owner on every request, which is what protects the data.
export function RootNavigator() {
  const { status, user, isAdmin } = useAuth();

  if (status === 'restoring' || status === 'restoreFailed') return <BootScreen />;

  return (
    <NavigationContainer theme={navigationTheme}>
      <Stack.Navigator screenOptions={stackScreenOptions}>
        {isAdmin ? (
          <Stack.Group>
            <Stack.Screen name="AdminTabs" component={AdminTabs} options={{ headerShown: false }} />
            <Stack.Screen name="AdminBookingDetails" component={AdminBookingDetailsScreen} options={{ title: 'Booking & reports' }} />
            <Stack.Screen name="AdminLabSettings" component={AdminLabSettingsScreen} options={{ title: 'Lab settings' }} />
            <Stack.Screen name="AdminPatients" component={AdminPatientsScreen} options={{ title: 'Patients' }} />
          </Stack.Group>
        ) : (
          <>
            <Stack.Screen name="MainTabs" component={PatientTabs} options={{ headerShown: false }} />
            <Stack.Screen name="TestDetails" component={TestDetailsScreen} options={{ title: 'Test details' }} />
            <Stack.Screen name="Cart" component={CartScreen} options={{ title: 'Your cart' }} />
            <Stack.Screen name="LabInfo" component={LabInfoScreen} options={{ title: 'Lab address & contact' }} />
            {user ? (
              <Stack.Group>
                <Stack.Screen name="BookAppointment" component={BookAppointmentScreen} options={{ title: 'Book appointment' }} />
                <Stack.Screen name="PinPicker" component={PinPickerScreen} options={{ title: 'Confirm your home on the map' }} />
                <Stack.Screen
                  name="BookingConfirmed"
                  component={BookingConfirmedScreen}
                  options={{ title: 'Booking confirmed', headerBackVisible: false, gestureEnabled: false }}
                />
                <Stack.Screen name="BookingDetails" component={BookingDetailsScreen} options={{ title: 'Booking details' }} />
              </Stack.Group>
            ) : (
              // Sign-in screens exist only while nobody is signed in. Signing in removes them, which
              // returns the user to where they were (for example the cart).
              <Stack.Group>
                <Stack.Screen name="Login" component={LoginScreen} options={{ title: 'Sign in' }} />
                <Stack.Screen name="Register" component={RegisterScreen} options={{ title: 'Create account' }} />
                <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} options={{ title: 'Forgot password' }} />
                <Stack.Screen name="StaffLogin" component={StaffLoginScreen} options={{ title: 'Staff sign in' }} />
              </Stack.Group>
            )}
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
