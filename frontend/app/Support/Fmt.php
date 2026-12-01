<?php

namespace App\Support;

use DateTimeImmutable;
use DateTimeZone;

/** Pemformatan tampilan (rupiah, tanggal, label status). */
class Fmt
{
    private const MONTHS = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

    private static function parse(?string $value): ?DateTimeImmutable
    {
        if (! $value) {
            return null;
        }

        return (new DateTimeImmutable($value, new DateTimeZone(config('siasat.timezone'))))
            ->setTimezone(new DateTimeZone(config('siasat.timezone')));
    }

    public static function rupiah($value): string
    {
        return 'Rp '.number_format((float) $value, 0, ',', '.');
    }

    public static function date(?string $value): string
    {
        $date = self::parse($value);

        return $date ? $date->format('j').' '.self::MONTHS[(int) $date->format('n')].' '.$date->format('Y') : '-';
    }

    public static function dateTime(?string $value): string
    {
        $date = self::parse($value);

        return $date ? self::date($value).', '.$date->format('H:i') : '-';
    }

    public static function inputDateTime(?string $value): string
    {
        return self::parse($value)?->format('Y-m-d\TH:i') ?? '';
    }

    public static function label(?string $value): string
    {
        return config('siasat.labels')[$value] ?? ($value ?? '-');
    }

    /** Warna lencana berdasarkan status. */
    public static function tone(?string $value): string
    {
        return match ($value) {
            'APPROVED', 'PAID', 'COMPLETED', 'ACTIVE', 'PRESENT' => 'ok',
            'SUBMITTED', 'UNPAID', 'EXCUSED', 'SICK', 'ON_LEAVE', 'NOT_COMPLETED' => 'warn',
            'REJECTED', 'CANCELLED', 'ABSENT', 'EXPIRED', 'DROPPED_OUT', 'INACTIVE' => 'bad',
            default => 'muted',
        };
    }

    public static function schedules(array $schedules): string
    {
        return implode(', ', array_map(
            fn ($s) => "{$s['day_name']} {$s['start_time']}-{$s['end_time']} ({$s['room']})",
            $schedules
        )) ?: '-';
    }

    public static function lecturers(array $lecturers): string
    {
        return implode(', ', array_column($lecturers, 'name')) ?: '-';
    }
}
