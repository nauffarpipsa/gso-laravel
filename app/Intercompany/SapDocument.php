<?php

namespace App\Intercompany;

use App\Http\Integrations\IntercompanyResponse;

/**
 * Reglas sobre la cabecera (RequestHeader) y respuestas SAP del flujo post-confirmación.
 */
final class SapDocument
{
    private const INCONSISTENT_OV = '/Invoice\s+Request\s+([A-Za-z0-9\-]+)\s+is\s+inconsistent\.?/i';

    /**
     * @param  array<string, mixed>  $header
     */
    public static function hasInvoice(array $header): bool
    {
        return SolicitudMapper::flag($header['hasOv'] ?? false) || SolicitudMapper::text($header['ovId'] ?? '') !== '';
    }

    /**
     * @param  array<string, mixed>  $header
     */
    public static function isInconsistent(array $header): bool
    {
        return SolicitudMapper::flag($header['isInconsistent'] ?? false);
    }

    /**
     * @param  array<string, mixed>  $header
     */
    public static function hasPurchaseOrder(array $header): bool
    {
        return SolicitudMapper::flag($header['hasOc'] ?? false) || SolicitudMapper::text($header['ocId'] ?? '') !== '';
    }

    /**
     * @param  array<string, mixed>  $header
     */
    public static function allowsPurchaseOrder(array $header): bool
    {
        return SolicitudMapper::flag($header['purchaseOrderPossible'] ?? false);
    }

    /**
     * @param  array<string, mixed>  $header
     */
    public static function hasInboundDelivery(array $header): bool
    {
        return SolicitudMapper::text($header['deliveryInId'] ?? '') !== '';
    }

    /**
     * @param  array<string, mixed>  $header
     */
    public static function hasSupplierInvoice(array $header): bool
    {
        return SolicitudMapper::text($header['supplierInvoceId'] ?? '') !== '';
    }

    /**
     * @param  array<string, mixed>  $header
     */
    public static function currency(array $header): string
    {
        return SolicitudMapper::currency($header['currencyCode'] ?? $header['currency'] ?? '');
    }

    /**
     * @param  array<string, mixed>  $header
     */
    public static function buyerPartyId(array $header): string
    {
        $companyId = (int) ($header['customerCompanyId'] ?? 0);

        return $companyId > 0 ? (string) $companyId : (SolicitudMapper::scalar($header['customerId'] ?? null) ?? '');
    }

    /**
     * @param  array<string, mixed>  $header
     */
    public static function sellerPartyId(array $header): string
    {
        $companyId = (int) ($header['supplierCompanyId'] ?? 0);

        return $companyId > 0 ? (string) $companyId : (SolicitudMapper::scalar($header['supplierId'] ?? null) ?? '');
    }

    /**
     * Código del lado comprador: homologado, si no mapping de costo, si no itemCode.
     *
     * @param  array<string, mixed>  $line
     * @return array{productId: string, description: string}
     */
    public static function buyerProduct(array $line): array
    {
        $description = SolicitudMapper::text($line['itemDscription'] ?? '');
        foreach ([['itemCodeHomolocated', 'dscriptionCodeHomolocated'], ['itemCodeMapping', 'dscriptionCodeMapping']] as [$codeKey, $descKey]) {
            $code = SolicitudMapper::text($line[$codeKey] ?? '');
            if ($code !== '') {
                $desc = SolicitudMapper::text($line[$descKey] ?? '');

                return ['productId' => $code, 'description' => $desc !== '' ? $desc : $description];
            }
        }

        return ['productId' => SolicitudMapper::text($line['itemCode'] ?? ''), 'description' => $description];
    }

    /**
     * Id del documento SAP en dataResult (string o claves preferidas); respaldo: id en notas.
     *
     * @param  list<string>  $preferredKeys
     */
    public static function documentId(IntercompanyResponse $response, array $preferredKeys): ?string
    {
        $value = self::dataValue($response, [...$preferredKeys, 'documentId', 'id', 'number', 'code']);

        return $value ?? self::ovIdFromNotes($response);
    }

    /**
     * @param  list<string>  $keys
     */
    public static function dataValue(IntercompanyResponse $response, array $keys): ?string
    {
        $data = $response->data();
        if (is_scalar($data)) {
            return SolicitudMapper::nullable($data);
        }
        if (! is_array($data)) {
            return null;
        }
        foreach ($keys as $key) {
            $value = SolicitudMapper::nullable($data[$key] ?? null);
            if ($value !== null) {
                return $value;
            }
        }

        return null;
    }

    /** "Invoice Request 202607-100-15264064587 is inconsistent." → id de la OV ya creada. */
    public static function ovIdFromNotes(IntercompanyResponse $response): ?string
    {
        $texts = $response->texts();
        foreach ([self::INCONSISTENT_OV, '/Invoice\s+Request\s+([A-Za-z0-9\-]+)/i'] as $pattern) {
            foreach ($texts as $text) {
                if (preg_match($pattern, $text, $m) === 1) {
                    return trim($m[1]);
                }
            }
        }

        return null;
    }

    public static function isInconsistentResponse(IntercompanyResponse $response): bool
    {
        foreach ($response->texts() as $text) {
            if (stripos($text, 'is inconsistent') !== false) {
                return true;
            }
        }

        return false;
    }

    /** 000...280413 → 280413 */
    public static function stripLeadingZeros(string $value): string
    {
        $text = trim($value);
        if ($text === '') {
            return '';
        }
        $stripped = ltrim($text, '0');

        return $stripped === '' ? '0' : $stripped;
    }
}
