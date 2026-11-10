<?php

namespace App\Actions;

use App\Auth\AccessTokenRefresher;
use App\Auth\CanonicalSessionStore;
use App\Auth\Exceptions\AuthSessionExpiredException;
use App\Auth\Exceptions\AuthUnavailableException;
use App\Http\Integrations\AuthApiClient;
use App\Tenancy\CompanyDirectory;
use App\Tenancy\Tenant;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\RequestException;

final class LogoutAction
{
    public function __construct(
        private readonly CanonicalSessionStore $store,
        private readonly CompanyDirectory $companies,
        private readonly Tenant $tenant,
        private readonly AuthApiClient $auth,
        private readonly AccessTokenRefresher $tokens,
    ) {}

    public function execute(): void
    {
        $session = $this->store->get();
        if ($session === null) {
            $this->store->forget();

            return;
        }

        try {
            $this->tokens->ensureFresh();
        } catch (AuthSessionExpiredException) {
            return;
        } catch (AuthUnavailableException) {
            $this->store->forget();

            return;
        }

        $session = $this->store->get();
        $token = $session?->token;
        if ($session !== null && $token !== null && $token !== '') {
            $companyId = session(CanonicalSessionStore::COMPANY_KEY);
            $tenant = $this->companies->resolve(is_string($companyId) ? $companyId : null, $this->tenant);
            try {
                $this->auth->logout($tenant, $token);
            } catch (ConnectionException|RequestException) {
                // La sesión de Laravel se cierra aunque Auth no responda.
            }
        }

        $this->store->forget();
    }
}
