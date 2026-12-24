<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class SupportController extends Controller
{
    public function show(): JsonResponse
    {
        $number = preg_replace('/\D+/', '', (string) config('support.whatsapp_number'));

        return response()->json(['data' => [
            'whatsapp_number' => $number !== '' ? $number : null,
        ]]);
    }
}
