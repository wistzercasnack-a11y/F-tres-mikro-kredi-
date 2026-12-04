import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { storage } from './firebase';

export interface CompressedUploadResult {
  url: string;
  dataUrl: string;
  storageMode: 'cloud_storage' | 'compressed_inline';
  byteSize: number;
  originalByteSize: number;
  width: number;
  height: number;
}

const MAX_DIMENSION_PX = 960;
const MAX_HEIGHT_PX = 1280;
const IMAGE_QUALITY = 0.8;
// 215,000 base64 DataURL chars ~= 160 KB binary (target 150 KB - 200 KB max, always <= 260,000 firestore.rules limit)
const MAX_INLINE_CHARS = 215000;
const MAX_BLOB_BYTES = 200 * 1024;
const STORAGE_TIMEOUT_MS = 4500;

export function formatPhotoSizeKb(byteSize: number): string {
  const kb = Math.max(1, Math.round(byteSize / 1024));
  return `${kb} KB`;
}

export async function compressImageToJpegBlobAndDataUrl(
  file: File,
  options: { maxWidth?: number; quality?: number; maxInlineChars?: number } = {}
): Promise<{ blob: Blob; dataUrl: string; width: number; height: number }> {
  const maxWidth = Math.min(1200, options.maxWidth ?? MAX_DIMENSION_PX);
  const quality = Math.min(0.85, options.quality ?? IMAGE_QUALITY);
  const maxChars = Math.min(MAX_INLINE_CHARS, options.maxInlineChars ?? MAX_INLINE_CHARS);

  const encodeCanvas = (
    canvas: HTMLCanvasElement,
    q: number
  ): { dataUrl: string; mimeType: 'image/webp' | 'image/jpeg' } => {
    const webpAttempt = canvas.toDataURL('image/webp', q);
    if (webpAttempt.startsWith('data:image/webp')) {
      return { dataUrl: webpAttempt, mimeType: 'image/webp' };
    }
    return { dataUrl: canvas.toDataURL('image/jpeg', q), mimeType: 'image/jpeg' };
  };

  const canvasToBlob = (
    canvas: HTMLCanvasElement,
    mimeType: 'image/webp' | 'image/jpeg',
    q: number
  ): Promise<Blob> =>
    new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => {
          if (b) resolve(b);
          else reject(new Error('Konvèsyon imaj echwe.'));
        },
        mimeType,
        q
      );
    });

  const renderCanvas = async (
    source: CanvasImageSource,
    srcW: number,
    srcH: number
  ): Promise<{ blob: Blob; dataUrl: string; width: number; height: number }> => {
    let width = srcW;
    let height = srcH;

    if (width > maxWidth) {
      height = Math.round((height * maxWidth) / width);
      width = maxWidth;
    }
    if (height > MAX_HEIGHT_PX) {
      width = Math.round((width * MAX_HEIGHT_PX) / height);
      height = MAX_HEIGHT_PX;
    }

    const scales = [1, 0.85, 0.72, 0.6, 0.48, 0.36];
    const qualities = [quality, 0.7, 0.58, 0.46, 0.35, 0.25];
    let finalCanvas = document.createElement('canvas');
    let dataUrl = '';
    let activeQuality = quality;
    let mimeType: 'image/webp' | 'image/jpeg' = 'image/jpeg';

    outer: for (const sc of scales) {
      finalCanvas = document.createElement('canvas');
      finalCanvas.width = Math.max(1, Math.round(width * sc));
      finalCanvas.height = Math.max(1, Math.round(height * sc));
      const ctx = finalCanvas.getContext('2d');
      if (!ctx) {
        throw new Error('Canvas pa disponib pou konpresyon imaj la.');
      }
      ctx.drawImage(source, 0, 0, finalCanvas.width, finalCanvas.height);

      for (const q of qualities) {
        activeQuality = q;
        const encoded = encodeCanvas(finalCanvas, q);
        dataUrl = encoded.dataUrl;
        mimeType = encoded.mimeType;
        if (dataUrl.length <= maxChars) {
          break outer;
        }
      }
    }

    // Safety pass: guarantee every photo stays strictly <= 200 KB even for noisy 4K photos
    let shrinkPass = 0;
    while (dataUrl.length > maxChars && shrinkPass < 5 && finalCanvas.width > 160) {
      shrinkPass += 1;
      const nextCanvas = document.createElement('canvas');
      nextCanvas.width = Math.max(120, Math.round(finalCanvas.width * 0.75));
      nextCanvas.height = Math.max(120, Math.round(finalCanvas.height * 0.75));
      const ctx = nextCanvas.getContext('2d');
      if (!ctx) break;
      ctx.drawImage(source, 0, 0, nextCanvas.width, nextCanvas.height);
      finalCanvas = nextCanvas;
      activeQuality = 0.28;
      const encoded = encodeCanvas(finalCanvas, activeQuality);
      dataUrl = encoded.dataUrl;
      mimeType = encoded.mimeType;
    }

    let blob = await canvasToBlob(finalCanvas, mimeType, activeQuality);
    if (blob.size > MAX_BLOB_BYTES) {
      const tighter = encodeCanvas(finalCanvas, Math.max(0.2, activeQuality - 0.12));
      dataUrl = tighter.dataUrl;
      mimeType = tighter.mimeType;
      blob = await canvasToBlob(finalCanvas, mimeType, Math.max(0.2, activeQuality - 0.12));
    }

    return {
      blob,
      dataUrl,
      width: finalCanvas.width,
      height: finalCanvas.height,
    };
  };

  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      try {
        return await renderCanvas(bitmap, bitmap.width, bitmap.height);
      } finally {
        bitmap.close();
      }
    } catch {
      // Fall back to ObjectURL + HTMLImageElement
    }
  }

  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Fòma imaj la pa valid.'));
    };
    img.onload = () => {
      void (async () => {
        try {
          const out = await renderCanvas(
            img,
            img.naturalWidth || img.width,
            img.naturalHeight || img.height
          );
          resolve(out);
        } catch (err) {
          reject(err instanceof Error ? err : new Error('Erè nan konpresyon imaj la.'));
        } finally {
          URL.revokeObjectURL(objectUrl);
        }
      })();
    };
    img.src = objectUrl;
  });
}

