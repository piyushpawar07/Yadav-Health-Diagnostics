import { ArrowRight, Sparkles } from 'lucide-react-native';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { resolveApiUrl } from '../../api/client';
import { colors, radius, spacing } from '../../theme';
import { formatShortDateTime } from '../../utils/format';
import { AppText } from '../ui/AppText';
import { Button } from '../ui/Button';
import { useTranslation } from '../../i18n';

const MAX_POSTER_HEIGHT = 420;

// The running festival offer, like the website's OfferBanner: the admin's poster (if any) and a line
// with the offer's end time. The poster's own shape decides its height.
export function OfferBanner({ offer, onBrowse }) {
  const { t } = useTranslation();
  const [aspectRatio, setAspectRatio] = useState(null);
  const [posterFailed, setPosterFailed] = useState(false);
  const showPoster = Boolean(offer.posterUrl) && !posterFailed;

  return (
    <View style={styles.box} accessibilityLabel={t('tests.offerLabel', { name: offer.name })}>
      {showPoster ? (
        <Pressable onPress={onBrowse} accessibilityRole="imagebutton" accessibilityLabel={t('tests.posterLabel', { name: offer.name })}>
          <Image
            source={{ uri: resolveApiUrl(offer.posterUrl) }}
            onLoad={({ nativeEvent }) => {
              const { width, height } = nativeEvent.source ?? {};
              if (width && height) setAspectRatio(width / height);
            }}
            onError={() => setPosterFailed(true)}
            resizeMode="contain"
            style={[styles.poster, { aspectRatio: aspectRatio ?? 16 / 9, maxHeight: MAX_POSTER_HEIGHT }]}
          />
        </Pressable>
      ) : null}
      <View style={styles.footer}>
        <View style={styles.line}>
          <Sparkles color={colors.warningText} size={18} />
          <AppText variant="body" color="textStrong" style={styles.flex}>
            <AppText variant="bodyStrong" color="warningText">
              {offer.name}
            </AppText>
            {t('tests.offerUntil', { date: formatShortDateTime(offer.endsAt) })}
          </AppText>
        </View>
        <Button title={t('tests.viewOfferPrices')} icon={ArrowRight} variant="secondary" compact onPress={onBrowse} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.warningBorder,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  poster: { width: '100%', backgroundColor: colors.inputBackground },
  footer: { padding: spacing.lg, gap: spacing.md },
  line: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  flex: { flex: 1 },
});
