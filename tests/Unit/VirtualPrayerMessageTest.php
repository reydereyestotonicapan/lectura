<?php

use App\Services\VirtualPrayerService;

it('builds the schedule message followed by the invitation', function () {
    $message = VirtualPrayerService::buildMessage([
        'days' => [6, 1, 2, 4, 5],
        'start' => ['hour' => 20, 'minute' => 30],
        'end' => ['hour' => 21, 'minute' => 30],
        'timezone_label' => 'Guatemala',
    ]);

    expect($message)->toBe(
        'La oración virtual se realiza los lunes, martes, jueves, viernes y sábado de 8:30 PM a 9:30 PM (hora de Guatemala).'
        ."\n\n".VirtualPrayerService::INVITATION
    );
});
