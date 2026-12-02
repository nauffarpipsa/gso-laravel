<?php

/**
 * URLs GSO. Auth/login (8023) llevan {code}/{groupCode} (PI|PIMFG|DW).
 * Intercompany/Merchandise viven en 8021 sin groupCode; no alias a 8023
 * (8023 toma el primer segmento como groupCode y rechaza 'intercompany'), salvo
 * GET /api/intercompany/Company/GetCompanies y GET /api/SalesOrders/Created (8023 + token).
 * Websocket y préstamos: host por compañía, sin code.
 */

return [

    'codes' => [
        'pipsa' => 'PI',
        'PIMFG' => 'PIMFG',
        'nauffar' => 'DW',
    ],

    /*
    | Con {code}: Country/GetByCompany, Auth, etc.
    */
    'shared' => [
        'base' => 'http://192.168.10.81:8023/api/{code}',
        'login' => '{base}/Auth',
        'auth' => '{base}',
        'api' => 'http://192.168.10.81:8023/api',
        'intercompany' => 'http://192.168.10.81:8022/api',
        'combinaciones_sap' => 'http://192.168.10.81:8023/api/Combination/',
        'reservas_inv' => 'http://192.168.10.81:4009',
    ],

    /*
    | Misma URL, varios nombres históricos → una clave canónica.
    */
    'aliases' => [
        'pagos_sap' => 'api',
        'report_viewer' => 'api',
        'prestamos_sap' => 'prestamos',
        'catalogos_bancos' => 'prestamos',
        'reportes' => 'amortizacion',
    ],

    'per_company' => [
        'websocket' => [
            'pipsa' => 'http://192.168.10.81:4002',
            'PIMFG' => 'http://192.168.10.81:4002',
            'nauffar' => 'http://192.168.10.80:4002',
        ],
        'prestamos' => [
            'pipsa' => 'http://192.168.10.81:8030/api/',
            'PIMFG' => 'http://192.168.10.81:8030/api/',
            'nauffar' => 'http://192.168.10.80:8030/api/',
        ],
        'amortizacion' => [
            'pipsa' => 'http://192.168.10.81:4007/api/',
            'PIMFG' => 'http://192.168.10.81:4007/api/',
            'nauffar' => 'http://192.168.10.80:4005/api/',
        ],
        'proceso_manual' => [
            'pipsa' => 'http://192.168.10.81:4008/api/',
            'PIMFG' => 'http://192.168.10.81:4008/api/',
            'nauffar' => 'http://192.168.10.80:4006/api/',
        ],
        'documentos' => [
            'pipsa' => 'http://192.168.10.81:8002',
            'PIMFG' => 'http://192.168.10.81:8002',
            'nauffar' => 'http://192.168.10.80:8002',
        ],
        'corporativo_odata' => [
            'pipsa' => 'http://192.168.10.81:3002/Corporativo',
            'PIMFG' => 'http://192.168.10.81:3002/Corporativo',
            'nauffar' => 'http://192.168.10.80:3002/Corporativo',
        ],
    ],

];
