import { ArrowRight, Package } from 'lucide-react-native';
import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { resolveApiUrl } from '../../api/client';
import { colors, radius, spacing } from '../../theme';
import { formatRupees } from '../../utils/format';
import { useTranslation } from '../../i18n';
import { AppText } from '../ui/AppText';

const POSTER_HEIGHT = 170;

// Home: every running package in one horizontally scrolling row below the festival banner, like the website.
// A package without a poster gets a text card of the same size, so every running package can be found here.
export function PackagePosterRow({ packages, onOpen }) {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  if (!packages?.length) return null;
  const single = packages.length === 1;
  // One package fills the row; with more, each takes most of the screen so the next one peeks in
  const cardWidth = single ? width - spacing.lg * 2 : Math.min(420, Math.round(width * 0.82));

  return (
    <View style={styles.section} accessibilityLabel={t('packages.rowTitle')}>
      <View style={styles.titleRow}>
        <Package color={colors.warningText} size={20} />
        <AppText variant="heading">{t('packages.rowTitle')}</AppText>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={single ? undefined : cardWidth + spacing.md} decelerationRate="fast" contentContainerStyle={styles.row}>
        {packages.map(pkg => (
          <PosterCard key={pkg.id} pkg={pkg} width={cardWidth} onOpen={onOpen} />
        ))}
      </ScrollView>
    </View>
  );
}

function PosterCard({ pkg, width, onOpen }) {
  const { t } = useTranslation();
  const [posterFailed, setPosterFailed] = useState(false);
  const showPoster = Boolean(pkg.posterUrl) && !posterFailed;

  return (
    <Pressable
      onPress={() => onOpen(pkg.id)}
      accessibilityRole="button"
      accessibilityLabel={t('packages.openAria', { name: pkg.name, price: formatRupees(pkg.packagePrice) })}
      android_ripple={{ color: colors.ripple }}
      style={[styles.card, { width }]}
    >
      {showPoster ? (
        <Image
          source={{ uri: resolveApiUrl(pkg.posterUrl) }}
          onError={() => setPosterFailed(true)}
          resizeMode="contain"
          accessibilityIgnoresInvertColors
          style={styles.poster}
        />
      ) : (
        <View style={[styles.poster, styles.textPoster]}>
          <Package color={colors.warningText} size={28} />
          <AppText variant="title" numberOfLines={2}>
            {pkg.name}
          </AppText>
          <AppText variant="small" color="textSecondary">
            {t('packages.includes', { count: pkg.tests.length })}
          </AppText>
        </View>
      )}
      <View style={styles.footer}>
        <View style={styles.flex}>
          <AppText variant="bodyStrong" numberOfLines={1}>
            {pkg.name}
          </AppText>
          <AppText variant="small" color="accent" numberOfLines={1}>
            {formatRupees(pkg.packagePrice)}
            {pkg.savings > 0 ? (
              <AppText variant="small" color="warningText">
                {' · '}
                {t('packages.save', { amount: formatRupees(pkg.savings) })}
              </AppText>
            ) : null}
          </AppText>
        </View>
        <ArrowRight color={colors.warningText} size={18} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  row: { gap: spacing.md },
  card: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.warningBorder,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  poster: { width: '100%', height: POSTER_HEIGHT, backgroundColor: colors.inputBackground },
  textPoster: { justifyContent: 'center', padding: spacing.lg, gap: spacing.xs, backgroundColor: colors.accentSoft },
  footer: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  flex: { flex: 1 },
});
