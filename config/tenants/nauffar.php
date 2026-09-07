<?php

/**
 * Perfil Nauffar Germany. Branding, features y api_code DW.
 * Auth unificado al contrato Pipsa. URLs: config/gso-apis.php.
 */

return [
    'id' => 'nauffar',
    'name' => 'Nauffar Germany Doors And Windows',
    'api_code' => 'DW',
    'auth' => [
        'contract' => 'pipsa',
    ],
    'branding' => [
        'title' => 'Nauffar Germany Doors And Windows',
        'hero_class' => 'nauffar',
        'logo_asset' => 'NauffarLogin.png',
        'menu_logo_asset' => 'media/misc/NauffarLogoLogin.jpg',
    ],
    'login' => [
        'domain' => 'promasa.hn',
        'company_number' => '103',
        'legacy_base_path' => '/Corporativo/GSO',
    ],
    'features' => [
        'solicitud' => false,
        'contributions' => false,
        'operaciones' => false,
        'prestamos' => true,
        'creditos' => true,
        'impresiones' => true,
        'autorizaciones' => true,
        'odata' => true,
        'configuraciones' => true,
        'admin_sesiones' => true,
        'requisas' => true,
    ],
];
