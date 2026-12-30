import { useState } from "react";
import { Alert, Badge, Button, Card, Form, Modal } from "react-bootstrap";
import { useQueryClient } from "@tanstack/react-query";
import { useAdminArtworks, adminKeys } from "./queries";
import { apiFetch } from "../lib/api";
import Cargando from "../componentes/estado/Cargando";
import ErrorCarga from "../componentes/estado/ErrorCarga";

const STATUS_BADGE = {
  pending: { text: "Pendiente", bg: "warning" },
  approved: { text: "Aprobada", bg: "success" },
  rejected: { text: "Rechazada", bg: "danger" },
  hidden: { text: "Oculta", bg: "dark" },
};

export default function AdminObras({ token }) {
  const [filter, setFilter] = useState("pending");
  const {
    data: obras,
    isLoading,
    isError,
    refetch,
  } = useAdminArtworks(token, filter);
  const queryClient = useQueryClient();
  const [acting, setActing] = useState(null);
  const [error, setError] = useState(null);
  const [rejectModal, setRejectModal] = useState(null);

  async function approve(id) {
    setActing(id);
    setError(null);
    try {
      await apiFetch(`/admin/artworks/${id}/approve`, {
        token,
        method: "PUT",
        body: JSON.stringify({}),
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setActing(null);
    }
  }

  async function reject(id, reason) {
    setActing(id);
    setError(null);
    try {
      await apiFetch(`/admin/artworks/${id}/reject`, {
        token,
        method: "PUT",
        body: JSON.stringify({ reason }),
      });
      setRejectModal(null);
      queryClient.invalidateQueries({ queryKey: adminKeys.artworks });
    } catch (err) {
      setError(err.message);
    } finally {
      setActing(null);
    }
  }

  return (
    <>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h5 className="mb-0">Obras</h5>
        <Form.Select
          size="sm"
          style={{ width: 180 }}
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="pending">Pendientes</option>
          <option value="approved">Aprobadas</option>
          <option value="rejected">Rechazadas</option>
        </Form.Select>
      </div>

      {error && (
        <Alert variant="danger" dismissible onClose={() => setError(null)}>
          {error}
        </Alert>
      )}
      {isLoading && <Cargando />}
      {isError && <ErrorCarga onReintentar={refetch} />}

      {obras && obras.length === 0 && (
        <p className="text-muted text-center py-4">
          No hay obras{" "}
          {filter === "pending"
            ? "pendientes de revisión"
            : `con estado "${filter}"`}
          .
        </p>
      )}

      {obras && obras.length > 0 && (
        <div className="row g-3">
          {obras.map((obra) => {
            const badge = STATUS_BADGE[obra.status] ?? {
              text: obra.status,
              bg: "secondary",
            };
            const isActing = acting === obra.id;
            return (
              <div key={obra.id} className="col-12 col-md-6 col-lg-4">
                <Card>
                  <div
                    style={{
                      aspectRatio: "4/3",
                      backgroundColor: obra.dominantColor ?? "#eee",
                      overflow: "hidden",
                    }}
                  >
                    {obra.imageUrl && (
                      <img
                        src={obra.imageUrl}
                        alt={obra.title}
                        className="w-100 h-100"
                        style={{ objectFit: "cover" }}
                        loading="lazy"
                      />
                    )}
                  </div>
                  <Card.Body>
                    <Card.Title className="h6">{obra.title}</Card.Title>
                    <p className="small text-muted mb-1">
                      <i className="bi bi-person me-1"></i>
                      {obra.artist.displayName}
                    </p>
                    {obra.category && (
                      <p className="small text-muted mb-1">
                        <i className="bi bi-tag me-1"></i>
                        {obra.category}
                      </p>
                    )}
                    {obra.description && (
                      <p
                        className="small mb-2"
                        style={{ maxHeight: 60, overflow: "hidden" }}
                      >
                        {obra.description}
                      </p>
                    )}
                    <Badge bg={badge.bg} className="mb-2">
                      {badge.text}
                    </Badge>
                    {obra.rejectReason && (
                      <p className="small text-danger mb-2">
                        <i className="bi bi-exclamation-circle me-1"></i>
                        {obra.rejectReason}
                      </p>
                    )}
                    <div className="d-flex gap-1">
                      {obra.status !== "approved" && (
                        <Button
                          size="sm"
                          variant="outline-success"
                          disabled={isActing}
                          onClick={() => approve(obra.id)}
                        >
                          {isActing ? "..." : "Aprobar"}
                        </Button>
                      )}
                      {obra.status !== "rejected" && (
                        <Button
                          size="sm"
                          variant="outline-danger"
                          disabled={isActing}
                          onClick={() => setRejectModal(obra)}
                        >
                          Rechazar
                        </Button>
                      )}
                    </div>
                  </Card.Body>
                </Card>
              </div>
            );
          })}
        </div>
      )}

      {rejectModal && (
        <ModalRechazar
          obra={rejectModal}
          onReject={(reason) => reject(rejectModal.id, reason)}
          onClose={() => setRejectModal(null)}
          loading={!!acting}
        />
      )}
    </>
  );
}

function ModalRechazar({ obra, onReject, onClose, loading }) {
  const [reason, setReason] = useState("");

  return (
    <Modal show onHide={onClose} centered>
      <Modal.Header closeButton>
        <Modal.Title>Rechazar obra</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <p>
          Vas a rechazar <strong>"{obra.title}"</strong> de{" "}
          {obra.artist.displayName}.
        </p>
        <Form.Group>
          <Form.Label>Motivo del rechazo</Form.Label>
          <Form.Control
            as="textarea"
            rows={3}
            minLength={5}
            maxLength={500}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Explica por qué se rechaza esta obra..."
            disabled={loading}
          />
          <Form.Text className="text-muted">
            El artista verá este mensaje en su panel.
          </Form.Text>
        </Form.Group>
      </Modal.Body>
      <Modal.Footer>
        <Button
          variant="outline-secondary"
          onClick={onClose}
          disabled={loading}
        >
          Cancelar
        </Button>
        <Button
          variant="danger"
          onClick={() => onReject(reason)}
          disabled={reason.length < 5 || loading}
        >
          {loading ? "Rechazando..." : "Rechazar"}
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
