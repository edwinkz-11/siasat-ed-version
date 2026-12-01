@extends('layouts.app')
@section('title', 'Pengajuan Poin Keaktifan Mahasiswa')
@section('content')
    @include('student.kkm.tabs')
    <p><a class="btn btn-primary" href="{{ route('student.activities.create') }}">Pengajuan Baru</a></p>
    <div class="table-wrap">
        <table class="kkm-table">
            <thead>
                <tr><th>No</th><th>Jenis Keaktifan</th><th>Nama Kegiatan</th><th>Waktu Pelaksanaan</th><th>Kategori</th><th>File Bukti</th><th>Status</th></tr>
            </thead>
            <tbody>
                @forelse ($data['rows'] as $i => $r)
                    <tr>
                        <td>{{ $i + 1 }}</td>
                        <td class="kkm-type">
                            <small>Jenis Kegiatan</small>{{ $r['activity_type'] }}
                            <small>Kegiatan</small>{{ $r['activity_group'] }}
                            <small>Posisi</small>{{ $r['position'] }}
                        </td>
                        <td>{{ $r['activity_name'] }}</td>
                        <td>{{ $r['activity_time'] }}</td>
                        <td>{{ $r['level'] }}</td>
                        <td class="proof-links"><a href="{{ route('student.activities.proof', ['id' => $r['id'], 'inline' => 1]) }}" target="_blank" rel="noopener">Lihat</a><a href="{{ route('student.activities.proof', $r['id']) }}">Unduh</a></td>
                        <td>
                            @if ($r['status'] === 'APPROVED')
                                <span class="badge ok">Disetujui</span><br><small>{{ $r['points'] }} poin</small>
                            @elseif ($r['status'] === 'REJECTED')
                                <span class="badge bad">Ditolak</span><br><small>{{ $r['review_note'] }}</small>
                            @else
                                <span class="badge warn">Menunggu persetujuan</span>
                            @endif
                        </td>
                    </tr>
                @empty
                    <tr><td colspan="7" class="empty">Belum ada pengajuan.</td></tr>
                @endforelse
            </tbody>
        </table>
    </div>
@endsection
