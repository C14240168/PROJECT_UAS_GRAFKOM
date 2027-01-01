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
             di lib/OrbitControls-LICENSE.txt. MeshoptDecoder membuka data
             geometri terkompresi pada ketiga model Rocketbox.
render/      Pemeriksaan geometri dan ekspor video opsional.
package.json Pengaturan modul JavaScript untuk Node.js.
Kredit.txt   Sumber dan kredit aset.
Presentasi.txt Penjelasan singkat dengan waktu contoh dan nama fungsi.

KARAKTER ROCKETBOX  /  VERSI 05

Lihat tiga pilihan di menu Karakter Rocketbox untuk menjeda pada contoh berikut.

00:08.250  Bill       Laki-laki  Male_Adult_08.high.glb
00:17.000  Jo         Perempuan  Female_Adult_17.high.glb
00:41.500  Melissa    Perempuan  Business_Female_01.high.glb

Ketiga model dewasa berasal dari rilis v0.3.0 ch-bas/rocketbox-threejs.
Paket high memiliki tekstur 2048 piksel dan bentuk ekspresi wajah bawaan.
Mata, alis, rambut, warna kulit dan pakaian berasal dari setiap model.
Kerangka Biped menggerakkan tubuh. Mata terhubung ke tulang kepala. Gerak
kelopak, alis, dan mulut memakai perubahan bentuk wajah dari GLB.

Posisi duduk disesuaikan melalui panggul. Kode menghitung arah lengan
dan posisi siku dari sasaran pergelangan tangan. Bill memegang setir,
Jo mengarahkan kamera, dan Melissa mengangkat telepon. Ketiganya berada
dalam satu grup yang berpindah bersama properti saat kamera berganti.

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
prepareExpressions   Membaca bentuk kedip, alis, serta mulut A dan O dari GLB.
expression           Menghitung perubahan posisi vertex wajah sebelum skinning.
moveHand             Mengarahkan tulang lengan ke sasaran tangan.
crew                 Grup ketiga orang, setir, telepon dan kamera.
lineOfSpeech         Mengatur giliran bicara untuk gerak bibir.
placeWheels          Menjaga ban dan pelek seporos dan mengikuti jalan.
gripWheel            Mengatur arah pergelangan dan tekukan jari Bill.
animatePassengers    Mengatur pose, gerakan tangan, dan wiper.
updateScene          Mengatur pergerakan kendaraan, tornado, sapi, dan 31 shot.
fragmentShader       Menghitung warna, arah cahaya, pantulan, air dan transparansi.
postShader           Sapuan wiper, pembiasan air dan blur khusus shot 08.
setupPostProcessing  Menambahkan efek layar sesudah scene dirender.
animate              Memperbarui waktu dan menggambar setiap frame.

Jalankan index.html dan edit main.js untuk revisi ini. film.js dan shader.js
merupakan berkas lama dari unggahan yang disimpan untuk referensi kode.
Keduanya tidak dimuat oleh halaman dan masih merujuk model versi lama.

KONTROL V5

F / Drone         Jeda di waktu sekarang. Terbang dalam koordinat dunia.
O / Orbit         Jeda, lalu kitari pikap. Tekan Spasi untuk mengikutinya.
R / Film          Kembali ke kamera film pada waktu aktif.
Spasi             Putar atau jeda di Film, Orbit, dan Drone.
E / Q             Naik / turun saat memakai Drone.
W A S D           Bergerak mengikuti arah horizontal Drone.
Z / X             Miringkan Drone. Di Film dan Orbit gunakan Q / E.
Shift             Tahan untuk melipatgandakan laju terbang tiga kali.
Halus/Normal/Cepat  3 / 24 / 60 meter per detik.
Seret gambar      Lihat sekitar. Di Orbit, kitari mobil.
G / Bidik pikap   Arahkan Drone ke posisi pikap saat tombol ditekan.
Gulir atau + / −  Ubah FOV di Drone dan Film, ubah jarak di Orbit.
Panah ← / →       Geser satu frame saat fokus di luar menu dan input.
T                 Bandingkan riak di detik 23.
H                 Sembunyikan panel atau tampilkan kembali.
Tombol layar      Tahan panah pada gambar untuk bergerak. +/− pada gambar
                  mengubah ketinggian, +/− di bar bawah mengatur zoom.
Simpan pose       Simpan satu posisi dunia, orientasi dan FOV di tab ini.
Panggil pose      Jeda dan terapkan pose sebagai Drone pada waktu aktif.
                  Pembatas bodi dapat mengoreksi pose dari dalam pikap.

COBA PERBEDAAN DRONE DAN ORBIT

Pilih Film dan 02 · Kabin. Tekan F lalu Spasi. Saat mobil lewat, lihat tepi
jalan di baliknya. Drone tetap di tempat yang sama. Tekan G satu kali untuk
menoleh ke posisi mobil saat itu. Jika ingin mengikuti mobil sepanjang
waktu, tekan O lalu Spasi. Tekan R untuk kembali melihat urutan adegan.
Memindahkan waktu dalam mode Drone mempertahankan posisi dan arah pandang.
Jika arah kamera tidak lagi menghadap mobil, ini perilaku yang diharapkan.

