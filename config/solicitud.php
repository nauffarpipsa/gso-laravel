<?php

/*
| Solicitud intercompany (Import/Export). Reemplaza GSO/apps/import_export/solicitud/api/.env.
| Listas separadas por coma. Overrides de impuesto: "customerCompanyId|supplierCompanyId=codigo,...".
*/

return [

    /* Día calendario de filtros, fechas de documentos SAP e ids generados. */
    'timezone' => env('SOLICITUD_TIMEZONE', 'America/Tegucigalpa'),

    'currencies' => env('SOLICITUD_CURRENCIES', 'HNL,USD'),
    'default_currency' => env('SOLICITUD_DEFAULT_CURRENCY', 'HNL'),
    'cross_company_po_ids' => env('SOLICITUD_CROSS_COMPANY_PO_IDS', '3100000,3000000'),

    'sales_org_ids' => env('SOLICITUD_SALES_ORG_ID', ''),
    'default_head_sapcode' => env('SOLICITUD_DEFAULT_HEAD_SAPCODE', ''),
    'fecha_rango_dias' => (int) env('SOLICITUD_FECHA_RANGO_DIAS', 7),

    'direct_sales_tax_code' => env('SOLICITUD_DIRECT_SALES_TAX_CODE', '500'),
    'direct_sales_tax_overrides' => env('SOLICITUD_DIRECT_SALES_TAX_OVERRIDES', ''),
    'direct_sales_employee_id' => env('SOLICITUD_DIRECT_SALES_EMPLOYEE_ID', '2324'),
    'purchase_order_tax_code' => env('SOLICITUD_PURCHASE_ORDER_TAX_CODE', '1'),
    'purchase_order_tax_overrides' => env('SOLICITUD_PURCHASE_ORDER_TAX_OVERRIDES', ''),
    'purchase_order_employee_id' => env('SOLICITUD_PURCHASE_ORDER_EMPLOYEE_ID', '1236'),

    /* Sin flete solo para estos casos: "supplierCompanyId|headSapcode,...". */
    'skip_freight_rules' => env('SOLICITUD_SKIP_FREIGHT_HEAD_SAPCODES', ''),
    /* Tope del flete de venta directa cuando la solicitud está en USD. */
    'max_freight_usd' => env('SOLICITUD_MAX_FREIGHT_USD', ''),
    'flete_stock_id' => env('SOLICITUD_FLETE_STOCK_ID', '999996'),
    'flete_export_stock_id' => env('SOLICITUD_FLETE_EXPORT_STOCK_ID', '999995'),

    'pdf_report_name' => env('SOLICITUD_PDF_REPORT_NAME', 'Solicitud.rdl'),
    'pdf_sub_path' => env('SOLICITUD_PDF_SUB_PATH', 'Import_Export'),

    'reservas_enabled' => (bool) env('SOLICITUD_RESERVAS_ENABLED', false),

    /* SAP no libera la entrega saliente al instante tras DirectSales. */
    'outbound_wait_seconds' => (int) env('SOLICITUD_OUTBOUND_WAIT_SECONDS', 30),
    'sap_timeout_seconds' => (int) env('SOLICITUD_SAP_TIMEOUT_SECONDS', 600),

];
