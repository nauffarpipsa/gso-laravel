<?php

namespace App\Http\Controllers\Api;

use App\Catalog\CompanyCurrencies;
use App\Http\Controllers\Controller;
use App\Intercompany\IntercompanySession;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

final class CompanyCurrencyController extends Controller
{
    public function index(Request $request, IntercompanySession $session, CompanyCurrencies $currencies): JsonResponse
    {
        $companyId = $request->query('companyId');

        return response()->json([
            'data' => $currencies->forCompany($session, is_string($companyId) ? $companyId : null),
        ]);
    }
}
