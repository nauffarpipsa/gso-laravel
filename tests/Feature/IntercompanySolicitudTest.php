<?php

namespace Tests\Feature;

use App\Intercompany\SolicitudPermission;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Sleep;
use Tests\TestCase;

class IntercompanySolicitudTest extends TestCase
{
    private const SESSION_COMPANY = '3100000';

    private const OTHER_COMPANY = '3200000';

    private const CROSS_CUSTOMER = '3000000';

    /**
     * @param  list<string>  $buttons
     */
    private function login(array $buttons = [], bool $screen = true): void
    {
        $permissions = [];
        $menu = [];
        if ($screen) {
            $permissions[] = ['permissionId' => 1, 'typeId' => 1, 'path' => 'apps/import_export/solicitud/index.php', 'active' => true];
            $menu[] = ['label' => 'Import/Export', 'items' => [['label' => 'Solicitud Intercompany', 'routerLink' => '/intercompany']]];
        }
        foreach ($buttons as $i => $path) {
            $permissions[] = ['permissionId' => 100 + $i, 'typeId' => 2, 'path' => $path, 'active' => true];
        }

        Http::fake([
            '*8023/api/*/Auth' => Http::response([
                'statusResult' => true,
                'dataResult' => [
                    'userName' => 'jperez',
                    'employeeCode' => 'E1',
                    'token' => 'secret-token',
                    'menu' => $menu,
                    'permissions' => $permissions,
                ],
            ], 200),
        ]);

        $this->postJson('/api/auth/login', [
            'user' => 'jperez',
            'password' => 'secret',
            'company' => 'PI',
            'country' => 'HN',
            'companyCode' => self::SESSION_COMPANY,
            'companyProductId' => '104',
            'applicationId' => '1',
        ])->assertOk();
    }

    /**
     * @return array<string, mixed>
     */
    private static function envelope(mixed $data): array
    {
        return ['statusCode' => 200, 'statusResult' => true, 'dataResult' => $data, 'messageResult' => 'OK'];
    }

    /**
     * @return list<array<string, mixed>>
     */
    private static function companies(): array
    {
        return [
            [
                'id' => 1, 'companyId' => (int) self::SESSION_COMPANY, 'companyName' => 'Pipsa HN', 'status' => true,
                'directSalesPossible' => true, 'purchaseOrderPossible' => false, 'customerId' => 'C-PIP',
                'supplierId' => 'S-PIP', 'companyProductId' => '104', 'sede' => 'SPS', 'area' => 'BOD1', 'companyGroup' => 'PI',
                'listCurrencies' => self::listCurrencies(['HNL', 'USD']),
            ],
            [
                'id' => 7, 'companyId' => (int) self::OTHER_COMPANY, 'companyName' => 'Pipsa GT', 'status' => true,
                'directSalesPossible' => true, 'purchaseOrderPossible' => true, 'customerId' => 'C-GT',
                'supplierId' => 'S-GT', 'companyProductId' => '105', 'companyGroup' => 'PI',
                'listCurrencies' => self::listCurrencies(['HNL', 'USD']),
            ],
        ];
    }

    /**
     * @param  list<string>  $codes
     * @return list<array{currencyCode: string, currencyName: string, symbol: string, isDefault: bool}>
     */
    private static function listCurrencies(array $codes): array
    {
        $rows = [];
        foreach ($codes as $i => $code) {
            $rows[] = [
                'currencyCode' => $code,
                'currencyName' => $code,
                'symbol' => '$',
                'isDefault' => $i === 0,
            ];
        }

        return $rows;
    }

    /**
     * @param  array<string, mixed>  $overrides
     * @return array<string, mixed>
     */
    private static function header(array $overrides = []): array
    {
        return [
            'id' => 10,
            'companyId' => 7,
            'status' => true,
            'confirmed' => false,
            'customerCompanyId' => (int) self::OTHER_COMPANY,
            'supplierCompanyId' => (int) self::SESSION_COMPANY,
            'customerId' => 'C-GT',
            'supplierId' => 'S-PIP',
            'customerName' => 'Pipsa GT',
            'supplierName' => 'Pipsa HN',
            'currency' => 'HNL',
            'saleSapcode' => '"SU-1"',
            'invSapcode' => 'INV-1',
            'supplierCountryCode' => 'hn',
            'freightContribution' => 0.1,
            'origin' => '[]',
            ...$overrides,
        ];
    }

    /**
     * @return list<array<string, mixed>>
     */
    private static function details(): array
    {
        return [
            ['id' => 501, 'itemCode' => 'P-1', 'itemDscription' => 'Lámina', 'quantityRequested' => 10, 'quantityConfirmed' => 0, 'price' => 5],
            ['id' => 502, 'itemCode' => 'P-2', 'itemDscription' => 'Perfil', 'quantityRequested' => 4, 'quantityConfirmed' => 0, 'price' => 2],
        ];
    }

    public function test_menu_routes_solicitud_intercompany_to_spa(): void
    {
        $this->login();

        $this->getJson('/api/auth/me')
            ->assertOk()
            ->assertJsonPath('data.session.menu.0.items.0.routerLink', '/intercompany');
    }

    public function test_screen_permission_is_required(): void
    {
        $this->login(screen: false);

        $this->getJson('/api/intercompany/solicitudes')->assertForbidden();
    }

    public function test_index_lists_received_requests_with_utc_range(): void
    {
        $this->login();
        Http::fake([
            '*/intercompany/RequestHeader/Get*' => Http::response(self::envelope([self::header()]), 200),
        ]);

        $this->getJson('/api/intercompany/solicitudes?vista=recibidas&desde=2026-11-01&hasta=2026-11-05')
            ->assertOk()
            ->assertJsonPath('data.0.id', 10)
            ->assertJsonPath('data.0.saleSapcode', 'SU-1')
            ->assertJsonPath('data.0.supplierCountryCode', 'HN');

        Http::assertSent(fn (Request $request) => str_contains($request->url(), 'RequestHeader/Get')
            && $request['supplierCompanyId'] === self::SESSION_COMPANY
            && $request['startDate'] === '2026-11-01T06:00:00'
            && $request['endDate'] === '2026-11-06T05:59:59');
    }

    public function test_show_hides_requests_of_other_companies(): void
    {
        $this->login();
        Http::fake([
            '*/intercompany/RequestHeader/GetById/10' => Http::response(self::envelope(self::header([
                'customerCompanyId' => 3300000,
                'supplierCompanyId' => 3400000,
            ])), 200),
        ]);

        $this->getJson('/api/intercompany/solicitudes/10')->assertNotFound();
    }

