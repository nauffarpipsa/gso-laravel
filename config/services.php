<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Resend, Postmark, AWS, and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    /*
    | URLs GSO (BFF). Defaults en config/gso-apis.php.
    | {code} solo en Auth/catálogo. GSO_API_* del .env solo aplica al tenant activo.
    */
    'gso' => [
        'base' => env('GSO_API_BASE'),
        'login' => env('GSO_API_LOGIN'),
        'auth' => env('GSO_API_AUTH'),
        'api' => env('GSO_API'),
        'prestamos' => env('GSO_API_PRESTAMOS'),
        'pagos_sap' => env('GSO_API_PAGOS_SAP'),
        'intercompany' => env('GSO_API_INTERCOMPANY'),
        'prestamos_sap' => env('GSO_API_PRESTAMOS_SAP'),
        'combinaciones_sap' => env('GSO_API_COMBINACIONES_SAP'),
        'report_viewer' => env('GSO_API_REPORT_VIEWER'),
        'catalogos_bancos' => env('GSO_API_CATALOGOS_BANCOS'),
        'amortizacion' => env('GSO_API_AMORTIZACION'),
        'proceso_manual' => env('GSO_API_PROCESO_MANUAL'),
        'reportes' => env('GSO_API_REPORTES'),
        'documentos' => env('GSO_API_DOCUMENTOS'),
        'websocket' => env('GSO_API_WEBSOCKET'),
        'reservas_inv' => env('GSO_API_RESERVAS_INV'),
        'corporativo_odata' => env('GSO_API_CORPORATIVO_ODATA'),
    ],

];
