<?php

namespace App\Intercompany;

/**
 * Paths de permiso (typeId 2) del legado `apps/import_export/solicitud/index.php`.
 */
final class SolicitudPermission
{
    public const CREAR_MANUAL = 'btn_solicitud_i_crear_solicitud';

    public const CREAR_DESDE_PEDIDO = 'btn_solicitud_i_crear_solicitud_pedido';

    public const CARGAR_EXCEL = 'btn_solicitud_i_cargar_excel';

    /** Combobox de proveedor en paso 1 (manual): todas las compañías, catálogo del proveedor. */
    public const ELEGIR_PROVEEDOR = 'cmb_solicitud_i_cargar_companies';

    /** Combobox de grupo DW/PI al listar proveedoras. */
    public const FILTRAR_GRUPO = 'btn_filtro_grupo_compania_solicitud';

    public const CONFIRMAR = 'btn_solicitud_i_confirmar_cantidades';

    public const RECHAZAR = 'btn_solicitud_i_rechazar_solicitud';

    public const EDITAR_MARGEN = 'btn_solicitud_i_editar_margen';

    public const CREAR_FACTURA = 'btn_solicitud_i_crear_factura';

    public const CREAR_PEDIDO_COMPRA = 'btn_solicitud_i_crear_pedido_compra';

    public const CREAR_ENTREGA_ENTRANTE = 'btn_solicitud_i_crear_entrega_entrante';

    public const CREAR_FACTURA_PROVEEDOR = 'btn_solicitud_i_crear_factura_proveedor';
}
