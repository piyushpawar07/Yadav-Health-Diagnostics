import { Lock } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { getSlotState } from '../../booking/schedule';
import { colors, palette, radius, spacing } from '../../theme';
import { translate, useTranslation } from '../../i18n';
import { AppText } from '../ui/AppText';

const STATUS_TEXT = {
  past: () => translate('booking.slotPassed'),
  frozen: () => translate('booking.slotNotAvailable'),
  full: () => translate('booking.slotFull'),
  available: remaining => translate('booking.placesLeft', { count: remaining }),
};

// The time slots for one day with live availability from the server, as on the website: passed,
// frozen and full slots cannot be chosen, and a slot with two or fewer places left shows in amber.
export function SlotGrid({ date, slots, selectedTime, onSelect }) {
  const { t } = useTranslation();
  return (
    <View style={styles.grid} accessibilityRole="radiogroup">
      {slots.map(slot => {
        const { state, remaining, booked, capacity } = getSlotState(slot, date);
        const available = state === 'available';
        const selected = available && slot.timeSlot === selectedTime;
        const fewLeft = available && remaining <= 2;
        const fill = capacity > 0 ? Math.min(1, booked / capacity) : 1;
        const status = STATUS_TEXT[state](remaining);

        return (
          <Pressable
            key={slot.timeSlot}
            disabled={!available}
            onPress={() => onSelect(slot.timeSlot)}
            accessibilityRole="radio"
            accessibilityState={{ selected, disabled: !available }}
            accessibilityLabel={`${slot.timeSlot}, ${status}`}
            style={[styles.slot, selected && styles.selected, !available && styles.unavailable]}
          >
            <AppText variant="mono" color={selected ? 'accent' : available ? 'text' : 'textMuted'}>
              {slot.timeSlot}
            </AppText>
            <View style={styles.track}>
              <View
                style={[
                  styles.fill,
                  { width: `${fill * 100}%`, backgroundColor: !available ? palette.rose[500] : fewLeft ? palette.amber[400] : colors.primary },
                ]}
              />
            </View>
            <View style={styles.statusRow}>
              {state === 'frozen' ? <Lock color={colors.textMuted} size={12} /> : null}
              <AppText variant="small" color={!available ? 'textMuted' : fewLeft ? 'warningText' : 'accent'}>
                {status}
              </AppText>
            </View>
            <AppText variant="small" color="textMuted">
              {t('booking.slotBooked', { booked, capacity })}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  slot: {
    flexBasis: '48%',
    flexGrow: 1,
    gap: spacing.xs + 2,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.inputBackground,
  },
  selected: { borderColor: colors.primary, backgroundColor: colors.accentSoft },
  unavailable: { opacity: 0.55 },
  track: { height: 4, borderRadius: 2, backgroundColor: colors.surfaceRaised, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 2 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
});
