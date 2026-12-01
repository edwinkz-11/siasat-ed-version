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

### Diubah (riwayat studi contoh)
- `node scripts/isi-kelas.js <NIM>` bisa dipakai jika NIM mahasiswa contoh sudah diubah lewat admin.
- Data contoh Bella kini berada di semester 5 dengan 75 sks dari 4 semester sebelumnya. Matakuliah baru bernilai 2 atau 3 sks, nilainya tampil di Transkrip Nilai beserta IPK dan total sks.
- Hasil Studi menampilkan semester lalu, yaitu periode tepat sebelum periode aktif. Saat admin mengaktifkan semester baru, halaman ini otomatis kosong sampai nilai semester itu masuk. Semester lama tetap bisa dibuka lewat pilihan periode.

### Diubah (tagihan dan data administrasi)
- Halaman Tagihan mahasiswa menjadi satu tabel: SPP, BPP, dan Layanan kemahasiswaan dengan kolom Total tagihan, Terbayar, dan Harus dibayar.
- Tagihan belum lunas menampilkan lima bank (BRI, BCA, BNI, Mandiri, Bank Jateng). Tagihan lunas hanya menampilkan tabel.
- Biaya BPP dipisah dari SPP (kolom baru `bpp_fee`), dan nomor VA mencatat banknya. Migrasi `20261202000500` memecah tagihan lama.
- Halaman Home tidak lagi menampilkan kartu IPK, SKS ditempuh, dan beban SKS.
- Data administrasi: tempat lahir dan atas nama rekening hanya huruf, bank dan hubungan pemilik rekening berupa pilihan, nomor rekening 8 sampai 20 digit.

### Diperbaiki (pengujian angka)
- Nominal rupiah wajib angka bulat. Isian seperti `1.000` atau `1000.5` ditolak.
- Isian angka bulat menolak `true`, heksadesimal, dan notasi `1e3`.
- Biaya per SKS dibatasi Rp 10.000.000 dan biaya registrasi Rp 100.000.000.
- Satu tagihan paling banyak 50 komponen. Tarif Rp 0 tidak lagi membuat tagihan pelunasan.
- Nilai di luar 0 sampai 100 ditolak sebelum dibulatkan.
- Format rupiah pada PDF tagihan disamakan dengan PDF rekap.
- Data contoh Bella kini punya tagihan registrasi ulang lunas, sehingga KRS bisa diisi.

### Cara memperbarui
Jalankan `npm run db:migrate` di folder `backend`, lalu restart backend.
