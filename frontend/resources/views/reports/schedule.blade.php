@extends('layouts.app')
@section('title', 'Rekap Jadwal')
@section('content')
    <form method="get" action="{{ route('reports.schedule') }}" class="toolbar">
        <label>Periode
            <select name="period_id">
                @foreach ($data['options']['periods'] as $o)
                    <option value="{{ $o['value'] }}" @selected($o['value'] == $data['period_id'])>{{ $o['label'] }}</option>
                @endforeach
            </select>
        </label>
        <label>Kelas
            <select name="class_id">
                <option value="">Semua kelas</option>
                @foreach ($data['options']['classes'] as $o)
                    <option value="{{ $o['value'] }}" @selected($o['value'] == ($filters['class_id'] ?? ''))>{{ $o['label'] }}</option>
                @endforeach
            </select>
        </label>
        <label>Semester paket
            <select name="semester">
                <option value="">Semua</option>
                @foreach ($data['options']['semesters'] as $s)
                    <option value="{{ $s }}" @selected($s == ($filters['semester'] ?? ''))>{{ $s }}</option>
                @endforeach
            </select>
        </label>
        @if (session('account.role') !== 'STUDENT')
            <label>Mahasiswa
                <select name="student_id">
                    <option value="">Semua</option>
                    @foreach ($data['options']['students'] as $o)
                        <option value="{{ $o['value'] }}" @selected($o['value'] == ($filters['student_id'] ?? ''))>{{ $o['label'] }}</option>
                    @endforeach
                </select>
            </label>
        @endif
        <button class="btn btn-primary">Terapkan</button>
        <a class="btn btn-accent" href="{{ route('reports.schedule.pdf', $filters) }}">Unduh PDF</a>
    </form>

    <p class="muted">{{ $data['period'] }}@if ($data['student']) · {{ $data['student']['nim'] }} - {{ $data['student']['name'] }}@endif</p>
    <div class="table-wrap">
        <table>
            <thead><tr><th>Hari</th><th>Jam</th><th>Mata kuliah / kegiatan</th><th>Kelas</th><th>Ruang</th><th>Pengampu</th></tr></thead>
            <tbody>
                @forelse ($data['rows'] as $r)
                    <tr>
                        <td>{{ $r['day_name'] }}</td>
                        <td class="num">{{ $r['start_time'] }} - {{ $r['end_time'] }}</td>
                        <td>{{ $r['code'] }} {{ $r['name'] }}</td>
                        <td>{{ $r['class_code'] }}</td>
                        <td>{{ $r['room'] }}</td>
                        <td>{{ $r['lecturer'] }}</td>
                    </tr>
                @empty
                    <tr><td colspan="6" class="empty">Tidak ada jadwal untuk filter ini.</td></tr>
                @endforelse
            </tbody>
        </table>
    </div>
@endsection
