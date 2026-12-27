export interface CompressedImagePayload {
  base64Data: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  previewDataUrl: string;
}

const ALLOWED_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_UPLOAD_BYTES = 12 * 1024 * 1024;
const MAX_DIMENSION = 1024;

/**
 * Resizes and compresses a selected/captured craft photo on the client
 * so low-cost smartphones on mobile data upload fast to /api/search-by-image.
 */
export function compressImageFile(file: File): Promise<CompressedImagePayload> {
  return new Promise((resolve, reject) => {
    if (!ALLOWED_MIMES.has(file.type)) {
      reject(new Error('Please choose a JPG, PNG, or WebP photo.'));
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      reject(new Error('Image is too large. Please pick a photo under 12 MB.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected photo.'));
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      const img = new Image();
      img.onerror = () => reject(new Error('Could not load the selected photo.'));
      img.onload = () => {
        const scale = Math.min(1, MAX_DIMENSION / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Could not process this image on your device.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);

        const outMime: 'image/jpeg' = 'image/jpeg';
        const previewDataUrl = canvas.toDataURL(outMime, 0.82);
        const commaIdx = previewDataUrl.indexOf(',');
        const base64Data = commaIdx >= 0 ? previewDataUrl.slice(commaIdx + 1) : '';
        if (!base64Data) {
          reject(new Error('Could not encode the photo.'));
          return;
        }
        resolve({
          base64Data,
          mimeType: outMime,
          previewDataUrl,
        });
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}
