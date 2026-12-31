<?php

use App\Models\Activity;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;

uses(RefreshDatabase::class);

beforeEach(function () {
    config(['app.default_user_role' => null]); // role doesn't exist in test DB
    Carbon::setTestNow(Carbon::parse('2026-12-24 15:00:00'));
    $this->user = User::factory()->create();
});

afterEach(function () {
    Carbon::setTestNow();
});

function activityAt(string $name, string $scheduledAt, ?string $endsAt = null): Activity
{
    return Activity::factory()->create([
        'name' => $name,
        'scheduled_at' => $scheduledAt,
        'ends_at' => $endsAt,
    ]);
}

it('lists only activities whose day has not passed, soonest first', function () {
    activityAt('Ayer', '2026-12-23 19:00:00');
    activityAt('La semana pasada', '2026-12-17 10:00:00');
    activityAt('Próximo mes', '2027-01-20 09:00:00');
    activityAt('Hoy en la mañana', '2026-12-24 08:00:00'); // already started, still today
    activityAt('Mañana', '2026-12-25 18:00:00');

    $this->actingAs($this->user)
        ->getJson('/api/activities')
        ->assertOk()
        ->assertJsonPath('data.*.name', ['Hoy en la mañana', 'Mañana', 'Próximo mes']);
});

it('keeps a multi-day activity listed until the day it ends', function () {
    activityAt('Campamento', '2026-12-20 08:00:00', '2026-12-26 17:00:00');
    activityAt('Retiro terminado', '2026-12-20 08:00:00', '2026-12-23 17:00:00');

    $this->actingAs($this->user)
        ->getJson('/api/activities')
        ->assertOk()
        ->assertJsonPath('data.*.name', ['Campamento']);
});

it('counts only upcoming activities as unread', function () {
    activityAt('Ayer', '2026-12-23 19:00:00');
    $upcoming = activityAt('Mañana', '2026-12-25 18:00:00');
    activityAt('Próxima semana', '2026-12-31 18:00:00');

    $upcoming->markAsReadBy($this->user);

    $this->actingAs($this->user)
        ->getJson('/api/activities/unread-count')
        ->assertOk()
        ->assertJsonPath('data.unread_count', 1)
        ->assertJsonPath('data.has_unread', true);
});

it('still opens a past activity by id', function () {
    $past = activityAt('Ayer', '2026-12-23 19:00:00');

    $this->actingAs($this->user)
        ->getJson("/api/activities/{$past->id}")
        ->assertOk()
        ->assertJsonPath('data.name', 'Ayer');
});

it('lets guests list upcoming activities, all shown as read', function () {
    activityAt('Ayer', '2026-12-23 19:00:00');
    activityAt('Mañana', '2026-12-25 18:00:00');

    $this->getJson('/api/activities')
        ->assertOk()
        ->assertJsonPath('data.*.name', ['Mañana'])
        ->assertJsonPath('data.0.is_read', true);
});

it('lets guests open an activity detail', function () {
    $activity = activityAt('Mañana', '2026-12-25 18:00:00');

    $this->getJson("/api/activities/{$activity->id}")
        ->assertOk()
        ->assertJsonPath('data.name', 'Mañana')
        ->assertJsonPath('data.is_read', true);
});

it('still tracks read state when a token is sent to the public list', function () {
    $read = activityAt('Leída', '2026-12-25 18:00:00');
    activityAt('Nueva', '2026-12-26 18:00:00');
    $read->markAsReadBy($this->user);

    $token = $this->user->createToken('test')->plainTextToken;

    $this->withToken($token)
        ->getJson('/api/activities')
        ->assertOk()
        ->assertJsonPath('data.*.is_read', [true, false]);
});

it('keeps unread count and mark-as-read behind auth', function () {
    $activity = activityAt('Mañana', '2026-12-25 18:00:00');

    $this->getJson('/api/activities/unread-count')->assertUnauthorized();
    $this->postJson("/api/activities/{$activity->id}/read")->assertUnauthorized();
});
