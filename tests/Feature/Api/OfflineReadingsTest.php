<?php

use App\Constants\StatusResponse;
use App\Models\Answer;
use App\Models\Day;
use App\Models\DayChapter;
use App\Models\Question;
use App\Models\Response;
use App\Models\User;
use App\Models\UserChapterProgress;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;

uses(RefreshDatabase::class);

beforeEach(function () {
    config(['app.default_user_role' => null]);
    Carbon::setTestNow('2026-12-29 10:00:00');
    $this->user = User::factory()->create();
});

afterEach(fn () => Carbon::setTestNow());

it('returns the days from the start of last month through eight days ahead', function () {
    Day::factory()->create(['date_assigned' => '2026-10-31']); // before the window
    Day::factory()->create(['date_assigned' => '2026-11-01']);
    Day::factory()->create(['date_assigned' => '2026-12-29']);
    Day::factory()->create(['date_assigned' => '2027-01-06']); // today + 8
    Day::factory()->create(['date_assigned' => '2027-01-07']); // after the window

    $this->getJson('/api/readings/offline')
        ->assertOk()
        ->assertJsonCount(3, 'data')
        ->assertJsonPath('data.0.day.date_assigned', '2026-11-01')
        ->assertJsonPath('data.2.day.date_assigned', '2027-01-06')
        ->assertJsonPath('before_date', '2026-10-31')
        ->assertJsonPath('after_date', '2027-01-07');
});

it('includes questions without is_correct, chapters and what the user already did', function () {
    $day = Day::factory()->create(['date_assigned' => '2026-12-28']);
    $answered = Question::factory()->create(['day_id' => $day->id]);
    $pending = Question::factory()->create(['day_id' => $day->id]);
    $answer = Answer::factory()->correct()->create(['question_id' => $answered->id]);
    Answer::factory()->create(['question_id' => $pending->id]);
    Response::create([
        'user_id' => $this->user->id,
        'day_id' => $day->id,
        'question_id' => $answered->id,
        'answer_id' => $answer->id,
        'status' => StatusResponse::EXPECTED,
    ]);
    $read = DayChapter::factory()->forDay($day)->order(1)->create();
    DayChapter::factory()->forDay($day)->order(2)->create();
    UserChapterProgress::factory()->forUser($this->user)->create(['day_chapter_id' => $read->id]);

    $response = $this->actingAs($this->user, 'sanctum')->getJson('/api/readings/offline');

    $response->assertOk()
        ->assertJsonPath('data.0.day.questions_count', 2)
        ->assertJsonPath('data.0.day.answered_count', 1)
        ->assertJsonCount(2, 'data.0.day.questions')
        ->assertJsonPath('data.0.answered_question_ids', [$answered->id])
        ->assertJsonPath('data.0.chapters.0.id', $read->id)
        ->assertJsonPath('data.0.chapters.0.is_read', true)
        ->assertJsonPath('data.0.chapters.1.is_read', false);
    $this->assertStringNotContainsString('is_correct', $response->content());
});

it('gives guests the days with nothing marked', function () {
    $day = Day::factory()->create(['date_assigned' => '2026-12-29']);
    $chapter = DayChapter::factory()->forDay($day)->create();
    UserChapterProgress::factory()->forUser($this->user)->create(['day_chapter_id' => $chapter->id]);

    $this->getJson('/api/readings/offline')
        ->assertOk()
        ->assertJsonPath('data.0.chapters.0.is_read', false)
        ->assertJsonPath('data.0.answered_question_ids', []);
});
