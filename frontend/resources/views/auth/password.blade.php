@extends('layouts.app')
@section('title', 'Ganti Password')
@section('content')
    <form method="post" action="{{ route('password.change') }}" class="form-grid card">
        @csrf
        <label for="current_password">Password lama</label>
        <input id="current_password" type="password" name="current_password" required autocomplete="current-password">
        <label for="password">Password baru</label>
        <input id="password" type="password" name="password" required minlength="8" autocomplete="new-password">
        <label for="password_confirmation">Konfirmasi</label>
        <input id="password_confirmation" type="password" name="password_confirmation" required minlength="8" autocomplete="new-password">
        <div class="actions"><button class="btn btn-primary">Simpan</button></div>
    </form>
@endsection
