@extends('layouts.app')
@use('App\Support\Fmt')
@section('title', 'Registrasi Ulang')
@section('content')
    @if (empty($data['period']))
        <div class="alert alert-warn">Belum ada periode akademik aktif.</div>
    @else
        <div class="card">
            <dl class="facts">
                <dt>Periode</dt><dd>{{ $data['period']['label'] }}</dd>
                <dt>Jadwal</dt><dd>{{ Fmt::dateTime($data['period']['reregistration_open_at']) }} sampai {{ Fmt::dateTime($data['period']['reregistration_close_at']) }}</dd>
                <dt>Semester ke</dt><dd>{{ $data['semester_number'] }}</dd>
                <dt>Beban SKS maksimum</dt><dd>{{ $data['max_credits'] }} sks</dd>
                <dt>Status</dt><dd><span class="badge {{ Fmt::tone($data['status']) }}">{{ Fmt::label($data['status']) }}</span> {{ $data['registered_at'] ? Fmt::dateTime($data['registered_at']) : '' }}</dd>
            </dl>
            @if ($data['can_register'])
                <form method="post" action="{{ route('student.reregistration.store') }}" onsubmit="return confirm('Konfirmasi registrasi ulang semester ini')">
                    @csrf
                    <button class="btn btn-primary">Konfirmasi Registrasi Ulang</button>
                </form>
            @else
                <div class="alert alert-warn">{{ $data['reason'] }}</div>
            @endif
        </div>
    @endif
@endsection
