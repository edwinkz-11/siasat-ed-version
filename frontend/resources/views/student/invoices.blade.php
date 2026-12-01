@extends('layouts.app')
@use('App\Support\Fmt')
@section('title', 'Tagihan Uang Kuliah')
@section('content')
    @forelse ($data['invoices'] as $inv)
        <section class="card">
            <div class="split">
                <h2>{{ Fmt::label($inv['invoice_type']) }} · {{ Fmt::label($inv['semester_type']) }} {{ $inv['academic_year'] }}</h2>
                <span class="badge {{ Fmt::tone($inv['status']) }}">{{ Fmt::label($inv['status']) }}</span>
            </div>
            <p class="muted">{{ $inv['invoice_number'] }} · Jatuh tempo {{ Fmt::date($inv['due_date']) }}</p>
            <div class="table-wrap">
                <table>
                    <thead><tr><th>No</th><th>Komponen</th><th class="num">Jumlah (Rp)</th></tr></thead>
                    <tbody>
                        @foreach ($inv['items'] as $i => $item)
                            <tr><td>{{ $i + 1 }}</td><td>{{ $item['component_name'] }}</td><td class="num">{{ Fmt::rupiah($item['amount']) }}</td></tr>
                        @endforeach
                    </tbody>
                    <tfoot>
                        <tr><td></td><td>Total tagihan</td><td class="num">{{ Fmt::rupiah($inv['total_amount']) }}</td></tr>
                        <tr><td></td><td>Terbayar</td><td class="num">{{ Fmt::rupiah($inv['paid_amount']) }}</td></tr>
                        <tr><td></td><td>Harus dibayar</td><td class="num">{{ Fmt::rupiah($inv['outstanding_amount']) }}</td></tr>
                    </tfoot>
                </table>
            </div>

            @if ($inv['status'] === 'UNPAID')
                @if ($inv['virtual_account'])
                    <div class="va">
                        <span>Nomor Virtual Account</span>
                        <strong>{{ $inv['virtual_account']['va_number'] }}</strong>
                        <small>{{ Fmt::rupiah($inv['virtual_account']['amount']) }} · berlaku sampai {{ Fmt::dateTime($inv['virtual_account']['expired_at']) }}</small>
                    </div>
                    @if ($data['simulator'])
                        <form method="post" action="{{ route('student.va.simulate', $inv['virtual_account']['id']) }}" class="inline">
                            @csrf
                            <button class="btn">Simulasi bayar (demo)</button>
                        </form>
                    @endif
                @else
                    <form method="post" action="{{ route('student.invoices.va', $inv['id']) }}" class="inline">
                        @csrf
                        <button class="btn btn-primary">Minta Nomor VA</button>
                    </form>
                @endif
            @endif
            <a class="btn" href="{{ route('student.invoices.pdf', $inv['id']) }}">Unduh Tagihan</a>

            @if (count($inv['payments']))
                <h3>Riwayat pembayaran</h3>
                @foreach ($inv['payments'] as $p)
                    <div class="split"><span>{{ Fmt::dateTime($p['paid_at']) }} · {{ $p['channel'] }} · Ref {{ $p['bank_reference'] }}</span><strong>{{ Fmt::rupiah($p['amount']) }}</strong></div>
                @endforeach
            @endif
        </section>
    @empty
        <div class="alert alert-warn">Belum ada tagihan. Lakukan registrasi ulang terlebih dahulu.</div>
    @endforelse
@endsection
