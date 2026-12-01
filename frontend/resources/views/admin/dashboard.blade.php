@extends('layouts.app')
@section('title', 'Dasbor')
@section('content')
    <p class="muted">Periode aktif: <span class="badge ok">{{ $data['period'] }}</span></p>
    <div class="stats">
        @foreach ([
            ['students', 'Mahasiswa', 'users', '', 'admin.res.students'],
            ['lecturers', 'Dosen', 'cap', '', 'admin.res.lecturers'],
            ['courses', 'Mata kuliah', 'book', '', 'admin.res.courses'],
            ['classes', 'Kelas periode ini', 'calendar', 'ok', 'admin.classes'],
            ['unpaid_invoices', 'Tagihan belum lunas', 'wallet', 'warn', 'admin.invoices'],
            ['pending_enrollments', 'KRS menunggu', 'check', 'warn', null],
            ['pending_submissions', 'Pengajuan KKM menunggu', 'star', 'warn', 'admin.kkm'],
        ] as [$key, $label, $icon, $tone, $link])
            <a class="card stat" @if ($link) href="{{ route($link) }}" @endif>
                <span class="stat-icon {{ $tone }}"><svg class="icon" aria-hidden="true"><use href="{{ asset('images/icons.svg') }}#{{ $icon }}"></use></svg></span>
                <span><strong>{{ $data[$key] }}</strong><span>{{ $label }}</span></span>
            </a>
        @endforeach
    </div>
@endsection