/**
 * Automatically compresses every uploaded photo to ~150 KB - 200 KB max before saving
 * to Storage or database so thousands of client & field investigator dossiers fit cleanly.
 */
export async function uploadCompressedDocumentImage(
  file: File,
  params: {
    userId: string;
    folder: 'ids' | 'selfies' | 'receipts' | 'insurance' | 'posts';
    precompressed?: { blob: Blob; dataUrl: string; width: number; height: number };
  }
): Promise<CompressedUploadResult> {
  const { blob, dataUrl, width, height } =
    params.precompressed ||
    (await compressImageToJpegBlobAndDataUrl(file, {
      maxWidth: MAX_DIMENSION_PX,
      quality: IMAGE_QUALITY,
    }));

  if (params.userId) {
    const isWebp = blob.type === 'image/webp' || dataUrl.startsWith('data:image/webp');
    const ext = isWebp ? 'webp' : 'jpg';
    const contentType = isWebp ? 'image/webp' : 'image/jpeg';
    const safeName = `${params.folder}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.${ext}`;
    const storagePath = `fotres_media/${params.userId}/${params.folder}/${safeName}`;
    const storageRef = ref(storage, storagePath);

    try {
      const uploadTask = (async () => {
        await uploadBytes(storageRef, blob, {
          contentType,
          cacheControl: 'public, max-age=31536000',
        });
        return getDownloadURL(storageRef);
      })();

      const timeoutPromise = new Promise<never>((_, reject) => {
        window.setTimeout(() => reject(new Error('Depase tan pou voye foto a.')), STORAGE_TIMEOUT_MS);
      });

      const downloadUrl = await Promise.race([uploadTask, timeoutPromise]);
      if (downloadUrl && downloadUrl.length <= 215000) {
        return {
          url: downloadUrl,
          dataUrl,
          storageMode: 'cloud_storage',
          byteSize: blob.size,
          originalByteSize: file.size,
          width,
          height,
        };
      }
    } catch {
      // Safe fallback to compressed 150-200 KB inline Data URL
    }
  }

  return {
    url: dataUrl,
    dataUrl,
    storageMode: 'compressed_inline',
    byteSize: blob.size || Math.round((dataUrl.length * 3) / 4),
    originalByteSize: file.size,
    width,
    height,
  };
}
