import { useState } from "react";
import { Modal, Button, Form, Alert } from "react-bootstrap";
import { useCategories } from "../catalogo/queries";

export default function ModalEditarObra({ obra, token, onSave, onClose }) {
  const { data: categorias } = useCategories();
  const [title, setTitle] = useState(obra.title);
  const [categoryId, setCategoryId] = useState(obra.category?.id ?? "");
  const [description, setDescription] = useState(obra.description ?? "");
  const [year, setYear] = useState(obra.year ?? "");
  const [dimensions, setDimensions] = useState(obra.dimensions ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const esAprobada = obra.status === "approved";

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError(null);

    try {
      const body = {};
      if (title !== obra.title) body.title = title;
      if (Number(categoryId) !== obra.category?.id)
        body.categoryId = Number(categoryId);
      if (description !== (obra.description ?? ""))
        body.description = description;
      if (year !== (obra.year ?? "") && year !== "") body.year = Number(year);
      if (dimensions !== (obra.dimensions ?? "")) body.dimensions = dimensions;

      if (Object.keys(body).length === 0) {
        onClose();
        return;
      }

      const { apiFetch } = await import("../lib/api");
      await apiFetch(`/artworks/${obra.id}`, {
        token,
        method: "PUT",
        body: JSON.stringify(body),
      });

      onSave();
    } catch (err) {
      setError(err.message || "Error al guardar");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal show onHide={onClose} centered>
      <Modal.Header closeButton>
        <Modal.Title>Editar obra</Modal.Title>
      </Modal.Header>
      <Form onSubmit={handleSubmit}>
        <Modal.Body>
          {esAprobada && (
            <Alert variant="warning" className="small">
              <i className="bi bi-exclamation-triangle me-1"></i>
              Al editar una obra aprobada, volverá a revisión.
            </Alert>
          )}

          <Form.Group className="mb-3">
            <Form.Label>Título</Form.Label>
            <Form.Control
              type="text"
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              disabled={saving}
            />
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label>Categoría</Form.Label>
            <Form.Select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              required
              disabled={saving}
            >
              <option value="">Selecciona</option>
              {categorias?.map((cat) => (
                <option key={cat.slug} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </Form.Select>
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label>
              Descripción <span className="text-muted">(opcional)</span>
            </Form.Label>
            <Form.Control
              as="textarea"
              rows={3}
              maxLength={2000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={saving}
            />
          </Form.Group>

          <div className="row">
            <Form.Group className="col-6 mb-3">
              <Form.Label>
                Año <span className="text-muted">(opcional)</span>
              </Form.Label>
              <Form.Control
                type="number"
                min={1000}
                max={2100}
                value={year}
                onChange={(e) => setYear(e.target.value)}
                disabled={saving}
              />
            </Form.Group>
            <Form.Group className="col-6 mb-3">
              <Form.Label>
                Dimensiones <span className="text-muted">(opcional)</span>
              </Form.Label>
              <Form.Control
                type="text"
                maxLength={60}
                placeholder="Ej: 60 x 40 cm"
                value={dimensions}
                onChange={(e) => setDimensions(e.target.value)}
                disabled={saving}
              />
            </Form.Group>
          </div>

          {error && <Alert variant="danger">{error}</Alert>}
        </Modal.Body>
        <Modal.Footer>
          <Button
            variant="outline-secondary"
            onClick={onClose}
            disabled={saving}
          >
            Cancelar
          </Button>
          <Button variant="dark" type="submit" disabled={saving}>
            {saving ? "Guardando..." : "Guardar"}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
}
