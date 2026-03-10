import { storage } from '../firebase';
import { ref, uploadBytes, getDownloadURL, listAll, deleteObject } from 'firebase/storage';

/**
 * Converts a base64 data URL to a Blob
 */
const base64ToBlob = (base64Data: string): Blob => {
  const parts = base64Data.split(';base64,');
  const contentType = parts[0].split(':')[1];
  const raw = window.atob(parts[1]);
  const rawLength = raw.length;
  const uInt8Array = new Uint8Array(rawLength);

  for (let i = 0; i < rawLength; ++i) {
    uInt8Array[i] = raw.charCodeAt(i);
  }

  return new Blob([uInt8Array], { type: contentType });
};

/**
 * Uploads a base64 image to Firebase Storage
 */
export const uploadImage = async (
  userId: string,
  projectId: string,
  fileName: string,
  base64Data: string
): Promise<string> => {
  try {
    const blob = base64ToBlob(base64Data);
    const storageRef = ref(storage, `users/${userId}/projects/${projectId}/${fileName}`);
    const snapshot = await uploadBytes(storageRef, blob);
    return await getDownloadURL(snapshot.ref);
  } catch (error) {
    console.error('Error uploading image to Storage:', error);
    throw error;
  }
};

/**
 * Deletes all images in a project's storage folder
 */
export const deleteProjectImages = async (userId: string, projectId: string): Promise<void> => {
  try {
    const folderRef = ref(storage, `users/${userId}/projects/${projectId}`);
    const res = await listAll(folderRef);
    
    const deletePromises = res.items.map((itemRef) => deleteObject(itemRef));
    await Promise.all(deletePromises);
  } catch (error) {
    console.error('Error deleting project images from Storage:', error);
  }
};
