# EduManage MPI Security Specification

## 1. Data Invariants
- `users/{userId}`: Pengguna tidak dapat menetapkan atau menaikkan perannya sendiri menjadi `admin` atau `guru` saat registrasi; registrasi mandiri dibatasi ke `role == 'siswa'`, kecuali email terverifikasi admin utama (`delaafadillafauziah@gmail.com`). Hanya `admin` yang dapat mengubah `role` pengguna lain.
- `siswa/{siswaId}`, `guru/{guruId}`, `keuangan/{transaksiId}`: Data PII (`teleponWali`, `alamat`, `telepon`, `email`) dan data keuangan hanya dapat dibaca oleh staf berwenang (`admin` atau `guru` untuk akademik/direktori, khusus `admin` untuk `keuangan`). `siswa` tidak dapat membaca daftar PII siswa lain maupun transaksi keuangan sekolah.
- `kelas/{kelasId}`, `mataPelajaran/{mapelId}`, `jadwal/{jadwalId}`, `sarpras/{sarprasId}`, `laporan/{laporanId}`: Dapat dibaca oleh anggota sekolah terverifikasi (`admin`, `guru`, `siswa`) dengan evaluasi field `resource.data`. Operasi tulis untuk `kelas`, `mataPelajaran`, `jadwal`, dan `sarpras` khusus `admin`; `guru` dapat mengelola `laporan` buatannya serta memperbarui `hafalanJuz`/`status` siswa pada kelas yang diampu. Seluruh koleksi data mendukung penanda opsional bertipe boolean `isDemo` untuk membedakan data contoh demonstrasi dari data produksi.
- `kegiatanHarian/{kegiatanId}` & `evaluasiHarian/{evaluasiId}`: Terisolasi per pemilik (`ownerUid == request.auth.uid` atau `isAdmin()`), `createdBy` dan `ownerUid` wajib sama dengan `request.auth.uid` saat `create` dan bersifat immutable saat `update`.
- Seluruh field bertipe string memiliki batas panjang maksimum (`.size()`), seluruh ID dokumen divalidasi dengan `isValidId()`, dan `createdAt`/`updatedAt` wajib sama dengan `request.time`.

## 2. Dirty Dozen Payloads (Must Return PERMISSION_DENIED)
1. Self-escalation: User baru menulis `/users/{uid}` dengan `role: "admin"` saat bukan admin terverifikasi.
2. Role tamper: User `siswa` mencoba `update` `/users/{uid}` mengubah `role` menjadi `"guru"`.
3. Shadow field injection: Menulis field tak terdaftar (`isSuperAdmin: true`) pada dokumen `/siswa/{id}`.
4. Unverified email spoofing: Mengirim request dengan email admin namun `email_verified: false`.
5. Oversized ID poisoning: Membuat dokumen dengan ID sepanjang 500 karakter atau karakter ilegal (`/siswa/bad$id`).
6. Oversized string payload: Menulis `nama` sepanjang 5.000 karakter di `/guru/{id}`.
7. Timestamp forgery: Menulis `createdAt` dengan string atau timestamp masa lalu bukan `request.time`.
8. Unauthorized finance read: User `siswa` atau `guru` mencoba membaca `/keuangan/{id}`.
9. Unauthorized finance write: User `guru` mencoba membuat `/keuangan/{id}`.
10. Unauthorized student delete: User `guru` atau `siswa` mencoba menghapus `/siswa/{id}`.
11. Unauthorized class creation: User `siswa` mencoba membuat `/kelas/{id}`.
12. Wrong `createdBy` / `ownerUid` spoofing: User membuat dokumen `/laporan/{id}` atau `/kegiatanHarian/{id}` dengan `createdBy`/`ownerUid` milik UID pengguna lain.
