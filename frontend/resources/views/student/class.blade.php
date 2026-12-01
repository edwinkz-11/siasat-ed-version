@extends('layouts.app')
@use('App\Support\Fmt')
@section('title', 'Presensi')
@section('content')
    <p><a class="btn btn-small" href="{{ route('student.schedule') }}">&larr; Kembali ke jadwal</a></p>
    <div class="card class-head">
        <div class="class-head-title">
            <h2>{{ $data['class']['name'] }}</h2>
            <span class="code-chip">{{ $data['class']['code'] }}{{ $data['class']['class_code'] }}</span>
        </div>
        <dl class="class-info">
            <div><dt>Periode</dt><dd>{{ $data['class']['period'] }}</dd></div>
            <div><dt>Jadwal</dt><dd>@foreach ($data['class']['schedules'] as $s)<div>{{ $s['day_name'] }}, {{ $s['start_time'] }}-{{ $s['end_time'] }}</div>@endforeach</dd></div>
            <div><dt>Ruang</dt><dd>@foreach ($data['class']['schedules'] as $s)<div>{{ $s['room'] }}</div>@endforeach</dd></div>
            <div><dt>Dosen</dt><dd>@foreach ($data['class']['lecturers'] as $l)<div>{{ $l['name'] }}</div>@endforeach</dd></div>
            <div><dt>Kehadiran</dt><dd>{{ count(array_filter($data['meetings'], fn ($m) => $m['status'] === 'PRESENT')) }} dari {{ count(array_filter($data['meetings'], fn ($m) => $m['attendance_opened_at'] !== null)) }}</dd></div>
        </dl>
    </div>

    <div class="table-wrap">
        <table>
            <thead><tr><th>No</th><th>Nama Pertemuan</th><th>RPS / Materi Belajar</th><th>Link Materi</th><th>Join Meet</th><th>Jam Masuk</th><th>Kehadiran</th><th>Kritik &amp; Saran</th></tr></thead>
            <tbody>
                @forelse ($data['meetings'] as $i => $m)
                    <tr>
                        <td>{{ $i + 1 }}</td>
                        <td>Pertemuan ke-{{ $m['meeting_number'] }}<br><small class="muted">{{ Fmt::date($m['meeting_date']) }}</small></td>
                        <td>{{ $m['topic'] }}</td>
                        <td>@if ($m['material_url'])<a href="{{ $m['material_url'] }}" target="_blank" rel="noopener noreferrer">Buka materi</a>@else - @endif</td>
                        <td>@if ($m['meet_url'])<a href="{{ $m['meet_url'] }}" target="_blank" rel="noopener noreferrer">Join</a>@else - @endif</td>
                        <td class="nowrap">{{ Fmt::dateTime($m['attended_at']) }}</td>
                        <td>
                            @if ($m['status'])
                                <span class="badge {{ Fmt::tone($m['status']) }}">{{ Fmt::label($m['status']) }}</span>
                            @elseif ($m['is_open'])
                                <form method="post" action="{{ route('student.attend', $m['id']) }}">
                                    @csrf
                                    <button class="btn btn-small btn-primary">Hadir</button>
                                </form>
                            @else
                                <span class="muted">Belum dibuka</span>
                            @endif
                        </td>
                        <td>
                            <details>
                                <summary>{{ $m['feedback'] ? 'Ubah' : 'Isi' }}</summary>
                                <form method="post" action="{{ route('student.feedback', $m['id']) }}">
                                    @csrf
                                    @method('PUT')
                                    <textarea name="content" rows="3" maxlength="500" aria-label="Kritik dan saran pertemuan {{ $m['meeting_number'] }}">{{ $m['feedback'] }}</textarea>
                                    <small class="muted">Terlihat oleh dosen pengampu beserta nama kamu.</small>
                                    <button class="btn btn-small">Kirim</button>
                                </form>
                            </details>
                        </td>
                    </tr>
                @empty
                    <tr><td colspan="8" class="empty">Belum ada pertemuan.</td></tr>
                @endforelse
            </tbody>
        </table>
    </div>
    <h2>Berkas materi</h2>
    <div class="card">
        @forelse ($data['files'] as $f)
            <div class="split"><a href="{{ route('student.file', $f['id']) }}">{{ $f['file_name'] }}</a><small class="muted">{{ $f['is_rps'] ? 'RPS · ' : '' }}{{ Fmt::dateTime($f['uploaded_at']) }}</small></div>
        @empty
            <span class="muted">Belum ada berkas.</span>
        @endforelse
    </div>
@endsection
