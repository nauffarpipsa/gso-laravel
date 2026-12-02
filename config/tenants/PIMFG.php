<?php

/**
 * Perfil Pipsa MFG. Tenant id y api_code: PIMFG (Auth /api/PIMFG/...).
 * Contrato JSON Pipsa. Logo de login propio; menú/hosts iguales a pipsa de momento.
 */

return [
    'id' => 'PIMFG',
    'name' => 'Pipsa MFG',
    'api_code' => 'PIMFG',
    'auth' => [
        'contract' => 'pipsa',
    ],
    'branding' => [
        'title' => 'Pipsa MFG',
        'hero_class' => 'pipsa',
        'logo_asset' => 'media/logos/companies/pimfg/login.png',
        'menu_logo_asset' => 'media/logos/companies/pimfg/menu.svg',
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