    public function test_show_returns_header_lines_and_role(): void
    {
        $this->login();
        Http::fake([
            '*/intercompany/RequestHeader/GetById/10' => Http::response(self::envelope(self::header()), 200),
            '*/intercompany/RequestDetail/GetById/10' => Http::response(self::envelope(self::details()), 200),
        ]);

        $this->getJson('/api/intercompany/solicitudes/10')
            ->assertOk()
            ->assertJsonPath('data.esProveedor', true)
            ->assertJsonPath('data.cabecera.customerName', 'Pipsa GT')
            ->assertJsonPath('data.lineas.1.itemCode', 'P-2');
    }

    public function test_companias_include_supplier_list_currencies(): void
    {
        $this->login([SolicitudPermission::CREAR_MANUAL]);
        Http::fake([
            '*/intercompany/Company/Get*' => Http::response(self::envelope(self::companies()), 200),
        ]);

        $this->getJson('/api/intercompany/companias')
            ->assertOk()
            ->assertJsonPath('data.0.companyId', (int) self::OTHER_COMPANY)
            ->assertJsonPath('data.0.listCurrencies.0.currencyCode', 'HNL')
            ->assertJsonPath('data.0.listCurrencies.0.isDefault', true)
            ->assertJsonPath('data.0.listCurrencies.1.currencyCode', 'USD');
    }

    public function test_create_manual_rejects_currency_not_in_supplier_list(): void
    {
        $this->login([SolicitudPermission::CREAR_MANUAL]);
        $companies = self::companies();
        $companies[1]['listCurrencies'] = self::listCurrencies(['USD']);
        Http::fake([
            '*/intercompany/Company/Get*' => Http::response(self::envelope($companies), 200),
        ]);

        $this->postJson('/api/intercompany/solicitudes', [
            'supplierCompanyId' => (int) self::OTHER_COMPANY,
            'currency' => 'HNL',
            'details' => [['itemCode' => 'P-1', 'quantityRequested' => 1]],
        ])
            ->assertStatus(422)
            ->assertJsonPath('message', fn (string $message) => str_contains($message, 'HNL') && str_contains($message, 'USD'));
    }

    public function test_create_manual_requires_permission(): void
    {
        $this->login();

        $this->postJson('/api/intercompany/solicitudes', [])
            ->assertForbidden()
            ->assertJsonPath('message', 'No tiene permiso para esta acción');
    }

    public function test_create_manual_resolves_parties_prices_and_sale_unit_on_server(): void
    {
        $this->login([SolicitudPermission::CREAR_MANUAL]);
        Http::fake([
            '*/intercompany/Company/Get*' => Http::response(self::envelope(self::companies()), 200),
            '*/intercompany/TbSalesUnit/GetByCompany/*' => Http::response(self::envelope([
                ['saleSapCode' => '777', 'saleDescription' => 'Ventas GT', 'saleStatus' => true],
            ]), 200),
            '*/intercompany/ProductCost/*' => Http::response(['isCorrect' => true, 'data' => [
                ['productCode' => 'P-1', 'salesPrice' => 12.5, 'cost' => 9, 'contribution' => 0.2, 'salesPriceUsd' => 0.5],
            ]], 200),
            '*/intercompany/RequestHeader/Create' => Http::response(self::envelope(['id' => 55]), 200),
        ]);

        $this->postJson('/api/intercompany/solicitudes', [
            'supplierCompanyId' => (int) self::OTHER_COMPANY,
            'currency' => 'HNL',
            'details' => [
                ['itemCode' => 'P-1', 'itemDscription' => 'Lámina', 'quantityRequested' => 3, 'weight' => 1.5],
                ['itemCode' => 'P-1', 'quantityRequested' => 2, 'buyerItemId' => 'B-1'],
            ],
        ])
            ->assertCreated()
            ->assertJsonPath('data.id', 55);

        Http::assertSent(function (Request $request) {
            if (! str_contains($request->url(), 'RequestHeader/Create')) {
                return false;
            }
            $line = $request['details'][0];

            return $request['companyId'] === 7
                && $request['customerCompanyId'] === (int) self::SESSION_COMPANY
                && $request['supplierId'] === 'S-GT'
                && $request['customerId'] === 'C-PIP'
                && $request['saleSapcode'] === 777
                && $request['createBy'] === 'jperez'
                && count($request['details']) === 1
                && $line['quantityRequested'] == 5
                && $line['price'] == 12.5
                && $line['itemCodeHomolocated'] === 'B-1'
                && $line['lineNumberSap'] === 10;
        });
    }

    public function test_create_from_orders_sends_origin_and_requires_warehouse(): void
    {
        $this->login([SolicitudPermission::CREAR_DESDE_PEDIDO]);
        Http::fake([
            '*/intercompany/Company/Get*' => Http::response(self::envelope(self::companies()), 200),
            '*/intercompany/TbSalesUnit/GetByCompany/*' => Http::response(self::envelope([
                ['saleSapCode' => '777', 'saleDescription' => 'Ventas GT', 'saleStatus' => true],
            ]), 200),
            '*/intercompany/ProductCost/*' => Http::response(['isCorrect' => true, 'data' => [
                ['productCode' => 'P-1', 'salesPrice' => 12.5, 'cost' => 9, 'contribution' => 0.2, 'salesPriceUsd' => 0.5],
            ]], 200),
            '*/intercompany/RequestHeader/Create' => Http::response(self::envelope(['id' => 88]), 200),
        ]);

        $this->postJson('/api/intercompany/solicitudes/desde-pedido', [
            'supplierCompanyId' => (int) self::OTHER_COMPANY,
            'currency' => 'HNL',
            'details' => [['itemCode' => 'P-1', 'itemDscription' => 'Lámina', 'quantityRequested' => 4, 'weight' => 1.2]],
        ])->assertUnprocessable();

        $this->postJson('/api/intercompany/solicitudes/desde-pedido', [
            'supplierCompanyId' => (int) self::OTHER_COMPANY,
            'currency' => 'HNL',
            'headSapcode' => '3031000',
            'details' => [['itemCode' => 'P-1', 'itemDscription' => 'Lámina', 'quantityRequested' => 4, 'weight' => 1.2]],
            'origin' => [[
                'orderId' => 'SO-1',
                'customerId' => 'C-1',
                'items' => [['productId' => 'P-1', 'quantity' => 4]],
            ]],
        ])
            ->assertCreated()
            ->assertJsonPath('data.id', 88);

        Http::assertSent(fn (Request $request) => str_contains($request->url(), 'RequestHeader/Create')
            && $request['headSapcode'] === 3031000
            && $request['origin'][0]['orderId'] === 'SO-1'
            && $request['origin'][0]['items'][0]['productId'] === 'P-1');
    }

