import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { CalendarDays } from 'lucide-react-native';
import { Pressable, ScrollView, StyleSheet } from 'react-native';
import { describeDate, fromDateString, nowInIndia, toDateString, upcomingDays } from '../../booking/schedule';
import { colors, MIN_TOUCH_SIZE, radius, spacing } from '../../theme';
import { AppText } from '../ui/AppText';
import { useTranslation } from '../../i18n';

function DayCard({ date, selected, isToday, onPress }) {
  const { t } = useTranslation();
  const { weekday, day, month } = describeDate(date);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={`${weekday} ${day} ${month}${isToday ? t('booking.todayLabel') : ''}`}
      style={[styles.card, selected && styles.selected]}
    >
      <AppText variant="overline" color={selected ? 'accent' : 'textSecondary'}>
        {weekday}
      </AppText>
      <AppText variant="title" color={selected ? 'accent' : 'text'}>
        {day}
      </AppText>
      <AppText variant="small" color={selected ? 'accent' : 'textSecondary'}>
        {month}
      </AppText>
      {isToday ? (
        <AppText variant="overline" color="accent">
          {t('common.today')}
        </AppText>
      ) : null}
    </Pressable>
  );
}

// The website's day-by-day calendar (today and the next six days, in Indian time), plus any later date
// from the phone's calendar, like the website's "Or choose custom date"
export function DateRail({ selectedDate, onSelect }) {
  const { t } = useTranslation();
  const days = upcomingDays(7);
  const customDate = selectedDate && !days.some(day => day.date === selectedDate) ? selectedDate : null;

  const openCalendar = () => {
    const today = nowInIndia().date;
    DateTimePickerAndroid.open({
      value: fromDateString(selectedDate ?? today),
      mode: 'date',
      minimumDate: fromDateString(today),
      onValueChange: (_event, date) => onSelect(toDateString(date)),
    });
  };

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row} accessibilityRole="radiogroup">
      {days.map(day => (
        <DayCard key={day.date} date={day.date} isToday={day.isToday} selected={day.date === selectedDate} onPress={() => onSelect(day.date)} />
      ))}
      {customDate ? <DayCard date={customDate} selected onPress={openCalendar} /> : null}
      <Pressable onPress={openCalendar} accessibilityRole="button" accessibilityLabel={t('booking.chooseDate')} style={[styles.card, styles.other]}>
        <CalendarDays color={colors.accent} size={22} />
        <AppText variant="label" color="accent" align="center">
          {t('booking.otherDate')}
        </AppText>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { gap: spacing.sm, paddingVertical: spacing.xxs },
  card: {
    width: 68,
    minHeight: MIN_TOUCH_SIZE + 40,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xxs,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.inputBackground,
  },
  selected: { borderColor: colors.primary, backgroundColor: colors.accentSoft },
  other: { borderStyle: 'dashed', borderColor: colors.accentBorder },
});
