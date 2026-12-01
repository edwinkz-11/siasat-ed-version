@extends('layouts.app')
@use('App\Support\Fmt')
@section('title', 'Data Administrasi')
@section('content')
    @php $a = $data['administration']; @endphp
    <div class="card">
        <strong>{{ $data['student']['nim'] }} - {{ $data['student']['name'] }}</strong>
        <dl class="facts">
            <dt>Tempat, tanggal lahir</dt><dd>{{ $a['birth_place'] ?? '-' }}, {{ Fmt::date($a['birth_date'] ?? null) }}</dd>
            <dt>Nomor KK</dt><dd>{{ $a['family_card_number'] ?? '-' }}</dd>
            <dt>NIK</dt><dd>{{ $a['national_id_number'] ?? '-' }}</dd>
            <dt>Nomor HP</dt><dd>{{ $a['phone_number'] ?? '-' }}</dd>
            <dt>Email kontak</dt><dd>{{ $a['contact_email'] ?? '-' }}</dd>
            <dt>Rekening</dt><dd>{{ $a['bank_account_number'] ?? '-' }} {{ $a['bank_name'] ?? '' }}</dd>
            <dt>Atas nama</dt><dd>{{ $a['bank_account_holder'] ?? '-' }} ({{ $a['holder_relationship'] ?? '-' }})</dd>
        </dl>
        <p class="muted">Kolom sensitif selalu disamarkan.</p>
    </div>
    <a class="btn" href="{{ route('admin.res.students') }}">Kembali</a>
@endsection
