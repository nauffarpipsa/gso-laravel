<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CompanyCurrencyController;
use App\Http\Controllers\Api\ContribucionCategoriasController;
use App\Http\Controllers\Api\ContribucionProductoController;
use App\Http\Controllers\Api\ContribucionSociedadController;
use App\Http\Controllers\Api\DocumentosController;
use App\Http\Controllers\Api\HomologacionAfiliadasController;
use App\Http\Controllers\Api\HomologacionIntercompanyController;
use App\Http\Controllers\Api\IntercompanyCatalogController;
use App\Http\Controllers\Api\PermissionController;
use App\Http\Controllers\Api\ReservaController;
use App\Http\Controllers\Api\RoleController;
use App\Http\Controllers\Api\SessionController;
use App\Http\Controllers\Api\SolicitudController;
use App\Http\Controllers\Api\SolicitudSapController;
use App\Http\Controllers\Api\UsuariosController;
use App\Intercompany\SolicitudPermission;
use Illuminate\Support\Facades\Route;

Route::get('/auth/bootstrap', [AuthController::class, 'bootstrap']);
Route::get('/auth/companies', [AuthController::class, 'companies']);
Route::get('/auth/countries', [AuthController::class, 'countries']);
Route::post('/auth/login', [AuthController::class, 'login']);
Route::get('/auth/me', [AuthController::class, 'me']);

