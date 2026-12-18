/** Paths de permiso (typeId 2) del legado; el BFF los valida igual en cada endpoint. */
export const PERM = {
  crearManual: 'btn_solicitud_i_crear_solicitud',
  copiarSolicitud: 'btn_solicitud_i_copiar_solicitud',
  crearDesdePedido: 'btn_solicitud_i_crear_solicitud_pedido',
  cargarExcel: 'btn_solicitud_i_cargar_excel',
  elegirProveedor: 'cmb_solicitud_i_cargar_companies',
  filtrarGrupo: 'btn_filtro_grupo_compania_solicitud',
  confirmar: 'btn_solicitud_i_confirmar_cantidades',
  rechazar: 'btn_solicitud_i_rechazar_solicitud',
  editarMargen: 'btn_solicitud_i_editar_margen',
  crearFactura: 'btn_solicitud_i_crear_factura',
  crearPedidoCompra: 'btn_solicitud_i_crear_pedido_compra',
  crearEntregaEntrante: 'btn_solicitud_i_crear_entrega_entrante',
  crearFacturaProveedor: 'btn_solicitud_i_crear_factura_proveedor',
} as const;
