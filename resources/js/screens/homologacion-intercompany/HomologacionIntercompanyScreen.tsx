import {
  ColumnDirective,
  ColumnsDirective,
  Edit,
  Filter,
  GridComponent,
  Inject,
  Page,
  Resize,
  Search,
  Selection,
  Sort,
} from '@syncfusion/ej2-react-grids';
import axios from 'axios';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ConfirmQuestionModal } from '../../components/ConfirmQuestionModal';
import { KeenIcon } from '../../components/KeenIcon';
import { usePermission } from '../../hooks/usePermission';
import { useScreenAccess } from '../../hooks/useScreenAccess';
import { ExcelPreviewModal } from './components/ExcelPreviewModal';
import './homologacion-intercompany.css';
import { downloadMappingTemplate, parseMappingExcel } from './lib/excel';
import {
  createMappingsBulk,
  deleteMappingsBulk,
  fetchMappings,
  toPayload,
  updateMappingsBulk,
} from './lib/mappingsApi';
import { isRowModified, snapshot, toModel, validateRow } from './lib/rowModel';
import type { MappingFieldKey, MappingPayload, MappingRow } from './types';
import { MAPPING_FIELDS, PERM } from './types';

function apiErrorMessage(err: unknown, fallback: string): string {
  if (axios.isAxiosError(err)) {
    const msg = err.response?.data?.message;
    if (typeof msg === 'string' && msg !== '') {
      return msg;
    }
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}

function IdCell(props: MappingRow) {
  if (props._isNew) {
    return <span className="badge badge-light-primary">Nuevo</span>;
  }
  return <>{props.mappingId}</>;
}

export function HomologacionIntercompanyScreen() {
  const allowed = useScreenAccess('/homologacion-intercompany');
  const canDownload = usePermission(PERM.download);
  const canUpload = usePermission(PERM.upload);
  const canAdd = usePermission(PERM.add);
  const canDelete = usePermission(PERM.delete);
  const canSave = usePermission(PERM.save);
  const canEdit = canSave || canAdd;

  const gridRef = useRef<GridComponent | null>(null);
  const [rows, setRows] = useState<MappingRow[]>([]);
  const [originals, setOriginals] = useState<Map<string, Record<MappingFieldKey, string | boolean>>>(
    () => new Map(),
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState<{ type: 'success' | 'danger' | 'warning'; text: string } | null>(
    null,
  );
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewRows, setPreviewRows] = useState<MappingPayload[]>([]);
  const [deletePlan, setDeletePlan] = useState<
    | { mode: 'one'; mappingId: number }
    | { mode: 'many'; persisted: number[]; news: string[]; total: number }
    | null
  >(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const pendingCount = useMemo(
    () => rows.filter((r) => isRowModified(r, originals.get(r._rowId))).length,
    [rows, originals],
  );

  async function reload(signal?: AbortSignal): Promise<void> {
    const data = await fetchMappings(signal);
    const nextOriginals = new Map<string, Record<MappingFieldKey, string | boolean>>();
    const models = data
      .map((r) => {
        const model = toModel(r, false);
        nextOriginals.set(model._rowId, snapshot(model));
        return model;
      })
      .sort((a, b) => a.mappingId - b.mappingId);
    setRows(models);
    setOriginals(nextOriginals);
    setSelectedIds(new Set());
  }

  useEffect(() => {
    if (!allowed) {
      setLoading(false);
      return;
    }
    const ac = new AbortController();
    setLoading(true);
    setError('');
    reload(ac.signal)
      .catch((err: unknown) => {
        if (ac.signal.aborted) {
          return;
        }
        setError(apiErrorMessage(err, 'No se pudieron cargar las homologaciones.'));
        setRows([]);
      })
      .finally(() => {
        if (!ac.signal.aborted) {
          setLoading(false);
        }
      });
    return () => ac.abort();
  }, [allowed]);

  useEffect(() => {
    gridRef.current?.search(search);
  }, [search]);

  function applyRowClass(args: { row?: Element; data?: MappingRow }): void {
    if (!args.row || !args.data) {
      return;
    }
    args.row.classList.toggle('row-new', args.data._isNew);
    args.row.classList.toggle(
      'row-modified',
      !args.data._isNew && isRowModified(args.data, originals.get(args.data._rowId)),
    );
  }

  function onCellSave(args: {
    rowData?: MappingRow;
    columnName?: string;
    value?: unknown;
    cell?: Element;
  }): void {
    const rowId = args.rowData?._rowId;
    const field = args.columnName as MappingFieldKey | undefined;
    if (!rowId || !field || !MAPPING_FIELDS.some((f) => f.key === field)) {
      return;
    }

    setRows((prev) =>
      prev.map((row) => {
        if (row._rowId !== rowId) {
          return row;
        }
        const def = MAPPING_FIELDS.find((f) => f.key === field);
        if (def?.boolean) {
          return { ...row, [field]: Boolean(args.value) };
        }
        return { ...row, [field]: String(args.value ?? '') };
      }),
    );
  }

  function addRow(): void {
    if (!canAdd) {
      return;
    }
    const model = toModel({}, true);
    setRows((prev) => [model, ...prev]);
    setSearch('');
    gridRef.current?.search('');
  }

  function removeOne(row: MappingRow): void {
    if (!canDelete) {
      return;
    }
    if (row._isNew) {
      setRows((prev) => prev.filter((r) => r._rowId !== row._rowId));
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(row._rowId);
        return next;
      });
      return;
    }
    setDeletePlan({ mode: 'one', mappingId: row.mappingId });
  }

  function deleteSelected(): void {
    if (!canDelete || selectedIds.size === 0) {
      return;
    }
    const selected = rows.filter((r) => selectedIds.has(r._rowId));
    const persisted = selected.filter((r) => !r._isNew).map((r) => r.mappingId);
    const news = selected.filter((r) => r._isNew).map((r) => r._rowId);

    if (persisted.length === 0 && news.length === 0) {
      return;
    }
    if (persisted.length === 0) {
      setRows((prev) => prev.filter((r) => !news.includes(r._rowId)));
      setSelectedIds(new Set());
      setMessage({ type: 'success', text: 'Eliminación completada.' });
      return;
    }
    setDeletePlan({ mode: 'many', persisted, news, total: selected.length });
  }

  async function confirmDelete(): Promise<void> {
    if (!deletePlan) {
      return;
    }
    setSaving(true);
    setMessage(null);
    try {
      if (deletePlan.mode === 'one') {
        await deleteMappingsBulk([deletePlan.mappingId]);
        await reload();
        setMessage({ type: 'success', text: 'Registro eliminado.' });
      } else {
        if (deletePlan.persisted.length > 0) {
          await deleteMappingsBulk(deletePlan.persisted);
        }
        if (deletePlan.news.length > 0) {
          setRows((prev) => prev.filter((r) => !deletePlan.news.includes(r._rowId)));
        }
        if (deletePlan.persisted.length > 0) {
          await reload();
        }
        setSelectedIds(new Set());
        setMessage({ type: 'success', text: 'Eliminación completada.' });
      }
      setDeletePlan(null);
    } catch (err) {
      setMessage({ type: 'danger', text: apiErrorMessage(err, 'No se pudo eliminar.') });
    } finally {
      setSaving(false);
    }
  }

  const deleteMessage =
    deletePlan?.mode === 'one'
      ? '¿Está seguro de que desea eliminar permanentemente este registro?'
      : deletePlan?.mode === 'many'
        ? `¿Está seguro de que desea eliminar los ${deletePlan.total} registro(s) seleccionado(s)? Esta acción no se puede deshacer.`
        : '';

  async function saveChanges(): Promise<void> {
    if (!canSave) {
      return;
    }
    try {
      gridRef.current?.endEdit();
    } catch {
      /* noop */
    }

    const dirty = rows.filter((r) => isRowModified(r, originals.get(r._rowId)));
    if (dirty.length === 0) {
      setMessage({ type: 'warning', text: 'No hay cambios pendientes.' });
      return;
    }

    for (const row of dirty) {
      const invalid = validateRow(row);
      if (invalid.length > 0) {
        setMessage({
          type: 'danger',
          text: 'Hay filas incompletas. Complete Compañía Nueva/Anterior y Códigos.',
        });
        return;
      }
    }

    const creates = dirty.filter((r) => r._isNew).map(toPayload);
    const updates = dirty.filter((r) => !r._isNew).map(toPayload);

    setSaving(true);
    setMessage(null);
    try {
      if (creates.length > 0) {
        await createMappingsBulk(creates);
      }
      if (updates.length > 0) {
        await updateMappingsBulk(updates);
      }
      await reload();
      setMessage({
        type: 'success',
        text: `Guardado: ${creates.length} nuevo(s), ${updates.length} actualizado(s).`,
      });
    } catch (err) {
      setMessage({ type: 'danger', text: apiErrorMessage(err, 'No se pudieron guardar los cambios.') });
    } finally {
      setSaving(false);
    }
  }

  function onDownloadTemplate(): void {
    if (!canDownload) {
      return;
    }
    const selected = rows.filter((r) => selectedIds.has(r._rowId)).map(toPayload);
    downloadMappingTemplate(selected.length > 0 ? selected : []);
  }

  async function onFilePicked(file: File | null): Promise<void> {
    if (!file || !canUpload) {
      return;
    }
    try {
      const parsed = await parseMappingExcel(file);
      if (parsed.length === 0) {
        setMessage({ type: 'warning', text: 'El archivo no tiene filas válidas.' });
        return;
      }
      setPreviewRows(parsed);
      setPreviewOpen(true);
    } catch (err) {
      setMessage({ type: 'danger', text: apiErrorMessage(err, 'No se pudo leer el Excel.') });
    } finally {
      if (fileRef.current) {
        fileRef.current.value = '';
      }
    }
  }

  async function confirmImport(imported: MappingPayload[]): Promise<void> {
    const knownIds = new Set(rows.filter((r) => !r._isNew && r.mappingId > 0).map((r) => r.mappingId));
    const creates: MappingPayload[] = [];
    const updates: MappingPayload[] = [];
    let forcedCreate = 0;

    for (const row of imported) {
      const id = Number(row.mappingId) || 0;
      if (id > 0 && knownIds.has(id)) {
        updates.push({ ...row, mappingId: id });
      } else {
        if (id > 0) {
          forcedCreate += 1;
        }
        creates.push({ ...row, mappingId: 0 });
      }
    }

    setSaving(true);
    setMessage(null);
    try {
      if (creates.length > 0) {
        await createMappingsBulk(creates);
      }
      if (updates.length > 0) {
        await updateMappingsBulk(updates);
      }
      setPreviewOpen(false);
      await reload();
      const bits = [
        creates.length > 0 ? `${creates.length} creado(s)` : null,
        updates.length > 0 ? `${updates.length} actualizado(s)` : null,
      ].filter(Boolean);
      const warn =
        forcedCreate > 0
          ? ` ${forcedCreate} fila(s) tenían ID inexistente y se crearon como nuevas (deje «ID Registro» vacío para altas).`
          : '';
      setMessage({
        type: forcedCreate > 0 ? 'warning' : 'success',
        text: `Importación: ${bits.join(', ') || 'sin cambios'}.${warn}`,
      });
    } catch (err) {
      setMessage({ type: 'danger', text: apiErrorMessage(err, 'No se pudo importar.') });
    } finally {
      setSaving(false);
    }
  }

  function ActionsCell(props: MappingRow) {
    if (!canDelete) {
      return null;
    }
    return (
      <button
        type="button"
        className="btn btn-icon btn-sm btn-light-danger"
        title="Eliminar fila"
        onClick={(e) => {
          e.stopPropagation();
          void removeOne(props);
        }}
      >
        <KeenIcon className="ki-duotone ki-trash fs-4" paths={5} />
      </button>
    );
  }

  if (!allowed) {
    return (
      <div className="app-content flex-column-fluid">
        <div className="app-container container-xxl py-10">
          <div className="alert alert-warning">No tiene permiso para ver Homologación Intercompany.</div>
        </div>
      </div>
    );
  }

  return (
    <>
      <div id="kt_app_toolbar" className="app-toolbar py-3 py-lg-6">
        <div id="kt_app_toolbar_container" className="app-container container-xxl d-flex flex-stack flex-wrap gap-3">
          <div className="page-title d-flex flex-column justify-content-center flex-wrap me-3">
            <h1 className="page-heading d-flex text-gray-900 fw-bold fs-3 flex-column justify-content-center my-0">
              Homologación Intercompany
            </h1>
            <span className="text-muted fw-semibold fs-7">
              Mapeo de códigos de producto entre compañía nueva y anterior
            </span>
          </div>
          <div className="d-flex align-items-center gap-2 flex-wrap">
            {canDownload ? (
              <button type="button" className="btn btn-light-primary" onClick={onDownloadTemplate}>
                <KeenIcon className="ki-duotone ki-file-down fs-2 me-2" paths={3} />
                Plantilla Excel
              </button>
            ) : null}
            {canUpload ? (
              <>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".xlsx,.xls"
                  className="d-none"
                  onChange={(e) => void onFilePicked(e.target.files?.[0] ?? null)}
                />
                <button type="button" className="btn btn-light-info" onClick={() => fileRef.current?.click()}>
                  <KeenIcon className="ki-duotone ki-file-up fs-2 me-2" paths={3} />
                  Cargar Plantilla
                </button>
              </>
            ) : null}
            {canAdd ? (
              <button type="button" className="btn btn-light-success" onClick={addRow} disabled={saving}>
                <KeenIcon className="ki-duotone ki-plus fs-2 me-2" paths={2} />
                Agregar Fila
              </button>
            ) : null}
            {canDelete ? (
              <button
                type="button"
                className="btn btn-light-danger"
                onClick={() => void deleteSelected()}
                disabled={saving || selectedIds.size === 0}
              >
                <KeenIcon className="ki-duotone ki-trash fs-2 me-2" paths={5} />
                Eliminar ({selectedIds.size})
              </button>
            ) : null}
            {canSave ? (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => void saveChanges()}
                disabled={saving || pendingCount === 0}
              >
                <KeenIcon className="ki-duotone ki-check fs-2 me-2" paths={2} />
                Guardar ({pendingCount})
              </button>
            ) : null}
          </div>
        </div>
      </div>

      <div id="kt_app_content" className="app-content flex-column-fluid">
        <div id="kt_app_content_container" className="app-container container-xxl">
          <div className="card">
            <div className="card-header border-0 pt-6">
              <div className="card-title">
                <div className="d-flex align-items-center position-relative my-1">
                  <KeenIcon className="ki-duotone ki-magnifier fs-3 position-absolute ms-4" paths={2} />
                  <input
                    type="text"
                    className="form-control form-control-solid w-250px ps-12"
                    placeholder="Buscar…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
              </div>
            </div>
            <div className="card-body py-4">
              {error ? <div className="alert alert-danger">{error}</div> : null}
              {message ? <div className={`alert alert-${message.type}`}>{message.text}</div> : null}
              {loading ? (
                <div className="text-center py-10">
                  <span className="spinner-border text-primary" role="status" />
                </div>
              ) : (
                <div className="homologacion-intercompany-grid">
                  <GridComponent
                    ref={(g: GridComponent | null) => {
                      gridRef.current = g;
                    }}
                    dataSource={rows}
                    allowPaging
                    allowSorting
                    allowFiltering
                    allowSelection
                    allowResizing
                    filterSettings={{ type: 'Menu' }}
                    pageSettings={{ pageSize: 10, pageSizes: [5, 10, 20, 50, 100] }}
                    resizeSettings={{ mode: 'Normal' }}
                    sortSettings={{ columns: [{ field: 'mappingId', direction: 'Ascending' }] }}
                    selectionSettings={{ type: 'Multiple', persistSelection: true, checkboxOnly: true }}
                    editSettings={{
                      allowEditing: canEdit,
                      allowAdding: false,
                      allowDeleting: false,
                      mode: 'Batch',
                      showConfirmDialog: false,
                    }}
                    rowDataBound={applyRowClass}
                    cellSave={onCellSave}
                    rowSelected={() => {
                      const selected = (gridRef.current?.getSelectedRecords() ?? []) as MappingRow[];
                      setSelectedIds(new Set(selected.map((r) => r._rowId)));
                    }}
                    rowDeselected={() => {
                      const selected = (gridRef.current?.getSelectedRecords() ?? []) as MappingRow[];
                      setSelectedIds(new Set(selected.map((r) => r._rowId)));
                    }}
                  >
                    <ColumnsDirective>
                      <ColumnDirective type="checkbox" width="50" allowResizing={false} />
                      <ColumnDirective field="_rowId" isPrimaryKey visible={false} />
                      <ColumnDirective
                        field="mappingId"
                        headerText="ID"
                        width="90"
                        minWidth="60"
                        textAlign="Center"
                        allowEditing={false}
                        template={IdCell}
                      />
                      {MAPPING_FIELDS.map((f) => (
                        <ColumnDirective
                          key={f.key}
                          field={f.key}
                          headerText={f.label}
                          width={f.boolean ? 90 : f.key.includes('Description') ? 200 : 140}
                          minWidth="80"
                          textAlign={f.boolean ? 'Center' : 'Left'}
                          type={f.boolean ? 'boolean' : 'string'}
                          editType={f.boolean ? 'booleanedit' : undefined}
                          displayAsCheckBox={f.boolean ? true : undefined}
                          validationRules={f.required ? { required: true } : undefined}
                        />
                      ))}
                      <ColumnDirective
                        headerText="Acciones"
                        width="100"
                        minWidth="80"
                        textAlign="Center"
                        allowEditing={false}
                        allowFiltering={false}
                        allowSorting={false}
                        allowResizing={false}
                        template={ActionsCell}
                      />
                    </ColumnsDirective>
                    <Inject services={[Page, Sort, Filter, Edit, Search, Selection, Resize]} />
                  </GridComponent>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <ExcelPreviewModal
        open={previewOpen}
        rows={previewRows}
        saving={saving}
        onClose={() => setPreviewOpen(false)}
        onConfirm={confirmImport}
      />

      <ConfirmQuestionModal
        open={deletePlan !== null}
        message={deleteMessage}
        busy={saving}
        onClose={() => {
          if (!saving) {
            setDeletePlan(null);
          }
        }}
        onConfirm={() => {
          void confirmDelete();
        }}
      />
    </>
  );
}
