<?php

namespace App\Auth;

use App\Auth\Exceptions\AuthSessionExpiredException;
use App\Auth\Exceptions\AuthUnavailableException;
use App\Http\Integrations\AuthApiClient;
use App\Tenancy\CompanyDirectory;
use App\Tenancy\Tenant;
use Illuminate\Http\Client\ConnectionException;

/** Renueva el access token con el refresh token antes de que venzan los 20 minutos. */
final class AccessTokenRefresher
{
    private const SKEW_SECONDS = 120;

    public function __construct(
        private readonly CanonicalSessionStore $store,
        private readonly CompanyDirectory $companies,
        private readonly Tenant $tenant,
        private readonly AuthApiClient $auth,
    ) {}

    public function ensureFresh(): void
    {
        $session = $this->store->get();
        $refreshToken = $session?->refreshToken;
        if ($session === null || $refreshToken === null || $refreshToken === '') {
            return;
        }

        $expiresAt = $session->tokenExpiresAt;
        if ($expiresAt !== null && ($expiresAt - time()) > self::SKEW_SECONDS) {
            return;
        }

        $companyId = session(CanonicalSessionStore::COMPANY_KEY);
        $tenant = $this->companies->resolve(is_string($companyId) ? $companyId : null, $this->tenant);

        try {
            $json = $this->auth->refresh($tenant, $refreshToken);
        } catch (ConnectionException $e) {
            throw new AuthUnavailableException('No fue posible renovar la sesión', 0, $e);
        }

        $data = $json['dataResult'] ?? null;
        $token = is_array($data) ? (string) ($data['token'] ?? '') : '';
        if (($json['statusResult'] ?? false) !== true || $token === '') {
            $this->store->forget();
            throw new AuthSessionExpiredException('La sesión ya no está vigente');
        }

        $nextRefresh = isset($data['refreshToken']) && (string) $data['refreshToken'] !== ''
            ? (string) $data['refreshToken']
            : $refreshToken;

        $this->store->replace($session->withTokens($token, $nextRefresh, AccessTokenExpiry::fromJwt($token)));
    }
}
