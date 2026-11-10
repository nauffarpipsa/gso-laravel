<?php

use App\Auth\CanonicalSessionStore;
use App\Http\Middleware\BindLoginCompany;
use App\Http\Middleware\EnsureCanonicalSession;
use App\Http\Middleware\EnsurePermission;
use App\Http\Middleware\EnsureScreenAccess;
use App\Http\Middleware\EnsureSessionNotIdle;
use App\Http\Middleware\EnsureTenantFeature;
use App\Http\Middleware\RefreshAccessToken;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
        then: function (): void {
            Route::middleware('web')->group(base_path('routes/spa.php'));
        },
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->statefulApi();
        $middleware->encryptCookies(except: [
            CanonicalSessionStore::IDLE_COOKIE,
        ]);
        $middleware->appendToGroup('web', BindLoginCompany::class);
        $middleware->appendToGroup('api', BindLoginCompany::class);
        $middleware->alias([
            'gso.session' => EnsureCanonicalSession::class,
            'gso.idle' => EnsureSessionNotIdle::class,
            'gso.token' => RefreshAccessToken::class,
            'gso.screen' => EnsureScreenAccess::class,
            'gso.permission' => EnsurePermission::class,
            'gso.feature' => EnsureTenantFeature::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );
    })->create();