Route::middleware(['gso.session', 'gso.idle', 'gso.token'])->group(function (): void {
    Route::post('/auth/logout', [AuthController::class, 'logout']);
    Route::get('/catalog/currencies', [CompanyCurrencyController::class, 'index']);
    Route::post('/session/ping', [SessionController::class, 'ping']);
    Route::put('/session/timeout', [SessionController::class, 'updateTimeout']);

    Route::middleware('gso.screen:/documentos')->group(function (): void {
        Route::get('/documentos', [DocumentosController::class, 'index']);
        Route::get('/documentos/pdf', [DocumentosController::class, 'pdf']);
        Route::put('/documentos/{id}/authorize', [DocumentosController::class, 'authorizeDocument']);
        Route::put('/documentos/{id}/refuse', [DocumentosController::class, 'refuse']);
        Route::post('/documentos/{id}/pdf', [DocumentosController::class, 'uploadPdf']);
    });

    Route::middleware('gso.screen:/roles,/usuarios')->group(function (): void {
        Route::get('/roles', [RoleController::class, 'index']);
        Route::get('/roles/applications', [RoleController::class, 'applications']);
        Route::get('/roles/countries', [RoleController::class, 'countries']);
        Route::get('/roles/{role}', [RoleController::class, 'show'])->whereNumber('role');
        Route::get('/permissions', [PermissionController::class, 'index']);
        Route::get('/permissions/types', [PermissionController::class, 'types']);
    });

    Route::middleware('gso.screen:/roles')->group(function (): void {
        Route::post('/roles', [RoleController::class, 'store']);
        Route::put('/roles', [RoleController::class, 'update']);
        Route::post('/permissions', [PermissionController::class, 'store']);
        Route::put('/permissions', [PermissionController::class, 'update']);
    });

    Route::get('/homologacion-intercompany', [HomologacionIntercompanyController::class, 'index']);
    Route::post('/homologacion-intercompany/bulk', [HomologacionIntercompanyController::class, 'storeBulk']);
    Route::put('/homologacion-intercompany/bulk', [HomologacionIntercompanyController::class, 'updateBulk']);
    Route::delete('/homologacion-intercompany/bulk', [HomologacionIntercompanyController::class, 'destroyBulk']);

    Route::get('/contribucion-producto', [ContribucionProductoController::class, 'index']);
    Route::post('/contribucion-producto/bulk', [ContribucionProductoController::class, 'storeBulk']);
    Route::put('/contribucion-producto/bulk', [ContribucionProductoController::class, 'updateBulk']);
    Route::delete('/contribucion-producto/bulk', [ContribucionProductoController::class, 'destroyBulk']);

    Route::get('/contribucion-sociedad', [ContribucionSociedadController::class, 'index']);
    Route::post('/contribucion-sociedad/bulk', [ContribucionSociedadController::class, 'storeBulk']);
    Route::put('/contribucion-sociedad/bulk', [ContribucionSociedadController::class, 'updateBulk']);
    Route::delete('/contribucion-sociedad/bulk', [ContribucionSociedadController::class, 'destroyBulk']);

    Route::get('/contribucion-categorias', [ContribucionCategoriasController::class, 'index']);
    Route::post('/contribucion-categorias/bulk', [ContribucionCategoriasController::class, 'storeBulk']);
    Route::put('/contribucion-categorias/bulk', [ContribucionCategoriasController::class, 'updateBulk']);
    Route::delete('/contribucion-categorias/bulk', [ContribucionCategoriasController::class, 'destroyBulk']);

    Route::get('/homologacion-afiliadas', [HomologacionAfiliadasController::class, 'index']);
    Route::post('/homologacion-afiliadas/bulk', [HomologacionAfiliadasController::class, 'storeBulk']);
    Route::put('/homologacion-afiliadas/bulk', [HomologacionAfiliadasController::class, 'updateBulk']);
    Route::delete('/homologacion-afiliadas/bulk', [HomologacionAfiliadasController::class, 'destroyBulk']);

    Route::get('/sedes', [UsuariosController::class, 'sedes']);
    Route::get('/usuarios', [UsuariosController::class, 'index']);
    Route::post('/usuarios', [UsuariosController::class, 'store']);
    Route::get('/usuarios/{user}', [UsuariosController::class, 'show'])->whereNumber('user');
    Route::put('/usuarios/{user}', [UsuariosController::class, 'update'])->whereNumber('user');
    Route::put('/usuarios/{user}/status', [UsuariosController::class, 'updateStatus'])->whereNumber('user');
    Route::get('/usuarios/{user}/sucursales', [UsuariosController::class, 'sucursales'])->whereNumber('user');
    Route::get('/usuarios/{user}/permissions', [UsuariosController::class, 'permissions'])->whereNumber('user');

    Route::middleware(['gso.feature:solicitud', 'gso.screen:/intercompany'])
        ->prefix('intercompany')
        ->group(function (): void {
            $can = fn (string ...$paths): string => 'gso.permission:'.implode(',', $paths);
            $crear = $can(SolicitudPermission::CREAR_MANUAL, SolicitudPermission::CREAR_DESDE_PEDIDO);
            $asignarLotes = $can(SolicitudPermission::CONFIRMAR, SolicitudPermission::CREAR_FACTURA);

            Route::get('/config', [IntercompanyCatalogController::class, 'config']);
            Route::middleware($crear)->group(function (): void {
                Route::get('/contexto', [IntercompanyCatalogController::class, 'contexto']);
                Route::get('/companias', [IntercompanyCatalogController::class, 'companias']);
                Route::get('/sedes', [IntercompanyCatalogController::class, 'sedes']);
                Route::get('/unidades-venta', [IntercompanyCatalogController::class, 'unidadesVenta']);
            });
            Route::get('/productos', [IntercompanyCatalogController::class, 'productos'])
                ->middleware($can(SolicitudPermission::CREAR_MANUAL));
            Route::post('/productos/pesos', [IntercompanyCatalogController::class, 'pesos'])
                ->middleware($can(SolicitudPermission::CREAR_DESDE_PEDIDO));
            Route::get('/pedidos', [IntercompanyCatalogController::class, 'pedidos'])
                ->middleware($can(SolicitudPermission::CREAR_DESDE_PEDIDO));
            Route::get('/unidades-inventario', [IntercompanyCatalogController::class, 'unidadesInventario'])
                ->middleware($can(SolicitudPermission::CONFIRMAR));
            Route::get('/lotes/{producto}', [IntercompanyCatalogController::class, 'lotes'])
                ->middleware($asignarLotes);

            Route::get('/solicitudes', [SolicitudController::class, 'index']);
            Route::post('/solicitudes', [SolicitudController::class, 'store'])
                ->name('intercompany.solicitudes.store')
                ->middleware($can(SolicitudPermission::CREAR_MANUAL));
            Route::post('/solicitudes/desde-pedido', [SolicitudController::class, 'store'])
                ->name('intercompany.solicitudes.store-pedido')
                ->middleware($can(SolicitudPermission::CREAR_DESDE_PEDIDO));

            Route::prefix('/solicitudes/{solicitud}')->whereNumber('solicitud')->group(function () use ($can, $asignarLotes): void {
                Route::get('/', [SolicitudController::class, 'show']);
                Route::get('/pdf', [SolicitudController::class, 'pdf']);
                Route::put('/confirmar', [SolicitudController::class, 'confirmar'])
                    ->name('intercompany.solicitudes.confirmar')
                    ->middleware($can(SolicitudPermission::CONFIRMAR));
                Route::put('/rechazar', [SolicitudController::class, 'rechazar'])
                    ->middleware($can(SolicitudPermission::RECHAZAR));
                Route::put('/margen', [SolicitudController::class, 'margen'])
                    ->middleware($can(SolicitudPermission::EDITAR_MARGEN));
                Route::put('/lotes', [SolicitudController::class, 'lotes'])
                    ->name('intercompany.solicitudes.lotes')
                    ->middleware($asignarLotes);

                Route::post('/factura', [SolicitudSapController::class, 'factura'])
                    ->middleware($can(SolicitudPermission::CREAR_FACTURA));
                Route::post('/entrega-saliente', [SolicitudSapController::class, 'entregaSaliente'])
                    ->middleware($can(SolicitudPermission::CREAR_FACTURA, SolicitudPermission::CREAR_PEDIDO_COMPRA));
                Route::post('/pedido-compra', [SolicitudSapController::class, 'pedidoCompra'])
                    ->middleware($can(SolicitudPermission::CREAR_PEDIDO_COMPRA));
                Route::post('/entrega-entrante', [SolicitudSapController::class, 'entregaEntrante'])
                    ->middleware($can(SolicitudPermission::CREAR_ENTREGA_ENTRANTE));
                Route::post('/factura-proveedor', [SolicitudSapController::class, 'facturaProveedor'])
                    ->middleware($can(SolicitudPermission::CREAR_FACTURA_PROVEEDOR));

                Route::middleware($asignarLotes)->group(function (): void {
                    Route::get('/reservas', [ReservaController::class, 'index']);
                    Route::post('/reservas', [ReservaController::class, 'store']);
                    Route::post('/reservas/heartbeat', [ReservaController::class, 'heartbeat']);
                    Route::delete('/reservas/{reserva}', [ReservaController::class, 'destroy']);
                });
            });
        });
});
