<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\SessionController;
use Illuminate\Support\Facades\Route;

Route::get('/auth/bootstrap', [AuthController::class, 'bootstrap']);
Route::get('/auth/countries', [AuthController::class, 'countries']);
Route::post('/auth/login', [AuthController::class, 'login']);

Route::middleware(['gso.session', 'gso.idle'])->group(function (): void {
    Route::get('/auth/me', [AuthController::class, 'me']);
    Route::post('/auth/logout', [AuthController::class, 'logout']);
    Route::post('/session/ping', [SessionController::class, 'ping']);
});
