@extends('layouts.app')
@section('title', 'Hasil Studi')
@section('content')
    @php
        $rows = $data['rows'];
        $label = array_column($data['periods'], 'label', 'id')[$data['period_id']] ?? '-';
    @endphp
    @if (count($data['periods']))
        <div class="card khs-head">
            @include('partials.period-filter', ['periods' => $data['periods'], 'selected' => $data['period_id']])
            @if (count($rows))
                <a class="btn btn-primary" href="{{ route('student.results.pdf', ['period_id' => $data['period_id']]) }}">Cetak KHS (PDF)</a>
            @endif
        </div>
    @endif

    <div class="khs-summary">
        <div class="card"><span>Matakuliah</span><strong>{{ count($rows) }}</strong></div>
        <div class="card"><span>Total SKS</span><strong>{{ $data['credits'] }}</strong></div>
        <div class="card"><span>Total Angka Kredit</span><strong>{{ number_format($data['quality_points'], 2) }}</strong></div>
        <div class="card khs-gpa"><span>IPS</span><strong>{{ number_format($data['gpa'], 2) }}</strong></div>
    </div>

    <h2 class="khs-title">Daftar Nilai {{ $label }}</h2>
    @include('partials.grade-table', ['rows' => $rows, 'totalCredits' => $data['credits'], 'totalPoints' => $data['quality_points'], 'gpa' => $data['gpa'], 'gpaLabel' => 'IPS'])

    <div class="card khs-note">
        <h3>Keterangan</h3>
        <ul>
            <li><b>B/U</b> : B berarti matakuliah baru diambil, U berarti mengulang.</li>
            <li><b>AK</b> (Angka Kredit) : SKS dikali bobot nilai.</li>
            <li><b>IPS</b> (Indeks Prestasi Semester) : total AK dibagi total SKS pada semester tersebut.</li>
        </ul>
    </div>
@endsection
