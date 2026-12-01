@extends('layouts.app')
@use('App\Support\Fmt')
@section('title', 'Jadwal Kuliah')
@section('content')
    @include('partials.period-filter', ['periods' => $periods, 'selected' => $data['period_id']])
    <div class="table-wrap">
        <table>
            <thead><tr><th>No</th><th>Kode</th><th>Matakuliah</th><th>Dosen</th><th>Waktu</th><th>Ruang</th><th>Kehadiran</th><th>RPS / Materi</th><th>Aksi</th></tr></thead>
            <tbody>
                @forelse ($data['rows'] as $i => $r)
                    <tr>
                        <td>{{ $i + 1 }}</td>
                        <td>{{ $r['code'] }}</td>
                        <td>{{ $r['name'] }} ({{ $r['class_code'] }})</td>
                        <td>{{ Fmt::lecturers($r['lecturers']) }}</td>
                        <td>
                            @foreach ($r['schedules'] as $s)
                                <div>{{ $s['day_name'] }}, {{ $s['start_time'] }}-{{ $s['end_time'] }}</div>
                            @endforeach
                        </td>
                        <td>{{ implode(', ', array_column($r['schedules'], 'room')) }}</td>
                        <td class="num">{{ $r['present_count'] }}/{{ $r['held_meetings'] }}</td>
                        <td>
                            @if ($r['status'] === 'APPROVED')
                                <a href="{{ route('student.class', $r['class_id']) }}">File</a>
                            @else
                                <span class="muted">{{ Fmt::label($r['status']) }}</span>
                            @endif
                        </td>
                        <td>
                            @if ($r['open_meeting_id'])
                                <form method="post" action="{{ route('student.attend', $r['open_meeting_id']) }}">
                                    @csrf
                                    <button class="btn btn-small btn-primary">Presensi</button>
                                </form>
                            @else
                                <span class="muted">Tertutup</span>
                            @endif
                        </td>
                    </tr>
                @empty
                    <tr><td colspan="9" class="empty">Belum ada jadwal pada periode ini.</td></tr>
                @endforelse
            </tbody>
        </table>
    </div>
@endsection
