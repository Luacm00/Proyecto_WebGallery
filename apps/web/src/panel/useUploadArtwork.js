import { useState } from "react";
import { apiFetch } from "../lib/api";
import { compressImage } from "../lib/imageCompress";

const ESTADOS = {
  idle: "idle",
  compressing: "compressing",
  creating: "creating",
  uploading: "uploading",
  confirming: "confirming",
  done: "done",
  error: "error",
};

/**
 * Hook que maneja todo el flujo de subida de una obra.
 * Devuelve { upload, step, progress, error, reset }.
 */
export function useUploadArtwork(token) {
  const [step, setStep] = useState(ESTADOS.idle);
  const [progress, setProgress] = useState(0); //0-100 para la subida
  const [error, setError] = useState(null);

  async function upload(file, formData) {
    try {
      setError(null);

      //Comprimir la imagen
      setStep(ESTADOS.compressing);
      const { variants, dominantColor, originalWidth, originalHeight } =
        await compressImage(file);

      //Se usa la variante "md" (1200px) como imagen principal
      const mainVariant = variants.find((v) => v.tag === "md") ?? variants[0];
      const fileName = `obra-${mainVariant.tag}.webp`;

      //Crear el registro en la API
      setStep(ESTADOS.creating);
      const artwork = await apiFetch("/artworks", {
        token,
        method: "POST",
        body: JSON.stringify({
          categoryId: formData.categoryId,
          title: formData.title,
          description: formData.description || undefined,
          year: formData.year ? Number(formData.year) : undefined,
          dimensions: formData.dimensions || undefined,
          width: mainVariant.width,
          height: mainVariant.height,
          dominantColor,
          fileName,
        }),
      });

      //Subir la imagen a Storage con la URL firmada
      setStep(ESTADOS.uploading);
      await uploadWithProgress(
        artwork.uploadUrl,
        mainVariant.blob,
        setProgress,
      );

      //Confirmar la subida
      setStep(ESTADOS.confirming);
      await apiFetch(`/artworks/${artwork.id}/confirm`, {
        token,
        method: "POST",
        body: JSON.stringify({ storagePath: artwork.storagePath }),
      });

      setStep(ESTADOS.done);
      return artwork.id;
    } catch (err) {
      setStep(ESTADOS.error);
      setError(err.message || "Error al subir la obra");
      throw err;
    }
  }

  function reset() {
    setStep(ESTADOS.idle);
    setProgress(0);
    setError(null);
  }

  return { upload, step, progress, error, reset };
}

/**
 * Sube un blob con XMLHttpRequest para tener progreso real.
 * fetch() no soporta onprogress de subida.
 */
function uploadWithProgress(url, blob, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", "image/webp");

    xhr.upload.addEventListener("progress", (e) => {
      if (e.lengthComputable) {
        onProgress(Math.round((e.loaded / e.total) * 100));
      }
    });

    xhr.addEventListener("load", () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(100);
        resolve();
      } else {
        reject(new Error(`Error al subir: ${xhr.status}`));
      }
    });

    xhr.addEventListener("error", () =>
      reject(new Error("Error de red al subir")),
    );
    xhr.addEventListener("abort", () => reject(new Error("Subida cancelada")));

    xhr.send(blob);
  });
}
