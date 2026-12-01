@if ($status === 'APPROVED')
    <span class="badge ok">Disetujui</span>
@elseif ($status === 'REJECTED')
    <span class="badge bad">Ditolak</span>
@else
    <span class="badge warn">Menunggu persetujuan</span>
@endif
