<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\ContribucionCategoriasController;
use App\Http\Controllers\Api\ContribucionProductoController;
use App\Http\Controllers\Api\DocumentosController;
use App\Http\Controllers\Api\HomologacionAfiliadasController;
use App\Http\Controllers\Api\HomologacionIntercompanyController;
use App\Http\Controllers\Api\PermissionController;
use App\Http\Controllers\Api\RoleController;
use App\Http\Controllers\Api\SessionController;
use App\Http\Controllers\Api\UsuariosController;
use Illuminate\Support\Facades\Route;

Route::get('/auth/bootstrap', [AuthController::class, 'bootstrap']);
Route::get('/auth/countries', [AuthController::class, 'countries']);
Route::post('/auth/login', [AuthController::class, 'login']);

Route::middleware(['gso.session', 'gso.idle'])->group(function (): void {
    Route::get('/auth/me', [AuthController::class, 'me']);
    Route::post('/auth/logout', [AuthController::class, 'logout']);
    Route::post('/session/ping', [SessionController::class, 'ping']);
    Route::put('/session/timeout', [SessionController::class, 'updateTimeout']);

    Route::get('/documentos', [DocumentosController::class, 'index']);
    Route::get('/documentos/pdf', [DocumentosController::class, 'pdf']);
    Route::put('/documentos/{id}/authorize', [DocumentosController::class, 'authorizeDocument']);
    Route::put('/documentos/{id}/refuse', [DocumentosController::class, 'refuse']);
    Route::post('/documentos/{id}/pdf', [DocumentosController::class, 'uploadPdf']);

    Route::get('/roles', [RoleController::class, 'index']);
    Route::get('/roles/applications', [RoleController::class, 'applications']);
    Route::get('/roles/countries', [RoleController::class, 'countries']);
    Route::get('/roles/{role}', [RoleController::class, 'show'])->whereNumber('role');
    Route::post('/roles', [RoleController::class, 'store']);
    Route::put('/roles', [RoleController::class, 'update']);

    Route::get('/permissions', [PermissionController::class, 'index']);
    Route::get('/permissions/types', [PermissionController::class, 'types']);
    Route::post('/permissions', [PermissionController::class, 'store']);
    Route::put('/permissions', [PermissionController::class, 'update']);

    Route::get('/homologacion-intercompany', [HomologacionIntercompanyController::class, 'index']);
    Route::post('/homologacion-intercompany/bulk', [HomologacionIntercompanyController::class, 'storeBulk']);
    Route::put('/homologacion-intercompany/bulk', [HomologacionIntercompanyController::class, 'updateBulk']);
    Route::delete('/homologacion-intercompany/bulk', [HomologacionIntercompanyController::class, 'destroyBulk']);

    Route::get('/contribucion-producto', [ContribucionProductoController::class, 'index']);
    Route::post('/contribucion-producto/bulk', [ContribucionProductoController::class, 'storeBulk']);
    Route::put('/contribucion-producto/bulk', [ContribucionProductoController::class, 'updateBulk']);
    Route::delete('/contribucion-producto/bulk', [ContribucionProductoController::class, 'destroyBulk']);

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
});
