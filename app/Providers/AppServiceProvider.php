<?php

namespace App\Providers;

use App\Auth\AuthAdapterFactory;
use App\Auth\CanonicalSessionStore;
use App\Auth\Contracts\AuthResponseAdapter;
use App\Http\Integrations\RetryDroppedConnection;
use App\Intercompany\CompanyCatalog;
use App\Intercompany\IntercompanySession;
use App\Tenancy\Tenant;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\ServiceProvider;
use Psr\Http\Message\RequestInterface;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->singleton(Tenant::class, fn () => Tenant::fromEnv());
        $this->app->singleton(AuthResponseAdapter::class, function ($app) {
            return AuthAdapterFactory::forTenant($app->make(Tenant::class));
        });
        $this->app->scoped(IntercompanySession::class, function ($app) {
            $session = $app->make(CanonicalSessionStore::class)->get();
            abort_if($session === null, 401);

            return IntercompanySession::from($session);
        });
        $this->app->scoped(CompanyCatalog::class);
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        Http::globalMiddleware(RetryDroppedConnection::middleware());

        Http::globalRequestMiddleware(function (RequestInterface $request): RequestInterface {
            $path = $request->getUri()->getPath();
            if (
                str_ends_with($path, '/Auth')
                || str_ends_with($path, '/Auth/refresh')
                || str_contains($path, '/Country/GetByCompany')
            ) {
                return $request;
            }

            $token = $this->app->make(CanonicalSessionStore::class)->get()?->token;
            if ($token === null || $token === '') {
                return $request;
            }

            return $request->withHeader('Authorization', 'Bearer '.$token);
        });
    }
}
