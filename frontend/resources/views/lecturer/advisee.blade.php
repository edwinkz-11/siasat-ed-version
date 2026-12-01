@extends('layouts.app')
@use('App\Support\Fmt')
@section('title', 'Periksa Rencana Studi')
@section('content')
    <div class="card">
        <strong>{{ $data['student']['nim'] }} - {{ $data['student']['name'] }}</strong>
        <div class="muted">{{ $data['period'] }} · IPK {{ number_format($data['gpa'], 2) }} · {{ $data['earned_credits'] }} sks ditempuh · Beban maks {{ $data['max_credits'] ?? '-' }} sks</div>
    </div>
    <form method="post" action="{{ route('lecturer.advisee.decide', $id) }}">
        @csrf
        <div class="table-wrap">
            <table>
                <thead><tr><th>Pilih</th><th>Kode</th><th>Matakuliah</th><th>B/U</th><th>SKS</th><th>Jadwal</th><th>Status</th></tr></thead>
                <tbody>
                    @forelse ($data['rows'] as $r)
                        <tr>
                            <td>@if ($r['status'] === 'SUBMITTED')<input type="checkbox" name="enrollment_ids[]" value="{{ $r['id'] }}" checked>@endif</td>
                            <td>{{ $r['code'] }}</td><td>{{ $r['name'] }} ({{ $r['class_code'] }})</td><td>{{ Fmt::label($r['take_type']) }}</td>
                            <td class="num">{{ $r['credits'] }}</td><td>{{ Fmt::schedules($r['schedules']) }}</td>
                            <td><span class="badge {{ Fmt::tone($r['status']) }}">{{ Fmt::label($r['status']) }}</span> <small>{{ $r['note'] }}</small></td>
                        </tr>
                    @empty
                        <tr><td colspan="7" class="empty">Mahasiswa belum mengisi KRS.</td></tr>
                    @endforelse
                </tbody>
            </table>
        </div>
        <div class="toolbar card">
            <label class="grow">Keterangan (wajib jika menolak) <input name="note" maxlength="100" value="{{ old('note') }}"></label>
            <button class="btn btn-primary" name="decision" value="APPROVED">Setujui</button>
            <button class="btn btn-danger" name="decision" value="REJECTED">Tolak</button>
        </div>
    </form>
    @include('lecturer.advisee-kkm', ['kkm' => $data['kkm']])
@endsection
