<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\ActivityResource;
use App\Models\Activity;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class ActivityController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        return ActivityResource::collection(
            Activity::with('ministry')->withIsReadFor($request->user('sanctum'))->upcoming()->soonestFirst()->get()
        );
    }

    public function unreadCount(Request $request): JsonResponse
    {
        $unreadCount = Activity::upcoming()->unreadFor($request->user())->count();

        return response()->json(['data' => [
            'unread_count' => $unreadCount,
            'has_unread' => $unreadCount > 0,
        ]]);
    }

    public function show(Request $request, Activity $activity): ActivityResource
    {
        return new ActivityResource(
            Activity::with('ministry')->withIsReadFor($request->user('sanctum'))->findOrFail($activity->getKey())
        );
    }

    public function markAsRead(Request $request, Activity $activity): JsonResponse
    {
        $user = $request->user();

        $activity->markAsReadBy($user);
        $readAt = $activity->readers()->whereKey($user->getKey())->firstOrFail()->pivot->read_at;

        return response()->json(['data' => [
            'id' => $activity->id,
            'is_read' => true,
            'read_at' => $readAt,
        ]]);
    }
}
