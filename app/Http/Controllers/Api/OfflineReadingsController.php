<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\DayResource;
use App\Models\Day;
use App\Models\DayChapter;
use App\Models\Response;
use App\Models\UserChapterProgress;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Everything the app keeps on the phone to work without a connection: the
 * reading days from the start of last month through the next few days, each
 * with its questions, its chapters (with the user's read marks) and the
 * questions the user already answered. One request instead of one per day.
 *
 * Public like /readings/by-date: a guest gets the days with nothing marked.
 */
class OfflineReadingsController extends Controller
{
    public const DAYS_AHEAD = 8;

    public function __invoke(Request $request): JsonResponse
    {
        $userId = $request->user('sanctum')?->id;
        $from = today()->subMonthNoOverflow()->startOfMonth();
        $to = today()->addDays(self::DAYS_AHEAD);

        $days = Day::whereDate('date_assigned', '>=', $from->toDateString())
            ->whereDate('date_assigned', '<=', $to->toDateString())
            ->with([
                'questions.answers' => fn ($q) => $q->select(['id', 'description', 'question_id']),
                'dayChapters' => fn ($q) => $q->orderBy('order'),
            ])
            ->withCount('questions')
            ->withCount(['questions as answered_count' => function ($query) use ($userId) {
                $query->whereExists(function ($sub) use ($userId) {
                    $sub->from('responses')
                        ->whereColumn('responses.question_id', 'questions.id')
                        ->where('responses.user_id', $userId);
                });
            }])
            ->orderBy('date_assigned')
            ->get();

        $chapterIds = $days->flatMap(fn (Day $day) => $day->dayChapters->pluck('id'));
        $readAt = $userId
            ? UserChapterProgress::where('user_id', $userId)
                ->whereIn('day_chapter_id', $chapterIds)
                ->pluck('read_at', 'day_chapter_id')
            : collect();

        $answered = $userId
            ? Response::where('user_id', $userId)
                ->whereIn('day_id', $days->pluck('id'))
                ->get(['day_id', 'question_id'])
                ->groupBy('day_id')
            : collect();

        $before = Day::whereDate('date_assigned', '<', $from)->max('date_assigned');
        $after = Day::whereDate('date_assigned', '>', $to)->min('date_assigned');

        return response()->json([
            'data' => $days->map(fn (Day $day) => [
                'day' => new DayResource($day),
                'chapters' => $day->dayChapters->map(fn (DayChapter $chapter) => [
                    'id' => $chapter->id,
                    'day_id' => $chapter->day_id,
                    'book' => $chapter->book,
                    'chapter_number' => $chapter->chapter_number,
                    'verse_start' => $chapter->verse_start,
                    'verse_end' => $chapter->verse_end,
                    'order' => $chapter->order,
                    'display_name' => $chapter->display_name,
                    'youversion_reference' => $chapter->youversion_reference,
                    'biblegateway_url' => $chapter->biblegateway_url,
                    'youtube_link' => $chapter->youtube_link,
                    'is_read' => $readAt->has($chapter->id),
                    'read_at' => $readAt->get($chapter->id),
                ])->values(),
                'answered_question_ids' => $answered->get($day->id, collect())->pluck('question_id')->values(),
            ])->values(),
            'before_date' => $before ? Carbon::parse($before)->toDateString() : null,
            'after_date' => $after ? Carbon::parse($after)->toDateString() : null,
            'generated_at' => now()->toIso8601String(),
        ]);
    }
}
