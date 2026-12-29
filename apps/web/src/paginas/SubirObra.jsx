import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import { useCategories } from "../catalogo/queries";
import { useUploadArtwork } from "../panel/useUploadArtwork";
import { useQueryClient } from "@tanstack/react-query";
import { panelKeys } from "../panel/queries";
import Cargando from "../componentes/estado/Cargando";

const TEXTOS_PASO = {
  idle: "",
  compressing: "Comprimiendo imagen...",
  creating: "Creando registro...",
  uploading: "Subiendo imagen...",
  confirming: "Confirmando...",
  done: "¡Listo!",
  error: "Hubo un error",
};

export default function SubirObra() {
  const { session } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: categorias, isLoading: cargandoCats } = useCategories();
  const { upload, step, progress, error, reset } = useUploadArtwork(
    session?.access_token,
  );

  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [title, setTitle] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [description, setDescription] = useState("");
  const [year, setYear] = useState("");
  const [dimensions, setDimensions] = useState("");

  const subiendo = step !== "idle" && step !== "error";

  function handleFileChange(e) {
    const selected = e.target.files?.[0];
    if (!selected) return;
    setFile(selected);
    // Preview local para que vea la imagen antes de subir
    const url = URL.createObjectURL(selected);
    setPreview(url);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!file || !title || !categoryId) return;

    try {
      await upload(file, {
        title,
        categoryId: Number(categoryId),
        description,
        year,
        dimensions,
      });
      // Invalidar la cache del panel para que muestre la obra nueva
      queryClient.invalidateQueries({ queryKey: panelKeys.myArtworks });
      // Redirigir al panel después de un momento
      setTimeout(() => navigate("/panel"), 1000);
    } catch {
      // El error ya está en el hook
    }
  }

  if (cargandoCats) return <Cargando />;

  return (
    <div className="container my-5" style={{ maxWidth: 600 }}>
      <h1 className="h3 mb-4">Subir obra</h1>

      <form onSubmit={handleSubmit}>
        {/* Selector de imagen */}
        <div className="mb-3">
          <label htmlFor="file" className="form-label">
            Foto de la obra
          </label>
          <input
            id="file"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="form-control"
            onChange={handleFileChange}
            disabled={subiendo}
            required
          />
          <div className="form-text">
            JPG, PNG o WebP. Se comprime a WebP automáticamente.
          </div>
        </div>

        {/* Preview */}
        {preview && (
          <div className="mb-3 text-center">
            <img
              src={preview}
              alt="Vista previa"
              className="img-fluid rounded"
              style={{ maxHeight: 300, objectFit: "contain" }}
            />
          </div>
        )}

        {/* Título */}
        <div className="mb-3">
          <label htmlFor="title" className="form-label">
            Título
          </label>
          <input
            id="title"
            type="text"
            className="form-control"
            maxLength={120}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            disabled={subiendo}
            required
          />
        </div>

        {/* Categoría */}
        <div className="mb-3">
          <label htmlFor="category" className="form-label">
            Categoría
          </label>
          <select
            id="category"
            className="form-select"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            disabled={subiendo}
            required
          >
            <option value="">Selecciona una categoría</option>
            {categorias?.map((cat) => (
              <option key={cat.slug} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>

        {/* Descripción (opcional) */}
        <div className="mb-3">
          <label htmlFor="description" className="form-label">
            Descripción <span className="text-muted">(opcional)</span>
          </label>
          <textarea
            id="description"
            className="form-control"
            rows={3}
            maxLength={2000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            disabled={subiendo}
          />
        </div>

        {/* Año y dimensiones en una fila */}
        <div className="row mb-3">
          <div className="col-6">
            <label htmlFor="year" className="form-label">
              Año <span className="text-muted">(opcional)</span>
            </label>
            <input
              id="year"
              type="number"
              className="form-control"
              min={1000}
              max={2100}
              value={year}
              onChange={(e) => setYear(e.target.value)}
              disabled={subiendo}
            />
          </div>
          <div className="col-6">
            <label htmlFor="dimensions" className="form-label">
              Dimensiones <span className="text-muted">(opcional)</span>
            </label>
            <input
              id="dimensions"
              type="text"
              className="form-control"
              placeholder="Ej: 60 x 40 cm"
              maxLength={60}
              value={dimensions}
              onChange={(e) => setDimensions(e.target.value)}
              disabled={subiendo}
            />
          </div>
        </div>

        {/* Barra de progreso */}
        {subiendo && (
          <div className="mb-3">
            <div className="d-flex justify-content-between small mb-1">
              <span>{TEXTOS_PASO[step]}</span>
              {step === "uploading" && <span>{progress}%</span>}
            </div>
            <div className="progress">
              <div
                className={`progress-bar ${step === "done" ? "bg-success" : ""}`}
                role="progressbar"
                style={{
                  width:
                    step === "uploading"
                      ? `${progress}%`
                      : step === "done"
                        ? "100%"
                        : "100%",
                  transition: step === "uploading" ? "width 0.3s" : undefined,
                }}
                aria-valuenow={step === "uploading" ? progress : 100}
                aria-valuemin={0}
                aria-valuemax={100}
              />
            </div>
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="alert alert-danger" role="alert">
            {error}
            <button
              type="button"
              className="btn btn-sm btn-outline-danger ms-2"
              onClick={reset}
            >
              Reintentar
            </button>
          </div>
        )}

        {/* Botón de envío */}
        <button
          type="submit"
          className="btn btn-dark w-100"
          disabled={subiendo || !file || !title || !categoryId}
        >
          {subiendo ? "Subiendo..." : "Subir obra"}
        </button>
      </form>
    </div>
  );
}
