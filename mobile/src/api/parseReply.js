import { z } from 'zod';
import { logger } from '../utils/logger';
import { ApiError, ERROR_MESSAGES } from './errors';

// Checks a reply against its schema (src/api/schemas.js). A reply of the wrong shape becomes a clear
// error for the user instead of a crash. Logs which fields were wrong, never their values.
export function parseReply(schema, data, label) {
  const result = schema.safeParse(data);
  if (result.success) return result.data;
  logger.warn(`Unexpected reply from ${label}`, z.flattenError(result.error).fieldErrors);
  throw new ApiError({ kind: 'invalid_response', message: ERROR_MESSAGES.invalidResponse });
}
