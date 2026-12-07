import { useIsFocused } from '@react-navigation/native';
import { useQueryClient } from '@tanstack/react-query';
import { Building2, CalendarCheck, FlaskConical, House, Navigation } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { createBookingRequest, useSlots } from '../../api/bookings';
import { useLabInfo } from '../../api/lab';
import { queryKeys } from '../../api/queryKeys';
import { BOOKING_MESSAGES, ERROR_ORDER, FIELD_LIMITS, prepareBooking } from '../../booking/bookingRules';
import { useBookingDraft } from '../../booking/BookingDraftProvider';
import { useCartDetails } from '../../cart/useCartDetails';
import { DateRail } from '../../components/booking/DateRail';
import { LocationPanel } from '../../components/booking/LocationPanel';
import { OrderSummary, PackageSummary } from '../../components/booking/OrderSummary';
import { SlotGrid } from '../../components/booking/SlotGrid';
import { VisitTypeOption } from '../../components/booking/VisitTypeOption';
import { ErrorState } from '../../components/feedback/ErrorState';
import { LoadingState } from '../../components/feedback/LoadingState';
import { AppText } from '../../components/ui/AppText';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { InlineAlert } from '../../components/ui/InlineAlert';
import { Screen } from '../../components/ui/Screen';
import { TextField } from '../../components/ui/TextField';
import { getCurrentLocation } from '../../location/currentLocation';
import { labDirectionsUrl } from '../../maps/mapUrls';
import { openExternal } from '../../utils/openExternal';
import { formatRupees } from '../../utils/format';
import { translate, useTranslation } from '../../i18n';


