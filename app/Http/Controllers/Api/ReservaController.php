<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Intercompany\ReservationHeartbeatRequest;
use App\Http\Requests\Intercompany\ReserveLotRequest;
use App\Intercompany\IntercompanySession;
use App\Intercompany\LotReservations;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

final class ReservaController extends Controller
{
    public function index(int $solicitud, Request $request, IntercompanySession $session, LotReservations $reservations): JsonResponse
    {
        $articulo = $request->validate(['articulo' => ['required', 'string', 'max:60']])['articulo'];

        return response()->json(['data' => $reservations->active($session, $solicitud, $articulo)]);
    }

    public function store(int $solicitud, ReserveLotRequest $request, IntercompanySession $session, LotReservations $reservations): JsonResponse
    {
        return response()->json(['data' => ['reservationId' => $reservations->reserve($session, $solicitud, $request->validated())]], 201);
    }

    public function destroy(int $solicitud, string $reserva, Request $request, IntercompanySession $session, LotReservations $reservations): Response
    {
        $articulo = $request->validate(['articulo' => ['required', 'string', 'max:60']])['articulo'];
        $reservations->release($session, $solicitud, $articulo, $reserva);

        return response()->noContent();
    }

    public function heartbeat(ReservationHeartbeatRequest $request, IntercompanySession $session, LotReservations $reservations): Response
    {
        $reservations->heartbeat($session, $request->validated('reservationIds'));

        return response()->noContent();
    }
}
