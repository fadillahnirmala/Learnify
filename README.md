# LEARNIFY — Website E-Learning SMP

## 1. Deskripsi Project

Learnify merupakan website pembelajaran online untuk siswa Sekolah Menengah Pertama (SMP). Website ini dibuat untuk membantu siswa mengakses materi pembelajaran, mengerjakan latihan soal, dan melihat hasil belajar secara online.

Project ini dikembangkan secara kolaboratif oleh dua orang anggota menggunakan HTML, CSS, JavaScript, Firebase, dan GitHub.

## 2. Teknologi yang Digunakan

- HTML: Membuat struktur halaman website.
- CSS: Mengatur desain dan tampilan website.
- JavaScript: Mengatur fungsi dan interaksi website.
- Firebase: Mengelola database dan autentikasi pengguna.
- GitHub: Menyimpan kode dan mengatur kolaborasi anggota.

## 3. Identitas Anggota Kelompok

| No. | Nama | NPM | Tanggung Jawab |
|---|---|---|---|
| 1 | Nirmala Nurfadillah | 25312115 | Frontend Developer |
| 2 | Dinda Kanti Rahayu | 25312107 | Backend dan Database Developer |

## 4. Pembagian Tugas Anggota

### Nirmala Nurfadillah — Frontend Developer

Tanggung jawab:
- Membuat dan mengembangkan tampilan halaman utama.
- Mendesain halaman login dan registrasi.
- Membuat tampilan dashboard siswa dan guru.
- Mengatur desain navigasi, tombol, kartu materi, dan formulir.
- Mengatur warna, ukuran teks, dan tata letak website.
- Membuat tampilan website responsif untuk komputer dan HP.
- Memperbaiki masalah pada tampilan website.

File yang menjadi fokus:
- `index.html`
- `style.css`

### Dinda Kanti Rahayu — Backend dan Database Developer

Tanggung jawab:
- Menghubungkan website dengan Firebase.
- Membuat dan mengatur database.
- Mengembangkan sistem login dan registrasi.
- Mengelola data siswa dan guru.
- Membuat fungsi pengelolaan materi pembelajaran.
- Mengembangkan fitur latihan soal dan penilaian otomatis.
- Mengatur penyimpanan hasil kuis.
- Mengatur keamanan database menggunakan Firestore Security Rules.
- Memperbaiki kesalahan fungsi dan koneksi database.

File yang menjadi fokus:
- `app.js`
- `firestore.rules`

## 5. Pembagian Pekerjaan Berdasarkan Fitur

| Fitur | Penanggung Jawab |
|---|---|
| Halaman utama | Nirmala Nurfadillah |
| Desain navigasi | Nirmala Nurfadillah |
| Desain login dan registrasi | Nirmala Nurfadillah |
| Dashboard siswa dan guru | Nirmala Nurfadillah |
| Desain halaman materi | Nirmala Nurfadillah |
| Desain halaman kuis | Nirmala Nurfadillah |
| Koneksi Firebase | Dinda Kanti Rahayu |
| Login dan registrasi | Dinda Kanti Rahayu |
| Pengelolaan database | Dinda Kanti Rahayu |
| Pengelolaan materi | Dinda Kanti Rahayu |
| Sistem kuis dan nilai | Dinda Kanti Rahayu |
| Keamanan database | Dinda Kanti Rahayu |

**Catatan:** Anggota 1 dan Anggota 2 tetap bekerja sama saat menghubungkan tampilan dengan fungsi website. Karena beberapa fungsi tampilan dan database berada dalam `app.js`, perubahan pada file tersebut harus dikoordinasikan agar tidak saling menimpa.

## 6. Aturan Kolaborasi GitHub

Kedua anggota menggunakan satu repository GitHub yang sama.

Aturan kerja:
1. Setiap anggota membuat branch masing-masing.
2. Anggota mengerjakan tugas sesuai pembagian.
3. Setiap perubahan disimpan menggunakan commit.
4. Setelah pekerjaan selesai, anggota membuat Pull Request.
5. Anggota lain memeriksa perubahan sebelum digabungkan.
6. Kode yang sudah diperiksa digabungkan ke branch `main`.

### Branch yang Digunakan

- `main` — Kode utama project.
- `frontend` — Pekerjaan Anggota 1.
- `backend-database` — Pekerjaan Anggota 2.

## 7. Alur Kerja

1. Membagi tugas kepada setiap anggota.
2. Mengambil kode terbaru dari repository.
3. Membuat dan berpindah ke branch masing-masing.
4. Mengerjakan bagian yang menjadi tanggung jawab.
5. Melakukan commit dan push ke GitHub.
6. Membuat Pull Request.
7. Melakukan pemeriksaan dan penggabungan kode.
8. Menguji website secara bersama-sama.

## 8. Pengujian Website

Pengujian dilakukan bersama oleh kedua anggota untuk memastikan:
- Website dapat dibuka dengan baik.
- Tampilan dapat digunakan di komputer dan HP.
- Login dan registrasi berjalan dengan benar.
- Materi dapat ditampilkan.
- Kuis dapat dikerjakan.
- Nilai siswa tersimpan di database.
- Dashboard guru dapat digunakan.
- Tidak terdapat error yang mengganggu penggunaan website.

## 9. Keamanan Project

- Jangan mengunggah kunci service account Firebase (file JSON admin) ke GitHub.
- Jangan mengunggah file `.env` yang berisi konfigurasi rahasia.
- Konfigurasi web Firebase (apiKey dan lainnya) memang berada di frontend; keamanan data dijaga oleh Firestore Security Rules.
- Aktifkan dan atur Firestore Security Rules pada tabel database.
- Jangan membagikan akun atau akses database kepada pihak yang tidak berwenang.

## 10. Tujuan Kolaborasi

Pembagian tugas ini bertujuan agar proses pengembangan Learnify berjalan lebih terstruktur, setiap anggota memiliki tanggung jawab yang jelas, dan kedua anggota dapat bekerja sama menghasilkan website pembelajaran yang berfungsi dengan baik.

## 11. Setup Firebase

1. Buka console.firebase.google.com, buat project, lalu tambahkan aplikasi Web (ikon `</>`).
2. Salin objek `firebaseConfig` ke bagian atas `app.js` (`FIREBASE_CONFIG`).
3. Authentication > Sign-in method > aktifkan **Email/Password**.
4. Firestore Database > Create database (mode production).
5. Firestore Database > Rules > tempel isi `firestore.rules` > Publish.
6. Authentication > Settings > Authorized domains > tambahkan domain hosting (misalnya `xxxx.netlify.app`).
7. Daftar akun lewat website, lalu di Firestore buka koleksi `users`, pilih dokumen akun tersebut, ubah field `role` dari `student` menjadi `teacher`.
8. Masuk sebagai guru, buka Dashboard, klik **Isi data contoh**.
