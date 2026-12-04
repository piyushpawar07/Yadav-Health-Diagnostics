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
import { OrderSummary } from '../../components/booking/OrderSummary';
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

const CONNECTION_LOST =
  'The connection was lost before the lab confirmed your booking, so it may have been saved. Please check My Bookings before trying again.';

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
// confirmed map pin, then the booking. Only test IDs are sent; the server sets every price.
export function BookAppointmentScreen({ navigation }) {
  const isFocused = useIsFocused();
  const queryClient = useQueryClient();
  const draft = useBookingDraft();
  const labInfo = useLabInfo();
  const { cart, catalog, available, unavailableIds, totals, activeOffer } = useCartDetails();
  const slots = useSlots(draft.date, { subscribed: isFocused });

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
      setSubmitError(result.errors[first] ?? 'Please check the details above.');
      return;
    }

    setErrors({});
    submittingRef.current = true;
    setSubmitting(true);
    const totalShown = totals.total;
    try {
      const booking = await createBookingRequest(result.payload);
      cart.clear();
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
      setSubmitError(connectionLost ? CONNECTION_LOST : error.message);
      if (connectionLost) queryClient.invalidateQueries({ queryKey: queryKeys.myBookings });
      // The slot may have filled up, or a price or offer changed, while the patient was booking
      if (draft.date) queryClient.invalidateQueries({ queryKey: queryKeys.slots(draft.date) });
      catalog.refetch();
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  if (cart.count === 0) {
    return (
      <Screen>
        <ErrorState
          title="Your cart is empty"
          message="Add tests to your cart before booking an appointment."
          secondaryAction={{ title: 'Browse tests', icon: FlaskConical, onPress: () => navigation.navigate('MainTabs', { screen: 'Tests' }) }}
        />
      </Screen>
    );
  }
  if (catalog.isPending) return <Screen><LoadingState message="Loading prices…" /></Screen>;

  const lab = labInfo.data;
  const isHome = draft.visitType === 'home_visit';

  return (
    <Screen scroll keyboard>
      <Section title="1. Appointment date *" error={errors.date}>
        <DateRail
          selectedDate={draft.date}
          onSelect={date => {
            draft.setDate(date);
            clearError('date');
            clearError('time');
          }}
        />
      </Section>

      <Section title="2. Collection time *" error={errors.time}>
        {!draft.date ? (
          <AppText variant="small" color="textSecondary">
            Please select a date above to see the free time slots.
          </AppText>
        ) : slots.isPending ? (
          <LoadingState message="Checking free slots…" fill={false} />
        ) : slots.isError && !slots.data ? (
          <ErrorState title="Slots unavailable" error={slots.error} onRetry={slots.refetch} fill={false} />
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

      <Section title="3. Visit type *">
        <VisitTypeOption
          icon={House}
          title="Home sample collection"
          description="Pathologist collects the blood sample directly from your given address."
          selected={isHome}
          onPress={() => draft.setVisitType('home_visit')}
        />
        <VisitTypeOption
          icon={Building2}
          title="Walk-in lab visit"
          description="Come directly to our registered primary Yadav lab branch for the draw."
          selected={!isHome}
          onPress={() => draft.setVisitType('lab_visit')}
        />
      </Section>

      {isHome ? (
        <Section title="4. Home visit details *">
          <TextField label="Mobile number *" {...detailField('contactPhone')} placeholder="10-digit mobile number" keyboardType="phone-pad" autoComplete="tel" />
          <TextField
            label="Full address *"
            {...detailField('visitAddress')}
            placeholder="House no, street, area, city"
            maxLength={FIELD_LIMITS.address}
            autoComplete="street-address"
            multiline
          />
          <TextField label="Village / area name *" {...detailField('visitArea')} maxLength={FIELD_LIMITS.area} autoCapitalize="words" />
          <TextField
            label="PIN code *"
            {...detailField('visitPincode')}
            placeholder="6-digit PIN code"
            keyboardType="number-pad"
            maxLength={FIELD_LIMITS.pincode}
            autoComplete="postal-code"
          />
          <TextField label="Nearby landmark (optional)" {...detailField('visitLandmark')} maxLength={FIELD_LIMITS.landmark} />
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
        <Section title="4. Visit the lab">
          <AppText variant="bodyStrong" color="accent">
            {lab.labName}
          </AppText>
          <AppText variant="body" color="textStrong">
            {lab.address}
          </AppText>
          <AppText variant="small" color="textSecondary">
            {lab.openingHours}
          </AppText>
          <Button title="Directions" icon={Navigation} variant="secondary" compact onPress={() => openExternal(labDirectionsUrl(lab))} />
        </Section>
      ) : null}

      <Card>
        <AppText variant="subheading">Your tests</AppText>
        {available.map(test => (
          <AppText key={test.id} variant="small" color="textStrong">
            • {test.testName}
          </AppText>
        ))}
        <OrderSummary totals={totals} offerName={activeOffer?.name} />
      </Card>

      {unavailableIds.length > 0 ? <InlineAlert tone="warning" message={BOOKING_MESSAGES.unavailableTests} /> : null}
      {submitError ? <InlineAlert tone="error" message={submitError} /> : null}

      <Button title={submitting ? 'Booking…' : 'Book appointment'} icon={CalendarCheck} loading={submitting} onPress={submit} />
    </Screen>
  );
}
