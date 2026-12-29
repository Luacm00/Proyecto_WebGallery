import { useState } from "react";
import { Nav } from "react-bootstrap";
import { useAuth } from "../auth/AuthProvider";
import AdminArtistas from "../admin/AdminArtistas";
import AdminObras from "../admin/AdminObras";
import AdminCategorias from "../admin/AdminCategorias";

const TABS = [
  { key: "artistas", label: "Artistas", icon: "bi-people" },
  { key: "obras", label: "Obras", icon: "bi-images" },
  { key: "categorias", label: "Categorías", icon: "bi-tags" },
];

export default function Admin() {
  const { session } = useAuth();
  const [tab, setTab] = useState("artistas");
  const token = session?.access_token;

  return (
    <div className="container my-5">
      <h1 className="h3 mb-4">Panel de administración</h1>

      <Nav variant="tabs" className="mb-4">
        {TABS.map((t) => (
          <Nav.Item key={t.key}>
            <Nav.Link
              active={tab === t.key}
              onClick={() => setTab(t.key)}
              role="button"
            >
              <i className={`bi ${t.icon} me-1`}></i>
              {t.label}
            </Nav.Link>
          </Nav.Item>
        ))}
      </Nav>

      {tab === "artistas" && <AdminArtistas token={token} />}
      {tab === "obras" && <AdminObras token={token} />}
      {tab === "categorias" && <AdminCategorias token={token} />}
    </div>
  );
}
