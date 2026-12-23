<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\VirtualPrayerService;
use Illuminate\Http\JsonResponse;

class VirtualPrayerController extends Controller
{
    public function show(VirtualPrayerService $virtualPrayerService): JsonResponse
    {
        return response()->json(['data' => $virtualPrayerService->status()]);
    }
}
