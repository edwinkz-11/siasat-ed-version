@extends('layouts.app')
@use('App\Support\Fmt')
@section('title', 'Kartu Studi')
@section('content')
    @include('partials.period-filter', ['periods' => $periods, 'selected' => $data['period_id']])
    <div class="table-wrap">
        <table>
            <thead><tr><th>No</th><th>Kode</th><th>Matakuliah</th><th>B/U</th><th>SKS</th><th>Dosen, ruang, waktu</th><th>Status</th><th>Aksi</th></tr></thead>
            <tbody>
                @forelse ($data['rows'] as $i => $r)
                    <tr>
                        <td>{{ $i + 1 }}</td>
                        <td>{{ $r['code'] }}</td>
                        <td>{{ $r['name'] }} ({{ $r['class_code'] }})</td>
                        <td>{{ Fmt::label($r['take_type']) }}</td>
                        <td class="num">{{ $r['credits'] }}</td>
                        <td>{{ Fmt::lecturers($r['lecturers']) }}<br><span class="muted">{{ Fmt::schedules($r['schedules']) }}</span></td>
                        <td>
                            <span class="badge {{ Fmt::tone($r['status']) }}">{{ Fmt::label($r['status']) }}</span>
                            @if ($r['note'])<br><small>{{ $r['note'] }}</small>@endif
                        </td>
                        <td>
                            @if ($data['can_cancel'] && $r['status'] !== 'REJECTED')
                                <form method="post" action="{{ route('student.enrollments.cancel', $r['id']) }}" onsubmit="return confirm('Batalkan mata kuliah ini')">
                                    @csrf
                                    @method('DELETE')
                                    <button class="btn btn-small btn-danger">Hapus</button>
                                </form>
                            @else
                                -
                            @endif
                        </td>
                    </tr>
                @empty
                    <tr><td colspan="8" class="empty">Belum ada mata kuliah pada periode ini.</td></tr>
                @endforelse
            </tbody>
            <tfoot><tr><td></td><td colspan="3">Total</td><td class="num">{{ $data['total_credits'] }}</td><td colspan="3"></td></tr></tfoot>
        </table>
    </div>
    <a class="btn btn-primary" href="{{ route('student.card.pdf', ['period_id' => $data['period_id']]) }}">Unduh Kartu Studi Tetap</a>
@endsection
