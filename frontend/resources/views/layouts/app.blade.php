@extends('layouts.base')
@use('App\Support\Fmt')

@section('body_class', 'app-page')

@section('body')
    <a class="skip" href="#konten">Lewati ke konten</a>
    <header class="topbar">
        <button type="button" class="menu-toggle" aria-label="Buka menu" aria-expanded="false" aria-controls="menu-utama">
            <svg class="icon" aria-hidden="true"><use href="{{ asset('images/icons.svg') }}#menu"></use></svg>
        </button>
        <a class="brand" href="{{ route('root') }}">
            <img class="logo" src="{{ asset('images/logo-uksw.png') }}" alt="Logo UKSW" width="240" height="240">
            <span><b>SIASAT</b><small>Universitas Kristen Satya Wacana</small></span>
        </a>
        <div class="user">
            <span class="user-name">{{ session('account.name') }} <small>{{ Fmt::label(session('account.role')) }}</small></span>
            <form method="post" action="{{ route('logout') }}">
                @csrf
                <button class="btn btn-ghost"><svg class="icon" aria-hidden="true"><use href="{{ asset('images/icons.svg') }}#logout"></use></svg>Logout</button>
            </form>
        </div>
    </header>

    <div class="app">
        <nav class="sidebar" id="menu-utama" aria-label="Menu utama">
            @foreach (config('siasat.menus')[session('account.role')] as $routeName => $label)
                <a href="{{ route($routeName) }}" class="{{ request()->routeIs($routeName, $routeName.'.*') ? 'active' : '' }}">
                    <svg class="icon" aria-hidden="true"><use href="{{ asset('images/icons.svg') }}#{{ config('siasat.icons')[$routeName] ?? 'file' }}"></use></svg>
                    <span>{{ $label }}</span>
                </a>
            @endforeach
        </nav>
        <div class="scroll" tabindex="-1">
        <section class="hero">
            @if (session('account.role') === 'STUDENT')
                <strong>{{ $context['nim'] }} - {{ $context['name'] }}</strong> ({{ $context['faculty'] }} - {{ $context['study_program'] }})
                <div>Semester {{ $context['semester_number'] ?? '-' }} · {{ $context['period'] ?? 'Belum ada periode aktif' }}</div>
                <div>Beban SKS maksimal: <strong>{{ $context['max_credits'] ?? '-' }}</strong> sks</div>
            @elseif (session('account.role') === 'LECTURER')
                <strong>{{ $context['code'] }} - {{ $context['name'] }}</strong>
                <div>NIDN {{ $context['nidn'] }} · Periode aktif: {{ $context['period'] }}</div>
            @else
                <strong>Panel Administrasi Akademik</strong>
                <div>Kelola akun, data master, kelas, tagihan, dan keaktifan mahasiswa.</div>
            @endif
        </section>

        <main class="content" id="konten">
            <h1>@yield('title')</h1>
            @include('partials.flash')
            @yield('content')
        </main>

        <footer class="footer">
            <img class="logo logo-sm" src="{{ asset('images/logo-uksw.png') }}" alt="" width="240" height="240">
            <strong>Universitas Kristen Satya Wacana</strong>
            <span>SIASAT versi tugas kuliah. Bukan sistem resmi universitas.</span>
        </footer>
        </div>
    </div>
@endsection
