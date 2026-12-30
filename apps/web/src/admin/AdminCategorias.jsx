import { useState } from "react";
import { Alert, Badge, Button, Form, Modal, Table } from "react-bootstrap";
import { useQueryClient } from "@tanstack/react-query";
import { useAdminCategories, adminKeys } from "./queries";
import { apiFetch } from "../lib/api";
import Cargando from "../componentes/estado/Cargando";
import ErrorCarga from "../componentes/estado/ErrorCarga";

export default function AdminCategorias({ token }) {
  const {
    data: categories,
    isLoading,
    isError,
    refetch,
  } = useAdminCategories(token);
  const queryClient = useQueryClient();
  const [modal, setModal] = useState(null); // "crear" | category object (editar)
  const [acting, setActing] = useState(null);
  const [error, setError] = useState(null);

  async function toggleActive(cat) {
    setActing(cat.id);
    setError(null);
    try {
      await apiFetch(`/admin/categories/${cat.id}`, {
        token,
        method: "PUT",
        body: JSON.stringify({ active: !cat.active }),
      });
      queryClient.invalidateQueries({ queryKey: adminKeys.categories });
    } catch (err) {
      setError(err.message);
    } finally {
      setActing(null);
    }
  }

  function onSaved() {
    setModal(null);
    queryClient.invalidateQueries({ queryKey: adminKeys.categories });
  }

  return (
    <>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h5 className="mb-0">Categorías</h5>
        <Button size="sm" variant="dark" onClick={() => setModal("crear")}>
          <i className="bi bi-plus-lg me-1"></i> Nueva
        </Button>
      </div>

      {error && (
        <Alert variant="danger" dismissible onClose={() => setError(null)}>
          {error}
        </Alert>
      )}
      {isLoading && <Cargando />}
      {isError && <ErrorCarga onReintentar={refetch} />}

      {categories && categories.length === 0 && (
        <p className="text-muted text-center py-4">No hay categorías.</p>
      )}

      {categories && categories.length > 0 && (
        <Table responsive hover>
          <thead>
            <tr>
              <th>Nombre</th>
              <th>Slug</th>
              <th>Estado</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {categories.map((cat) => (
              <tr key={cat.id}>
                <td>{cat.name}</td>
                <td>
                  <code>{cat.slug}</code>
                </td>
                <td>
                  <Badge bg={cat.active ? "success" : "secondary"}>
                    {cat.active ? "Activa" : "Inactiva"}
                  </Badge>
                </td>
                <td>
                  <Button
                    size="sm"
                    variant="outline-secondary"
                    className="me-1"
                    onClick={() => setModal(cat)}
                  >
                    <i className="bi bi-pencil"></i>
                  </Button>
                  <Button
                    size="sm"
                    variant={cat.active ? "outline-warning" : "outline-success"}
                    disabled={acting === cat.id}
                    onClick={() => toggleActive(cat)}
                  >
                    {acting === cat.id
                      ? "..."
                      : cat.active
                        ? "Desactivar"
                        : "Activar"}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}

      {modal === "crear" && (
        <ModalCategoria
          token={token}
          onSaved={onSaved}
          onClose={() => setModal(null)}
        />
      )}
      {modal && modal !== "crear" && (
        <ModalCategoria
          token={token}
          category={modal}
          onSaved={onSaved}
          onClose={() => setModal(null)}
        />
      )}
    </>
  );
}

function ModalCategoria({ token, category, onSaved, onClose }) {
  const isEdit = !!category;
  const [name, setName] = useState(category?.name ?? "");
  const [slug, setSlug] = useState(category?.slug ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  function generateSlug(value) {
    return value
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
  }

  function handleNameChange(value) {
    setName(value);
    if (!isEdit) {
      setSlug(generateSlug(value));
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError(null);

    try {
      if (isEdit) {
        const body = {};
        if (name !== category.name) body.name = name;
        if (slug !== category.slug) body.slug = slug;
        if (Object.keys(body).length === 0) {
          onClose();
          return;
        }
        await apiFetch(`/admin/categories/${category.id}`, {
          token,
          method: "PUT",
          body: JSON.stringify(body),
        });
      } else {
        await apiFetch("/admin/categories", {
          token,
          method: "POST",
          body: JSON.stringify({ name, slug }),
        });
      }
      onSaved();
    } catch (err) {
      setError(err.message || "Error al guardar");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal show onHide={onClose} centered>
      <Modal.Header closeButton>
        <Modal.Title>
          {isEdit ? "Editar categoría" : "Nueva categoría"}
        </Modal.Title>
      </Modal.Header>
      <Form onSubmit={handleSubmit}>
        <Modal.Body>
          <Form.Group className="mb-3">
            <Form.Label>Nombre</Form.Label>
            <Form.Control
              type="text"
              minLength={2}
              maxLength={60}
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              required
              disabled={saving}
            />
          </Form.Group>
          <Form.Group className="mb-3">
            <Form.Label>Slug</Form.Label>
            <Form.Control
              type="text"
              minLength={2}
              maxLength={60}
              pattern="^[a-z0-9-]+$"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              required
              disabled={saving}
            />
            <Form.Text className="text-muted">
              Solo letras minúsculas, números y guiones. Se usa en la URL.
            </Form.Text>
          </Form.Group>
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
            {saving ? "Guardando..." : isEdit ? "Guardar" : "Crear"}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
}
