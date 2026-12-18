import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage, isDemoMode } from './firebase';
import { validateUploadFile, MAX_AVATAR_BYTES, MAX_ATTACHMENT_BYTES } from '../utils/validators';

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/**
 * Upload a user avatar image to Firebase Storage.
 */
export async function uploadAvatar(uid, file) {
  const check = validateUploadFile(file, { maxBytes: MAX_AVATAR_BYTES, imageOnly: true });
  if (!check.valid) throw new Error(check.error);
  if (isDemoMode) return fileToDataUrl(file);

  const safeName = `${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  const storageRef = ref(storage, `avatars/${uid}/${safeName}`);
  await uploadBytes(storageRef, file);
  return getDownloadURL(storageRef);
}

/**
 * Upload a chat attachment (image, file, or voice note) to Firebase Storage.
 */
export async function uploadChatAttachment(chatId, file, customName) {
  const check = validateUploadFile(file, { maxBytes: MAX_ATTACHMENT_BYTES });
  if (!check.valid) throw new Error(check.error);

  const baseName = customName || file.name || `attachment_${Date.now()}`;
  if (isDemoMode) {
    const url = await fileToDataUrl(file);
    return { url, fileName: baseName };
  }

  const safeName = `${Date.now()}_${baseName.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  const storageRef = ref(storage, `chats/${chatId}/${safeName}`);
  await uploadBytes(storageRef, file);
  const url = await getDownloadURL(storageRef);
  return { url, fileName: baseName };
}
