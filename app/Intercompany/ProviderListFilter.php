<?php

namespace App\Intercompany;

use App\Auth\CanonicalSessionStore;
use Illuminate\Http\Request;

/**
 * Filtro opcional de proveedor en los GET de catálogo intercompany.
 * Por defecto usa el companyCode de la sesión (id SAP: 3200000, 3000000, …).
 * Un query explícito lo reemplaza; si la sesión no tiene compañía, el filtro no se envía.
 */
final class ProviderListFilter
{
    public function __construct(
        private readonly CanonicalSessionStore $sessions,
    ) {}

    /**
     * @param  list<string>  $keys
     * @return array<string, string|null>
     */
    public function filters(Request $request, array $keys, string $providerKey): array
    {
        $filters = [];
        foreach ($keys as $key) {
            $filters[$key] = $this->queryValue($request, $key);
        }

        if ($filters[$providerKey] === null) {
            $filters[$providerKey] = $this->sessionCompanyCode();
        }

        return $filters;
    }

    private function queryValue(Request $request, string $key): ?string
    {
        $raw = $request->query($key);
        if (! is_scalar($raw)) {
            return null;
        }

        $value = trim((string) $raw);

        return $value !== '' ? $value : null;
    }

    private function sessionCompanyCode(): ?string
    {
        $code = trim((string) ($this->sessions->get()?->context['companyCode'] ?? ''));

        return $code !== '' ? $code : null;
    }
}
