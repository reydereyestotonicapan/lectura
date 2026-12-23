<?php

use App\Enums\WeekDay;

return [
    'timezone' => 'America/Guatemala',

    'timezone_label' => 'Guatemala',

    'days' => [
        WeekDay::MONDAY->value,
        WeekDay::TUESDAY->value,
        WeekDay::THURSDAY->value,
        WeekDay::FRIDAY->value,
        WeekDay::SATURDAY->value,
    ],

    'start' => ['hour' => 20, 'minute' => 30],

    'end' => ['hour' => 21, 'minute' => 30],

    'meet_url' => 'https://meet.google.com/hkv-dkjw-mvw',
];
