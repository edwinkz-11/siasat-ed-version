@extends('layouts.app')
@use('App\Support\Fmt')
@section('title', 'Kelola Tagihan')
@section('content')
    <div class="toolbar">
        <a class="btn btn-primary" href="{{ route('admin.invoices.create') }}">Terbitkan tagihan</a>
        <form method="get" class="inline">
            <input name="q" aria-label="Kata kunci pencarian" value="{{ $q }}" placeholder="NIM, nama, nomor">
            <select name="status" aria-label="Saring status tagihan">
                <option value="">Semua status</option>
                @foreach (['UNPAID', 'PAID', 'CANCELLED'] as $s)<option value="{{ $s }}" @selected($status === $s)>{{ Fmt::label($s) }}</option>@endforeach
            </select>
            <button class="btn">Saring</button>
        </form>
    </div>
    <div class="table-wrap">
        <table>
            <thead><tr><th>Nomor</th><th>Mahasiswa</th><th>Jenis</th><th>Periode</th><th class="num">Total</th><th>Status</th><th>Jatuh tempo</th><th>Aksi</th></tr></thead>
            <tbody>
                @forelse ($invoices as $i)
                    <tr>
                        <td>{{ $i['invoice_number'] }}</td>
                        <td>{{ $i['nim'] }}<br>{{ $i['student_name'] }}</td>
                        <td>{{ Fmt::label($i['invoice_type']) }}</td>
                        <td>{{ Fmt::label($i['semester_type']) }} {{ $i['academic_year'] }}</td>
                        <td class="num">{{ Fmt::rupiah($i['total_amount']) }}</td>
                        <td><span class="badge {{ Fmt::tone($i['status']) }}">{{ Fmt::label($i['status']) }}</span></td>
                        <td>{{ Fmt::date($i['due_date']) }}</td>
                        <td><a class="btn btn-small" href="{{ route('admin.invoices.show', $i['id']) }}">Detail</a></td>
                    </tr>
                @empty
                    <tr><td colspan="8" class="empty">Tidak ada tagihan.</td></tr>
                @endforelse
            </tbody>
        </table>
    </div>
    @include('partials.pager')
@endsection
