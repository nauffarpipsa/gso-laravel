<?php

namespace App\Auth;

final class LoginContext
{
    public function __construct(
        public readonly string $user,
        public readonly string $password,
        public readonly string $countryCode,
        public readonly string $company = '',
        public readonly string $companyCode = '',
        public readonly string $applicationId = '',
        public readonly string $domain = '',
        public readonly string $companyNumber = '',
        public readonly string $currency = '',
        public readonly string $countryName = '',
    ) {}
}
