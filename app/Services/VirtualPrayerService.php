<?php

namespace App\Services;

use App\Enums\WeekDay;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Illuminate\Support\Carbon;

class VirtualPrayerService
{
    public const MESSAGE_TEMPLATE = 'La oración virtual se realiza los %s de %s a %s (hora de %s).';

    public const INVITATION = '¡Te esperamos! Conéctate con nosotros en esos días y horarios para orar juntos, '
        .'presentar nuestras peticiones a Dios y fortalecernos como familia en la fe. 🙏';

    public const DAY_SEPARATOR = ', ';

    public const LAST_DAY_SEPARATOR = ' y ';

    public const HOURS_PER_HALF_DAY = 12;

    /**
     * @return array{is_open: bool, meet_url: ?string, message: string}
     */
    public function status(?CarbonInterface $now = null): array
    {
        $schedule = config('virtual-prayer');
        $isOpen = self::isWithinWindow($now ?? Carbon::now(), $schedule);

        return [
            'is_open' => $isOpen,
            'meet_url' => $isOpen ? $schedule['meet_url'] : null,
            'message' => self::buildMessage($schedule),
        ];
    }

    /**
     * @param  array<string, mixed>  $schedule
     */
    public static function isWithinWindow(CarbonInterface $now, array $schedule): bool
    {
        $localNow = CarbonImmutable::instance($now)->setTimezone($schedule['timezone']);

        if (! in_array($localNow->dayOfWeekIso, $schedule['days'], true)) {
            return false;
        }

        $windowStart = $localNow->setTime($schedule['start']['hour'], $schedule['start']['minute']);
        $windowEnd = $localNow->setTime($schedule['end']['hour'], $schedule['end']['minute']);

        return $localNow->greaterThanOrEqualTo($windowStart) && $localNow->lessThan($windowEnd);
    }

    /**
     * @param  array<string, mixed>  $schedule
     */
    public static function buildMessage(array $schedule): string
    {
        $dayLabels = collect($schedule['days'])
            ->sort()
            ->map(static fn (int $day): string => WeekDay::from($day)->label())
            ->values();
        $lastDayLabel = $dayLabels->pop();
        $daysText = $dayLabels->isEmpty()
            ? $lastDayLabel
            : $dayLabels->implode(self::DAY_SEPARATOR).self::LAST_DAY_SEPARATOR.$lastDayLabel;

        $scheduleText = sprintf(
            self::MESSAGE_TEMPLATE,
            $daysText,
            self::formatTime($schedule['start']),
            self::formatTime($schedule['end']),
            $schedule['timezone_label'],
        );

        return $scheduleText."\n\n".self::INVITATION;
    }

    /**
     * @param  array{hour: int, minute: int}  $time
     */
    public static function formatTime(array $time): string
    {
        $hourOnTwelveHourClock = $time['hour'] % self::HOURS_PER_HALF_DAY ?: self::HOURS_PER_HALF_DAY;
        $meridiem = $time['hour'] < self::HOURS_PER_HALF_DAY ? 'AM' : 'PM';

        return sprintf('%d:%02d %s', $hourOnTwelveHourClock, $time['minute'], $meridiem);
    }
}
