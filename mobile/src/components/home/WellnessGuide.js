import { Activity, Check, ChevronRight, Heart, Plus, Search, ShieldCheck, Sparkles, Zap } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { HEALTH_GOALS, recommendedTests } from '../../catalog/healthGoals';
import { colors, radius, spacing } from '../../theme';
import { PriceTag } from '../tests/PriceTag';
import { AppText } from '../ui/AppText';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Chip } from '../ui/Chip';

const GOAL_ICONS = { energy: Zap, heart: Heart, diabetes: Activity, immunity: ShieldCheck };

// The website's "Interactive Clinical Wellness Guide". The recommended tests are real catalogue tests
// with their live prices, instead of the website's fixed list (see catalog/healthGoals.js).
export function WellnessGuide({ tests, isInCart, onAdd, onOpenTest, onSearch }) {
  const [goalId, setGoalId] = useState(HEALTH_GOALS[0].id);
  const goal = HEALTH_GOALS.find(item => item.id === goalId);
  const recommended = useMemo(() => recommendedTests(goal, tests), [goal, tests]);

  return (
    <Card>
      <AppText variant="heading">Interactive Clinical Wellness Guide</AppText>
      <AppText variant="small" color="textSecondary">
        Select a core biological focus to discover recommended diagnostics and preventive expert insights
      </AppText>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {HEALTH_GOALS.map(item => (
          <Chip key={item.id} label={item.label} icon={GOAL_ICONS[item.id]} selected={item.id === goalId} onPress={() => setGoalId(item.id)} />
        ))}
      </ScrollView>

      <View style={styles.insight}>
        <View style={styles.insightLabel}>
          <Sparkles color={colors.brandSecondary} size={14} />
          <AppText variant="overline" color="brandSecondary">
            {goal.insightLabel}
          </AppText>
        </View>
        <AppText variant="subheading">{goal.title}</AppText>
        <AppText variant="small" color="textSecondary">
          {goal.text}
        </AppText>
        {goal.points.map(point => (
          <View key={point} style={styles.point}>
            <View style={styles.bullet} />
            <AppText variant="small" color="textStrong" style={styles.flex}>
              {point}
            </AppText>
          </View>
        ))}
      </View>

      <AppText variant="overline" color="textMuted">
        Recommended from our catalogue
      </AppText>
      {recommended.length > 0 ? (
        recommended.map(test => {
          const added = isInCart(test.id);
          return (
            <View key={test.id} style={styles.testRow}>
              <Pressable onPress={() => onOpenTest(test)} style={styles.flex} accessibilityRole="button" accessibilityLabel={`${test.testName}. Open details`}>
                <AppText variant="bodyStrong" numberOfLines={2}>
                  {test.testName}
                </AppText>
                <PriceTag pricing={test.pricing} size="sm" />
              </Pressable>
              <Pressable
                onPress={() => onAdd(test)}
                disabled={added}
                accessibilityRole="button"
                accessibilityLabel={added ? `${test.testName} is in your cart` : `Add ${test.testName} to cart`}
                accessibilityState={{ disabled: added }}
                hitSlop={8}
                style={[styles.addButton, added && styles.added]}
              >
                {added ? <Check color={colors.accent} size={18} /> : <Plus color={colors.onPrimary} size={18} />}
              </Pressable>
            </View>
          );
        })
      ) : (
        <AppText variant="small" color="textMuted">
          No matching tests in the catalogue right now. Try a search below.
        </AppText>
      )}

      <View style={styles.searches}>
        {goal.searches.map(search => (
          <Button key={search.query} title={search.label} icon={Search} variant="secondary" compact onPress={() => onSearch(search.query)} />
        ))}
        <Button title="Browse full test index & pricing" icon={ChevronRight} variant="ghost" compact onPress={() => onSearch('')} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  chips: { gap: spacing.sm, paddingVertical: spacing.xs },
  insight: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.inputBackground,
  },
  insightLabel: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  point: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  bullet: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.accent },
  flex: { flex: 1, gap: spacing.xxs },
  testRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  addButton: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  added: { backgroundColor: colors.accentSoft, borderWidth: 1, borderColor: colors.accentBorder },
  searches: { gap: spacing.sm, marginTop: spacing.xs },
});
