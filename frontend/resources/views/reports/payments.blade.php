@extends('layouts.app')
@use('App\Support\Fmt')
@section('title', 'Rekap Pembayaran')
@section('content')
    <form method="get" action="{{ route('reports.payments') }}" class="card report-filter">
        <div class="filter-grid">
            @if (session('account.role') === 'ADMIN')
                <label>NIM
                    <input type="text" name="nim" inputmode="numeric" pattern="\d{5,15}" maxlength="15" value="{{ $filters['nim'] ?? '' }}" placeholder="Semua mahasiswa">
                </label>
            @endif
            <label>Semester
                <select name="period_id">
                    <option value="">Semua</option>
                    @foreach ($data['periods'] as $o)
                        <option value="{{ $o['value'] }}" @selected($o['value'] == ($filters['period_id'] ?? ''))>{{ $o['label'] }}</option>
                    @endforeach
                </select>
            </label>
            <label>Bulan <input type="month" name="month" value="{{ $filters['month'] ?? '' }}"></label>
            <label>Dari tanggal <input type="date" name="from" value="{{ $filters['from'] ?? '' }}"></label>
            <label>Sampai tanggal <input type="date" name="to" value="{{ $filters['to'] ?? '' }}"></label>
            <label>Status
                <select name="status">
                    <option value="">Semua</option>
                    <option value="PAID" @selected(($filters['status'] ?? '') === 'PAID')>Lunas</option>
                    <option value="UNPAID" @selected(($filters['status'] ?? '') === 'UNPAID')>Belum lunas</option>
                </select>
            </label>
        </div>
        <p class="filter-hint">Jika Bulan diisi, rentang tanggal tidak dipakai.</p>
        <div class="filter-actions">
            <button class="btn btn-primary">Terapkan</button>
            <a class="btn" href="{{ route('reports.payments') }}">Atur ulang</a>
            <a class="btn btn-accent push-right" href="{{ route('reports.payments.pdf', $filters) }}">Unduh PDF</a>
        </div>
    </form>

    <div class="stats report-stats">
        @foreach ([
            ['wallet', '', $data['totals']['billed'], 'Total tagihan'],
            ['check', 'ok', $data['totals']['paid'], 'Sudah dibayar'],
            ['card', 'warn', $data['totals']['unpaid'], 'Belum dibayar'],
        ] as [$icon, $tone, $value, $label])
            <div class="card stat stat-static">
                <span class="stat-icon {{ $tone }}"><svg class="icon" aria-hidden="true"><use href="{{ asset('images/icons.svg') }}#{{ $icon }}"></use></svg></span>
                <span><strong>{{ Fmt::rupiah($value) }}</strong><span>{{ $label }}</span></span>
            </div>
        @endforeach
    </div>

    <p class="muted">Menampilkan: {{ $data['period_text'] }}, {{ $data['status_text'] }} ({{ count($data['rows']) }} transaksi)</p>

    <div class="table-wrap">
        <table>
            <thead><tr><th>Tanggal</th>@if (! $data['student'])<th>NIM / Nama</th>@endif<th>Jenis pembayaran</th><th class="num">Nominal</th><th>Metode</th><th>Status</th></tr></thead>
            <tbody>
                @forelse ($data['rows'] as $r)
                    <tr>
                        <td>{{ Fmt::date($r['transaction_date']) }}</td>
                        @if (! $data['student'])<td>{{ $r['nim'] }}<br>{{ $r['student_name'] }}</td>@endif
                        <td>{{ Fmt::label($r['invoice_type']) }}</td>
                        <td class="num">{{ Fmt::rupiah($r['total_amount']) }}</td>
                        <td>{{ $r['method'] }}</td>
                        <td><span class="badge {{ Fmt::tone($r['status']) }}">{{ Fmt::label($r['status']) }}</span></td>
                    </tr>
                @empty
                    <tr><td colspan="6" class="empty">Tidak ada transaksi untuk filter ini.</td></tr>
                @endforelse
            </tbody>
        </table>
    </div>
@endsection
