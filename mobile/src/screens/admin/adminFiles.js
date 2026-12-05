import { File } from 'expo-file-system';
import { translate } from '../../i18n';

// SDK 58's native picker returns a File. No extra storage permission or dependency is required.
export async function pickUpload(poster = false) {
  const result = await File.pickFileAsync({ mimeTypes: poster ? ['image/jpeg', 'image/png', 'image/webp'] : ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'] });
  if (result.canceled) return null;
  const file = result.result;
  const limit = (poster ? 2 : 7) * 1024 * 1024;
  if (!file.size || file.size > limit) throw new Error(translate('admin.files.tooLarge', { mb: poster ? 2 : 7 }));
  const type = file.type || ({ pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' })[file.name.split('.').pop().toLowerCase()];
  if (!(poster ? ['image/jpeg', 'image/png', 'image/webp'] : ['application/pdf', 'image/jpeg', 'image/png', 'image/webp']).includes(type)) throw new Error(translate('admin.files.unsupported'));
  return { name: file.name, data: `data:${type};base64,${await file.base64()}` };
}
