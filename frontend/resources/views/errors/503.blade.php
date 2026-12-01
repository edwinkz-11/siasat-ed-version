@extends('layouts.base')
@section('title', 'Sedang perawatan')
@section('body_class', 'auth-page')
@section('body')
    <div class="auth-card">
        @include('partials.auth-brand')
        <h1>Sedang perawatan</h1>
        <div class="alert alert-bad">Sistem akan segera kembali.</div>
        <p class="muted">Kode 503</p>
        <a class="btn btn-primary" href="{{ url('/') }}">Kembali ke halaman utama</a>
    </div>
    @include('partials.auth-note')
@endsection
