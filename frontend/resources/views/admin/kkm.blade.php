@extends('layouts.app')
@section('title', 'Pengajuan Poin KKM')
@section('content')
    <form method="get" class="toolbar">
        <label>Status
            <select name="status" onchange="this.form.submit()">
                @foreach (['SUBMITTED' => 'Menunggu persetujuan', 'APPROVED' => 'Disetujui', 'REJECTED' => 'Ditolak', 'ALL' => 'Semua'] as $value => $label)
                    <option value="{{ $value }}" @selected($status === $value)>{{ $label }}</option>
                @endforeach
            </select>
        </label>
        <noscript><button class="btn">Tampilkan</button></noscript>
    </form>

    @forelse ($data['rows'] as $r)
        <div class="card kkm-review">
            <div class="kkm-review-head">
                <strong>{{ $r['nim'] }} - {{ $r['student_name'] }}</strong>
                @include('student.kkm.status', ['status' => $r['status']])
            </div>
            <dl>
                <dt>Nama kegiatan</dt><dd>{{ $r['activity_name'] }}</dd>
                <dt>Jenis kegiatan</dt><dd>{{ $r['activity_type'] }}</dd>
                <dt>Kegiatan</dt><dd>{{ $r['activity_group'] }}</dd>
                <dt>Posisi</dt><dd>{{ $r['position'] }}</dd>
                <dt>Waktu dan kategori</dt><dd>{{ $r['activity_time'] }}, {{ $r['level'] }}</dd>
                <dt>Bukti</dt><dd class="proof-links"><a class="btn btn-small" href="{{ route('admin.kkm.file', ['id' => $r['id'], 'inline' => 1]) }}" target="_blank" rel="noopener">Lihat bukti</a><a href="{{ route('admin.kkm.file', $r['id']) }}">Unduh file bukti</a></dd>
                @if ($r['status'] === 'APPROVED')<dt>Poin</dt><dd>{{ $r['points'] }}</dd>@endif
                @if ($r['status'] === 'REJECTED')<dt>Alasan</dt><dd>{{ $r['review_note'] }}</dd>@endif
            </dl>
            @if ($r['status'] === 'SUBMITTED')
                <form method="post" action="{{ route('admin.kkm.review', $r['id']) }}" class="toolbar">
                    @csrf
                    <input type="hidden" name="decision" value="APPROVED">
                    <label>Tanggal kegiatan <input type="date" name="activity_date" required></label>
                    <label>Poin <input type="number" name="points" min="1" max="1000" required></label>
                    <button class="btn btn-primary">Setujui</button>
                </form>
                <form method="post" action="{{ route('admin.kkm.review', $r['id']) }}" class="toolbar">
                    @csrf
                    <input type="hidden" name="decision" value="REJECTED">
                    <label class="grow">Alasan penolakan <input name="note" maxlength="255" required></label>
                    <button class="btn btn-danger">Tolak</button>
                </form>
            @endif
        </div>
    @empty
        <div class="card empty">Tidak ada pengajuan.</div>
    @endforelse
@endsection
