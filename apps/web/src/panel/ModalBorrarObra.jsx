import { useState } from "react";
import { Modal, Button, Alert } from "react-bootstrap";

export default function ModalBorrarObra({ obra, token, onDeleted, onClose }) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState(null);

  async function handleDelete() {
    setDeleting(true);
    setError(null);

    try {
      const { apiFetch } = await import("../lib/api");
      await apiFetch(`/artworks/${obra.id}`, {
        token,
        method: "DELETE",
      });
      onDeleted();
    } catch (err) {
      setError(err.message || "Error al borrar");
      setDeleting(false);
    }
  }

  return (
    <Modal show onHide={onClose} centered>
      <Modal.Header closeButton>
        <Modal.Title>Borrar obra</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <p>
          ¿Seguro que quieres borrar <strong>"{obra.title}"</strong>? Se
          eliminarán también sus imágenes. Esta acción no se puede deshacer.
        </p>
        {error && <Alert variant="danger">{error}</Alert>}
      </Modal.Body>
      <Modal.Footer>
        <Button
          variant="outline-secondary"
          onClick={onClose}
          disabled={deleting}
        >
          Cancelar
        </Button>
        <Button variant="danger" onClick={handleDelete} disabled={deleting}>
          {deleting ? "Borrando..." : "Borrar"}
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
