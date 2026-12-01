@extends('layouts.base')
@section('title', 'Kata sandi baru')
@section('body_class', 'auth-page')
@section('body')
    <div class="auth-card">
        @include('partials.auth-brand')
        <h1>Buat kata sandi baru</h1>
        @include('partials.flash')
        <form method="post" action="{{ route('password.update') }}" class="stack">
            @csrf
            <input type="hidden" name="token" value="{{ old('token', $token) }}">
            <label>Email
                <input type="email" name="email" value="{{ old('email', $email) }}" required>
            </label>
            <label>Kata sandi baru (min. 8 karakter)
                <input type="password" name="password" required minlength="8" autocomplete="new-password">
            </label>
            <label>Konfirmasi kata sandi
                <input type="password" name="password_confirmation" required minlength="8" autocomplete="new-password">
            </label>
            <button class="btn btn-primary">Simpan</button>
        </form>
    </div>
    @include('partials.auth-note')
@endsection