function Section({ title, children, error }) {
  return (
    <Card>
      <AppText variant="subheading">{title}</AppText>
      {children}
      {error ? (
        <AppText variant="small" color="dangerText" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : null}
    </Card>
  );
}

// The website's booking form: date, live time slots, home or lab visit, home-visit details with a
// confirmed map pin, then the booking. Only IDs are sent; the server sets every price.
// Opened with route.params.packageId it books that health package on its own; the cart is left as it is.
export function BookAppointmentScreen({ navigation, route }) {
  const { t } = useTranslation();
  const isFocused = useIsFocused();
  const queryClient = useQueryClient();
  const draft = useBookingDraft();
  const labInfo = useLabInfo();
  const { cart, catalog, available, unavailableIds, totals, activeOffer } = useCartDetails();
  const slots = useSlots(draft.date, { subscribed: isFocused });
  const packageId = route?.params?.packageId ?? null;
  const pkg = packageId ? catalog.data?.packages?.find(item => item.id === packageId) ?? null : null;

  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState(null);

  const clearError = field => setErrors(current => (current[field] ? { ...current, [field]: undefined } : current));

  const detailField = field => ({
    value: draft.details[field],
    error: errors[field],
    onChangeText: value => {
      draft.setDetail(field, value);
      clearError(field);
    },
  });

  const captureLocation = async () => {
    setLocating(true);
    setLocationError(null);
    try {
      const position = await getCurrentLocation();
      draft.setLocation({ ...position, pinConfirmed: false });
      clearError('visitLocation');
      navigation.navigate('PinPicker');
    } catch (error) {
      setLocationError({ message: error.message, kind: error.kind });
    } finally {
      setLocating(false);
    }
  };

  const submit = async () => {
    // A second tap while the first booking is on its way is ignored
    if (submittingRef.current) return;
    setSubmitError(null);
    const result = prepareBooking({
      packageId: pkg?.id,
      testIds: available.map(test => test.id),
      unavailableCount: unavailableIds.length,
      date: draft.date,
      time: draft.time,
      visitType: draft.visitType,
      details: draft.details,
      location: draft.location,
    });
    if (!result.ok) {
      setErrors(result.errors);
      const first = ERROR_ORDER.find(field => result.errors[field]);
      setSubmitError(result.errors[first] ?? t('booking.checkDetails'));
      return;
    }

    setErrors({});
    submittingRef.current = true;
    setSubmitting(true);
    const totalShown = pkg ? pkg.packagePrice : totals.total;
    try {
      const booking = await createBookingRequest(result.payload);
      if (!pkg) cart.clear(); // A package booking leaves the cart as it was
      draft.markBooked();
      queryClient.invalidateQueries({ queryKey: queryKeys.myBookings });
      queryClient.invalidateQueries({ queryKey: queryKeys.catalog });
      queryClient.invalidateQueries({ queryKey: ['slots'] });
      // My Bookings sits under the confirmation, so Android back lands there
      navigation.reset({
        index: 1,
        routes: [
          { name: 'MainTabs', params: { screen: 'Bookings' } },
          { name: 'BookingConfirmed', params: { booking, priceChanged: booking.totalAmount !== totalShown } },
        ],
      });
    } catch (error) {
      const connectionLost = error.kind === 'network' || error.kind === 'timeout';
      setSubmitError(connectionLost ? translate('booking.maybeSaved') : error.message);
      if (connectionLost) queryClient.invalidateQueries({ queryKey: queryKeys.myBookings });
      // The slot may have filled up, or a price or offer changed, while the patient was booking
      if (draft.date) queryClient.invalidateQueries({ queryKey: queryKeys.slots(draft.date) });
      catalog.refetch();
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  if (!packageId && cart.count === 0) {
    return (
      <Screen>
        <ErrorState
          title={t('booking.cartEmptyTitle')}
          message={t('booking.cartEmptyText')}
          secondaryAction={{ title: t('common.browseTests'), icon: FlaskConical, onPress: () => navigation.navigate('MainTabs', { screen: t('common.tests') }) }}
        />
      </Screen>
    );
  }
  if (catalog.isPending) return <Screen><LoadingState message={t('common.loadingPrices')} /></Screen>;
  // The package ended or was changed while the patient was here (the catalogue lists running packages only)
  if (packageId && !pkg) {
    return (
      <Screen>
        <ErrorState
          title={t('packages.unavailableTitle')}
          message={t('errors.PACKAGE_UNAVAILABLE')}
          secondaryAction={{ title: t('common.browseTests'), icon: FlaskConical, onPress: () => navigation.navigate('MainTabs', { screen: t('common.tests') }) }}
        />
      </Screen>
    );
  }

  const lab = labInfo.data;
  const isHome = draft.visitType === 'home_visit';

  return (
    <Screen scroll keyboard>
      <Section title={t('booking.step1')} error={errors.date}>
        <DateRail
          selectedDate={draft.date}
          onSelect={date => {
            draft.setDate(date);
            clearError('date');
            clearError('time');
          }}
        />
      </Section>

      <Section title={t('booking.step2')} error={errors.time}>
        {!draft.date ? (
          <AppText variant="small" color="textSecondary">
            {t('booking.pickDateFirst')}
          </AppText>
        ) : slots.isPending ? (
          <LoadingState message={t('booking.checkingSlots')} fill={false} />
        ) : slots.isError && !slots.data ? (
          <ErrorState title={t('booking.slotsUnavailable')} error={slots.error} onRetry={slots.refetch} fill={false} />
        ) : (
          <SlotGrid
            date={draft.date}
            slots={slots.data}
            selectedTime={draft.time}
            onSelect={time => {
              draft.setTime(time);
              clearError('time');
            }}
          />
        )}
      </Section>

      <Section title={t('booking.step3')}>
        <VisitTypeOption
          icon={House}
          title={t('visitType.home_visit')}
          description={t('booking.homeText')}
          selected={isHome}
          onPress={() => draft.setVisitType('home_visit')}
        />
        <VisitTypeOption
          icon={Building2}
          title={t('visitType.lab_visit')}
          description={t('booking.labText')}
          selected={!isHome}
          onPress={() => draft.setVisitType('lab_visit')}
        />
      </Section>

      {isHome ? (
        <Section title={t('booking.step4Home')}>
          <TextField label={t('booking.mobileStar')} {...detailField('contactPhone')} placeholder={t('common.mobilePlaceholder')} keyboardType="phone-pad" autoComplete="tel" />
          <TextField
            label={t('booking.fullAddress')}
            {...detailField('visitAddress')}
            placeholder={t('booking.addressPlaceholder')}
            maxLength={FIELD_LIMITS.address}
            autoComplete="street-address"
            multiline
          />
          <TextField label={t('booking.area')} {...detailField('visitArea')} maxLength={FIELD_LIMITS.area} autoCapitalize="words" />
          <TextField
            label={t('booking.pincode')}
            {...detailField('visitPincode')}
            placeholder={t('booking.pincodePlaceholder')}
            keyboardType="number-pad"
            maxLength={FIELD_LIMITS.pincode}
            autoComplete="postal-code"
          />
          <TextField label={t('booking.landmark')} {...detailField('visitLandmark')} maxLength={FIELD_LIMITS.landmark} />
          <LocationPanel
            location={draft.location}
            capturing={locating}
            error={locationError?.message}
            errorKind={locationError?.kind}
            labPhone={lab?.phone}
            onCapture={captureLocation}
            onAdjustPin={() => navigation.navigate('PinPicker')}
            fieldError={errors.visitLocation}
          />
        </Section>
      ) : lab ? (
        <Section title={t('booking.step4Lab')}>
          <AppText variant="bodyStrong" color="accent">
            {lab.labName}
          </AppText>
          <AppText variant="body" color="textStrong">
            {lab.address}
          </AppText>
          <AppText variant="small" color="textSecondary">
            {lab.openingHours}
          </AppText>
          <Button title={t('common.directions')} icon={Navigation} variant="secondary" compact onPress={() => openExternal(labDirectionsUrl(lab))} />
        </Section>
      ) : null}

      {pkg ? (
        <Card>
          <AppText variant="subheading">{pkg.name}</AppText>
          {pkg.tests.map(test => (
            <AppText key={test.id} variant="small" color="textStrong">
              • {test.testName}
            </AppText>
          ))}
          <PackageSummary pkg={pkg} />
          <AppText variant="small" color="textMuted">
            {t('packages.priceFinal')}{cart.count > 0 ? ` ${t('packages.cartKept', { count: cart.count })}` : ''}
          </AppText>
        </Card>
      ) : (
        <Card>
          <AppText variant="subheading">{t('booking.yourTests')}</AppText>
          {available.map(test => (
            <AppText key={test.id} variant="small" color="textStrong">
              • {test.testName}
            </AppText>
          ))}
          <OrderSummary totals={totals} offerName={activeOffer?.name} />
        </Card>
      )}

      {!pkg && unavailableIds.length > 0 ? <InlineAlert tone="warning" message={BOOKING_MESSAGES.unavailableTests} /> : null}
      {submitError ? <InlineAlert tone="error" message={submitError} /> : null}

      <Button
        title={submitting ? 'Booking…' : pkg ? t('packages.bookNow', { price: formatRupees(pkg.packagePrice) }) : t('booking.bookAppointment')}
        icon={CalendarCheck}
        loading={submitting}
        onPress={submit}
      />
    </Screen>
  );
}
