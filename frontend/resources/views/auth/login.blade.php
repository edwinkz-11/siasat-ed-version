@extends('layouts.base')
@section('body_class', 'auth-page')
@section('body')
    <div class="auth-card">
        @include('partials.auth-brand')
        <h1>Masuk ke akun</h1>
        <p class="muted">Mahasiswa dapat memakai NIM sebagai username.</p>
        @include('partials.flash')
        <form method="post" action="{{ route('login.store') }}" class="stack">
            @csrf
            <label>Username atau email
                <input name="identifier" value="{{ old('identifier') }}" required autofocus autocomplete="username">
            </label>
            <label>Kata sandi
                <input type="password" name="password" required autocomplete="current-password">
            </label>
            <button class="btn btn-primary">Masuk</button>
        </form>
        <p><a href="{{ route('password.forgot') }}">Lupa kata sandi</a></p>
    </div>
    @include('partials.auth-note')
@endsection
