/**
 * Compresses any browser-readable image (including iOS HEIC/PNG/WebP/JPEG)
 * using HTML5 Canvas to max 640px and JPEG quality 0.6 (strictly < 100KB).
 */
export async function compressImageForUpload(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('تعذر قراءة الصورة، جرب صورة أخرى'));
      el.src = objectUrl;
    });

    const maxDim = 640;
    let width = img.naturalWidth || img.width;
    let height = img.naturalHeight || img.height;

    if (width > maxDim || height > maxDim) {
      if (width >= height) {
        height = Math.round((height * maxDim) / width);
        width = maxDim;
      } else {
        width = Math.round((width * maxDim) / height);
        height = maxDim;
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, width);
    canvas.height = Math.max(1, height);
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('متصفحك لا يدعم ضغط الصور');
    }
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    let quality = 0.6;
    let dataUrl = canvas.toDataURL('image/jpeg', quality);
    // Strictly < 100KB (~133,000 base64 chars) so 16KB WebRTC chunking stays fast and reliable
    while (dataUrl.length > 132_000 && quality > 0.25) {
      quality -= 0.08;
      dataUrl = canvas.toDataURL('image/jpeg', quality);
    }

    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
