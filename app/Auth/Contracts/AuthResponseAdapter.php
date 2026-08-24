<?php

namespace App\Auth\Contracts;

use App\Auth\CanonicalSession;
use App\Auth\LoginContext;
use App\Tenancy\Tenant;

interface AuthResponseAdapter
{
    /**
     * Cuerpo JSON enviado al Auth API.
     *
     * @return array<string, mixed>
     */
    public function requestBody(LoginContext $context): array;

    public function loginUrl(Tenant $tenant): string;

    /**
     * @param  array<string, mixed>  $json
     */
    public function isSuccess(array $json): bool;

    /**
     * @param  array<string, mixed>  $json
     */
    public function errorMessage(array $json): string;

    /**
     * @param  array<string, mixed>  $json
     */
    public function toCanonical(array $json, LoginContext $context): CanonicalSession;
}
