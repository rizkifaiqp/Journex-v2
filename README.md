# Journex

Jurnal trading desktop (Windows dan macOS). Data tersimpan di komputer, bisa dipakai offline.

## Membuat installer lewat GitHub (tanpa memasang apa pun)
1. Buat repository baru di GitHub, lalu upload semua isi folder ini.
   Pastikan folder `.github/workflows` ikut ter-upload (folder ini tersembunyi di komputer).
2. Buka tab **Actions** > **Build installer Journex** > **Run workflow**.
3. Setelah selesai, unduh hasilnya di bagian **Artifacts**: `.exe` untuk Windows, `.dmg` untuk macOS.

## Membuat installer di komputer sendiri
Pasang Node.js 22 atau lebih baru, lalu:

    npm install
    npm start          # mencoba aplikasi
    npm run dist:win   # di Windows
    npm run dist:mac   # di Mac

Hasilnya ada di folder `dist`.

## Peringatan saat instalasi
Installer belum memakai sertifikat developer.
- Windows: pada layar SmartScreen klik **More info** > **Run anyway**.
- macOS: setelah dipindah ke Applications, buka **System Settings** > **Privacy & Security** > **Open Anyway**.

## Catatan
- Cek ukuran kontrak di Pengaturan agar sesuai broker, terutama untuk akun cent.
- Pair silang (mis. EURGBP, GBPJPY) perlu diisi nominalnya sendiri.
- PIN mengunci tampilan aplikasi, tidak mengenkripsi file data.
- Lakukan backup secara berkala lewat Pengaturan.
