import { useState } from "react";
import { Alert, Badge, Button, Form, Table } from "react-bootstrap";
import { useQueryClient } from "@tanstack/react-query";
import { useAdminArtists, adminKeys } from "./queries";
import { apiFetch } from "../lib/api";
import Cargando from "../componentes/estado/Cargando";
import ErrorCarga from "../componentes/estado/ErrorCarga";

const STATUS_BADGE = {
  pending: { text: "Pendiente", bg: "warning" },
  approved: { text: "Aprobado", bg: "success" },
  suspended: { text: "Suspendido", bg: "danger" },
};

export default function AdminArtistas({ token }) {
  const [filter, setFilter] = useState("");
  const {
    data: artists,
    isLoading,
    isError,
    refetch,
  } = useAdminArtists(token, filter);
  const queryClient = useQueryClient();
  const [acting, setActing] = useState(null);
  const [error, setError] = useState(null);

  async function changeStatus(id, status) {
    setActing(id);
    setError(null);
    try {
      await apiFetch(`/admin/artists/${id}/status`, {
        token,
        method: "PUT",
        body: JSON.stringify({ status }),
      });
      queryClient.invalidateQueries({ queryKey: adminKeys.artists });
    } catch (err) {
      setError(err.message);
    } finally {
      setActing(null);
    }
  }

  return (
    <>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h5 className="mb-0">Artistas</h5>
        <Form.Select
          size="sm"
          style={{ width: 180 }}
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="">Todos</option>
          <option value="pending">Pendientes</option>
          <option value="approved">Aprobados</option>
          <option value="suspended">Suspendidos</option>
        </Form.Select>
      </div>

      {error && (
        <Alert variant="danger" dismissible onClose={() => setError(null)}>
          {error}
        </Alert>
      )}
      {isLoading && <Cargando />}
      {isError && <ErrorCarga onReintentar={refetch} />}

      {artists && artists.length === 0 && (
        <p className="text-muted text-center py-4">
          No hay artistas{filter ? ` con estado "${filter}"` : ""}.
        </p>
      )}

      {artists && artists.length > 0 && (
        <Table responsive hover>
          <thead>
            <tr>
              <th>Nombre</th>
              <th>Email</th>
              <th>Ciudad</th>
              <th>Estado</th>
              <th>Registro</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {artists.map((a) => {
              const badge = STATUS_BADGE[a.status] ?? {
                text: a.status,
                bg: "secondary",
              };
              const isActing = acting === a.id;
              return (
                <tr key={a.id}>
                  <td>
                    <strong>{a.displayName}</strong>
                    {a.fullName && <br />}
                    {a.fullName && (
                      <small className="text-muted">{a.fullName}</small>
                    )}
                  </td>
                  <td>{a.email}</td>
                  <td>{a.city ?? "—"}</td>
                  <td>
                    <Badge bg={badge.bg}>{badge.text}</Badge>
                  </td>
                  <td>
                    <small>{new Date(a.createdAt).toLocaleDateString()}</small>
                  </td>
                  <td>
                    {a.status !== "approved" && (
                      <Button
                        size="sm"
                        variant="outline-success"
                        className="me-1"
                        disabled={isActing}
                        onClick={() => changeStatus(a.id, "approved")}
                      >
                        {isActing ? "..." : "Aprobar"}
                      </Button>
                    )}
                    {a.status !== "suspended" && (
                      <Button
                        size="sm"
                        variant="outline-danger"
                        disabled={isActing}
                        onClick={() => changeStatus(a.id, "suspended")}
                      >
                        {isActing ? "..." : "Suspender"}
                      </Button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      )}
    </>
  );
}
