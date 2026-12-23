<?php

namespace App\Enums;

enum WeekDay: int
{
    case MONDAY = 1;
    case TUESDAY = 2;
    case WEDNESDAY = 3;
    case THURSDAY = 4;
    case FRIDAY = 5;
    case SATURDAY = 6;
    case SUNDAY = 7;

    public function label(): string
    {
        return match ($this) {
            self::MONDAY => 'lunes',
            self::TUESDAY => 'martes',
            self::WEDNESDAY => 'miércoles',
            self::THURSDAY => 'jueves',
            self::FRIDAY => 'viernes',
            self::SATURDAY => 'sábado',
            self::SUNDAY => 'domingo',
        };
    }
}
