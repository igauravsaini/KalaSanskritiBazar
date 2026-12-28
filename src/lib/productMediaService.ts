import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { storage } from './firebase';

const MAX_PUBLIC_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png']);

function extractErrorCode(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err && typeof (err as { code?: unknown }).code === 'string') {
    return (err as { code: string }).code;
  }
  const msg = err instanceof Error ? err.message : String(err);
  const match = msg.match(/\b(storage\/[a-z-]+|permission-denied|unauthenticated|unavailable)\b/i);
  return match ? match[1].toLowerCase() : '';
}

/**
 * Converts raw Firebase Storage / Firestore errors into clear, non-crashing
 * bilingual messages without exposing stack traces or JSON blobs.
 */
export function formatWriteErrorMessage(err: unknown, lang: 'en' | 'hi'): string {
  const code = extractErrorCode(err);
  const raw = err instanceof Error ? err.message : String(err);

  if (code === 'storage/unauthorized' || raw.includes('storage/unauthorized')) {
    return lang === 'hi'
      ? 'फ़ोटो अपलोड की अनुमति नहीं मिली (Storage rules)। सुनिश्चित करें कि आप इस व्यवसाय के स्वामी हैं और फ़ाइल JPEG/PNG (≤ 5 MB) है।'
      : 'Photo upload was rejected by Firebase Storage rules. Make sure you own this business profile and the image is JPEG/PNG (≤ 5 MB).';
  }
  if (
    code === 'storage/bucket-not-found' ||
    code === 'storage/project-not-found' ||
    code === 'storage/unknown' ||
    code === 'storage/retry-limit-exceeded' ||
    raw.includes('storage/no-default-bucket')
  ) {
    return lang === 'hi'
      ? 'Firebase Storage अभी सक्षम नहीं है या पहुँचा नहीं जा पा रहा। आप बिना फ़ोटो के उत्पाद सहेज सकते हैं या एक सार्वजनिक https:// इमेज URL जोड़ सकते हैं।'
      : 'Firebase Storage is not enabled or unreachable right now. You can still save the product without a photo upload, or paste a public https:// image URL.';
  }
  if (code === 'storage/canceled') {
    return lang === 'hi' ? 'फ़ोटो अपलोड रद्द कर दिया गया।' : 'Photo upload was canceled.';
  }
  if (code === 'permission-denied' || raw.includes('Missing or insufficient permissions')) {
    return lang === 'hi'
      ? 'Firestore नियमों ने इस बदलाव को अस्वीकार कर दिया। कृपया जाँचें कि आप सक्रिय व्यवसाय के स्वामी हैं और स्थिति draft या pending है।'
      : 'Firestore security rules rejected this save. Confirm you own the active business profile and the listing status is draft or pending.';
  }
  if (code === 'unauthenticated') {
    return lang === 'hi'
      ? 'कृपया उत्पाद सहेजने के लिए दोबारा साइन इन करें।'
      : 'Your session expired. Please sign in again to save this product.';
  }
  if (raw.startsWith('{') && raw.includes('"operationType"')) {
    return lang === 'hi'
      ? 'सहेजते समय अनुमति या डेटाबेस त्रुटि हुई। कृपया दोबारा प्रयास करें।'
      : 'A Firestore permission or validation error occurred while saving. Confirm your business ownership and try again.';
  }
  return raw || (lang === 'hi' ? 'सहेजने में त्रुटि हुई।' : 'Could not save right now.');
}

/**
 * Uploads a public product image to /businesses/{businessId}/public/{fileName}
 * strictly matching storage.rules (JPEG or PNG, <= 5 MB, owner/member only).
 */
export async function uploadBusinessProductImage(params: {
  businessId: string;
  file: Blob;
  mimeType: string;
  lang: 'en' | 'hi';
}): Promise<string> {
  const { businessId, file, mimeType, lang } = params;
  if (!businessId || !/^[a-zA-Z0-9_-]{1,128}$/.test(businessId)) {
    throw new Error(
      lang === 'hi'
        ? 'अमान्य व्यवसाय ID। कृपया पहले व्यवसाय प्रोफ़ाइल चुनें।'
        : 'Invalid business profile ID. Please select an active business first.',
    );
  }

  // Normalize WebP/other blobs? Keep strict JPEG/PNG compliance matching storage.rules
  const normalizedType = mimeType === 'image/png' ? 'image/png' : mimeType === 'image/jpeg' ? 'image/jpeg' : '';
  if (!normalizedType || !ALLOWED_IMAGE_TYPES.has(normalizedType)) {
    throw new Error(
      lang === 'hi'
        ? 'केवल JPEG या PNG फ़ोटो अपलोड की जा सकती है (≤ 5 MB)।'
        : 'Only JPEG or PNG images (≤ 5 MB) are allowed by storage rules.',
    );
  }
  if (file.size <= 0 || file.size > MAX_PUBLIC_IMAGE_BYTES) {
    throw new Error(
      lang === 'hi'
        ? 'फ़ोटो का आकार 5 MB से कम होना चाहिए।'
        : 'Image file must be under 5 MB.',
    );
  }

  const ext = normalizedType === 'image/png' ? 'png' : 'jpg';
  const fileName = `prod-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
  const storageRef = ref(storage, `businesses/${businessId}/public/${fileName}`);

  try {
    await uploadBytes(storageRef, file, {
      contentType: normalizedType,
      cacheControl: 'public, max-age=86400',
    });
    return await getDownloadURL(storageRef);
  } catch (err) {
    throw new Error(formatWriteErrorMessage(err, lang));
  }
}

/**
 * Converts a compressed image data URL (from compressImageFile) to a JPEG/PNG Blob
 * suitable for Firebase Storage upload matching storage.rules.
 */
export async function dataUrlToUploadBlob(dataUrl: string): Promise<{ blob: Blob; mimeType: 'image/jpeg' | 'image/png' }> {
  const res = await fetch(dataUrl);
  const rawBlob = await res.blob();
  if (rawBlob.type === 'image/png') {
    return { blob: rawBlob, mimeType: 'image/png' };
  }
  if (rawBlob.type === 'image/jpeg') {
    return { blob: rawBlob, mimeType: 'image/jpeg' };
  }
  // Transcode WebP/other browser output to JPEG on a canvas for storage.rules compliance
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth || img.width;
      canvas.height = img.naturalHeight || img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Could not process image in this browser.'));
        return;
      }
      ctx.fillStyle = '#FAF7F1';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0);
      canvas.toBlob(
        (jpegBlob) => {
          if (!jpegBlob) {
            reject(new Error('Could not encode image as JPEG.'));
            return;
          }
          resolve({ blob: jpegBlob, mimeType: 'image/jpeg' });
        },
        'image/jpeg',
        0.84,
      );
    };
    img.onerror = () => reject(new Error('Could not decode selected image.'));
    img.src = dataUrl;
  });
}
