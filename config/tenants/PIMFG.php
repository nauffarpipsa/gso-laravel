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
        'logo_asset' => 'PipsaMFG.png',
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
