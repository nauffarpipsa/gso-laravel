<?php

namespace App\Actions;

use App\Auth\AuthAdapterFactory;
use App\Auth\CanonicalSession;
use App\Auth\CanonicalSessionStore;
use App\Auth\Exceptions\AuthUnavailableException;
use App\Auth\Exceptions\InvalidCredentialsException;
use App\Auth\LoginContext;
use App\Auth\MenuSorter;
use App\Auth\MenuSpaMapper;
use App\Http\Integrations\AuthApiClient;
use App\Tenancy\CompanyDirectory;
use App\Tenancy\Tenant;
use Illuminate\Http\Client\ConnectionException;
use InvalidArgumentException;
use RuntimeException;

final class LoginAction
{
    public function __construct(
        private readonly Tenant $tenant,
        private readonly CompanyDirectory $companies,
        private readonly AuthApiClient $client,
        private readonly CanonicalSessionStore $store,
    ) {}

    /**
     * @param  array{user: string, password: string, company: string, country: string, companyCode: string, applicationId: string, companyId?: string, companyProductId?: string, companyNumber?: string, currency?: string, countryName?: string}  $input
     */
    public function execute(array $input): CanonicalSession
    {
        $tenant = $this->resolveTenant($input);
        $adapter = AuthAdapterFactory::forTenant($tenant);
        $login = $tenant->login();
        $domain = (string) ($login['domain'] ?? '');

        if ($tenant->apiCode() !== 'DW' && $domain === '') {
            throw new RuntimeException('LOGIN_DOMAIN no está configurado para esta compañía');
        }

        $companyNumber = trim((string) ($input['companyProductId'] ?? ''));
        if ($companyNumber === '') {
            $companyNumber = trim((string) ($login['company_number'] ?? ''));
        }
        if ($companyNumber === '') {
            $companyNumber = trim((string) ($input['companyNumber'] ?? ''));
        }

        $context = new LoginContext(
            user: $input['user'],
            password: $input['password'],
            countryCode: $input['country'],
            company: $tenant->apiCode(),
            companyCode: $input['companyCode'],
            applicationId: (string) $input['applicationId'],
            domain: $domain,
            companyNumber: $companyNumber,
            currency: strtoupper(trim((string) ($input['currency'] ?? ''))),
            countryName: trim((string) ($input['countryName'] ?? '')),
        );

        try {
            $json = $this->client->login($tenant, $adapter, $context);
        } catch (ConnectionException $e) {
            throw new AuthUnavailableException('No fue posible contactar el servicio de autenticación', 0, $e);
        }

        if (! $adapter->isSuccess($json)) {
            $message = $adapter->errorMessage($json);
            throw new InvalidCredentialsException($message !== '' ? $message : 'Credenciales inválidas');
        }

        $session = $adapter->toCanonical($json, $context);
        $menu = MenuSpaMapper::map(MenuSorter::sort($session->menu), $tenant);
        $session = $session->withMenu($menu);

        $this->store->put($session, $tenant->id);

        return $session;
    }

    /**
     * @param  array{company: string, companyId?: string}  $input
     */
    private function resolveTenant(array $input): Tenant
    {
        $selector = trim((string) ($input['companyId'] ?? ''));
        if ($selector === '') {
            $selector = trim($input['company']);
        }

        try {
            return $this->companies->resolve($selector !== '' ? $selector : null, $this->tenant);
        } catch (InvalidArgumentException) {
            return $this->tenant;
        }
    }
}
