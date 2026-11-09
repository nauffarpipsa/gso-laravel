<?php

namespace App\Tenancy;

use InvalidArgumentException;
use RuntimeException;

final class Tenant
{
    /**
     * @param  array<string, mixed>  $config
     */
    public function __construct(
        public readonly string $id,
        public readonly array $config,
    ) {}

    public static function fromEnv(): self
    {
        return self::fromId(self::activeId());
    }

    public static function fromId(string $id, bool $applyEnvOverlay = false): self
    {
        $canonical = self::canonicalId($id);

        $path = config_path('tenants/'.$canonical.'.php');
        if (! is_file($path)) {
            throw new RuntimeException("Falta el perfil de tenant: {$path}");
        }

        /** @var array<string, mixed> $config */
        $config = require $path;

        if ($applyEnvOverlay || strcasecmp($canonical, self::activeIdOrEmpty()) === 0) {
            $config = self::overlayEnv($config);
        }

        return new self($canonical, $config);
    }

    public static function canonicalId(string $id): string
    {
        $needle = trim($id);
        foreach (self::availableIds() as $candidate) {
            if (strcasecmp($candidate, $needle) === 0) {
                return $candidate;
            }
        }

        throw new InvalidArgumentException(
            "Tenant desconocido: {$id}. Válidos: ".implode(', ', self::availableIds())
        );
    }

    /**
     * @return list<string>
     */
    public static function availableIds(): array
    {
        $available = config('tenancy.available');
        if (! is_array($available) || $available === []) {
            throw new RuntimeException(
                'tenancy.available está vacío o mal configurado en config/tenancy.php'
            );
        }

        return array_values($available);
    }

    public static function activeId(): string
    {
        $id = self::activeIdOrEmpty();
        if ($id === '') {
            throw new RuntimeException(
                'APP_TENANT / tenancy.id no está configurado. Define APP_TENANT=pipsa|PIMFG|nauffar en .env'
            );
        }

        return $id;
    }

    /**
     * Tenant activo sin fallar: solo para decidir overlay /.env. fromEnv() usa activeId().
     */
    private static function activeIdOrEmpty(): string
    {
        $id = config('tenancy.id');

        return is_string($id) ? trim($id) : '';
    }

    /**
     * @param  array<string, mixed>  $config
     * @return array<string, mixed>
     */
    private static function overlayEnv(array $config): array
    {
        $loginMap = [
            'LOGIN_DOMAIN' => 'login.domain',
            'LOGIN_COMPANY_NUMBER' => 'login.company_number',
            'GSO_LEGACY_PATH' => 'login.legacy_base_path',
        ];
        foreach ($loginMap as $envKey => $dot) {
            $value = env($envKey);
            if (is_string($value) && $value !== '') {
                data_set($config, $dot, $value);
            }
        }

        return $config;
    }

    public function get(string $key, mixed $default = null): mixed
    {
        return data_get($this->config, $key, $default);
    }

    public function name(): string
    {
        $name = trim((string) $this->get('name', ''));
        if ($name === '') {
            throw new RuntimeException("Falta name en config/tenants/{$this->id}.php");
        }

        return $name;
    }

    public function apiCode(): string
    {
        $fromProfile = strtoupper(trim((string) $this->get('api_code', '')));
        if ($fromProfile === '') {
            throw new RuntimeException("Falta api_code en config/tenants/{$this->id}.php");
        }

        return $fromProfile;
    }

    public function authContract(): string
    {
        $contract = trim((string) $this->get('auth.contract', ''));
        if ($contract === '') {
            throw new RuntimeException("Falta auth.contract en config/tenants/{$this->id}.php");
        }

        return $contract;
    }

    public function feature(string $name): bool
    {
        return (bool) $this->get('features.'.$name, false);
    }

    /**
     * @return array<string, bool>
     */
    public function features(): array
    {
        $raw = $this->get('features', []);

        return is_array($raw) ? $raw : [];
    }

    public function api(string $key): string
    {
        $canonical = $this->canonicalApiKey($key);
        $code = $this->apiCode();
        $baseTemplate = (string) config('gso-apis.shared.base', '');
        $base = $this->interpolate($baseTemplate, $code, '');

        if ($this->id === self::activeIdOrEmpty()) {
            foreach ([$key, $canonical] as $overrideKey) {
                $override = config('services.gso.'.$overrideKey);
                if (is_string($override) && $override !== '') {
                    return $this->interpolate($override, $code, $base);
                }
            }
        }

        $perCompany = config('gso-apis.per_company.'.$canonical);
        if (is_array($perCompany)) {
            $url = $perCompany[$this->id] ?? null;
            if (is_string($url) && $url !== '') {
                return $this->interpolate($url, $code, $base);
            }
        }

        if ($canonical === 'base') {
            if ($base === '') {
                throw new RuntimeException(
                    'Falta gso-apis.shared.base (o GSO_API_BASE) para resolver URLs del tenant'
                );
            }

            return $base;
        }

        $shared = config('gso-apis.shared.'.$canonical);
        if (! is_string($shared) || $shared === '') {
            throw new RuntimeException(
                "API «{$key}» (canónica: {$canonical}) no configurada en gso-apis.php para tenant {$this->id}"
            );
        }

        $resolved = $this->interpolate($shared, $code, $base);
        if ($resolved === '') {
            throw new RuntimeException(
                "API «{$key}» resolvió URL vacía para tenant {$this->id}"
            );
        }

        return $resolved;
    }

    private function canonicalApiKey(string $key): string
    {
        $aliases = config('gso-apis.aliases', []);
        if (is_array($aliases) && isset($aliases[$key]) && is_string($aliases[$key]) && $aliases[$key] !== '') {
            return $aliases[$key];
        }

        return $key;
    }

    /**
     * @return array<string, string>
     */
    public function apis(): array
    {
        $shared = config('gso-apis.shared', []);
        $perCompany = config('gso-apis.per_company', []);
        $keys = array_values(array_unique(array_merge(
            array_keys(is_array($shared) ? $shared : []),
            array_keys(is_array($perCompany) ? $perCompany : []),
            array_keys(is_array(config('gso-apis.aliases', [])) ? config('gso-apis.aliases', []) : []),
        )));

        $out = [];
        foreach ($keys as $key) {
            if ($key === 'base') {
                continue;
            }
            $out[$key] = $this->api($key);
        }

        return $out;
    }

    /**
     * @return array<string, mixed>
     */
    public function branding(): array
    {
        $raw = $this->get('branding', []);

        return is_array($raw) ? $raw : [];
    }

    /**
     * @return array<string, mixed>
     */
    public function login(): array
    {
        $raw = $this->get('login', []);

        return is_array($raw) ? $raw : [];
    }

    public function legacyBasePath(): string
    {
        $path = trim((string) $this->get('login.legacy_base_path', ''));
        if ($path === '') {
            throw new RuntimeException(
                "Falta login.legacy_base_path en config/tenants/{$this->id}.php (o GSO_LEGACY_PATH en .env)"
            );
        }

        return $path;
    }

    private function interpolate(string $template, string $code, string $base): string
    {
        return str_replace(['{code}', '{base}'], [$code, rtrim($base, '/')], $template);
    }
}
