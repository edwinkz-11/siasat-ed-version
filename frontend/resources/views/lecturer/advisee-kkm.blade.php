<h2 class="kkm-heading">Keaktifan Mahasiswa (KKM)</h2>
<p class="muted">Total poin yang sudah disetujui: <strong>{{ $kkm['total_points'] }}</strong></p>
<div class="table-wrap">
    <table>
        <thead><tr><th>Jenis</th><th>Nama kegiatan</th><th>Posisi</th><th>Status</th><th>Bukti</th><th class="num">Poin</th></tr></thead>
        <tbody>
            @forelse ($kkm['submissions'] as $s)
                <tr>
                    <td>{{ $s['activity_type'] }}</td>
                    <td>{{ $s['activity_name'] }}</td>
                    <td>{{ $s['position'] }}</td>
                    <td>@include('student.kkm.status', ['status' => $s['status']])</td>
                    <td><a class="btn btn-small" href="{{ route('lecturer.advisee.kkm.file', ['id' => $id, 'submission' => $s['id'], 'inline' => 1]) }}" target="_blank" rel="noopener">Lihat bukti</a></td>
                    <td class="num">{{ $s['points'] ?? '-' }}</td>
                </tr>
            @empty
                <tr><td colspan="6" class="empty">Belum ada pengajuan KKM.</td></tr>
            @endforelse
        </tbody>
    </table>
</div>
