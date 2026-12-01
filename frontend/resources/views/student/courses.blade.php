@extends('layouts.app')
@use('App\Support\Fmt')
@section('title', 'Registrasi Matakuliah')
@section('content')
    @if (! $data['allowed'])
        <div class="alert alert-warn">{{ $data['reason'] }}</div>
    @else
        <div class="card split">
            <span>{{ $data['period'] }}</span>
            <span>Diambil <strong>{{ $data['taken_credits'] }}</strong> dari {{ $data['max_credits'] }} sks</span>
        </div>
    @endif

    <div class="table-wrap">
        <table>
            <thead><tr><th>Kode</th><th>Matakuliah</th><th>Kelas</th><th>SKS</th><th>Dosen</th><th>Jadwal</th><th>Sisa kuota</th><th>Aksi</th></tr></thead>
            <tbody>
                @forelse ($data['classes'] as $c)
                    <tr>
                        <td>{{ $c['code'] }}</td>
                        <td>{{ $c['name'] }}</td>
                        <td>{{ $c['class_code'] }}</td>
                        <td class="num">{{ $c['credits'] }}</td>
                        <td>{{ Fmt::lecturers($c['lecturers']) }}</td>
                        <td>{{ Fmt::schedules($c['schedules']) }}</td>
                        <td class="num">{{ $c['remaining'] }} / {{ $c['quota'] }}</td>
                        <td>
                            @if ($c['is_taken'])
                                <span class="badge ok">Diambil</span>
                            @elseif ($c['course_taken'])
                                <span class="muted">Kelas lain diambil</span>
                            @else
                                <form method="post" action="{{ route('student.courses.enroll') }}">
                                    @csrf
                                    <input type="hidden" name="class_id" value="{{ $c['class_id'] }}">
                                    <button class="btn btn-small btn-primary" @disabled(! $data['allowed'] || $c['remaining'] <= 0)>{{ $c['remaining'] <= 0 ? 'Penuh' : 'Tambah' }}</button>
                                </form>
                            @endif
                        </td>
                    </tr>
                @empty
                    <tr><td colspan="8" class="empty">Belum ada kelas yang dibuka.</td></tr>
                @endforelse
            </tbody>
        </table>
    </div>
@endsection
