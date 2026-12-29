import * as ImagePicker from 'expo-image-picker';
import type { ProfileMediaFile, ProfileMediaType } from '../services/api/userService';

export type ProfileImageSource = 'library' | 'camera';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB (matches backend ts-mobile-bridge limit)

export type PickProfileImageResult =
  | { status: 'picked'; file: ProfileMediaFile }
  | { status: 'canceled' }
  | { status: 'permission_denied'; source: ProfileImageSource }
  | { status: 'file_too_large' };

function inferMimeAndName(
  uri: string,
  type: ProfileMediaType,
  rawMime?: string | null,
  rawFileName?: string | null
): { mimeType: string; name: string } {
  const normalizedMime = (rawMime || '').toLowerCase();
  let mimeType = 'image/jpeg';
  let ext = 'jpg';

  if (normalizedMime === 'image/png' || uri.toLowerCase().endsWith('.png')) {
    mimeType = 'image/png';
    ext = 'png';
  } else if (normalizedMime === 'image/webp' || uri.toLowerCase().endsWith('.webp')) {
    mimeType = 'image/webp';
    ext = 'webp';
  }

  const safeName =
    rawFileName && /\.(jpe?g|png|webp)$/i.test(rawFileName)
      ? rawFileName
      : `learner-${type}-${Date.now()}.${ext}`;

  return { mimeType, name: safeName };
}

/**
 * Opens the native photo library or camera to select and crop a learner profile
 * avatar (1:1) or cover banner (16:9), enforcing the 5 MB upload ceiling.
 */
export async function pickProfileImage(
  type: ProfileMediaType,
  source: ProfileImageSource
): Promise<PickProfileImageResult> {
  if (source === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      return { status: 'permission_denied', source: 'camera' };
    }
  } else {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      return { status: 'permission_denied', source: 'library' };
    }
  }

  const pickerOptions: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: type === 'avatar' ? [1, 1] : [16, 9],
    quality: 0.82,
  };

  const result =
    source === 'camera'
      ? await ImagePicker.launchCameraAsync(pickerOptions)
      : await ImagePicker.launchImageLibraryAsync(pickerOptions);

  if (result.canceled || !result.assets || result.assets.length === 0) {
    return { status: 'canceled' };
  }

  const asset = result.assets[0];
  if (!asset?.uri) {
    return { status: 'canceled' };
  }

  if (typeof asset.fileSize === 'number' && asset.fileSize > MAX_IMAGE_BYTES) {
    return { status: 'file_too_large' };
  }

  const { mimeType, name } = inferMimeAndName(asset.uri, type, asset.mimeType, asset.fileName);

  return {
    status: 'picked',
    file: {
      uri: asset.uri,
      name,
      mimeType,
    },
  };
}
