// Opens links in other apps: phone calls, email, and Google Maps (Android hands Google Maps links to the
// Google Maps app when it is installed). A clear message replaces a silent failure.
import { Alert, Linking } from 'react-native';
import { translate } from '../i18n';
import { logger } from './logger';

export async function openExternal(url, failureMessage = translate('feedback.linkFailed')) {
  try {
    await Linking.openURL(url);
  } catch (error) {
    logger.warn('A link could not be opened', { url: String(url).split('?')[0], error });
    Alert.alert(translate('feedback.couldNotOpen'), failureMessage);
  }
}

export const callPhone = phone =>
  openExternal(`tel:${String(phone).replace(/[^\d+]/g, '')}`, translate('feedback.callFrom', { phone }));

export const sendEmail = email => openExternal(`mailto:${email}`, translate('feedback.writeTo', { email }));
