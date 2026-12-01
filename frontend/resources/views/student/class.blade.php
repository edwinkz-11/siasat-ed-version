@extends('layouts.app')
@use('App\Support\Fmt')
@section('title', 'Detail Kelas')
@section('content')
    <p><strong>{{ $data['class']['code'] }} {{ $data['class']['name'] }}</strong> kelas {{ $data['class']['class_code'] }}</p>
    <h2>Materi kelas</h2>
    <div class="card">
        @forelse ($data['files'] as $f)
            <div class="split"><a href="{{ route('student.file', $f['id']) }}">{{ $f['file_name'] }}</a><small class="muted">{{ Fmt::dateTime($f['uploaded_at']) }}</small></div>
        @empty
            <span class="muted">Belum ada berkas.</span>
        @endforelse
    </div>
    <h2>Rekap kehadiran</h2>
    <div class="table-wrap">
        <table>
            <thead><tr><th>Pertemuan</th><th>Tanggal</th><th>Materi</th><th>Status</th></tr></thead>
            <tbody>
                @forelse ($data['meetings'] as $m)
                    <tr>
                        <td class="num">{{ $m['meeting_number'] }}</td>
                        <td>{{ Fmt::date($m['meeting_date']) }}</td>
                        <td>{{ $m['topic'] }}</td>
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
                    </tr>
                @empty
                    <tr><td colspan="4" class="empty">Belum ada pertemuan.</td></tr>
                @endforelse
            </tbody>
        </table>
    </div>
@endsection
