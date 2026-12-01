@extends('layouts.app')
@use('App\Support\Fmt')
@section('title', 'Tagihan Uang Kuliah')
@section('content')
    @php
        $bills = array_filter($data['invoices'], fn ($inv) => $inv['invoice_type'] === 'REGISTRATION' && $inv['status'] !== 'CANCELLED');
        $names = ['SPP' => 'SPP', 'BPP' => 'BPP', 'Layanan kemahasiswaan' => 'Layanan kemahasiswaan'];
    @endphp
    @forelse ($bills as $inv)
        @php
            $paid = $inv['status'] === 'PAID';
            $byName = array_column($inv['items'], 'amount', 'component_name');
        @endphp
        <section class="card">
            <div class="split">
                <h2>{{ Fmt::label($inv['semester_type']) }} {{ $inv['academic_year'] }}</h2>
                <span class="badge {{ Fmt::tone($inv['status']) }}">{{ Fmt::label($inv['status']) }}</span>
            </div>
            <p class="muted">{{ $inv['invoice_number'] }} · Jatuh tempo {{ Fmt::date($inv['due_date']) }}</p>
            <div class="table-wrap">
                <table>
                    <thead><tr><th>Komponen</th><th class="num">Total tagihan</th><th class="num">Terbayar</th><th class="num">Harus dibayar</th></tr></thead>
                    <tbody>
                        @foreach ($names as $key => $label)
                            @php $amount = $byName[$key] ?? 0; @endphp
                            <tr>
                                <td>{{ $label }}</td>
                                <td class="num">{{ Fmt::rupiah($amount) }}</td>
                                <td class="num">{{ Fmt::rupiah($paid ? $amount : 0) }}</td>
                                <td class="num">{{ $paid ? 0 : Fmt::rupiah($amount) }}</td>
                            </tr>
                        @endforeach
                    </tbody>
                    <tfoot>
                        <tr>
                            <td>Jumlah</td>
                            <td class="num">{{ Fmt::rupiah($inv['total_amount']) }}</td>
                            <td class="num">{{ Fmt::rupiah($inv['paid_amount']) }}</td>
                            <td class="num">{{ $paid ? 0 : Fmt::rupiah($inv['outstanding_amount']) }}</td>
                        </tr>
                    </tfoot>
                </table>
            </div>

            @if (! $paid)
                @if ($inv['virtual_account'])
                    <div class="va">
                        <span>Nomor Virtual Account {{ $inv['virtual_account']['bank'] }}</span>
                        <strong>{{ $inv['virtual_account']['va_number'] }}</strong>
                        <small>{{ Fmt::rupiah($inv['virtual_account']['amount']) }} · berlaku sampai {{ Fmt::dateTime($inv['virtual_account']['expired_at']) }}</small>
                    </div>
                    @if ($data['simulator'])
                        <form method="post" action="{{ route('student.va.simulate', $inv['virtual_account']['id']) }}" class="inline">
                            @csrf
                            <button class="btn">Simulasi bayar (demo)</button>
                        </form>
                    @endif
                @endif
                <h3>Bayar lewat bank</h3>
                <form method="post" action="{{ route('student.invoices.va', $inv['id']) }}" class="inline">
                    @csrf
                    @foreach ($data['banks'] as $bank)
                        <button class="btn {{ ($inv['virtual_account']['bank'] ?? null) === $bank ? 'btn-primary' : '' }}" name="bank" value="{{ $bank }}">{{ $bank }}</button>
                    @endforeach
                </form>
            @endif
        </section>
    @empty
        <div class="alert alert-warn">Belum ada tagihan. Lakukan registrasi ulang terlebih dahulu.</div>
    @endforelse
@endsection
