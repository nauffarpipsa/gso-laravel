<?php

namespace App\Providers;

use App\Auth\AuthAdapterFactory;
use App\Auth\Contracts\AuthResponseAdapter;
use App\Tenancy\Tenant;
use Illuminate\Support\ServiceProvider;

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
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        //
    }
}
