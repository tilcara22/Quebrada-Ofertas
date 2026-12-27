export interface ImagenComprimida {
  dataUrl: string;
  sizeKB: number;
  width: number;
  height: number;
}

const MAX_BYTES = 70000; // Garantiza <75KB incluso codificada en base64 para conexiones lentas y Firestore.

/**
 * Comprime una imagen en el navegador del comerciante a WebP ligero (máx. 600px / <70 KB).
 */
export async function comprimirImagenWebP(file: File): Promise<ImagenComprimida> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Seleccioná un archivo de imagen válido (JPG, PNG o WebP).');
  }

  const bitmap = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('No se pudo leer la imagen seleccionada.'));
    };
    img.src = objectUrl;
  });

  const maxAncho = 540;
  const escala = Math.min(1, maxAncho / Math.max(bitmap.width, bitmap.height));
  let width = Math.max(120, Math.round(bitmap.width * escala));
  let height = Math.max(90, Math.round(bitmap.height * escala));

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Tu navegador no permite comprimir imágenes.');

  let quality = 0.72;
  let dataUrl = '';

  for (let intento = 0; intento < 6; intento++) {
    canvas.width = width;
    canvas.height = height;
    ctx.fillStyle = '#FAF6F0';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(bitmap, 0, 0, width, height);

    dataUrl = canvas.toDataURL('image/webp', quality);
    if (dataUrl.length <= MAX_BYTES) {
      break;
    }
    quality = Math.max(0.32, quality - 0.1);
    width = Math.round(width * 0.85);
    height = Math.round(height * 0.85);
  }

  if (dataUrl.length > MAX_BYTES) {
    throw new Error('La imagen sigue siendo muy pesada. Probá con otra foto más simple.');
  }

  return {
    dataUrl,
    sizeKB: Math.max(1, Math.round((dataUrl.length * 0.75) / 1024)),
    width,
    height,
  };
}
