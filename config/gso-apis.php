<?php

/**
 * URLs GSO. Auth/login llevan {code} (PI|PIMFG|DW). El resto es host compartido sin code
 * (alias de la misma URL se unen). Websocket y préstamos: host por compañía, sin code.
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
        'base' => env('GSO_API_BASE', 'http://192.168.10.81:8023/api/{code}'),
        'login' => '{base}/Auth',
        'auth' => '{base}',
        'api' => env('GSO_API', 'http://192.168.10.81:8023/api'),
        'combinaciones_sap' => 'http://192.168.10.81:8023/api/Combination/',
    ],

    /*
    | Misma URL, varios nombres históricos → una clave canónica.
    */
    'aliases' => [
        'pagos_sap' => 'api',
        'intercompany' => 'api',
        'report_viewer' => 'api',
        'reservas_inv' => 'api',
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
