# Catatan Perubahan

## 2 Desember 2026

### Ditambahkan
- Pengajuan poin KKM oleh mahasiswa, lengkap dengan unggah file bukti.
- Halaman admin **Pengajuan KKM** untuk menyetujui atau menolak, serta jumlah antrean di dasbor.
- Daftar KKM mahasiswa bimbingan pada halaman dosen wali.
- Link materi dan meet per pertemuan, berkas RPS, kritik dan saran, serta daftar peserta kelas.
- Skrip data kelas `backend/scripts/isi-kelas.js` (14 pertemuan per matakuliah, peserta fiktif).

### Diubah
- Tampilan Hasil Studi dan Transkrip Nilai (ringkasan, kolom Bobot, keterangan).
- Tampilan bagian atas halaman presensi dan rekap pembayaran.
- Berkas skema SQL di `docs/` dibuat ulang agar memuat tabel terbaru.

### Cara memperbarui
Jalankan `npm run db:migrate` di folder `backend`, lalu restart backend.
