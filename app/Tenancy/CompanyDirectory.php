<?php

namespace App\Tenancy;

use InvalidArgumentException;

/**
 * Perfiles locales (pipsa / PIMFG / nauffar) y resolución por companyGroup (PI / PIMFG / DW).
 * El combobox de login sale de GetCompanies; aquí se adjunta branding/features.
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
        $id = trim((string) $companyId);
        if ($id === '') {
            return $fallback;
        }

        try {
            return Tenant::fromId($id);
        } catch (InvalidArgumentException) {
            return $this->fromGroupCode($id);
        }
    }

    public function fromGroupCode(string $group): Tenant
    {
        $code = strtoupper(trim($group));
        foreach ($this->availableIds() as $id) {
            $tenant = Tenant::fromId($id);
            if ($tenant->apiCode() === $code) {
                return $tenant;
            }
        }

        throw new InvalidArgumentException(
            "companyGroup desconocido: {$group}. Válidos: PI, PIMFG, DW"
        );
    }

    /**
     * Filas de GetCompanies + branding del perfil local.
     *
     * @param  list<array<string, mixed>>  $rows
     * @return list<array{id: string, companyGroup: string, name: string, authContract: string, apiCode: string, branding: array<string, mixed>}>
     */
    public function fromGetCompanies(array $rows): array
    {
        $out = [];
        foreach ($rows as $row) {
            $group = strtoupper(trim((string) ($row['companyGroup'] ?? '')));
            if ($group === '') {
                continue;
            }
            try {
                $tenant = $this->fromGroupCode($group);
            } catch (InvalidArgumentException) {
                continue;
            }
            $client = $this->toClient($tenant);
            $name = trim((string) ($row['companyName'] ?? ''));
            $out[] = [
                'id' => $tenant->apiCode(),
                'companyGroup' => $tenant->apiCode(),
                'name' => $name !== '' ? $name : $client['name'],
                'authContract' => $client['authContract'],
                'apiCode' => $client['apiCode'],
                'branding' => $client['branding'],
            ];
        }

        return $out;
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
        return Tenant::availableIds();
    }
}
