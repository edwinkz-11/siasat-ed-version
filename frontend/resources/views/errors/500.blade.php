@extends('layouts.base')
@section('title', 'Terjadi kesalahan')
@section('body_class', 'auth-page')
@section('body')
    <div class="auth-card">
        @include('partials.auth-brand')
        <h1>Terjadi kesalahan</h1>
        <div class="alert alert-bad">Silakan coba lagi. Bila berulang, hubungi admin.</div>
        <p class="muted">Kode 500</p>
        <a class="btn btn-primary" href="{{ url('/') }}">Kembali ke halaman utama</a>
    </div>
    @include('partials.auth-note')
@endsection
