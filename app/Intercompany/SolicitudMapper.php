<?php

namespace App\Intercompany;

/**
 * Normaliza filas de la API intercompany al contrato del SPA.
 */
final class SolicitudMapper
{
    public static function number(mixed $value): float
    {
        if (is_numeric($value)) {
            return (float) $value;
        }

        return (float) str_replace(',', '.', is_scalar($value) ? (string) $value : '0');
    }

    public static function text(mixed $value): string
    {
        return is_scalar($value) ? trim((string) $value) : '';
    }

    /** SAP "Not Assigned" / vacío / null → "" (nunca null) para RequestHeader y DirectSales. */
    public static function lotId(mixed $value): string
    {
        $text = self::text($value);

        return strcasecmp($text, 'Not Assigned') === 0 ? '' : $text;
    }

    public static function nullable(mixed $value): ?string
    {
        $text = self::text($value);

        return $text === '' ? null : $text;
    }

    /** La API a veces devuelve escalares con comillas escapadas (ej. "\"3003\"" → "3003"). */
    public static function scalar(mixed $value): ?string
    {
        $text = self::text($value);
        for ($i = 0; $i < 3; $i++) {
            $trimmed = trim($text, "\"' \t\n\r");
            if ($trimmed === $text) {
                break;
            }
            $text = $trimmed;
        }

        return $text === '' ? null : $text;
    }

    public static function flag(mixed $value): bool
    {
        if (is_string($value)) {
            return in_array(strtolower(trim($value)), ['1', 'true', 'yes', 'si', 'sí'], true);
        }

        return (bool) $value;
    }

    public static function currency(mixed $value): string
    {
        return strtoupper(trim(self::text($value), "\"' \t\n\r"));
    }

    /** "123" → 123; el API acepta ambos pero el legado envía int cuando es numérico. */
    public static function sapCode(string $value): int|string
    {
        return ctype_digit($value) ? (int) $value : $value;
    }

    /**
     * @param  array<string, mixed>  $item
     * @return array<string, mixed>
     */
    public static function header(array $item): array
    {
        return [
            'id' => (int) ($item['id'] ?? 0),
            'companyId' => (int) ($item['companyId'] ?? 0),
            'createAt' => self::text($item['createAt'] ?? ''),
            'updateAt' => self::text($item['updateAt'] ?? ''),
            'status' => self::flag($item['status'] ?? false),
            'confirmed' => self::flag($item['confirmed'] ?? false),
            'customerId' => self::text($item['customerId'] ?? ''),
            'supplierId' => self::text($item['supplierId'] ?? ''),
            'customerName' => self::text($item['customerName'] ?? ''),
            'supplierName' => self::text($item['supplierName'] ?? ''),
            'destinationWarehouseName' => self::text($item['destinationWarehouseName'] ?? ''),
            'customerCompanyId' => (int) ($item['customerCompanyId'] ?? 0),
            'supplierCompanyId' => (int) ($item['supplierCompanyId'] ?? 0),
            'hasOc' => self::flag($item['hasOc'] ?? false),
            'hasOv' => self::flag($item['hasOv'] ?? false),
            'isInconsistent' => self::flag($item['isInconsistent'] ?? false),
            'purchaseOrderPossible' => self::flag($item['purchaseOrderPossible'] ?? false),
            'saleSapcode' => self::scalar($item['saleSapcode'] ?? null),
            'invSapcode' => self::scalar($item['invSapcode'] ?? null),
            'headSapcode' => self::scalar($item['headSapcode'] ?? null),
            'customerCountryCode' => strtoupper(self::scalar($item['customerCountryCode'] ?? null) ?? ''),
            'supplierCountryCode' => strtoupper(self::scalar($item['supplierCountryCode'] ?? null) ?? ''),
            'createBy' => self::text($item['createBy'] ?? ''),
            'updateBy' => self::text($item['updateBy'] ?? ''),
            'ocId' => self::text($item['ocId'] ?? ''),
            'ovId' => self::text($item['ovId'] ?? ''),
            'ndeliveryInId' => self::text($item['ndeliveryInId'] ?? ''),
            'deliveryInId' => self::text($item['deliveryInId'] ?? ''),
            'invoiceId' => self::text($item['invoiceId'] ?? ''),
            'invoiceFiscalId' => self::text($item['invoiceFiscalId'] ?? ''),
            'outboundId' => self::text($item['outboundId'] ?? ''),
            'cai' => self::text($item['cai'] ?? ''),
            'totalInvoce' => self::number($item['totalInvoce'] ?? 0),
            'exchangeRate' => self::number($item['exchangeRate'] ?? 0),
            'supplierInvoceId' => self::text($item['supplierInvoceId'] ?? ''),
            'currency' => self::currency($item['currency'] ?? ''),
            'freight' => self::number($item['freight'] ?? 0),
            'freightUsd' => self::number($item['freightUsd'] ?? 0),
            'freightContribution' => self::number($item['freightContribution'] ?? 0),
            'total' => self::number($item['total'] ?? 0),
            'desdePedido' => self::originHasOrders($item['origin'] ?? null),
        ];
    }

