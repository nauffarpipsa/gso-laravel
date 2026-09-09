<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\DocumentosController;
use App\Http\Controllers\Api\PermissionController;
use App\Http\Controllers\Api\RoleController;
use App\Http\Controllers\Api\SessionController;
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
});
