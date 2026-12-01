@extends('layouts.base')
@section('title', 'Halaman tidak ditemukan')
@section('body_class', 'auth-page')
@section('body')
    <div class="auth-card">
        @include('partials.auth-brand')
        <h1>Halaman tidak ditemukan</h1>
        <div class="alert alert-bad">Alamat yang dibuka tidak tersedia.</div>
        <p class="muted">Kode 404</p>
        <a class="btn btn-primary" href="{{ url('/') }}">Kembali ke halaman utama</a>
    </div>
    @include('partials.auth-note')
@endsection