    /**
     * @param  array<string, mixed>  $item
     * @return array<string, mixed>
     */
    public static function line(array $item): array
    {
        $lotes = [];
        foreach (is_array($item['requestsDetailsLotes'] ?? null) ? $item['requestsDetailsLotes'] : [] as $lote) {
            if (is_array($lote)) {
                $lotes[] = [
                    'id' => (int) ($lote['id'] ?? 0),
                    'lote' => self::text($lote['lote'] ?? ''),
                    'quantity' => self::number($lote['quantity'] ?? 0),
                ];
            }
        }

        return [
            'id' => (int) ($item['id'] ?? 0),
            'itemCode' => self::text($item['itemCode'] ?? ''),
            'itemDscription' => self::text($item['itemDscription'] ?? ''),
            'itemCodeHomolocated' => self::nullable($item['itemCodeHomolocated'] ?? null),
            'dscriptionCodeHomolocated' => self::nullable($item['dscriptionCodeHomolocated'] ?? null),
            'itemCodeMapping' => self::nullable($item['itemCodeMapping'] ?? null),
            'dscriptionCodeMapping' => self::nullable($item['dscriptionCodeMapping'] ?? null),
            'lineNumberSap' => (int) ($item['lineNumberSap'] ?? 0),
            'quantityRequested' => self::number($item['quantityRequested'] ?? 0),
            'quantityConfirmed' => self::number($item['quantityConfirmed'] ?? 0),
            'cost' => self::number($item['cost'] ?? 0),
            'price' => self::number($item['price'] ?? 0),
            'pricePorcentage' => self::number($item['pricePorcentage'] ?? 0),
            'priceUsd' => self::number($item['priceUsd'] ?? 0),
            'weight' => self::number($item['weight'] ?? 0),
            'comentario' => self::text($item['comentario'] ?? ''),
            'lotes' => $lotes,
        ];
    }

    /**
     * @param  array<string, mixed>  $item
     * @return array<string, mixed>
     */
    public static function company(array $item): array
    {
        return [
            'id' => (int) ($item['id'] ?? 0),
            'companyId' => (int) ($item['companyId'] ?? 0),
            'companyName' => self::text($item['companyName'] ?? ''),
            'countryCode' => self::text($item['countryCode'] ?? ''),
            'companyGroup' => self::text($item['companyGroup'] ?? ''),
            'companyProductId' => self::text($item['companyProductId'] ?? ''),
            'purchaseOrderPossible' => self::flag($item['purchaseOrderPossible'] ?? false),
            'listCurrencies' => self::currencies($item['listCurrencies'] ?? []),
        ];
    }

    /**
     * @return list<array{currencyCode: string, currencyName: string, symbol: string, isDefault: bool}>
     */
    public static function currencies(mixed $rows): array
    {
        if (! is_array($rows)) {
            return [];
        }

        $currencies = [];
        foreach ($rows as $row) {
            if (! is_array($row)) {
                continue;
            }
            $code = self::currency($row['currencyCode'] ?? '');
            if ($code === '') {
                continue;
            }
            $currencies[] = [
                'currencyCode' => $code,
                'currencyName' => self::text($row['currencyName'] ?? ''),
                'symbol' => self::text($row['symbol'] ?? ''),
                'isDefault' => self::flag($row['isDefault'] ?? false),
            ];
        }

        return $currencies;
    }

    /**
     * Origen con pedidos de cliente: lista [{orderId,...}], {orders:[...]} o JSON string.
     */
    public static function originHasOrders(mixed $origin): bool
    {
        if (is_string($origin)) {
            $trimmed = trim($origin);
            if ($trimmed === '' || in_array(strtolower($trimmed), ['[]', '{}', 'null'], true)) {
                return false;
            }
            $decoded = json_decode($trimmed, true);

            return json_last_error() === JSON_ERROR_NONE ? self::originHasOrders($decoded) : true;
        }
        if (! is_array($origin) || $origin === []) {
            return false;
        }
        if (is_array($origin['orders'] ?? null)) {
            return $origin['orders'] !== [];
        }

        return array_is_list($origin);
    }
}
