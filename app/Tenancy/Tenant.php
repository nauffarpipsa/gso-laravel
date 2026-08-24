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
        $id = (string) config('tenancy.id', 'pipsa');

        return self::fromId($id);
    }

    public static function fromId(string $id, bool $applyEnvOverlay = false): self
    {
        $available = config('tenancy.available', ['pipsa', 'nauffar']);
        if (! in_array($id, $available, true)) {
            throw new InvalidArgumentException("Tenant desconocido: {$id}. Válidos: ".implode(', ', $available));
        }

        $path = config_path('tenants/'.$id.'.php');
        if (! is_file($path)) {
            throw new RuntimeException("Falta el perfil de tenant: {$path}");
        }

        /** @var array<string, mixed> $config */
        $config = require $path;

        $active = (string) config('tenancy.id', 'pipsa');
        if ($applyEnvOverlay || $id === $active) {
            $config = self::overlayEnv($config);
        }

        return new self($id, $config);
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
        return (string) $this->get('name', $this->id);
    }

    public function apiCode(): string
    {
        $fromProfile = strtoupper(trim((string) $this->get('api_code', '')));
        if ($fromProfile !== '') {
            return $fromProfile;
        }

        $codes = config('gso-apis.codes', []);

        return strtoupper((string) ($codes[$this->id] ?? ''));
    }

    public function authContract(): string
    {
        return (string) $this->get('auth.contract', 'pipsa');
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

        $active = (string) config('tenancy.id', 'pipsa');
        if ($this->id === $active) {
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
            return $base;
        }

        $shared = config('gso-apis.shared.'.$canonical);
        if (! is_string($shared) || $shared === '') {
            return '';
        }

        return $this->interpolate($shared, $code, $base);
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
        return (string) $this->get('login.legacy_base_path', '/GSO');
    }

    private function interpolate(string $template, string $code, string $base): string
    {
        return str_replace(['{code}', '{base}'], [$code, rtrim($base, '/')], $template);
    }
}
