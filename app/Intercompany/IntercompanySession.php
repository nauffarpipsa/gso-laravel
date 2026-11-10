<?php

namespace App\Intercompany;

use App\Auth\CanonicalSession;
use App\Auth\PermissionGate;

/**
 * Datos de sesión que usa el módulo (equivalentes a $_SESSION del legado).
 * companyCode = companyId SAP de la compañía de sesión; companyNumber = id para MerchandiseMovements.
 */
final readonly class IntercompanySession
{
    public function __construct(
        public string $companyCode,
        public string $companyNumber,
        public string $group,
        public string $country,
        public string $userName,
        private CanonicalSession $session,
    ) {}

    public static function from(CanonicalSession $session): self
    {
        $companyCode = trim((string) ($session->context['companyCode'] ?? ''));
        if ($companyCode === '' || $session->userName === '') {
            throw new SolicitudException('La sesión no tiene compañía (companyCode) o usuario; vuelva a iniciar sesión', 400);
        }

        return new self(
            companyCode: $companyCode,
            companyNumber: trim((string) ($session->context['companyNumber'] ?? '')),
            group: strtoupper(trim((string) ($session->context['company'] ?? ''))),
            country: strtoupper(trim((string) ($session->context['country'] ?? ''))),
            userName: $session->userName,
            session: $session,
        );
    }

    public function requireCompanyNumber(): string
    {
        if ($this->companyNumber === '') {
            throw new SolicitudException('companyNumber no disponible en sesión', 400);
        }

        return $this->companyNumber;
    }

    /** Ej. PI + HN = PIHN (TbSalesUnit). */
    public function salesCountry(): string
    {
        if ($this->group === '' || $this->country === '') {
            throw new SolicitudException('salesCountry no disponible en sesión (company + country)', 400);
        }

        return $this->group.$this->country;
    }

    public function can(string ...$paths): bool
    {
        return PermissionGate::allows($this->session, ...$paths);
    }
}
