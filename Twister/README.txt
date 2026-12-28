TWISTER • WE GOT COWS!
Proyek UAS Grafika Komputer | Three.js | 84 detik | 31 shot

MENJALANKAN PROYEK

1. Ekstrak ZIP ke folder baru, lalu buka folder Twister di VS Code.
2. Klik kanan index.html dan pilih Open with Live Server.
3. Jika animasi tersendat, pilih lebar render 752 di panel bawah.

Semua modul dan aset tersedia secara lokal. Pemutar tidak memerlukan npm install.
Jika tidak memakai Live Server, buka terminal di folder Twister dan jalankan
python -m http.server 8000
Lalu buka http://localhost:8000/ di Chrome atau Edge yang mendukung WebGL 2.

SUSUNAN PROYEK

index.html   Tampilan, panel kontrol, import map, dan pemanggilan main.js.
main.js      Semua kode adegan, kamera, material, shader, kontrol, dan animasi.
assets/      12 model GLB dan 6 tekstur, termasuk waternormals.jpg.
lib/         Three.js r180 dan GLTFLoader lokal dari proyek awal. OrbitControls
             berasal dari contoh kuliah dan memiliki lisensi MIT tersendiri
             di lib/OrbitControls-LICENSE.txt.
render/      Program ekspor video opsional.
package.json Pengaturan modul JavaScript untuk Node.js.
Kredit.txt   Sumber dan kredit aset.
Presentasi.txt Penjelasan singkat dengan waktu contoh dan nama fungsi.

MODEL KARAKTER

Bill         business_male_4__low_poly_style.glb
Jo           business_female_4__low_poly_style.glb
Melissa      mel.glb

Ketiga GLB memakai model asli POLYTRICITY. Mata, alis dan mulut ditambahkan
oleh main.js saat proyek berjalan. Kode menempatkan wajah mengikuti tulang
kepala dan menyesuaikan posisi tangan dengan setir, kamera dan telepon.

BAGIAN PENTING DI MAIN.JS

Gunakan Ctrl+F untuk langsung menuju fungsi yang ingin dipelajari.

createRenderer       Membuat kanvas WebGL dan mengatur resolusi.
createScene          Menyiapkan scene dan kamera perspektif.
setupControls        Mengatur OrbitControls dan kamera manual.
loadAssets           Memuat tekstur serta model dengan TextureLoader dan GLTFLoader.
buildScene           Menata objek, bahan, dan kelompok induk-anak.
centerX, roadHeight  Menentukan belokan dan elevasi jalan.
plantPatch           Membangun semak dan rumpun rumput di bahu jalan.
moveLandscape        Mengatur lintasan kendaraan dan objek di sekitar jalan.
new Water            Membuat permukaan danau dengan modul Water.js lokal.
updateWater          Menggerakkan riak dan menstabilkan koordinat tekstur.
createPerson         Memetakan tulang dan menempatkan karakter di kursi.
createFace           Membentuk mata, alis, dan mulut setiap karakter.
animateFace          Mengatur kedipan mata, gerak alis, dan gerak mulut.
gripWheel            Mengatur arah pergelangan dan tekukan jari Bill.
animatePassengers    Mengatur pose, gerakan tangan, dan wiper.
updateScene          Mengatur pergerakan kendaraan, tornado, sapi, dan 31 shot.
fragmentShader       Menghitung warna, arah cahaya, pantulan, air dan transparansi.
setupPostProcessing  Menambahkan efek hujan dan tetesan air pada hasil render.
animate              Memperbarui waktu dan menggambar setiap frame.

Jalankan index.html dan edit main.js untuk revisi ini. film.js dan shader.js
merupakan berkas lama dari unggahan yang disimpan untuk referensi kode.
Keduanya tidak dimuat oleh halaman dan masih merujuk model versi lama.

KONTROL

Spasi              Jeda atau putar.
Panah kiri/kanan   Jeda dan geser satu frame pada 24 fps.
Seret mouse        Ubah arah pandang.
Orbit lalu seret   Putar kamera mengelilingi pusat adegan.
Roda mouse         Ubah sudut pandang lensa.
Q dan E            Miringkan kamera.
R                  Kembalikan kamera film.
T atau Riak aktif  Bandingkan riak dan air tenang saat video dijeda di detik 23.
H                  Sembunyikan atau tampilkan panel.
Menu adegan        Lompat ke salah satu dari 14 penanda.

PETA ADEGAN

00:00–00:05  Pikap menuruni jalan berbelok di tepi danau.
00:05–00:25  Percakapan, pandangan dari kaca depan, wiper dan sensor cuaca.
00:25–00:46  Kamera Jo, telepon Melissa dan reaksi penumpang.
00:46–00:59  Dua lintasan sapi dan reaksi di kabin.
00:59–01:11  Percakapan dan perubahan arah pandang.
01:11–01:24  Ban, genangan, pikap melintas dan setir.

CATATAN

Kamera luar menampilkan siluet penumpang di pikap RAM 1994. Kamera dalam
memakai kabin terpisah dengan tiga model berkerangka. Ketika kamera manual
diputar jauh, bagian terbuka dari kabin bisa terlihat. Gerakan tangan dan wajah
merupakan pendekatan. Animasi tidak menyertakan audio atau sinkronisasi bibir.

GLTFLoader dapat menampilkan peringatan KHR_materials_pbrSpecularGlossiness
saat memuat tornado.glb. Proyek memakai material shader sendiri untuk pusaran.

EKSPOR VIDEO OPSIONAL

Ekspor memakai Node.js 18.19+ atau 20.6+ dengan dukungan module.register,
Python dengan numpy, moderngl dan Pillow, driver EGL, serta FFmpeg di PATH.
Dari folder Twister, jalankan kedua perintah ini secara berurutan.

node render/export.mjs all
python render/movie.py all

Data sementara disimpan di render/data/. Video ditulis sebagai Twister-84.mp4
di folder induk Twister. Program ekspor akan menimpa MP4 dengan nama yang sama.
Water.js menggunakan kamera cermin di peramban. Eksportir Python memakai
pendekatan pantulan langit dengan normal map yang sama. Hasil ekspor bisa
berbeda dari WebGL. Pemutar perbandingan direkam langsung dari WebGL.
