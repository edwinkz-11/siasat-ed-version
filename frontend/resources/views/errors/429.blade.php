@extends('layouts.base')
@section('title', 'Terlalu banyak permintaan')
@section('body_class', 'auth-page')
@section('body')
    <div class="auth-card">
        @include('partials.auth-brand')
        <h1>Terlalu banyak permintaan</h1>
        <div class="alert alert-bad">Tunggu sebentar lalu coba kembali.</div>
        <p class="muted">Kode 429</p>
        <a class="btn btn-primary" href="{{ url('/') }}">Kembali ke halaman utama</a>
    </div>
    @include('partials.auth-note')
@endsection