    public function test_pedidos_group_sales_order_lines(): void
    {
        $this->login([SolicitudPermission::CREAR_DESDE_PEDIDO]);
        config(['solicitud.sales_org_ids' => '3031000 OPERACIONES']);
        Http::fake([
            '*8023/api/SalesOrders/Created*' => Http::response(self::envelope([
                [
                    'documentUuid' => 'SO-1', 'documentDescription' => 'Pedido A', 'createdOnDate' => '2026-11-04T08:00:00',
                    'accountCode' => 'C-1', 'accountDescription' => 'Cliente 1', 'salesOrgCode' => '3031000',
                    'orderLineCode' => '10', 'productCode' => 'P-1', 'productDescription' => 'Lámina', 'requestedQuantity' => 8,
                ],
                [
                    'documentUuid' => 'SO-1', 'documentDescription' => 'Pedido A', 'createdOnDate' => '2026-11-04T08:00:00',
                    'accountCode' => 'C-1', 'accountDescription' => 'Cliente 1', 'salesOrgCode' => '3031000',
                    'orderLineCode' => '20', 'productCode' => 'P-2', 'productDescription' => 'Perfil', 'requestedQuantity' => 3,
                ],
            ]), 200),
        ]);

        $this->getJson('/api/intercompany/pedidos?desde=2026-11-01&hasta=2026-11-05')
            ->assertOk()
            ->assertJsonPath('data.0.orderId', 'SO-1')
            ->assertJsonPath('data.0.lineas.1.productCode', 'P-2')
            ->assertJsonPath('data.0.createdOnDate', '2026-11-04');

        Http::assertSent(fn (Request $request) => str_contains($request->url(), '192.168.10.81:8023/api/SalesOrders/Created')
            && $request['companyId'] === self::SESSION_COMPANY
            && $request['salesOrgId'] === '3031000 OPERACIONES'
            && $request['dateFrom'] === '2026-11-01'
            && $request['dateTo'] === '2026-11-05'
            && $request['docTypeCd'] === '114');
    }

    public function test_productos_use_tenant_company_number_not_sap_code(): void
    {
        $this->login([SolicitudPermission::CREAR_MANUAL]);
        Http::fake([
            '*/MerchandiseMovements/Products/ByCompany/104*' => Http::response(self::envelope([
                [
                    'productId' => 'P-1',
                    'productDescription' => 'Lámina',
                    'netWeight' => 1.5,
                ],
            ]), 200),
        ]);

        $this->getJson('/api/intercompany/productos?moneda=HNL')
            ->assertOk()
            ->assertJsonPath('data.0.productId', 'P-1')
            ->assertJsonPath('data.0.netWeightKg', 1.5);

        Http::assertSent(fn (Request $request) => str_contains($request->url(), 'MerchandiseMovements/Products/ByCompany/104'));
        Http::assertNotSent(fn (Request $request) => str_contains($request->url(), 'ByCompany/'.self::SESSION_COMPANY));
    }

    public function test_lotes_include_inventory_when_stock_id_is_empty(): void
    {
        $this->login([SolicitudPermission::CONFIRMAR]);
        Http::fake([
            '*/intercompany/Company/Get*' => Http::response(self::envelope(self::companies()), 200),
            '*/MerchandiseMovements/Products/P-1/SPS/BOD1*' => Http::response(self::envelope([
                [
                    'stock' => 'P-1/L-SLASH',
                    'batch' => '',
                    'amount' => 4,
                    'producId' => 'P-1',
                    'productoDescription' => 'Lámina',
                ],
                [
                    'stock' => '',
                    'batch' => '',
                    'amount' => 7,
                    'producId' => 'P-1',
                    'productoDescription' => 'Lámina',
                ],
                [
                    'stock' => '',
                    'batch' => '',
                    'amount' => 3,
                    'producId' => 'P-1',
                    'productoDescription' => 'Lámina',
                ],
                [
                    'stock' => '',
                    'batch' => '',
                    'amount' => 0,
                    'producId' => 'P-1',
                    'productoDescription' => 'Lámina sin existencia',
                ],
            ]), 200),
        ]);

        $this->getJson('/api/intercompany/lotes/P-1')
            ->assertOk()
            ->assertJsonPath('data.0.lote', 'L-SLASH')
            ->assertJsonPath('data.0.available', 4)
            ->assertJsonPath('data.1.lote', '')
            ->assertJsonPath('data.1.available', 10)
            ->assertJsonPath('meta.sede', 'SPS')
            ->assertJsonPath('meta.area', 'BOD1')
            ->assertJsonPath('meta.companyCode', '104')
            ->assertJsonPath('meta.url', fn (string $url) => str_contains($url, '/MerchandiseMovements/Products/P-1/SPS/BOD1?companyCode=104'));

        Http::assertSent(fn (Request $request) => str_contains($request->url(), 'MerchandiseMovements/Products/P-1/SPS/BOD1')
            && $request['companyCode'] === '104');
    }

    public function test_create_rejects_unknown_supplier(): void
    {
        $this->login([SolicitudPermission::CREAR_MANUAL]);
        Http::fake([
            '*/intercompany/Company/Get*' => Http::response(self::envelope(self::companies()), 200),
        ]);

        $this->postJson('/api/intercompany/solicitudes', [
            'supplierCompanyId' => 9999,
            'currency' => 'HNL',
            'details' => [['itemCode' => 'P-1', 'quantityRequested' => 1]],
        ])
            ->assertStatus(422)
            ->assertJsonPath('message', 'La compañía proveedora no está disponible para su compañía');

        Http::assertNotSent(fn (Request $request) => str_contains($request->url(), 'RequestHeader/Create'));
    }

    public function test_confirm_rejects_lots_that_do_not_match_quantity(): void
    {
        $this->login([SolicitudPermission::CONFIRMAR]);
        Http::fake([
            '*/intercompany/RequestHeader/GetById/10' => Http::response(self::envelope(self::header()), 200),
            '*/intercompany/RequestDetail/GetById/10' => Http::response(self::envelope(self::details()), 200),
        ]);

        $this->putJson('/api/intercompany/solicitudes/10/confirmar', [
            'invSapcode' => 'INV-1',
            'details' => [['id' => 501, 'quantityConfirmed' => 5, 'lotes' => [['lote' => 'L1', 'quantity' => 3]]]],
        ])
            ->assertStatus(422)
            ->assertJsonPath('message', 'La suma de lotes debe igualar la cantidad confirmada en el artículo P-1');

        Http::assertNotSent(fn (Request $request) => $request->method() === 'PUT');
    }

