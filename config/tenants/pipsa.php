<?php

/**
 * Perfil Pipsa (Promasa). Branding, features y api_code PI.
 * URLs: config/gso-apis.php. El .env (APP_TENANT=pipsa) puede sobrescribir login.
 */

return [
    'id' => 'pipsa',
    'name' => 'Procesadora Indrustrial de Plasticos',
    'api_code' => 'PI',
    'auth' => [
        'contract' => 'pipsa',
    ],
    'branding' => [
        'title' => 'Procesadora Indrustrial de Plasticos',
        'hero_class' => 'pipsa',
        'logo_asset' => 'Pipsa.jpg',
        'menu_logo_asset' => 'media/logos/images.svg',
    ],
    'login' => [
        'domain' => 'promasa.hn',
        'company_number' => '104',
        'legacy_base_path' => '/CorporativoPipsa/GSO',
    ],
    'features' => [
        'solicitud' => true,
        'contributions' => true,
        'operaciones' => true,
        'prestamos' => true,
        'creditos' => true,
        'impresiones' => true,
        'autorizaciones' => true,
        'odata' => true,
        'configuraciones' => true,
        'admin_sesiones' => true,
        'requisas' => false,
    ],
];
