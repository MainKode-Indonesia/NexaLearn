import { getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';
import { storage } from './config';

export type StorageFolder =
  | 'course-thumbnails'
  | 'lesson-images'
  | 'avatars'
  | 'resources'
  | 'certificates';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5MB
const MAX_RESOURCE_BYTES = 20 * 1024 * 1024; // 20MB

export function uploadFileToStorage(
  file: File,
  folder: StorageFolder,
  subPath: string,
  onProgress?: (percent: number) => void
): Promise<string> {
  const isImageFolder =
    folder === 'course-thumbnails' || folder === 'lesson-images' || folder === 'avatars';

  if (isImageFolder) {
    if (!file.type.startsWith('image/')) {
      return Promise.reject(new Error('Please select a valid image file (PNG, JPG, WebP, SVG).'));
    }
    if (file.size > MAX_IMAGE_BYTES) {
      return Promise.reject(new Error('Image size must be 5 MB or less.'));
    }
  } else if (file.size > MAX_RESOURCE_BYTES) {
    return Promise.reject(new Error('File size must be 20 MB or less.'));
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const fullPath = `${folder}/${subPath}/${Date.now()}_${safeName}`;
  const storageRef = ref(storage, fullPath);

  return new Promise((resolve, reject) => {
    const task = uploadBytesResumable(storageRef, file, {
      contentType: file.type || 'application/octet-stream',
    });

    task.on(
      'state_changed',
      (snapshot) => {
        if (onProgress && snapshot.totalBytes > 0) {
          onProgress(Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100));
        }
      },
      (error) => {
        reject(new Error(error.message || 'File upload failed. Check Firebase Storage configuration.'));
      },
      async () => {
        try {
          const url = await getDownloadURL(task.snapshot.ref);
          resolve(url);
        } catch (err) {
          reject(err);
        }
      }
    );
  });
}
