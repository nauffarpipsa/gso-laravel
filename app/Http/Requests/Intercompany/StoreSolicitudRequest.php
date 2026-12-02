<?php

namespace App\Http\Requests\Intercompany;

use Illuminate\Foundation\Http\FormRequest;

/**
 * Manual (`intercompany.solicitudes.store`) o desde pedidos (`...store-pedido`, exige origin y almacén).
 */
final class StoreSolicitudRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $fromOrders = $this->fromOrders();

        return [
            'supplierCompanyId' => ['required', 'integer', 'min:1'],
            'currency' => ['required', 'string', 'size:3', 'regex:/^[A-Z]{3}$/'],
            'headSapcode' => [$fromOrders ? 'required' : 'nullable', 'string', 'max:30'],
            'details' => ['required', 'array', 'min:1', 'max:1000'],
            'details.*.itemCode' => ['required', 'string', 'max:60'],
            'details.*.itemDscription' => ['nullable', 'string', 'max:255'],
            'details.*.quantityRequested' => ['required', 'numeric', 'gt:0'],
            'details.*.weight' => ['nullable', 'numeric', 'min:0'],
            'details.*.buyerItemId' => ['nullable', 'string', 'max:60'],
            'details.*.buyerItemDescription' => ['nullable', 'string', 'max:255'],
            'origin' => $fromOrders ? ['required', 'array', 'min:1'] : ['prohibited'],
            'origin.*.orderId' => ['required', 'string', 'max:80'],
            'origin.*.customerId' => ['nullable', 'string', 'max:60'],
            'origin.*.items' => ['required', 'array', 'min:1'],
            'origin.*.items.*.productId' => ['required', 'string', 'max:60'],
            'origin.*.items.*.quantity' => ['required', 'numeric', 'gt:0'],
        ];
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->currency)) {
            $this->merge(['currency' => strtoupper(trim($this->currency))]);
        }
    }

    private function fromOrders(): bool
    {
        return $this->routeIs('intercompany.solicitudes.store-pedido');
    }
}
