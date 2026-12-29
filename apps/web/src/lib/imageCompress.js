const SIZES = [
  { tag: "sm", maxWidth: 400 },
  { tag: "md", maxWidth: 1200 },
  { tag: "lg", maxWidth: 2000 },
];
const QUALITY = 0.82;

/**
 * Comprime una imagen a WebP en 3 tamaños y extrae el color dominante.
 * @param {File} file — el archivo seleccionado por el usuario
 * @returns {Promise<{ variants: { tag: string, blob: Blob, width: number, height: number }[], dominantColor: string, originalWidth: number, originalHeight: number }>}
 */
export async function compressImage(file) {
  // Cargar la imagen como bitmap (más rápido que new Image())
  const bitmap = await createImageBitmap(file);
  const originalWidth = bitmap.width;
  const originalHeight = bitmap.height;

  // Generar las 3 variantes
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  const variants = [];

  for (const size of SIZES) {
    // Si la imagen es más chica, no la agranda
    const scale = Math.min(1, size.maxWidth / originalWidth);
    const w = Math.round(originalWidth * scale);
    const h = Math.round(originalHeight * scale);

    canvas.width = w;
    canvas.height = h;
    ctx.drawImage(bitmap, 0, 0, w, h);

    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, "image/webp", QUALITY),
    );

    variants.push({ tag: size.tag, blob, width: w, height: h });
  }

  // Extraer color dominante (promedio del canvas en tamaño pequeño)
  const dominantColor = extractDominantColor(ctx, canvas.width, canvas.height);

  bitmap.close(); // liberar memoria

  return { variants, dominantColor, originalWidth, originalHeight };
}

/**
 * Calcula el color promedio de la imagen (ya dibujada en el canvas).
 * Muestrea 1 de cada 10 píxeles para que sea rápido.
 */
function extractDominantColor(ctx, width, height) {
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data; // [R, G, B, A, R, G, B, A, ...]
  let r = 0,
    g = 0,
    b = 0,
    count = 0;
  const step = 40; // saltar de a 10 píxeles (10 * 4 canales = 40)

  for (let i = 0; i < data.length; i += step) {
    r += data[i];
    g += data[i + 1];
    b += data[i + 2];
    count++;
  }

  r = Math.round(r / count);
  g = Math.round(g / count);
  b = Math.round(b / count);

  // Convertir a hex: #RRGGBB
  return "#" + [r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("");
}