    public function test_confirm_accepts_lot_with_empty_stock_id(): void
    {
        $this->login([SolicitudPermission::CONFIRMAR]);
        Http::fake([
            '*/intercompany/RequestHeader/GetById/10' => Http::response(self::envelope(self::header()), 200),
            '*/intercompany/RequestDetail/GetById/10' => Http::response(self::envelope(self::details()), 200),
            '*/intercompany/RequestHeader/Update/10' => Http::response(self::envelope(self::header(['confirmed' => true])), 200),
        ]);

        $this->putJson('/api/intercompany/solicitudes/10/confirmar', [
            'invSapcode' => 'INV-1',
            'details' => [
                ['id' => 501, 'quantityConfirmed' => 5, 'lotes' => [['lote' => '', 'quantity' => 5]]],
                ['id' => 502, 'quantityConfirmed' => 0, 'lotes' => []],
            ],
        ])
            ->assertOk()
            ->assertJsonPath('data.confirmed', true);

        Http::assertSent(fn (Request $request) => $request->method() === 'PUT'
            && $request['confirmed'] === true
            && $request['details'][0]['lotes'][0]['lote'] === ''
            && $request['details'][0]['lotes'][0]['quantity'] == 5
            && str_contains($request->body(), '"lote":""')
            && ! str_contains($request->body(), '"lote":null'));
    }

    public function test_confirm_sends_not_assigned_lot_as_empty_string(): void
    {
        $this->login([SolicitudPermission::CONFIRMAR]);
        Http::fake([
            '*/intercompany/RequestHeader/GetById/10' => Http::response(self::envelope(self::header()), 200),
            '*/intercompany/RequestDetail/GetById/10' => Http::response(self::envelope(self::details()), 200),
            '*/intercompany/RequestHeader/Update/10' => Http::response(self::envelope(self::header(['confirmed' => true])), 200),
        ]);

        $this->putJson('/api/intercompany/solicitudes/10/confirmar', [
            'invSapcode' => 'INV-1',
            'details' => [
                ['id' => 501, 'quantityConfirmed' => 5, 'lotes' => [['lote' => 'Not Assigned', 'quantity' => 5]]],
                ['id' => 502, 'quantityConfirmed' => 0, 'lotes' => []],
            ],
        ])
            ->assertOk();

        Http::assertSent(fn (Request $request) => $request->method() === 'PUT'
            && $request['details'][0]['lotes'][0]['lote'] === ''
            && str_contains($request->body(), '"lote":""')
            && ! str_contains($request->body(), '"lote":null'));
    }

    public function test_confirm_sends_partial_update(): void
    {
        $this->login([SolicitudPermission::CONFIRMAR]);
        Http::fake([
            '*/intercompany/RequestHeader/GetById/10' => Http::response(self::envelope(self::header()), 200),
            '*/intercompany/RequestDetail/GetById/10' => Http::response(self::envelope(self::details()), 200),
            '*/intercompany/RequestHeader/Update/10' => Http::response(self::envelope(self::header(['confirmed' => true])), 200),
        ]);

        $this->putJson('/api/intercompany/solicitudes/10/confirmar', [
            'invSapcode' => 'INV-1',
            'details' => [
                ['id' => 501, 'quantityConfirmed' => 5, 'lotes' => [['lote' => 'L1', 'quantity' => 2], ['lote' => 'L2', 'quantity' => 3]]],
                ['id' => 502, 'quantityConfirmed' => 0, 'lotes' => []],
            ],
        ])
            ->assertOk()
            ->assertJsonPath('data.confirmed', true)
            ->assertJsonPath('message', 'Solicitud confirmada');

        Http::assertSent(fn (Request $request) => $request->method() === 'PUT'
            && $request['confirmed'] === true
            && $request['invSapcode'] === 'INV-1'
            && count($request['details'][0]['lotes']) === 2
            && $request['details'][1]['quantityConfirmed'] == 0);
    }

    public function test_margin_update_sends_only_edited_lines(): void
    {
        $this->login([SolicitudPermission::EDITAR_MARGEN]);
        Http::fake([
            '*/intercompany/RequestHeader/GetById/10' => Http::response(self::envelope(self::header(['confirmed' => true])), 200),
            '*/intercompany/RequestDetail/GetById/10' => Http::response(self::envelope(self::details()), 200),
            '*/intercompany/RequestHeader/Update/10' => Http::response(self::envelope(self::header(['confirmed' => true])), 200),
        ]);

        $this->putJson('/api/intercompany/solicitudes/10/margen', [
            'details' => [['id' => 502, 'price' => 12.5, 'pricePorcentage' => 0.05, 'comentario' => ' Cliente solicita entrega parcial ']],
        ])
            ->assertOk()
            ->assertJsonPath('message', 'Margen actualizado');

        Http::assertSent(fn (Request $request) => $request->method() === 'PUT'
            && $request->data() === ['details' => [['id' => 502, 'price' => 12.5, 'pricePorcentage' => 0.05, 'comentario' => 'Cliente solicita entrega parcial']]]);
    }

