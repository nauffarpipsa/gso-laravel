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
        'logo_asset' => 'media/logos/companies/pipsa/login.jpg',
        'menu_logo_asset' => 'media/logos/companies/pipsa/menu.svg',
    ],
    'login' => [
        'domain' => 'promasa.hn',
        'company_number' => '104',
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
