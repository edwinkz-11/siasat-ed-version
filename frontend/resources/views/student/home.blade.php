@extends('layouts.app')
@section('title', 'Home')
@section('content')
    @php
        $adm = $home['administration'];
        $percent = $home['required_credits'] > 0 ? min(100, round($home['earned_credits'] / $home['required_credits'] * 100)) : 0;
    @endphp

    <div class="stats">
        @foreach ([
            ['chart', '', number_format($home['gpa'], 2), 'IPK'],
            ['check', 'ok', $home['earned_credits'].' sks', 'Sudah ditempuh'],
            ['edit', 'warn', ($context['max_credits'] ?? '-').' sks', 'Beban maksimal semester ini'],
        ] as [$icon, $tone, $value, $label])
            <div class="card stat">
                <span class="stat-icon {{ $tone }}"><svg class="icon" aria-hidden="true"><use href="{{ asset('images/icons.svg') }}#{{ $icon }}"></use></svg></span>
                <span><strong>{{ $value }}</strong><span>{{ $label }}</span></span>
            </div>
        @endforeach
    </div>

    <div class="card">
        <div class="split">
            <span>Masa studi: <strong>{{ $home['earned_credits'] }}</strong> dari {{ $home['required_credits'] }} sks</span>
            <span>Dosen wali: <strong>{{ $home['advisor'] }}</strong></span>
        </div>
        <div class="progress" role="progressbar" aria-valuenow="{{ $percent }}" aria-valuemin="0" aria-valuemax="100"><span style="width: {{ $percent }}%"></span></div>
    </div>

    <h2>Data administrasi</h2>
    <form method="post" action="{{ route('student.home.save') }}" class="form-grid card">
        @csrf
        <label for="birth_place">Tempat lahir</label>
        <input id="birth_place" name="birth_place" value="{{ old('birth_place', $adm['birth_place']) }}" maxlength="50">
        <label for="birth_date">Tanggal lahir</label>
        <input id="birth_date" type="date" name="birth_date" value="{{ old('birth_date', $adm['birth_date']) }}">
        <label for="family_card_number">Nomor Kartu Keluarga</label>
        <input id="family_card_number" name="family_card_number" inputmode="numeric" maxlength="16" placeholder="{{ $adm['family_card_number_masked'] ?? '16 digit' }}">
        <label for="national_id_number">NIK</label>
        <input id="national_id_number" name="national_id_number" inputmode="numeric" maxlength="16" placeholder="{{ $adm['national_id_number_masked'] ?? '16 digit' }}">
        <label for="phone_number">Nomor Handphone</label>
        <input id="phone_number" name="phone_number" value="{{ old('phone_number', $adm['phone_number']) }}" maxlength="20">
        <label for="contact_email">Email</label>
        <input id="contact_email" type="email" name="contact_email" value="{{ old('contact_email', $adm['contact_email']) }}" maxlength="100">
        <label for="bank_account_number">Nomor Rekening</label>
        <input id="bank_account_number" name="bank_account_number" inputmode="numeric" maxlength="30" placeholder="{{ $adm['bank_account_number_masked'] ?? '' }}">
        <label for="bank_name">Bank</label>
        <input id="bank_name" name="bank_name" value="{{ old('bank_name', $adm['bank_name']) }}" maxlength="50">
        <label for="bank_account_holder">Atas Nama Rekening</label>
        <input id="bank_account_holder" name="bank_account_holder" value="{{ old('bank_account_holder', $adm['bank_account_holder']) }}" maxlength="100">
        <label for="holder_relationship">Hubungan Pemilik Rekening</label>
        <input id="holder_relationship" name="holder_relationship" value="{{ old('holder_relationship', $adm['holder_relationship']) }}" maxlength="50">
        <p class="muted hint">No KK, NIK, dan rekening disimpan terenkripsi. Kosongkan jika tidak ingin mengubahnya.</p>
        <div class="actions"><button class="btn btn-primary">Simpan</button></div>
    </form>
@endsection
