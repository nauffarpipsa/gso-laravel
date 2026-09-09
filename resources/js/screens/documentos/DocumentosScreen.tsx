import { isAxiosError } from 'axios';
import { useState } from 'react';
import { Navigate } from 'react-router';
import { api } from '../../lib/api';
import { useScreenAccess } from '../../hooks/useScreenAccess';
import { useAuthStore } from '../../stores/auth';
import { CommentModal } from './components/CommentModal';
import { DocumentoDetalleModal } from './components/DocumentoDetalleModal';
import { DocumentosGrid } from './components/DocumentosGrid';
import { DocumentosToolbar } from './components/DocumentosToolbar';
import { useDocumentos } from './hooks/useDocumentos';
import { authTypeOf } from './lib/documentoStatus';
import type { AuthorizationDetail, DocumentoRow } from './lib/types';

function actionMessage(error: unknown, fallback: string): string {
  if (isAxiosError(error)) {
    const data = error.response?.data as { message?: string } | undefined;
    if (data?.message != null && data.message !== '') {
      return data.message;
    }
  }

  return fallback;
}

export function DocumentosScreen() {
  const tenant = useAuthStore((s) => s.tenant);
  const allowed = useScreenAccess('/documentos') && tenant?.features.autorizaciones !== false;
  const [selected, setSelected] = useState<DocumentoRow | null>(null);
  const [activeTab, setActiveTab] = useState(0);
  const [busy, setBusy] = useState(false);
  const [detailMessage, setDetailMessage] = useState<string | null>(null);
  const [commentMode, setCommentMode] = useState<'authorize' | 'refuse' | null>(null);
  const [commentAuth, setCommentAuth] = useState<AuthorizationDetail | null>(null);
  const [comment, setComment] = useState('');
  const [commentError, setCommentError] = useState<string | null>(null);

  const { filters, setFilters, rows, loading, error, load } = useDocumentos(selected != null, allowed);

  if (!allowed) {
    return <Navigate to="/" replace />;
  }

  function openRow(row: DocumentoRow) {
    const first = row.authorization_detail[0];
    setSelected(row);
    setActiveTab(first != null ? authTypeOf(first) : 0);
    setDetailMessage(null);
  }

  function closeDetail() {
    setSelected(null);
    setCommentMode(null);
    setCommentAuth(null);
    setDetailMessage(null);
  }

  async function confirmComment() {
    if (selected == null || commentAuth == null || commentMode == null) {
      return;
    }
    const trimmed = comment.trim();
    if (trimmed === '') {
      setCommentError('El comentario es requerido');
      return;
    }

    setBusy(true);
    setCommentError(null);
    try {
      const id = String(selected.id);
      const authorizationType = String(commentAuth.authorization_type);
      if (commentMode === 'authorize') {
        await api.put(`/documentos/${id}/authorize`, {
          authorization_type: authorizationType,
          comment: trimmed,
          path_file: selected.path_file || undefined,
        });
      } else {
        await api.put(`/documentos/${id}/refuse`, {
          authorization_type: authorizationType,
          comment: trimmed,
        });
      }
      setCommentMode(null);
      setCommentAuth(null);
      closeDetail();
      await load();
    } catch (err) {
      setCommentError(actionMessage(err, 'Error al procesar la solicitud'));
    } finally {
      setBusy(false);
    }
  }

  async function uploadPdf(auth: AuthorizationDetail, file: File) {
    if (selected == null) {
      return;
    }
    if (file.type !== 'application/pdf') {
      setDetailMessage('Por favor seleccione un archivo PDF');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setDetailMessage('El archivo es demasiado grande. Máximo 10MB permitido');
      return;
    }

    setBusy(true);
    setDetailMessage(null);
    const body = new FormData();
    body.append('pdf_file', file);
    body.append('auth_type', String(auth.authorization_type));
    body.append('document_number', selected.number);
    try {
      const res = await api.post<{ data: { path_file: string } }>(`/documentos/${selected.id}/pdf`, body);
      const pathFile = res.data.data.path_file;
      setSelected({ ...selected, path_file: pathFile });
      setDetailMessage('PDF cargado exitosamente');
    } catch (err) {
      setDetailMessage(actionMessage(err, 'Error al cargar el PDF'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div id="kt_app_toolbar" className="app-toolbar py-3 py-lg-6">
        <div id="kt_app_toolbar_container" className="app-container container-fluid d-flex flex-stack">
          <div className="page-title d-flex flex-column justify-content-center flex-wrap me-3">
            <h1 className="page-heading d-flex text-gray-900 fw-bold fs-3 flex-column justify-content-center my-0">
              Autorizaciones
            </h1>
            <ul className="breadcrumb breadcrumb-separatorless fw-semibold fs-7 my-0 pt-1">
              <li className="breadcrumb-item text-muted">GSO</li>
              <li className="breadcrumb-item">
                <span className="bullet bg-gray-500 w-5px h-2px"></span>
              </li>
              <li className="breadcrumb-item text-muted">Documentos</li>
            </ul>
          </div>
        </div>
      </div>
      <div id="kt_app_content" className="app-content flex-column-fluid">
        <div id="kt_app_content_container" className="app-container container-fluid">
          <div className="card">
            <DocumentosToolbar
              filters={filters}
              loading={loading}
              onChange={(patch) => setFilters((prev) => ({ ...prev, ...patch }))}
              onSearch={() => void load()}
            />
            <div className="card-body py-4">
              {error != null ? <div className="alert alert-danger">{error}</div> : null}
              {loading ? <div className="text-muted mb-3">Cargando documentos…</div> : null}
              <DocumentosGrid rows={rows} onOpen={openRow} />
            </div>
          </div>
        </div>
      </div>

      {selected != null ? (
        <DocumentoDetalleModal
          row={selected}
          activeTab={activeTab}
          busy={busy}
          message={detailMessage}
          onTab={setActiveTab}
          onClose={closeDetail}
          onAuthorize={(auth) => {
            setCommentMode('authorize');
            setCommentAuth(auth);
            setComment('Autorizado por GSO');
            setCommentError(null);
          }}
          onRefuse={(auth) => {
            setCommentMode('refuse');
            setCommentAuth(auth);
            setComment('');
            setCommentError(null);
          }}
          onUploadPdf={(auth, file) => void uploadPdf(auth, file)}
        />
      ) : null}

      {commentMode != null ? (
        <CommentModal
          mode={commentMode}
          comment={comment}
          busy={busy}
          error={commentError}
          onComment={setComment}
          onClose={() => {
            setCommentMode(null);
            setCommentAuth(null);
          }}
          onConfirm={() => void confirmComment()}
        />
      ) : null}
    </>
  );
}
