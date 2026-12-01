@extends('layouts.app')
@use('App\Support\Fmt')
@section('title', 'Jadwal Kuliah')
@section('content')
    @include('partials.period-filter', ['periods' => $periods, 'selected' => $data['period_id']])
    <p class="muted">{{ $data['period'] }}</p>
    <div class="table-wrap">
        <table class="compact">
            <thead><tr><th>No</th><th>Kode</th><th>Matakuliah</th><th>Kode Dosen</th><th>Nama Dosen</th><th>Hari</th><th>Jam</th><th>Ruang</th><th>Kehadiran (Hadir/Pertemuan)</th><th>File RPS</th><th>Presensi</th></tr></thead>
            <tbody>
                @forelse ($data['rows'] as $i => $r)
                    <tr>
                        <td>{{ $i + 1 }}</td>
                        <td><a href="{{ route('student.participants', $r['class_id']) }}" title="Lihat peserta">{{ $r['code'] }}{{ $r['class_code'] }}</a></td>
                        <td>{{ $r['name'] }} {{ $r['class_code'] }}</td>
                        <td>@foreach ($r['lecturers'] as $l)<div>{{ $l['code'] }}</div>@endforeach</td>
                        <td>@foreach ($r['lecturers'] as $l)<div>{{ $l['name'] }}</div>@endforeach</td>
                        <td>@foreach ($r['schedules'] as $s)<div>{{ $s['day_name'] }}</div>@endforeach</td>
                        <td>@foreach ($r['schedules'] as $s)<div class="nowrap">{{ $s['start_time'] }}-{{ $s['end_time'] }}</div>@endforeach</td>
                        <td>@foreach ($r['schedules'] as $s)<div>{{ $s['room'] }}</div>@endforeach</td>
                        <td class="num">{{ $r['present_count'] }} dari {{ $r['held_meetings'] }}</td>
                        <td>
                            @if ($r['rps_file_id'])
                                <a href="{{ route('student.file', $r['rps_file_id']) }}">File RPS</a>
                            @endif
                        </td>
                        <td>
                            @if ($r['status'] === 'APPROVED')
                                <a href="{{ route('student.class', $r['class_id']) }}">Presensi</a>
                                @if ($r['open_meeting_id'])<span class="badge ok">Dibuka</span>@endif
                            @else
                                <span class="muted">{{ Fmt::label($r['status']) }}</span>
                            @endif
                        </td>
                    </tr>
                @empty
                    <tr><td colspan="11" class="empty">Belum ada jadwal pada periode ini.</td></tr>
                @endforelse
            </tbody>
        </table>
    </div>
@endsection
