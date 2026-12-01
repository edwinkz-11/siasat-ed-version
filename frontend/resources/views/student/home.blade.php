@extends('layouts.app')
@section('title', 'Home')
@section('content')
    @php
        $adm = $home['administration'];
        $percent = $home['required_credits'] > 0 ? min(100, round($home['earned_credits'] / $home['required_credits'] * 100)) : 0;
    @endphp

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
        <input id="birth_place" name="birth_place" value="{{ old('birth_place', $adm['birth_place']) }}" maxlength="50" pattern="[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ .,'\-]*" title="Isi nama kota saja, tanpa angka atau tanggal">
        <label for="birth_date">Tanggal lahir</label>
        <input id="birth_date" type="date" name="birth_date" value="{{ old('birth_date', $adm['birth_date']) }}">
        <label for="family_card_number">Nomor Kartu Keluarga</label>
        <input id="family_card_number" name="family_card_number" inputmode="numeric" maxlength="16" pattern="\d{16}" title="16 digit angka" placeholder="{{ $adm['family_card_number_masked'] ?? '16 digit' }}">
        <label for="national_id_number">NIK</label>
        <input id="national_id_number" name="national_id_number" inputmode="numeric" maxlength="16" pattern="\d{16}" title="16 digit angka" placeholder="{{ $adm['national_id_number_masked'] ?? '16 digit' }}">
        <label for="phone_number">Nomor Handphone</label>
        <input id="phone_number" name="phone_number" value="{{ old('phone_number', $adm['phone_number']) }}" maxlength="20">
        <label for="contact_email">Email</label>
        <input id="contact_email" type="email" name="contact_email" value="{{ old('contact_email', $adm['contact_email']) }}" maxlength="100">
        <label for="bank_account_number">Nomor Rekening</label>
        <input id="bank_account_number" name="bank_account_number" inputmode="numeric" maxlength="20" pattern="\d{8,20}" title="8 sampai 20 digit angka" placeholder="{{ $adm['bank_account_number_masked'] ?? '' }}">
        <label for="bank_name">Bank</label>
        <select id="bank_name" name="bank_name">
            <option value="">Pilih bank</option>
            @foreach ($adm['bank_options'] as $bank)<option @selected(old('bank_name', $adm['bank_name']) === $bank)>{{ $bank }}</option>@endforeach
        </select>
        <label for="bank_account_holder">Atas Nama Rekening</label>
        <input id="bank_account_holder" name="bank_account_holder" value="{{ old('bank_account_holder', $adm['bank_account_holder']) }}" maxlength="100" pattern="[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ .,'\-]*" title="Hanya huruf">
        <label for="holder_relationship">Hubungan Pemilik Rekening</label>
        <select id="holder_relationship" name="holder_relationship">
            <option value="">Pilih hubungan</option>
            @foreach ($adm['holder_relation_options'] as $relation)<option @selected(old('holder_relationship', $adm['holder_relationship']) === $relation)>{{ $relation }}</option>@endforeach
        </select>
        <p class="muted hint">No KK, NIK, dan rekening disimpan terenkripsi. Kosongkan jika tidak ingin mengubahnya.</p>
        <div class="actions"><button class="btn btn-primary">Simpan</button></div>
    </form>
@endsection
