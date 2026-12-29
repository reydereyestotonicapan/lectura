<?php

use App\Http\Controllers\Api\ActivityController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\ChapterProgressController;
use App\Http\Controllers\Api\DeleteAccountController;
use App\Http\Controllers\Api\KidsReadingController;
use App\Http\Controllers\Api\OfflineReadingsController;
use App\Http\Controllers\Api\PushTokenController;
use App\Http\Controllers\Api\ReadingController;
use App\Http\Controllers\Api\SupportController;
use App\Http\Controllers\Api\UserSettingsController;
use App\Http\Controllers\Api\VirtualPrayerController;
use Illuminate\Support\Facades\Route;

Route::post('/auth/register', [AuthController::class, 'register']);
Route::post('/auth/firebase-login', [AuthController::class, 'firebaseLogin']);
Route::post('/auth/login', [AuthController::class, 'login']);
Route::post('/auth/forgot-password', [AuthController::class, 'forgotPassword']);

// Public routes — accessible without auth (guests), but honour token when present
Route::get('/readings/today', [ReadingController::class, 'today']);
// Days the app keeps on the phone for offline use (declared before /readings/{day}).
Route::get('/readings/offline', OfflineReadingsController::class);
Route::get('/readings/by-date/{date?}', [ReadingController::class, 'byDate']);
Route::get('/readings/{day}/questions', [ReadingController::class, 'questions']);
Route::get('/readings/{day}/chapters', [ChapterProgressController::class, 'show']);

// Activities and virtual prayer are public information (guests see them too).
// {activity} is numeric so it never captures /activities/unread-count.
Route::get('/activities', [ActivityController::class, 'index']);
Route::get('/activities/{activity}', [ActivityController::class, 'show'])->whereNumber('activity');
Route::get('/virtual-prayer', [VirtualPrayerController::class, 'show']);

// Support contact (WhatsApp) — public so it also helps users who can't sign in
Route::get('/support', [SupportController::class, 'show']);

// Kids readings public routes (no auth required)
Route::get('/kids-readings', [KidsReadingController::class, 'index']);
Route::get('/kids-readings/current', [KidsReadingController::class, 'current']);
Route::get('/kids-readings/{reading}', [KidsReadingController::class, 'show']);
Route::get('/kids-readings/{reading}/download', [KidsReadingController::class, 'download']);

Route::middleware('auth:sanctum')->group(function () {
    Route::get('hello', function () {
        return response()->json(['message' => 'Hello, authenticated user!']);
    });
    Route::get('/readings', [ReadingController::class, 'index']);
    Route::get('/readings/progress', [ReadingController::class, 'progress']);
    Route::get('/readings/months', [ReadingController::class, 'months']);
    Route::get('/readings/{day}', [ReadingController::class, 'show']);
    Route::post('/readings/{day}/answers', [ReadingController::class, 'submitAnswers']);
    Route::get('/profile', [ReadingController::class, 'profile']);
    Route::get('/responses', [ReadingController::class, 'responses']);
    Route::get('/results/days', [ReadingController::class, 'resultDays']);

    // Activities (unread-count must be declared before {activity})
    // Activities: read state is per user, so these stay behind auth
    Route::get('/activities/unread-count', [ActivityController::class, 'unreadCount']);
    Route::post('/activities/{activity}/read', [ActivityController::class, 'markAsRead']);

    // Chapter progress write routes
    Route::post('/chapters/{chapter}/progress', [ChapterProgressController::class, 'markRead']);
    Route::delete('/chapters/{chapter}/progress', [ChapterProgressController::class, 'markUnread']);

    // User settings routes
    Route::get('/settings', [UserSettingsController::class, 'show']);
    Route::put('/settings', [UserSettingsController::class, 'update']);

    // Push token registration
    Route::put('/push-token', [PushTokenController::class, 'update']);

    // Account deletion
    Route::delete('/account', [DeleteAccountController::class, 'destroy']);
});
