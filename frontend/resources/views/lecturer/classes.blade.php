@extends('layouts.app')
@use('App\Support\Fmt')
@section('title', 'Kelas Diampu')
@section('content')
    @include('partials.period-filter', ['periods' => $periods, 'selected' => $data['period_id']])
    <div class="table-wrap">
        <table>
            <thead><tr><th>Kode</th><th>Matakuliah</th><th>Kelas</th><th>SKS</th><th>Jadwal</th><th>Peserta</th><th>Peran</th><th>Aksi</th></tr></thead>
            <tbody>
                @forelse ($data['rows'] as $c)
                    <tr>
                        <td>{{ $c['code'] }}</td><td>{{ $c['name'] }}</td><td>{{ $c['class_code'] }}</td><td class="num">{{ $c['credits'] }}</td>
                        <td>{{ Fmt::schedules($c['schedules']) }}</td>
                        <td class="num">{{ $c['participant_count'] }} / {{ $c['quota'] }}</td>
                        <td>{{ Fmt::label($c['role']) }}</td>
                        <td><a class="btn btn-small btn-primary" href="{{ route('lecturer.class', $c['class_id']) }}">Buka</a></td>
                    </tr>
                @empty
                    <tr><td colspan="8" class="empty">Tidak ada kelas pada periode ini.</td></tr>
                @endforelse
            </tbody>
        </table>
    </div>
@endsection
