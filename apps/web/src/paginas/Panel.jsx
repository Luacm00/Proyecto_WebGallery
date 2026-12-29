import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import { useMyArtworks } from "../panel/queries";
import Cargando from "../componentes/estado/Cargando";
import ErrorCarga from "../componentes/estado/ErrorCarga";

const ESTADO_PERFIL = {
  pending: { texto: "En revisión", clase: "warning" },
  approved: { texto: "Aprobado", clase: "success" },
  suspended: { texto: "Suspendido", clase: "danger" },
};

const ESTADO_OBRA = {
  uploading: { texto: "Subiendo", clase: "secondary" },
  pending: { texto: "En revisión", clase: "warning" },
  approved: { texto: "Aprobada", clase: "success" },
  rejected: { texto: "Rechazada", clase: "danger" },
  hidden: { texto: "Oculta", clase: "dark" },
};

export default function Panel() {
  const { profile, session } = useAuth();
  const {
    data: obras,
    isLoading,
    isError,
    refetch,
  } = useMyArtworks(session?.access_token);

  const estado = ESTADO_PERFIL[profile.status] ?? {
    texto: profile.status,
    clase: "secondary",
  };

  return (
    <div className="container my-5">
      {/*Cabecera*/}
      <div className="d-flex justify-content-between align-items-start mb-4">
        <div>
          <h1 className="h3 mb-1">Hola, {profile.displayName}</h1>
          <p className="mb-0">
            Estado:{" "}
            <span className={`badge bg-${estado.clase}`}>{estado.texto}</span>
          </p>
        </div>
        {profile.status === "approved" && (
          <Link to="/panel/subir" className="btn btn-dark">
            <i className="bi bi-plus-lg me-1"></i> Subir obra
          </Link>
        )}
      </div>

      {/*Lista de obras*/}
      {isLoading && <Cargando />}
      {isError && <ErrorCarga onReintentar={refetch} />}
      {obras && obras.length === 0 && (
        <div className="text-center text-muted py-5">
          <i className="bi bi-easel fs-1 d-block mb-2"></i>
          <p>Aún no tienes obras.</p>
          {profile.status === "approved" && (
            <Link to="/panel/subir" className="btn btn-outline-dark">
              Subir tu primera obra
            </Link>
          )}
        </div>
      )}
      {obras && obras.length > 0 && (
        <div className="row g-3">
          {obras.map((obra) => (
            <ObraPanel key={obra.id} obra={obra} />
          ))}
        </div>
      )}
    </div>
  );
}

function ObraPanel({ obra }) {
  const badge = ESTADO_OBRA[obra.status] ?? {
    texto: obra.status,
    clase: "secondary",
  };

  return (
    <div className="col-6 col-md-4 col-lg-3">
      <div className="card h-100">
        {/*Miniatura con color dominante como fondo mientras carga */}
        <div
          className="card-img-top"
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
        <div className="card-body p-2">
          <h6 className="card-title mb-1 text-truncate">{obra.title}</h6>
          <span className={`badge bg-${badge.clase}`}>{badge.texto}</span>
          {obra.status === "rejected" && obra.rejectReason && (
            <p className="text-danger small mt-1 mb-0">
              <i className="bi bi-exclamation-circle me-1"></i>
              {obra.rejectReason}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
