<?php

namespace App\Http\Controllers;

use Illuminate\Contracts\View\View;

final class SpaController extends Controller
{
    public function __invoke(): View
    {
        return view('spa');
    }
}
