@extends('layouts.base')
@section('title', 'Akses ditolak')
@section('body_class', 'auth-page')
@section('body')
    <div class="auth-card">
        @include('partials.auth-brand')
        <h1>Akses ditolak</h1>
        <div class="alert alert-bad">Anda tidak punya izin membuka halaman ini.</div>
        <p class="muted">Kode 403</p>
        <a class="btn btn-primary" href="{{ url('/') }}">Kembali ke halaman utama</a>
    </div>
    @include('partials.auth-note')
@endsection
