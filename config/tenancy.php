<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Tenant activo (modelo A: un deploy = una compañía)
    |--------------------------------------------------------------------------
    |
    | El host/vhost define el tenant por defecto. El login elige compañía (pipsa|PIMFG|nauffar).
    | Perfiles: config/tenants/{id}.php (branding/features/api_code). URLs: config/gso-apis.php.
    |
    */

    'id' => env('APP_TENANT'),

    'available' => ['pipsa', 'PIMFG', 'nauffar'],

];
