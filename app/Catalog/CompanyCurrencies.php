<?php

namespace App\Catalog;

use App\Intercompany\CompanyCatalog;
use App\Intercompany\IntercompanySession;

/**
 * Monedas de Company/Get (`listCurrencies`) para la compañía de sesión o una compañía SAP.
 */
final class CompanyCurrencies
{
    public function __construct(
        private readonly CompanyCatalog $companies,
    ) {}

    /**
     * @return list<array{currencyCode: string, currencyName: string, symbol: string, isDefault: bool}>
     */
    public function forCompany(IntercompanySession $session, ?string $companyId = null): array
    {
        $id = trim((string) $companyId);

        return $this->companies->currenciesOf($id !== '' ? $id : $session->companyCode, $session);
    }
}