Kamera film dapat berada di dalam pikap. Jika menekan F dari situ, Drone
mulai di luar bodi. Drone bergerak hingga ±300 m pada X, −1810 hingga 200 m
pada Z dan 110 m pada Y, relatif terhadap dunia. Di Orbit jarak ke sasaran
4,15 hingga 145 m. Koordinat pada panel Drone dan Orbit memakai X / Y / Z
dunia dalam meter. Panel Film memakai posisi relatif terhadap lintasan.

floorAt mengukur segitiga jalan dan bahu serta permukaan danau. Saat
bergerak, protect memberi jarak 24 cm dari lantai, memakai kotak pengaman
pikap dan silinder pada batang tiang. Kamera Drone yang diam tidak ikut
terdorong oleh mobil. Untuk melihat mobil lewat, parkir di sisi jalan
atau terbang di atasnya. Kamera dapat berpotongan jika kendaraan melaju
tepat melewati lokasi kamera. Tumbuhan, kabel, dan benda terbang tidak
punya penghalang tersendiri.

OPTIMASI 02 · KABIN

Menu 02 meliputi dua shot pada 00:04,750 sampai 00:09,708. Saat kamera
film menghadap penumpang, cabinWater menghitung pantulan langit dari
waternormals.jpg tanpa kamera cermin kedua. Film di luar interval ini,
Orbit dan Drone menggunakan Water.js. Tetes hujan tetap menempel di kaca.
Bahan kaca dan vegetasi memakai cabang shader khusus. Objek kaku di luar
bidang pandang dilewati. Geometri kabin disiapkan sebelum jam film dimulai.
Getaran kamera pada kedua close-up diperkecil. Durasi tetap 84 detik.
Pencahayaan menggunakan nilai tetap, dengan bayangan dan specular aktif.

ENAM TITIK REVISI SEBELUMNYA

00:08.000            Kaca samping dan belakang di dekat Bill.
00:13.833            Corong tornado menyentuh air di kiri jalan.
00:24.625            Blur pada penumpang di balik kaca depan.
00:29.042            Mata Melissa dan Bill di adegan telepon.
01:03.833            Kedua mata Bill mengikuti kepala.
01:21.750            Ban dan pelek pikap saat berbelok.

Jeda dan tekan panah kiri atau kanan untuk melihat frame di sekitarnya.
Pemutar perbandingan memakai 24 fps. Halaman Three.js menghitung animasi
secara langsung, sehingga laju gambar bergantung pada perangkat.

PETA ADEGAN

00:00–00:05  Pikap menuruni jalan berbelok di tepi danau.
00:05–00:25  Percakapan, pandangan dari kaca depan, wiper dan sensor cuaca.
00:25–00:46  Kamera Jo, telepon Melissa dan reaksi penumpang.
00:46–00:59  Dua lintasan sapi dan reaksi di kabin.
00:59–01:11  Percakapan dan perubahan arah pandang.
01:11–01:24  Ban, genangan, pikap melintas dan setir.

CATATAN

Kamera luar dan dalam memakai tiga pemeran yang sama. Interior untuk
pengambilan dekat terpisah dari bodi pikap. Saat memakai kamera manual
jauh dari posisi semula, bagian kabin yang terbuka mungkin terlihat.
Gerakan tangan mengikuti sasaran yang diatur di kode. Mulut bergerak
mengikuti giliran bicara, tanpa sinkronisasi setiap suku kata.
Audio film hanya tersedia di HTML pembanding untuk tinjauan pribadi.

GLTFLoader dapat menampilkan peringatan KHR_materials_pbrSpecularGlossiness
saat memuat tornado.glb. Proyek memakai material shader sendiri untuk pusaran.

PEMERIKSAAN POSISI OPSIONAL

Dari folder Twister, gunakan Node.js 18.19+ atau 20.6+ dan jalankan
node render/cek-posisi.mjs
node render/cek-kamera.mjs

Skrip cek-kamera membandingkan ketinggian kamera dengan hasil raycast
terpisah terhadap jalan di 20 waktu, termasuk lokasi uji pada detik 2.
Skrip cek-posisi memeriksa mata dan roda seperti dijelaskan berikut.

Skrip menguji posisi ban terhadap jalan dan ikatan pelek ke ban sebanyak
8.064 kali, yaitu empat roda pada 2.016 frame. Pada setiap frame skrip
juga memeriksa kedua mata tiga pemeran relatif terhadap kepala. Selanjutnya
530 sampel posisi mata diperiksa terhadap bingkai kamera pada tujuh bagian.
Pengecekan ini tidak mendeteksi semua tumbukan. Gunakan pemutar untuk
menilai genggaman, kedipan dan penghalang di depan wajah seperti wiper.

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
berbeda dari WebGL. Ekspor Python hanya memakai kamera film, cahaya awal dan bayangan kontak.
Peta kedalaman pikap dan kontrol interaktif tersedia pada versi WebGL.
