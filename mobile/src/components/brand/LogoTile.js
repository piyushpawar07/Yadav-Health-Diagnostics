import { LinearGradient } from 'expo-linear-gradient';
import { Activity } from 'lucide-react-native';
import { StyleSheet } from 'react-native';
import { colors, gradients } from '../../theme';

// The website logo (frontend/src/components/LabLogo.tsx): an emerald-to-indigo tile with the pulse icon
export function LogoTile({ size = 40 }) {
  return (
    <LinearGradient
      colors={gradients.logoTile}
      start={{ x: 0, y: 0.5 }}
      end={{ x: 1, y: 0.5 }}
      style={[styles.tile, { width: size, height: size, borderRadius: size * 0.35 }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Activity color={colors.onPrimary} size={size * 0.53} strokeWidth={3} />
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  tile: { alignItems: 'center', justifyContent: 'center' },
});
