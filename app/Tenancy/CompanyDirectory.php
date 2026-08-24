<?php

namespace App\Tenancy;

use InvalidArgumentException;

/**
 * Catálogo de compañías (Pipsa / Nauffar) para el login.
 * En UI es «compañía»; el id es el perfil (no confundir con companyNumber del catálogo de países).
 */
final class CompanyDirectory
{
    /**
     * @return list<array{id: string, name: string, authContract: string, apiCode: string, branding: array<string, mixed>}>
     */
    public function toClientList(): array
    {
        $list = [];
        foreach ($this->availableIds() as $id) {
            $list[] = $this->toClient(Tenant::fromId($id));
        }

        return $list;
    }

    public function resolve(?string $companyId, Tenant $fallback): Tenant
    {
        $id = strtolower(trim((string) $companyId));
        if ($id === '') {
            return $fallback;
        }

        if (! in_array($id, $this->availableIds(), true)) {
            throw new InvalidArgumentException("Compañía desconocida: {$id}");
        }

        return Tenant::fromId($id);
    }

    /**
     * @return list<string>
     */
    public function ids(): array
    {
        return $this->availableIds();
    }

    /**
     * @return array{id: string, name: string, authContract: string, apiCode: string, branding: array<string, mixed>}
     */
    public function toClient(Tenant $tenant): array
    {
        return [
            'id' => $tenant->id,
            'name' => $tenant->name(),
            'authContract' => $tenant->authContract(),
            'apiCode' => $tenant->apiCode(),
            'branding' => $tenant->branding(),
        ];
    }

    /**
     * @return list<string>
     */
    private function availableIds(): array
    {
        $available = config('tenancy.available', ['pipsa', 'nauffar']);

        return is_array($available) ? array_values($available) : ['pipsa', 'nauffar'];
    }
}
