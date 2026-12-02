<?php

namespace App\Auth\Adapters;

use App\Auth\AccessTokenExpiry;
use App\Auth\CanonicalSession;
use App\Auth\Contracts\AuthResponseAdapter;
use App\Auth\LoginContext;
use App\Auth\PermissionIndexer;
use App\Tenancy\Tenant;

/**
 * Contrato Pipsa: POST { domain, userName, password, countryCode, appId }
 * éxito: statusResult === true + dataResult (userName|name|userId) + menu + permissions.
 */
final class PipsaAuthAdapter implements AuthResponseAdapter
{
    public function requestBody(LoginContext $context): array
    {
        return [
            'domain' => $context->domain,
            'userName' => $context->user,
            'password' => $context->password,
            'countryCode' => $context->countryCode,
            'appId' => (int) $context->applicationId,
        ];
    }

    public function loginUrl(Tenant $tenant): string
    {
        return $tenant->api('login');
    }

    public function isSuccess(array $json): bool
    {
        if (($json['statusResult'] ?? false) !== true) {
            return false;
        }
        $dr = $json['dataResult'] ?? null;
        if (! is_array($dr)) {
            return false;
        }

        return ! empty($dr['userName']) || ! empty($dr['name']) || isset($dr['userId']);
    }

    public function errorMessage(array $json): string
    {
        return (string) ($json['messageResult'] ?? $json['message'] ?? '');
    }

    public function toCanonical(array $json, LoginContext $context): CanonicalSession
    {
        /** @var array<string, mixed> $dr */
        $dr = $json['dataResult'];
        $menu = isset($dr['menu']) && is_array($dr['menu']) ? array_values($dr['menu']) : [];
        $permissions = isset($dr['permissions']) && is_array($dr['permissions']) ? array_values($dr['permissions']) : [];
        $indexes = PermissionIndexer::index($permissions);
        $userName = (string) ($dr['userName'] ?? $dr['name'] ?? $context->user);
        $token = isset($dr['token']) ? (string) $dr['token'] : null;
        $refreshToken = isset($dr['refreshToken']) ? (string) $dr['refreshToken'] : null;
        $user = $dr;
        unset($user['password'], $user['token'], $user['refreshToken']);

        return new CanonicalSession(
            user: $user,
            menu: $menu,
            permissions: $permissions,
            userName: $userName,
            employeeCode: $dr['employeeCode'] ?? null,
            department: $dr['department'] ?? null,
            email: $dr['email'] ?? null,
            token: $token,
            context: [
                'company' => $context->company,
                'country' => $context->countryCode,
                'companyCode' => $context->companyCode,
                'companyNumber' => $context->companyNumber,
                'applicationId' => $context->applicationId,
                'currency' => $context->currency,
                'countryName' => $context->countryName,
            ],
            permissionById: $indexes['byId'],
            permissionButtonsByFatherId: $indexes['buttonsByFather'],
            permissionPathActive: $indexes['pathActive'],
            refreshToken: $refreshToken !== '' ? $refreshToken : null,
            tokenExpiresAt: $token !== null && $token !== '' ? AccessTokenExpiry::fromJwt($token) : null,
        );
    }
}
