@extends('layouts.base')
@section('title', 'Lupa kata sandi')
@section('body_class', 'auth-page')
@section('body')
    <div class="auth-card">
        @include('partials.auth-brand')
        <h1>Atur ulang kata sandi</h1>
        <p class="muted">Masukkan email akun. Tautan berlaku 1 jam dan hanya sekali pakai.</p>
        @include('partials.flash')
        <form method="post" action="{{ route('password.email') }}" class="stack">
            @csrf
            <label>Email
                <input type="email" name="email" value="{{ old('email') }}" required>
            </label>
            <button class="btn btn-primary">Kirim tautan</button>
        </form>
        <p><a href="{{ route('login') }}">Kembali ke halaman masuk</a></p>
    </div>
    @include('partials.auth-note')
@endsection
