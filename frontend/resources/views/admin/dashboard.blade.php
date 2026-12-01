@extends('layouts.app')
@use('App\Support\Fmt')
@section('title', 'Dasbor')
@section('content')
    @php
        $hour = (int) date('G');
        $greeting = $hour < 11 ? 'Selamat pagi' : ($hour < 15 ? 'Selamat siang' : ($hour < 18 ? 'Selamat sore' : 'Selamat malam'));
        $inv = $data['invoice_summary'];
        $invTotal = max($inv['paid'] + $inv['unpaid'], 1);
        $paidPercent = (int) round($inv['paid'] / $invTotal * 100);
        $kkm = $data['kkm_summary'];
        $kkmTotal = max($kkm['pending'] + $kkm['approved'] + $kkm['rejected'], 1);
        $todo = [
            ['KRS menunggu persetujuan dosen wali', $data['pending_enrollments'], null],
            ['Pengajuan KKM menunggu verifikasi', $data['pending_submissions'], 'admin.kkm'],
            ['Tagihan belum lunas', $data['unpaid_invoices'], 'admin.invoices'],
        ];
    @endphp

    <section class="dash-hero">
        <div>
            <h2>{{ $greeting }}, {{ session('account.name') ?? 'Admin' }}</h2>
            <p>Hari ini {{ Fmt::date(date('Y-m-d')) }}. Periode aktif <strong>{{ $data['period'] }}</strong>.</p>
        </div>
        <div class="dash-hero-count" aria-label="Ringkasan pekerjaan">
            <strong>{{ $data['pending_enrollments'] + $data['pending_submissions'] + $data['unpaid_invoices'] }}</strong>
            <span>hal perlu perhatian</span>
        </div>
    </section>

    <div class="stats stats-live">
        @foreach ([
            ['students', 'Mahasiswa', 'users', 'blue', 'admin.res.students'],
            ['lecturers', 'Dosen', 'cap', 'violet', 'admin.res.lecturers'],
            ['courses', 'Mata kuliah', 'book', 'teal', 'admin.res.courses'],
            ['classes', 'Kelas periode ini', 'calendar', 'green', 'admin.classes'],
            ['unpaid_invoices', 'Tagihan belum lunas', 'wallet', 'amber', 'admin.invoices'],
            ['pending_enrollments', 'KRS menunggu', 'check', 'rose', null],
            ['pending_submissions', 'Pengajuan KKM menunggu', 'star', 'orange', 'admin.kkm'],
        ] as $i => [$key, $label, $icon, $color, $link])
            <a class="card stat stat-{{ $color }}" style="--delay: {{ $i * 60 }}ms" @if ($link) href="{{ route($link) }}" @endif>
                <span class="stat-icon"><svg class="icon" aria-hidden="true"><use href="{{ asset('images/icons.svg') }}#{{ $icon }}"></use></svg></span>
                <span><strong>{{ $data[$key] }}</strong><span>{{ $label }}</span></span>
            </a>
        @endforeach
    </div>

    <div class="dash-grid">
        <section class="card dash-panel">
            <h2>Perlu tindakan</h2>
            <ul class="todo">
                @foreach ($todo as [$text, $count, $link])
                    <li class="{{ $count ? 'todo-open' : 'todo-done' }}">
                        <span class="todo-dot" aria-hidden="true"></span>
                        <span>{{ $text }}</span>
                        @if ($link && $count)<a class="btn btn-small" href="{{ route($link) }}">Buka</a>@endif
                        <strong class="badge {{ $count ? 'warn' : 'ok' }}">{{ $count ?: 'Selesai' }}</strong>
                    </li>
                @endforeach
            </ul>
        </section>

        <section class="card dash-panel">
            <h2>Tagihan periode ini</h2>
            <div class="meter" role="img" aria-label="{{ $paidPercent }} persen tagihan lunas"><span style="width: {{ $paidPercent }}%"></span></div>
            <div class="meter-legend">
                <span><i class="dot dot-ok"></i> Lunas <strong>{{ $inv['paid'] }}</strong> · {{ Fmt::rupiah($inv['paid_amount']) }}</span>
                <span><i class="dot dot-warn"></i> Belum lunas <strong>{{ $inv['unpaid'] }}</strong> · {{ Fmt::rupiah($inv['unpaid_amount']) }}</span>
            </div>
            <h3>Pengajuan KKM</h3>
            <div class="meter meter-split" role="img" aria-label="Status pengajuan KKM">
                <span class="m-ok" style="width: {{ round($kkm['approved'] / $kkmTotal * 100) }}%"></span>
                <span class="m-warn" style="width: {{ round($kkm['pending'] / $kkmTotal * 100) }}%"></span>
                <span class="m-bad" style="width: {{ round($kkm['rejected'] / $kkmTotal * 100) }}%"></span>
            </div>
            <div class="meter-legend">
                <span><i class="dot dot-ok"></i> Disetujui <strong>{{ $kkm['approved'] }}</strong></span>
                <span><i class="dot dot-warn"></i> Menunggu <strong>{{ $kkm['pending'] }}</strong></span>
                <span><i class="dot dot-bad"></i> Ditolak <strong>{{ $kkm['rejected'] }}</strong></span>
            </div>
        </section>

        <section class="card dash-panel">
            <h2>Pintasan</h2>
            <div class="shortcuts">
                @foreach ([
                    ['Kelola Akun', 'user', 'admin.res.accounts'], ['Mahasiswa', 'users', 'admin.res.students'],
                    ['Kelas dan Jadwal', 'calendar', 'admin.classes'], ['Terbitkan Tagihan', 'wallet', 'admin.invoices.create'],
                    ['Periode Akademik', 'refresh', 'admin.res.periods'], ['Pengajuan KKM', 'star', 'admin.kkm'],
                ] as [$text, $icon, $route])
                    <a class="shortcut" href="{{ route($route) }}">
                        <svg class="icon" aria-hidden="true"><use href="{{ asset('images/icons.svg') }}#{{ $icon }}"></use></svg>{{ $text }}
                    </a>
                @endforeach
            </div>
        </section>

        <section class="card dash-panel">
            <h2>Aktivitas terbaru</h2>
            <ul class="feed">
                @forelse ($data['recent_payments'] as $p)
                    <li><span class="feed-icon feed-pay" aria-hidden="true">Rp</span><span><strong>{{ $p['name'] }}</strong> membayar {{ Fmt::rupiah($p['amount']) }}{{ $p['bank'] ? ' lewat '.$p['bank'] : '' }}<small>{{ Fmt::dateTime($p['paid_at']) }}</small></span></li>
                @empty
                @endforelse
                @forelse ($data['recent_submissions'] as $s)
                    <li><span class="feed-icon feed-kkm" aria-hidden="true"><svg class="icon"><use href="{{ asset('images/icons.svg') }}#star"></use></svg></span><span><strong>{{ $s['name'] }}</strong> mengajukan KKM "{{ $s['activity_name'] }}"<small>{{ Fmt::label($s['status']) }} · {{ Fmt::dateTime($s['created_at']) }}</small></span></li>
                @empty
                @endforelse
                @if (! count($data['recent_payments']) && ! count($data['recent_submissions']))
                    <li class="muted">Belum ada aktivitas.</li>
                @endif
            </ul>
        </section>
    </div>
@endsection
