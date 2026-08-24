<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Idle timeout (parity with GSO/Login/validar_sesion.php)
    |--------------------------------------------------------------------------
    */

    'idle_seconds' => (int) env('GSO_IDLE_SECONDS', 1200),

];