    public function test_margin_update_requires_comment_per_line(): void
    {
        $this->login([SolicitudPermission::EDITAR_MARGEN]);

        $this->putJson('/api/intercompany/solicitudes/10/margen', [
            'details' => [['id' => 501, 'price' => 9, 'pricePorcentage' => 0.1, 'comentario' => '   ']],
        ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['details.0.comentario']);
    }

    public function test_margin_update_blocked_after_direct_sale(): void
    {
        $this->login([SolicitudPermission::EDITAR_MARGEN]);
        Http::fake([
            '*/intercompany/RequestHeader/GetById/10' => Http::response(self::envelope(self::header(['confirmed' => true, 'hasOv' => true, 'ovId' => 'OV-9'])), 200),
        ]);

        $this->putJson('/api/intercompany/solicitudes/10/margen', [
            'details' => [['id' => 501, 'price' => 9, 'pricePorcentage' => 0.1, 'comentario' => 'Ajuste']],
        ])
            ->assertStatus(422)
            ->assertJsonPath('message', 'No se puede editar el margen: la venta directa ya fue creada en SAP');

        Http::assertNotSent(fn (Request $request) => $request->method() === 'PUT');
    }

    public function test_margin_update_requires_permission(): void
    {
        $this->login([SolicitudPermission::CONFIRMAR]);

        $this->putJson('/api/intercompany/solicitudes/10/margen', [
            'details' => [['id' => 501, 'price' => 9, 'pricePorcentage' => 0.1, 'comentario' => 'Ajuste']],
        ])->assertForbidden();
    }

    public function test_reject_pending_request_zeroes_quantities(): void
    {
        $this->login([SolicitudPermission::RECHAZAR]);
        Http::fake([
            '*/intercompany/RequestHeader/GetById/10' => Http::response(self::envelope(self::header(['status' => true])), 200),
            '*/intercompany/RequestDetail/GetById/10' => Http::response(self::envelope(self::details()), 200),
            '*/intercompany/RequestHeader/Update/10' => Http::response(self::envelope(self::header(['status' => false])), 200),
        ]);

        $this->putJson('/api/intercompany/solicitudes/10/rechazar')
            ->assertOk()
            ->assertJsonPath('message', 'Solicitud rechazada');

        Http::assertSent(fn (Request $request) => $request->method() === 'PUT'
            && $request['status'] === false
            && $request['confirmed'] === false
            && $request['details'][0]['quantityConfirmed'] == 0);
    }

    public function test_cancel_confirmed_request_keeps_quantities(): void
    {
        $this->login([SolicitudPermission::RECHAZAR]);
        $header = self::header(['confirmed' => true, 'status' => true, 'hasOv' => true, 'ovId' => 'OV-9']);
        Http::fake([
            '*/intercompany/RequestHeader/GetById/10' => Http::response(self::envelope($header), 200),
            '*/intercompany/RequestHeader/Update/10' => Http::response(self::envelope([...$header, 'status' => false]), 200),
        ]);

        $this->putJson('/api/intercompany/solicitudes/10/rechazar')
            ->assertOk()
            ->assertJsonPath('data.status', false)
            ->assertJsonPath('data.confirmed', true)
            ->assertJsonPath('message', 'Solicitud cancelada');

        Http::assertSent(fn (Request $request) => $request->method() === 'PUT'
            && $request->data() === ['status' => false]);
    }

    public function test_cancelled_request_cannot_continue_in_sap(): void
    {
        $this->login([SolicitudPermission::CREAR_PEDIDO_COMPRA]);
        Http::fake([
            '*/intercompany/RequestHeader/GetById/10' => Http::response(self::envelope(self::header([
                'confirmed' => true, 'status' => false, 'hasOv' => true, 'ovId' => 'OV-9', 'purchaseOrderPossible' => true,
            ])), 200),
        ]);

        $this->postJson('/api/intercompany/solicitudes/10/pedido-compra', ['currency' => 'HNL'])
            ->assertStatus(422)
            ->assertJsonPath('message', fn (string $message) => str_contains($message, 'cancelada'));
    }

    public function test_only_supplier_can_confirm(): void
    {
        $this->login([SolicitudPermission::CONFIRMAR]);
        Http::fake([
            '*/intercompany/RequestHeader/GetById/10' => Http::response(self::envelope(self::header([
                'customerCompanyId' => (int) self::SESSION_COMPANY,
                'supplierCompanyId' => (int) self::OTHER_COMPANY,
            ])), 200),
        ]);

        $this->putJson('/api/intercompany/solicitudes/10/confirmar', [
            'invSapcode' => 'INV-1',
            'details' => [['id' => 501, 'quantityConfirmed' => 1, 'lotes' => [['lote' => 'L1', 'quantity' => 1]]]],
        ])->assertForbidden();
    }

    public function test_factura_blocks_usd_freight_above_limit(): void
    {
        $this->login([SolicitudPermission::CREAR_FACTURA]);
        Http::fake([
            '*/intercompany/RequestHeader/GetById/10' => Http::response(self::envelope(self::header([
                'confirmed' => true, 'currency' => 'USD',
            ])), 200),
        ]);

        $this->postJson('/api/intercompany/solicitudes/10/factura', ['freight' => 1800.01])
            ->assertStatus(422)
            ->assertJsonPath('message', fn (string $message) => str_contains($message, 'creada en USD'));

        Http::assertNotSent(fn (Request $request) => str_contains($request->url(), 'DirectSales'));
    }

    public function test_factura_creates_direct_sale_and_syncs_released_outbound(): void
    {
        Sleep::fake();
        $this->login([SolicitudPermission::CREAR_FACTURA]);
        $confirmed = self::header(['confirmed' => true]);
        $lines = self::details();
        $lines[0]['quantityConfirmed'] = 5;
        $lines[0]['requestsDetailsLotes'] = [['id' => 1, 'lote' => 'L1', 'quantity' => 5]];
        Http::fake([
            '*/intercompany/RequestHeader/GetById/10' => Http::response(self::envelope($confirmed), 200),
            '*/intercompany/RequestDetail/GetById/10' => Http::response(self::envelope($lines), 200),
            '*/intercompany/DirectSales/outbound-deliveries/OV-9' => Http::response(self::envelope([
                ['status' => 'Released', 'invoice' => 'F-1', 'fiscalInvoiceId' => '000-1', 'documentId' => 'OUT-1', 'cai' => 'CAI', 'invoiceTotal' => '127.5'],
            ]), 200),
            '*/intercompany/DirectSales' => Http::response(self::envelope(['baseBusinessTransactionDocumentId' => 'OV-9']), 200),
            '*/intercompany/RequestHeader/Update/10' => Http::response(self::envelope([...$confirmed, 'hasOv' => true, 'ovId' => 'OV-9']), 200),
        ]);

        $this->postJson('/api/intercompany/solicitudes/10/factura', ['freight' => 100])
            ->assertOk()
            ->assertJsonPath('data.ovId', 'OV-9');

        Sleep::assertSleptTimes(1);
        Http::assertSent(function (Request $request) {
            if (! str_ends_with($request->url(), 'intercompany/DirectSales')) {
                return false;
            }
            $items = $request['items'];

            return $request['salesUnitPartyInternalId'] === 'SU-1'
                && $request['buyerPartyInternalId'] === 'C-GT'
                && $request['employeeResponsiblePartyInternalId'] === '2324'
                && preg_match('/^\d{6}-\d{2}-10$/', (string) $request['baseBusinessTransactionDocumentId']) === 1
                && count($items) === 3
                && $items[0]['identifiedStockId'] === 'L1'
                && $items[0]['productTaxationCharacteristicsCodeListId'] === 'HN'
                && $items[1]['productInternalId'] === 'FLETE'
                && $items[2]['productInternalId'] === 'FLETE-EXPORT'
                && $items[2]['decimalValue'] == 10;
        });
        Http::assertSent(fn (Request $request) => $request->method() === 'PUT'
            && ($request['freight'] ?? null) == 110
            && ($request['total'] ?? null) == 135);
        Http::assertSent(fn (Request $request) => $request->method() === 'PUT'
            && ($request['outboundId'] ?? null) === 'OUT-1'
            && ($request['isInconsistent'] ?? null) === false);
    }

    public function test_factura_warns_when_outbound_is_not_released(): void
    {
        Sleep::fake();
        $this->login([SolicitudPermission::CREAR_FACTURA]);
        $confirmed = self::header(['confirmed' => true]);
        $lines = self::details();
        $lines[0]['quantityConfirmed'] = 5;
        Http::fake([
            '*/intercompany/RequestHeader/GetById/10' => Http::response(self::envelope($confirmed), 200),
            '*/intercompany/RequestDetail/GetById/10' => Http::response(self::envelope($lines), 200),
            '*/intercompany/DirectSales/outbound-deliveries/*' => Http::response(self::envelope([['status' => 'In Process']]), 200),
            '*/intercompany/DirectSales' => Http::response(self::envelope(['baseBusinessTransactionDocumentId' => 'OV-9']), 200),
            '*/intercompany/RequestHeader/Update/10' => Http::response(self::envelope([...$confirmed, 'hasOv' => true, 'ovId' => 'OV-9']), 200),
        ]);

        $response = $this->postJson('/api/intercompany/solicitudes/10/factura', ['freight' => 0]);
        $response->assertOk()->assertJsonPath('warning', true)->assertJsonPath('data.ovId', 'OV-9');
        $this->assertStringContainsString('Liberado', (string) $response->json('message'));
    }

    public function test_factura_422_lets_user_reassign_lots(): void
    {
        $this->login([SolicitudPermission::CREAR_FACTURA]);
        $lines = self::details();
        $lines[0]['quantityConfirmed'] = 5;
        Http::fake([
            '*/intercompany/RequestHeader/GetById/10' => Http::response(self::envelope(self::header(['confirmed' => true])), 200),
            '*/intercompany/RequestDetail/GetById/10' => Http::response(self::envelope($lines), 200),
            '*/intercompany/DirectSales' => Http::response(['statusCode' => 422, 'statusResult' => false, 'messageResult' => 'Lote L1 sin stock'], 422),
        ]);

        $this->postJson('/api/intercompany/solicitudes/10/factura', ['freight' => 0])
            ->assertStatus(422)
            ->assertJsonPath('allowReassignLots', true)
            ->assertJsonPath('message', 'Error en SAP (DirectSales): Lote L1 sin stock');

        Http::assertNotSent(fn (Request $request) => $request->method() === 'PUT');
    }

    public function test_factura_inconsistent_marks_request(): void
    {
        $this->login([SolicitudPermission::CREAR_FACTURA]);
        $lines = self::details();
        $lines[0]['quantityConfirmed'] = 5;
        Http::fake([
            '*/intercompany/RequestHeader/GetById/10' => Http::response(self::envelope(self::header(['confirmed' => true])), 200),
            '*/intercompany/RequestDetail/GetById/10' => Http::response(self::envelope($lines), 200),
            '*/intercompany/DirectSales' => Http::response([
                'statusCode' => 409,
                'statusResult' => false,
                'messageResult' => 'Conflicto',
                'dataResult' => [['note' => 'Invoice Request 8812 is inconsistent']],
            ], 409),
            '*/intercompany/RequestHeader/Update/10' => Http::response(self::envelope(self::header()), 200),
        ]);

        $this->postJson('/api/intercompany/solicitudes/10/factura', ['freight' => 0])
            ->assertStatus(502)
            ->assertJsonPath('isInconsistent', true)
            ->assertJsonPath('refresh', true)
            ->assertJsonPath('ovId', '8812');

        Http::assertSent(fn (Request $request) => $request->method() === 'PUT'
            && ($request['isInconsistent'] ?? null) === true
            && ($request['ovId'] ?? null) === '8812');
    }

    public function test_pedido_compra_in_usd_converts_hnl_prices_with_exchange_rate(): void
    {
        $this->login([SolicitudPermission::CREAR_PEDIDO_COMPRA]);
        $header = self::header([
            'confirmed' => true, 'hasOv' => true, 'ovId' => 'OV-9', 'purchaseOrderPossible' => true,
            'exchangeRate' => 25, 'unitBuy' => 'UB-1', 'headSapcode' => 'H-1', 'customerCountryCode' => 'SV',
            'customerCompanyId' => (int) self::CROSS_CUSTOMER,
        ]);
        Http::fake([
            '*/intercompany/Company/Get*' => Http::response(self::envelope(self::companies()), 200),
            '*/intercompany/RequestHeader/GetById/10' => Http::response(self::envelope($header), 200),
            '*/intercompany/RequestDetail/GetById/10' => Http::response(self::envelope([
                ['id' => 501, 'itemCode' => 'P-1', 'itemCodeHomolocated' => 'B-1', 'quantityConfirmed' => 2, 'price' => 50, 'lineNumberSap' => 10],
            ]), 200),
            '*/intercompany/PurchaseOrders' => Http::response(self::envelope(['purchaseOrderId' => 'PO-1']), 200),
            '*/intercompany/RequestHeader/Update/10' => Http::response(self::envelope([...$header, 'hasOc' => true, 'ocId' => 'PO-1']), 200),
        ]);

        $this->postJson('/api/intercompany/solicitudes/10/pedido-compra', ['currency' => 'USD', 'freightUsd' => 4])
            ->assertOk()
            ->assertJsonPath('data.ocId', 'PO-1');

        Http::assertSent(fn (Request $request) => str_ends_with($request->url(), 'intercompany/PurchaseOrders')
            && $request['currencyCode'] === 'USD'
            && $request['employeeResponsiblePartyId'] === '1236'
            && $request['buyerPartyId'] === self::CROSS_CUSTOMER
            && $request['items'][0]['productId'] === 'B-1'
            && $request['items'][0]['netAmount'] == 2
            && $request['items'][0]['listUnitPriceAmount'] == 4
            && $request['headerPriceCalculation']['decimalValue'] == 4);
        Http::assertSent(fn (Request $request) => $request->method() === 'PUT'
            && $request['ocId'] === 'PO-1'
            && $request['freightUsd'] == 4);
    }

    public function test_pedido_compra_rejects_currency_not_in_company_list(): void
    {
        $this->login([SolicitudPermission::CREAR_PEDIDO_COMPRA]);
        $header = self::header([
            'confirmed' => true, 'hasOv' => true, 'ovId' => 'OV-9', 'purchaseOrderPossible' => true,
            'unitBuy' => 'UB-1', 'headSapcode' => 'H-1', 'customerCountryCode' => 'GT',
        ]);
        $companies = self::companies();
        $companies[0]['listCurrencies'] = self::listCurrencies(['HNL']);
        Http::fake([
            '*/intercompany/Company/Get*' => Http::response(self::envelope($companies), 200),
            '*/intercompany/RequestHeader/GetById/10' => Http::response(self::envelope($header), 200),
        ]);

        $this->postJson('/api/intercompany/solicitudes/10/pedido-compra', ['currency' => 'USD', 'freightUsd' => 4])
            ->assertStatus(422)
            ->assertJsonPath('message', fn (string $message) => str_contains($message, 'USD') && str_contains($message, 'HNL'));
    }

    public function test_pedido_compra_outside_cross_pair_can_use_session_currency(): void
    {
        $this->login([SolicitudPermission::CREAR_PEDIDO_COMPRA]);
        $header = self::header([
            'confirmed' => true, 'hasOv' => true, 'ovId' => 'OV-9', 'purchaseOrderPossible' => true,
            'exchangeRate' => 25, 'unitBuy' => 'UB-1', 'headSapcode' => 'H-1', 'customerCountryCode' => 'SV',
        ]);
        Http::fake([
            '*/intercompany/Company/Get*' => Http::response(self::envelope(self::companies()), 200),
            '*/intercompany/RequestHeader/GetById/10' => Http::response(self::envelope($header), 200),
            '*/intercompany/RequestDetail/GetById/10' => Http::response(self::envelope([
                ['id' => 501, 'itemCode' => 'P-1', 'itemCodeHomolocated' => 'B-1', 'quantityConfirmed' => 2, 'price' => 50, 'lineNumberSap' => 10],
            ]), 200),
            '*/intercompany/PurchaseOrders' => Http::response(self::envelope(['purchaseOrderId' => 'PO-1']), 200),
            '*/intercompany/RequestHeader/Update/10' => Http::response(self::envelope([...$header, 'hasOc' => true, 'ocId' => 'PO-1']), 200),
        ]);

        $this->postJson('/api/intercompany/solicitudes/10/pedido-compra', ['currency' => 'USD', 'freightUsd' => 4])
            ->assertOk()
            ->assertJsonPath('data.ocId', 'PO-1');

        Http::assertSent(fn (Request $request) => str_ends_with($request->url(), 'intercompany/PurchaseOrders')
            && $request['currencyCode'] === 'USD'
            && $request['items'][0]['netAmount'] == 2);
    }

    public function test_pedido_compra_gt_sends_request_prices_for_api_conversion(): void
    {
        $this->login([SolicitudPermission::CREAR_PEDIDO_COMPRA]);
        $header = self::header([
            'confirmed' => true, 'hasOv' => true, 'ovId' => 'OV-9', 'purchaseOrderPossible' => true,
            'freight' => 100, 'unitBuy' => 'UB-1', 'headSapcode' => 'H-1', 'customerCountryCode' => 'GT',
        ]);
        $companies = self::companies();
        $companies[0]['listCurrencies'] = self::listCurrencies(['HNL', 'USD', 'GTQ']);
        Http::fake([
            '*/intercompany/Company/Get*' => Http::response(self::envelope($companies), 200),
            '*/intercompany/RequestHeader/GetById/10' => Http::response(self::envelope($header), 200),
            '*/intercompany/RequestDetail/GetById/10' => Http::response(self::envelope([
                ['id' => 501, 'itemCode' => 'P-1', 'itemCodeHomolocated' => 'B-1', 'quantityConfirmed' => 2, 'price' => 50, 'lineNumberSap' => 10],
            ]), 200),
            '*/intercompany/PurchaseOrders' => Http::response(self::envelope(['purchaseOrderId' => 'PO-1']), 200),
            '*/intercompany/RequestHeader/Update/10' => Http::response(self::envelope([...$header, 'hasOc' => true, 'ocId' => 'PO-1']), 200),
        ]);

        $this->postJson('/api/intercompany/solicitudes/10/pedido-compra', [
            'currency' => 'GTQ', 'exchangeRate' => 7.65, 'usdExchangeRate' => 26.88,
        ])
            ->assertOk()
            ->assertJsonPath('data.ocId', 'PO-1');

        Http::assertSent(fn (Request $request) => str_ends_with($request->url(), 'intercompany/PurchaseOrders')
            && $request['currencyCode'] === 'GTQ'
            && $request['items'][0]['netAmount'] == 50
            && $request['headerPriceCalculation']['decimalValue'] == 100
            && $request['exchangeRate'] == 7.65
            && $request['usdExchangeRate'] == 26.88);
    }

    public function test_pedido_compra_gt_missing_rates_asks_for_exchange_rates(): void
    {
        $this->login([SolicitudPermission::CREAR_PEDIDO_COMPRA]);
        $header = self::header([
            'confirmed' => true, 'hasOv' => true, 'ovId' => 'OV-9', 'purchaseOrderPossible' => true,
            'unitBuy' => 'UB-1', 'headSapcode' => 'H-1', 'customerCountryCode' => 'gt',
        ]);
        Http::fake([
            '*/intercompany/Company/Get*' => Http::response(self::envelope(self::companies()), 200),
            '*/intercompany/RequestHeader/GetById/10' => Http::response(self::envelope($header), 200),
            '*/intercompany/RequestDetail/GetById/10' => Http::response(self::envelope([
                ['id' => 501, 'itemCode' => 'P-1', 'itemCodeHomolocated' => 'B-1', 'quantityConfirmed' => 2, 'price' => 50, 'lineNumberSap' => 10],
            ]), 200),
            '*/intercompany/PurchaseOrders' => Http::response([
                'statusCode' => 422, 'statusResult' => false, 'messageResult' => 'Se tiene que ingresar las tasas de cambio',
            ], 422),
        ]);

        $this->postJson('/api/intercompany/solicitudes/10/pedido-compra', ['currency' => 'USD'])
            ->assertStatus(422)
            ->assertJsonPath('needsExchangeRates', true)
            ->assertJsonPath('requestCurrency', 'HNL')
            ->assertJsonPath('orderCurrency', 'USD')
            ->assertJsonPath('message', 'Se tiene que ingresar las tasas de cambio');
    }

    public function test_factura_proveedor_rejects_currency_not_in_company_list(): void
    {
        $this->login([SolicitudPermission::CREAR_FACTURA_PROVEEDOR]);
        $header = self::header([
            'confirmed' => true, 'purchaseOrderPossible' => true, 'hasOc' => true, 'ocId' => 'PO-1',
            'deliveryInId' => '280413',
        ]);
        $companies = self::companies();
        $companies[0]['listCurrencies'] = self::listCurrencies(['HNL']);
        Http::fake([
            '*/intercompany/Company/Get*' => Http::response(self::envelope($companies), 200),
            '*/intercompany/RequestHeader/GetById/10' => Http::response(self::envelope($header), 200),
        ]);

        $this->postJson('/api/intercompany/solicitudes/10/factura-proveedor', [
            'date' => '2026-12-09',
            'currency' => 'USD',
        ])
            ->assertStatus(422)
            ->assertJsonPath('message', fn (string $message) => str_contains($message, 'USD') && str_contains($message, 'HNL'));
    }

    public function test_entrega_entrante_retries_task_and_accepts_soft_success(): void
    {
        Sleep::fake();
        $this->login([SolicitudPermission::CREAR_ENTREGA_ENTRANTE]);
        $header = self::header([
            'confirmed' => true, 'hasOv' => true, 'ovId' => 'OV-9', 'purchaseOrderPossible' => true,
            'hasOc' => true, 'ocId' => 'PO-1', 'headSapcode' => 'H-1', 'areaLogistic' => 'AREA-1',
        ]);
        Http::fake([
            '*/intercompany/RequestHeader/GetById/10' => Http::response(self::envelope($header), 200),
            '*/intercompany/RequestDetail/GetById/10' => Http::response(self::envelope([
                ['id' => 501, 'itemCode' => 'P-1', 'itemCodeHomolocated' => 'B-1', 'quantityConfirmed' => 2, 'lineNumberSap' => 10],
            ]), 200),
            '*/intercompany/PurchaseOrders/released-delivery-notifications' => Http::response(self::envelope(['deliveryNotificationId' => '000123']), 200),
            '*/intercompany/PurchaseOrders/site-logistics-tasks/PO-1' => Http::sequence()
                ->push(self::envelope([]), 200)
                ->push(self::envelope([[
                    'siteLogisticsTaskId' => 'T-1',
                    'siteLogisticsTaskUuid' => 'TU-1',
                    'referencedObject' => [
                        'referencedObjectUuid' => 'RO-1',
                        'siteLogisticsLotOperationActivity' => [
                            'siteLogisticsLotOperationActivityUuid' => 'ACT-1',
                            'materialOutputs' => [['productId' => 'B-1', 'siteLogisticsLotMaterialOutputUuid' => 'MO-1']],
                        ],
                    ],
                ]]), 200),
            '*/intercompany/PurchaseOrders/site-logistics-tasks/confirm' => Http::response([
                'statusResult' => false,
                'dataResult' => ['siteLogisticsTaskNote' => '000280413 Saved Successfully', 'siteLogisticsTaskSeverityCode' => 'W'],
            ], 200),
            '*/intercompany/RequestHeader/Update/10' => Http::response(self::envelope($header), 200),
        ]);

        $this->postJson('/api/intercompany/solicitudes/10/entrega-entrante')
            ->assertOk()
            ->assertJsonPath('message', fn (string $message) => str_contains($message, 'con advertencias'));

        Sleep::assertSleptTimes(1);
        Http::assertSent(fn (Request $request) => str_ends_with($request->url(), 'site-logistics-tasks/confirm')
            && $request['materialOutputs'][0]['materialOutputUuid'] === 'MO-1'
            && $request['materialOutputs'][0]['targetLogisticsAreaId'] === 'AREA-1');
        Http::assertSent(fn (Request $request) => $request->method() === 'PUT' && ($request['ndeliveryInId'] ?? null) === '123');
        Http::assertSent(fn (Request $request) => $request->method() === 'PUT' && ($request['deliveryInId'] ?? null) === '280413');
    }

    public function test_pdf_streams_report_for_party(): void
    {
        $this->login();
        Http::fake([
            '*/intercompany/RequestHeader/GetById/10' => Http::response(self::envelope(self::header()), 200),
            '*8023/api/ReportViewer/GeneratePdf' => Http::response('%PDF-1.4 fake', 200, ['Content-Type' => 'application/pdf']),
        ]);

        $response = $this->get('/api/intercompany/solicitudes/10/pdf');

        $response->assertOk()->assertHeader('Content-Type', 'application/pdf');
        $this->assertStringStartsWith('%PDF', $response->getContent());
        Http::assertSent(fn (Request $request) => str_contains($request->url(), 'ReportViewer/GeneratePdf')
            && $request['parameters']['RequestHeaderId'] === 10
            && $request['parameters']['FromCustomer'] === false);
    }

    public function test_reservations_use_session_user_and_request_id(): void
    {
        $this->login([SolicitudPermission::CONFIRMAR]);
        Http::fake([
            '*/intercompany/Company/Get*' => Http::response(self::envelope(self::companies()), 200),
            '*4009/reservations' => Http::response(['reservationId' => 'R-1'], 201),
            '*4009/reservations/active*' => Http::response([
                ['reservationId' => 'R-1', 'lotId' => 'L1', 'quantity' => 3, 'userId' => 'jperez', 'documentId' => '10'],
                ['reservationId' => 'R-2', 'lotId' => 'L1', 'quantity' => 1, 'userId' => 'otro', 'documentId' => '11'],
            ], 200),
        ]);

        $this->postJson('/api/intercompany/solicitudes/10/reservas', [
            'articulo' => 'P-1', 'lote' => 'L1', 'cantidad' => 3, 'disponible' => 8,
        ])
            ->assertCreated()
            ->assertJsonPath('data.reservationId', 'R-1');

        $this->getJson('/api/intercompany/solicitudes/10/reservas?articulo=P-1')
            ->assertOk()
            ->assertJsonPath('data.0.propia', true)
            ->assertJsonPath('data.1.propia', false);

        $this->deleteJson('/api/intercompany/solicitudes/10/reservas/R-2?articulo=P-1')->assertForbidden();

        Http::assertSent(fn (Request $request) => str_ends_with($request->url(), '4009/reservations')
            && $request['userId'] === 'jperez'
            && $request['documentId'] === '10'
            && $request['warehouse'] === 'SPS'
            && $request['area'] === 'BOD1');
        Http::assertNotSent(fn (Request $request) => $request->method() === 'DELETE');
    }
}
