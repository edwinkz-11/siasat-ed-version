@extends('layouts.app')
@section('title', 'Panduan')
@section('content')
    <div class="card">
        <h2>Urutan awal semester</h2>
        <ol class="steps">
            <li><strong>Registrasi Ulang</strong>. Konfirmasi pada jadwalnya, lalu tagihan registrasi terbentuk.</li>
            <li><strong>Tagihan</strong>. Minta nomor virtual account dan bayar penuh sebelum masa berlaku habis.</li>
            <li><strong>Registrasi Matakuliah</strong>. Pilih kelas. Sistem memeriksa kuota, SKS, jadwal, dan duplikasi.</li>
            <li><strong>Persetujuan dosen wali</strong>. Status berubah dari Diajukan menjadi Disetujui atau Ditolak.</li>
            <li><strong>Kartu Studi</strong>. Unduh Kartu Studi Tetap setelah disetujui.</li>
        </ol>
    </div>
    <div class="card">
        <h2>Menu lainnya</h2>
        <ul class="steps">
            <li><strong>Home</strong>: masa studi dan data administrasi.</li>
            <li><strong>Jadwal Kuliah</strong>: jadwal, kehadiran, materi, dan tombol presensi.</li>
            <li><strong>Hasil Studi</strong>: KHS dan IPS per semester.</li>
            <li><strong>Transkrip Nilai</strong>: seluruh nilai terbaik dan IPK.</li>
            <li><strong>Keaktifan Mahasiswa</strong>: riwayat kegiatan dan total poin.</li>
            <li><strong>Ganti Kata Sandi</strong>: setelah diganti, Anda perlu login ulang.</li>
        </ul>
    </div>
@endsection
