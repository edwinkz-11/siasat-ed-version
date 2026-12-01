@extends('layouts.app')
@use('App\Support\Fmt')
@section('title', $invoice ? 'Detail Tagihan' : 'Terbitkan Tagihan')
@section('content')
    @php
        $editable = ! $invoice || $invoice['status'] === 'UNPAID';
        $items = $invoice['items'] ?? [];
        $rows = max(count($items) + 2, 5);
    @endphp

    @if ($invoice)
        <div class="card split">
            <span>{{ $invoice['invoice_number'] }} · {{ $invoice['nim'] }} {{ $invoice['student_name'] }} · {{ Fmt::label($invoice['invoice_type']) }}</span>
            <span class="badge {{ Fmt::tone($invoice['status']) }}">{{ Fmt::label($invoice['status']) }}</span>
        </div>
    @endif

    <form method="post" action="{{ $invoice ? route('admin.invoices.update', $invoice['id']) : route('admin.invoices.store') }}" class="card stack">
        @csrf
        @if ($invoice)
            @method('PUT')
        @else
            <label>Mahasiswa
                <select name="student_id" required>
                    <option value="">Pilih</option>
                    @foreach ($options['students'] as $s)<option value="{{ $s['value'] }}" @selected(old('student_id') == $s['value'])>{{ $s['label'] }}</option>@endforeach
                </select>
            </label>
            <label>Periode
                <select name="academic_period_id" required>
                    @foreach ($options['periods'] as $p)<option value="{{ $p['value'] }}">{{ $p['label'] }}</option>@endforeach
                </select>
            </label>
            <label>Jenis tagihan
                <select name="invoice_type"><option value="REGISTRATION">Registrasi ulang</option><option value="TUITION">Pelunasan</option></select>
            </label>
        @endif
        <label>Jatuh tempo <input type="date" name="due_date" value="{{ old('due_date', $invoice['due_date'] ?? '') }}" @disabled(! $editable)></label>

        <table>
            <thead><tr><th>Komponen biaya</th><th>Nominal (Rp, angka tanpa titik)</th></tr></thead>
            <tbody>
                @for ($i = 0; $i < $rows; $i++)
                    <tr>
                        <td><input name="items[{{ $i }}][component_name]" maxlength="100" value="{{ old('items.'.$i.'.component_name', $items[$i]['component_name'] ?? '') }}" @disabled(! $editable)></td>
                        <td><input type="number" min="0" step="1" name="items[{{ $i }}][amount]" value="{{ old('items.'.$i.'.amount', $items[$i]['amount'] ?? '') }}" @disabled(! $editable)></td>
                    </tr>
                @endfor
            </tbody>
        </table>
        @if ($invoice)<p>Total saat ini: <strong>{{ Fmt::rupiah($invoice['total_amount']) }}</strong></p>@endif
        @if ($editable)<button class="btn btn-primary">{{ $invoice ? 'Simpan perubahan' : 'Terbitkan' }}</button>@endif
    </form>

    @if ($invoice && $invoice['status'] === 'UNPAID')
        <form method="post" action="{{ route('admin.invoices.cancel', $invoice['id']) }}" onsubmit="return confirm('Batalkan tagihan ini')">
            @csrf
            <button class="btn btn-danger">Batalkan tagihan</button>
        </form>
    @endif

    @if ($invoice && count($invoice['payments']))
        <h2>Pembayaran</h2>
        <div class="card">
            @foreach ($invoice['payments'] as $p)
                <div class="split"><span>{{ Fmt::dateTime($p['paid_at']) }} · VA {{ $p['va_number'] }} · {{ $p['bank_reference'] }}</span><strong>{{ Fmt::rupiah($p['amount']) }}</strong></div>
            @endforeach
        </div>
    @endif
    <p><a href="{{ route('admin.invoices') }}">Kembali ke daftar tagihan</a></p>
@endsection
