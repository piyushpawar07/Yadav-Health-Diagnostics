// Opens links in other apps: phone calls, email, and Google Maps (Android hands Google Maps links to the
// Google Maps app when it is installed). A clear message replaces a silent failure.
import { Alert, Linking } from 'react-native';
import { logger } from './logger';

export async function openExternal(url, failureMessage = 'This link could not be opened on this phone.') {
  try {
    await Linking.openURL(url);
  } catch (error) {
    logger.warn('A link could not be opened', { url: String(url).split('?')[0], error });
    Alert.alert('Could not open', failureMessage);
  }
}

export const callPhone = phone =>
  openExternal(`tel:${String(phone).replace(/[^\d+]/g, '')}`, `Please call ${phone} from your phone's dialer.`);

export const sendEmail = email => openExternal(`mailto:${email}`, `Please write to ${email} from your email app.`);
