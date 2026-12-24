TWISTER • 84 detik • Three.js
=============================
Jalankan index.html melalui VS Code Live Server. Pilihan lain adalah menjalankan python -m http.server 8000 di folder ini lalu membuka http://localhost:8000/ di Chrome atau Edge. Semua aset untuk pemutar tersedia di folder assets. Versi HTML tunggal yang diberikan terpisah bisa dibuka langsung tanpa server.

KONTROL
Spasi untuk jeda dan putar. Saat jeda, panah kiri dan kanan bergeser satu frame. Gunakan menu adegan atau penggeser waktu untuk melompat. Angka 752, 1128 dan 1692 mengatur lebar render dalam piksel. Pilih 752 jika tersendat.
Seret untuk mengubah yaw dan pitch. Klik Orbit lalu seret untuk memutari pusat adegan. Gulir untuk mengubah FOV. Q dan E mengatur roll. R mengembalikan kamera film. H menyembunyikan atau mengembalikan panel. Gerakan kamera manual ditujukan untuk memeriksa komposisi. Tekan R sebelum melanjutkan ke adegan lain.

PETA ADEGAN
00:00–00:05  Pikap menuju jalur danau di antara dua pusaran.
00:05–00:25  Percakapan, pandangan dari kaca depan, wiper dan sensor cuaca.
00:25–00:46  Kamera Jo, panggilan Melissa, reaksi dan pergantian sudut.
00:46–00:59  Dua lintasan sapi, dipisahkan reaksi di kabin.
00:59–01:11  Reaksi, percakapan dan perubahan arah pandang.
01:11–01:24  Ban, genangan, mobil melintas dan setir.

STRUKTUR
film.js   • Urutan 31 shot, tata objek, pose tulang, lengan dan kamera.
shader.js • Cahaya, sorotan material, kaca, air, hujan dan efek pascaproses.
main.js   • Pemuatan GLB, dua tahap render, kontrol dan timeline.
Kredit.txt • Pemetaan nama aset dan perubahan.
lib/      • Modul lokal Three.js.
render/   • Ekspor opsional untuk MP4 dari animasi yang sama.

CATATAN
Model luar memakai RAM 1994, sedangkan kabin untuk close-up dirakit terpisah agar tiga peraga bisa masuk. Ini set untuk sudut kamera tertentu. Saat mengorbit jauh, bagian terbuka set dapat terlihat. Bentuk karakter mengikuti aset unggahan. Gerakan tangan, bahu, kepala dan wajah adalah pendekatan, tanpa sinkronisasi bibir atau dialog. Posisi tangan di dekat properti tidak memakai pemecah kontak fisika. Kamera dibatasi di atas tanah dalam mode orbit tetapi belum memiliki sistem collision menyeluruh. Kaca basah dan sapuan wiper disimulasikan dengan masker layar. Air dan kabut memakai shader, gerak sapi memakai lintasan, dan pusaran memakai klip Spin. Hasil video tidak memuat audio.

EKSPOR OPSIONAL
Gunakan Node.js, Python dengan numpy, moderngl, Pillow, driver EGL dan FFmpeg pada PATH. Dari direktori index.html jalankan secara berurutan
node render/export.mjs all
python render/movie.py all
Three.js menghasilkan matriks per frame dan posisi tulang. Renderer OpenGL offline memakai shader yang sama dengan pemutar, sehingga perbedaan kecil pada transparansi, sampling dan warna mungkin terlihat. MP4 ditulis di folder induk sebagai Twister-84.mp4. Sediakan ruang untuk berkas sementara render/data. Ekspor ini tidak diperlukan untuk membuka HTML.

Pada kamera luar, pengemudi dan penumpang ditampilkan sebagai siluet sederhana. Model karakter berkerangka digunakan pada pengambilan gambar di kabin. Tiang dan rangka sensor dipasang di atas pikap. Model RAM versi modern serta rangka mesonet alternatif dari unggahan tidak diperlukan untuk memutar versi ini.
