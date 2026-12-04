import { STATUS_DETAILS } from '../../booking/bookingStatus';
import { Badge } from '../ui/Badge';

// A booking's status, in the website's colours
export function StatusBadge({ status }) {
  const details = STATUS_DETAILS[status] ?? STATUS_DETAILS.pending;
  return <Badge label={details.label} color={details.color} background={details.background} border={details.border} />;
}
