import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import { useState } from "react";
import { apiFetch } from "../lib/api";
import { Alert, Form, Button, Card } from "react-bootstrap";

export default function Perfil() {
  const { profile, session, signOut } = useAuth();
  const navigate = useNavigate();
  const token = session?.access_token;

  //Campos editables
  const [displayName, setDisplayName] = useState(profile.displayName ?? "");
  const [fullName, setFullName] = useState(profile.fullName ?? "");
  const [phone, setPhone] = useState(profile.phone ?? "");
  const [city, setCity] = useState(profile.city ?? "");
  const [bio, setBio] = useState(profile.bio ?? "");
  const [whatsappPublic, setWhatsappPublic] = useState(
    profile.whatsappPublic ?? false,
  );

  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState(null);

  //Zona peligrosa
  const [confirmText, setConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(null);

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(false);

    try {
      const body = {};
      if (displayName !== (profile.displayName ?? ""))
        body.displayName = displayName;
      if (fullName !== (profile.fullName ?? "")) body.fullName = fullName;
      if (phone !== (profile.phone ?? "")) body.phone = phone;
      if (city !== (profile.city ?? "")) body.city = city;
      if (bio !== (profile.bio ?? "")) body.bio = bio;
      if (whatsappPublic !== (profile.whatsappPublic ?? false))
        body.whatsappPublic = whatsappPublic;
      if (Object.keys(body).length === 0) {
        setSuccess(true);
        setSaving(false);
        return;
      }

      await apiFetch("/me/profile", {
        token,
        method: "PUT",
        body: JSON.stringify(body),
      });

      setSuccess(true);
    } catch (err) {
      setError(err.message || "Error al guardar");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (confirmText !== "BORRAR") return;
    setDeleting(true);
    setDeleteError(null);

    try {
      await apiFetch("/me", {
        token,
        method: "DELETE",
        body: JSON.stringify({ confirm: true }),
      });

      await logout();
      navigate("/");
    } catch (err) {
      setDeleteError(err.message || "Error al borrar la cuenta");
      setDeleting(false);
    }
  }

  return (
    <div className="container my-5" style={{ maxWidth: 600 }}>
      <h1 className="h3 mb-4">Mi perfil</h1>

      <Form onSubmit={handleSave}>
        <Form.Group className="mb-3">
          <Form.Label>Nombre artístico</Form.Label>
          <Form.Control
            type="text"
            minLength={2}
            maxLength={60}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            required
            disabled={saving}
          />
        </Form.Group>

        <Form.Group className="mb-3">
          <Form.Label>Nombre completo</Form.Label>
          <Form.Control
            type="text"
            minLength={3}
            maxLength={120}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            disabled
          />
        </Form.Group>

        <Form.Group className="mb-3">
          <Form.Label>Teléfono (formato internacional)</Form.Label>
          <Form.Control
            type="tel"
            placeholder="+573001234567"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            disabled={saving}
          />
          <Form.Text className="text-muted">
            Incluye el código de país, ej: +57 para Colombia.
          </Form.Text>
        </Form.Group>

        <Form.Group className="mb-3">
          <Form.Label>Ciudad</Form.Label>
          <Form.Control
            type="text"
            maxLength={80}
            value={city}
            onChange={(e) => setCity(e.target.value)}
            disabled={saving}
          />
        </Form.Group>

        <Form.Group className="mb-3">
          <Form.Label>Biografía</Form.Label>
          <Form.Control
            as="textarea"
            rows={4}
            maxLength={1000}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            disabled={saving}
          />
          <Form.Text className="text-muted">
            {bio.length}/1000 caracteres
          </Form.Text>
        </Form.Group>

        <Card className="mb-3">
          <Card.Body>
            <Form.Check
              type="switch"
              id="whatsapp-switch"
              label="Permitir que los visitantes me contacten por WhatsApp"
              checked={whatsappPublic}
              onChange={(e) => setWhatsappPublic(e.target.checked)}
              disabled={saving}
            />
            <small className="text-muted d-block mt-2">
              Al activar esta opción, tu número de teléfono será visible en tu
              perfil público para que los visitantes puedan contactarte por
              WhatsApp. Puedes desactivarlo en cualquier momento. Tratamiento de
              datos conforme a la Ley 1581 de 2012 (Habeas Data). Consulta
              nuestra{" "}
              <a href="/privacidad" target="_blank" rel="noopener noreferrer">
                política de privacidad
              </a>
              .
            </small>
          </Card.Body>
        </Card>

        {error && <Alert variant="danger">{error}</Alert>}
        {success && (
          <Alert variant="success">Perfil actualizado correctamente.</Alert>
        )}

        <Button variant="dark" type="submit" disabled={saving}>
          {saving ? "Guardando..." : "Guardar cambios"}
        </Button>
      </Form>

      {/* Zona peligrosa */}
      <hr className="my-5" />
      <Card border="danger">
        <Card.Body>
          <h5 className="text-danger mb-3">Zona peligrosa</h5>
          <p className="mb-2">
            Borrar tu cuenta eliminará tu perfil, todas tus obras y sus
            imágenes. Esta acción <strong>no se puede deshacer</strong>.
          </p>
          <Form.Group className="mb-3">
            <Form.Label>
              Escribe <strong>BORRAR</strong> para confirmar:
            </Form.Label>
            <Form.Control
              type="text"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="BORRAR"
              disabled={deleting}
              style={{ maxWidth: 200 }}
            />
          </Form.Group>
          {deleteError && <Alert variant="danger">{deleteError}</Alert>}
          <Button
            variant="danger"
            onClick={handleDelete}
            disabled={confirmText !== "BORRAR" || deleting}
          >
            {deleting ? "Borrando..." : "Borrar mi cuenta"}
          </Button>
        </Card.Body>
      </Card>
    </div>
  );
}
