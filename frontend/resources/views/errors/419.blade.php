@extends('layouts.base')
@section('title', 'Sesi formulir kedaluwarsa')
@section('body_class', 'auth-page')
@section('body')
    <div class="auth-card">
        @include('partials.auth-brand')
        <h1>Sesi formulir kedaluwarsa</h1>
        <div class="alert alert-bad">Muat ulang halaman sebelumnya lalu kirim lagi.</div>
        <p class="muted">Kode 419</p>
        <a class="btn btn-primary" href="{{ url('/') }}">Kembali ke halaman utama</a>
    </div>
    @include('partials.auth-note')
@endsection
