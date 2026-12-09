<?php

/**
 * URLs GSO. GSO_APIS_ENV (test|prd) elige el bloque; las URLs no van en .env.
 * Auth/login llevan {code}/{groupCode} (PI|PIMFG|DW).
 * Auth, api e intercompany del mismo entorno comparten host: el JWT no cruza 8023↔8024.
 * GetCompanies y SalesOrders/Created salen del host de Auth.
 * Websocket y préstamos: host por compañía, sin code.
 */

$env = env('GSO_APIS_ENV');

if (! in_array($env, ['test', 'prd'], true)) {
    throw new RuntimeException('GSO_APIS_ENV debe ser test o prd en .env');
}

$environments = [
    'test' => [
        'shared' => [
            'base' => 'http://192.168.10.81:8023/api/{code}',
            'login' => '{base}/Auth',
            'auth' => '{base}',
            'api' => 'http://192.168.10.81:8023/api',
            'intercompany' => 'http://192.168.10.81:8023/api',
            'combinaciones_sap' => 'http://192.168.10.81:8023/api/Combination/',
            'reservas_inv' => 'http://192.168.10.81:4009',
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
    ],
    'prd' => [
        'shared' => [
            'base' => 'http://192.168.10.81:8024/api/{code}',
            'login' => '{base}/Auth',
            'auth' => '{base}',
            'api' => 'http://192.168.10.81:8024/api',
            'intercompany' => 'http://192.168.10.81:8024/api',
            'combinaciones_sap' => 'http://192.168.10.81:8024/api/Combination/',
            'reservas_inv' => 'http://192.168.10.81:4009',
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
    ],
];

return [
    'env' => $env,
    'codes' => [
        'pipsa' => 'PI',
        'PIMFG' => 'PIMFG',
        'nauffar' => 'DW',
    ],
    'aliases' => [
        'pagos_sap' => 'api',
        'report_viewer' => 'api',
        'prestamos_sap' => 'prestamos',
        'catalogos_bancos' => 'prestamos',
        'reportes' => 'amortizacion',
    ],
    'shared' => $environments[$env]['shared'],
    'per_company' => $environments[$env]['per_company'],
];
