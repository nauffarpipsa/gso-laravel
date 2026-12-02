<?php

namespace App\Auth;

/**
 * Sesión canónica (contrato Pipsa): menu + permissions + companyNumber.
 * El adaptador legado convierte roles/access a esta forma.
 */
final class CanonicalSession
{
    /**
     * @param  array<string, mixed>  $user
     * @param  list<array<string, mixed>>  $menu
     * @param  list<array<string, mixed>>  $permissions
     * @param  array<string, mixed>  $context
     * @param  array<string, mixed>  $permissionById
     * @param  array<string, list<array<string, mixed>>>  $permissionButtonsByFatherId
     * @param  array<string, bool>  $permissionPathActive
     */
    public function __construct(
        public readonly array $user,
        public readonly array $menu,
        public readonly array $permissions,
        public readonly string $userName,
        public readonly mixed $employeeCode,
        public readonly mixed $department,
        public readonly mixed $email,
        public readonly ?string $token,
        public readonly array $context,
        public readonly array $permissionById = [],
        public readonly array $permissionButtonsByFatherId = [],
        public readonly array $permissionPathActive = [],
        public readonly ?string $refreshToken = null,
        public readonly ?int $tokenExpiresAt = null,
    ) {}

    /**
     * @param  array<string, mixed>  $data
     */
    public static function fromArray(array $data): self
    {
        $context = [
            'company' => (string) ($data['company'] ?? $data['context']['company'] ?? ''),
            'country' => (string) ($data['country'] ?? $data['context']['country'] ?? ''),
            'companyCode' => (string) ($data['companyCode'] ?? $data['context']['companyCode'] ?? ''),
            'companyNumber' => (string) ($data['companyNumber'] ?? $data['context']['companyNumber'] ?? ''),
            'applicationId' => (string) ($data['applicationId'] ?? $data['context']['applicationId'] ?? ''),
            'currency' => (string) ($data['currency'] ?? $data['context']['currency'] ?? ''),
            'countryName' => (string) ($data['countryName'] ?? $data['context']['countryName'] ?? ''),
        ];

        /** @var array<string, mixed> $user */
        $user = is_array($data['user'] ?? null) ? $data['user'] : [];
        /** @var list<array<string, mixed>> $menu */
        $menu = isset($data['menu']) && is_array($data['menu']) ? array_values($data['menu']) : [];
        /** @var list<array<string, mixed>> $permissions */
        $permissions = isset($data['permissions']) && is_array($data['permissions']) ? array_values($data['permissions']) : [];
        /** @var array<string, mixed> $permissionById */
        $permissionById = is_array($data['permissionById'] ?? null) ? $data['permissionById'] : [];
        /** @var array<string, list<array<string, mixed>>> $buttons */
        $buttons = is_array($data['permissionButtonsByFatherId'] ?? null) ? $data['permissionButtonsByFatherId'] : [];
        /** @var array<string, bool> $pathActive */
        $pathActive = is_array($data['permissionPathActive'] ?? null) ? $data['permissionPathActive'] : [];

        return new self(
            user: $user,
            menu: $menu,
            permissions: $permissions,
            userName: (string) ($data['userName'] ?? ''),
            employeeCode: $data['employeeCode'] ?? null,
            department: $data['department'] ?? null,
            email: $data['email'] ?? null,
            token: isset($data['token']) ? (string) $data['token'] : null,
            context: $context,
            permissionById: $permissionById,
            permissionButtonsByFatherId: $buttons,
            permissionPathActive: $pathActive,
            refreshToken: isset($data['refreshToken']) ? (string) $data['refreshToken'] : null,
            tokenExpiresAt: is_numeric($data['tokenExpiresAt'] ?? null) ? (int) $data['tokenExpiresAt'] : null,
        );
    }

    /**
     * @param  list<array<string, mixed>>  $menu
     */
    public function withMenu(array $menu): self
    {
        return new self(
            user: $this->user,
            menu: $menu,
            permissions: $this->permissions,
            userName: $this->userName,
            employeeCode: $this->employeeCode,
            department: $this->department,
            email: $this->email,
            token: $this->token,
            context: $this->context,
            permissionById: $this->permissionById,
            permissionButtonsByFatherId: $this->permissionButtonsByFatherId,
            permissionPathActive: $this->permissionPathActive,
            refreshToken: $this->refreshToken,
            tokenExpiresAt: $this->tokenExpiresAt,
        );
    }

    public function withTokens(string $token, ?string $refreshToken, ?int $tokenExpiresAt): self
    {
        return new self(
            user: $this->user,
            menu: $this->menu,
            permissions: $this->permissions,
            userName: $this->userName,
            employeeCode: $this->employeeCode,
            department: $this->department,
            email: $this->email,
            token: $token,
            context: $this->context,
            permissionById: $this->permissionById,
            permissionButtonsByFatherId: $this->permissionButtonsByFatherId,
            permissionPathActive: $this->permissionPathActive,
            refreshToken: $refreshToken,
            tokenExpiresAt: $tokenExpiresAt,
        );
    }

    /**
     * Payload para el SPA: sin token del Auth API.
     *
     * @return array<string, mixed>
     */
    public function toClientArray(): array
    {
        $data = $this->toArray();
        unset($data['token'], $data['refreshToken'], $data['tokenExpiresAt']);
        if (isset($data['user']) && is_array($data['user'])) {
            unset($data['user']['token'], $data['user']['refreshToken'], $data['user']['password']);
        }

        return $data;
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(): array
    {
        return [
            'user' => $this->user,
            'menu' => $this->menu,
            'permissions' => $this->permissions,
            'userName' => $this->userName,
            'employeeCode' => $this->employeeCode,
            'department' => $this->department,
            'email' => $this->email,
            'token' => $this->token,
            'company' => $this->context['company'] ?? '',
            'country' => $this->context['country'] ?? '',
            'companyCode' => $this->context['companyCode'] ?? '',
            'companyNumber' => $this->context['companyNumber'] ?? '',
            'applicationId' => $this->context['applicationId'] ?? '',
            'currency' => $this->context['currency'] ?? '',
            'countryName' => $this->context['countryName'] ?? '',
            'permissionById' => $this->permissionById,
            'permissionButtonsByFatherId' => $this->permissionButtonsByFatherId,
            'permissionPathActive' => $this->permissionPathActive,
            'refreshToken' => $this->refreshToken,
            'tokenExpiresAt' => $this->tokenExpiresAt,
        ];
    }
}
