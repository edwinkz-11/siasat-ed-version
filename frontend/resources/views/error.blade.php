@extends('layouts.base')
@section('title', 'Tidak dapat dibuka')
@section('body_class', 'auth-page')
@section('body')
    <div class="auth-card">
        @include('partials.auth-brand')
        <h1>Halaman tidak dapat dibuka</h1>
        <div class="alert alert-bad">{{ $message }}</div>
        <p class="muted">Kode {{ $status }}</p>
        <a class="btn btn-primary" href="{{ route('root') }}">Kembali ke halaman utama</a>
    </div>
    @include('partials.auth-note')
@endsection
