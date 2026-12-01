@extends('layouts.app')
@use('App\Support\Fmt')
@section('title', 'Rekap Pembayaran')
@section('content')
    <form method="get" action="{{ route('reports.payments') }}" class="toolbar">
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
        <button class="btn btn-primary">Terapkan</button>
        <a class="btn" href="{{ route('reports.payments') }}">Atur ulang</a>
        <a class="btn btn-accent" href="{{ route('reports.payments.pdf', $filters) }}">Unduh PDF</a>
    </form>
    <p class="muted">Bulan dipakai lebih dulu daripada rentang tanggal. {{ $data['period_text'] }} · {{ $data['status_text'] }}</p>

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
    <dl class="facts">
        <dt>Total tagihan</dt><dd>{{ Fmt::rupiah($data['totals']['billed']) }}</dd>
        <dt>Total pembayaran (lunas)</dt><dd><strong>{{ Fmt::rupiah($data['totals']['paid']) }}</strong></dd>
        <dt>Belum dibayar</dt><dd>{{ Fmt::rupiah($data['totals']['unpaid']) }}</dd>
    </dl>
@endsection
