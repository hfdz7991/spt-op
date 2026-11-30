# Simulasi SPT Tahunan PPh OP

Aplikasi web single-file (tanpa build step, berjalan 100% di browser) untuk simulasi perhitungan **SPT Tahunan Pajak Penghasilan Orang Pribadi (PPh OP)** sesuai ketentuan perpajakan Indonesia dan alur Coretax DJP.

Live demo: https://spt-op.pages.dev

## Fitur Utama

1. **Profil & Status Perpajakan (`TK`, `KK`, `PH`, `MT`, `HB`)**
   - Penentuan PTKP otomatis (`TK/0-3`, `K/0-3`, `K/I/0-3`) dan jumlah tanggungan.
   - Pengurang Zakat / Sumbangan Keagamaan Wajib (Pasal 9 ayat 1 huruf g UU PPh).
   - Penanganan status final istri 1 pemberi kerja vs gugur final (`KK_FINAL` vs `KK_MERGED`) serta pembagian proporsional 2 SPT untuk `PH` dan `MT` (Pasal 8 ayat 3 UU PPh).

2. **Menu Bukti Potong (Multi Bupot, jenis sesuai eBupot Coretax)**
   - Mendukung banyak bukti potong untuk Suami dan Istri.
   - **Pilihan Jenis Bukti Potong per kartu mengikuti daftar submenu eBupot Coretax DJP** (coretaxpedia "jenis-jenis bukti potong"): `BPPU` (bukti potong pajak unifikasi PPh 22/23/15), `BPNR` (bukti potong non residen), `Penyetoran Sendiri`, `Pemotongan Secara Digunggung` (termasuk referensi PPh 22 PMSE/marketplace 0,5% sesuai PMK 37/2025), `BP21` tidak final (bukan pegawai/pegawai tidak tetap/tenaga ahli dengan pemotongan per masa non-kumulatif PMK 168/2023), `BP21` final Uang Pesangon (Pasal 4 PP 68/2009), `BP21` final Manfaat Pensiun/THT/JHT (Pasal 5 PP 68/2009), `BP26` (PPh Pasal 26 bagi WP luar negeri), `BPA1` (masa Desember/terakhir A1), `BPA2` (masa Desember/terakhir A2), `TER` (pemotongan bulanan pegawai tetap dengan TER), dan `Unggah Dokumen` yang dipersamakan dengan bukti pemotongan/pemungutan.
   - Dua mode input: **Input Langsung** (neto & PPh) dan **Dari Gaji Bruto** (otomatis menghitung Biaya Jabatan 5% maks. Rp 500 rb/bulan serta pengurang iuran pensiun/JHT/JP untuk BPA1/BPA2/TER, DPP 50% × bruto per masa non-kumulatif untuk BP21 tidak final, tarif Pasal 4 PP 68/2009 untuk BP21 Pesangon, tarif Pasal 5 PP 68/2009 untuk BP21 Manfaat Pensiun/THT/JHT, atau tarif PPh 26 20% untuk BPNR/BP26).
   - Mencegah penghitungan ganda apabila kartu bulanan `TER` dan kartu tahunan `BPA1`/`BPA2` dari pemberi kerja yang sama diisi bersamaan.
   - Pilihan eksplisit sumber penghasilan istri pada tab Istri status `KK` (otomatis, 1 pemberi kerja saja, atau lebih dari 1 pemberi kerja/usaha) disertai deteksi bentrok data.
   - Perlakuan per jenis: penghasilan tidak final (BPA1/BPA2/TER/BP21 non-final/BPPU/Digunggung/Unggah Dokumen/Penyetoran Sendiri) digabung ke neto SPT dan PPh-nya dikreditkan (Penyetoran Sendiri hanya menambah kredit, tanpa menambah neto); **BP21 final, BPNR, dan BP26 bersifat final**, tidak digabung ke PKP Pasal 17, tidak dikreditkan, dan dilaporkan pada kartu ringkasan Lampiran 2A (Penghasilan Final).
   - Kunci jenis lama (`1721-A1/A2/VI/VII`) tetap terbaca lewat migrasi otomatis saat memuat data tersimpan.

3. **Menu Usaha & Pekerjaan Bebas**
   - Mendukung 3 skema: **PPh Final UMKM 0,5%** (PP 55/2022 jo. PP 20/2026, kuota bebas pajak Rp 500 juta untuk OP), **Pencatatan NPPN** (preset KLU & 3 zona wilayah PER-17/PJ/2015 + custom %), dan **Pembukuan** (HPP/biaya atau langsung neto fiskal, termasuk kompensasi rugi fiskal dalam negeri).
   - Guardrail otomatis: Pekerjaan Bebas tidak dapat memakai Final 0,5%, peringatan batas omzet Rp 4,8 Miliar dibedakan presisi antara NPPN (`>= Rp 4,8 M` seluruh usaha + pekerjaan bebas) dan Final UMKM (`> Rp 4,8 M` khusus omzet usaha).
   - Input PPh Pasal 21 Bukan Pegawai, PPh Pasal 22, PPh Pasal 23, dan angsuran PPh Pasal 25 secara terpisah di tiap kartu non-final.
   - Input omzet tahunan cepat atau rincian 12 bulan (Jan-Des).

4. **Menu Kredit Pajak (Pasal 28 UU PPh & Coretax)**
   - Ringkasan kredit pajak terintegrasi dari menu Bukti Potong, Usaha/Bebas, dan input mandiri (mencegah input ganda).
   - **Bukti Potong / Pungut Pihak Lain (Lampiran 1E):** PPh 21 Non-Final (nominal atau estimasi 50% bruto), PPh 22, PPh 23, PPh 26 ayat (5), PPh DTP Non-Final, dan PPh 15 Non-Final, dengan opsi penambahan penghasilan neto terkait bila belum diinput di menu lain.
   - **Kredit Pajak Luar Negeri / PPh Pasal 24 (Lampiran 2C):** Perhitungan otomatis batas maksimum KPLN per sumber/negara sesuai PMK 192/PMK.03/2018.
   - **PPh Dibayar Sendiri (Induk 10b-10d):** Angsuran PPh Pasal 25 (tahunan atau 12 bulan), Pokok Pajak STP PPh Pasal 25 (tanpa sanksi bunga/denda), dan penyesuaian pengembalian/pengurangan KPLN (Pasal 24 ayat 5).

5. **Menu PPh Final (Pasal 4 ayat 2 & Lampiran 2 Bagian A)**
   - Mendukung input penghasilan bersifat final terpisah: Bunga Deposito/Tabungan/SBI (20%), Sewa Tanah/Bangunan (10%), Penjualan Saham di BEI (0,1% dari nilai transaksi bruto), Pengalihan Tanah & Bangunan (2,5%), Bunga Obligasi (10%), Dividen OP DN non-bebas PPh (10%), Jasa Konstruksi, Hadiah Undian (25%), Aset Kripto/P2P, dan Final Lainnya.
   - Dua mode hitung pajak: otomatis berdasarkan persentase tarif (dapat disesuaikan) atau input nominal PPh langsung, serta opsi setor sendiri vs sudah dipotong pihak lain.
   - Penghasilan final tidak masuk ke PKP Pasal 17, pajaknya tidak dikreditkan, dan tidak menggugurkan status final istri 1 pemberi kerja pada status `KK`.

6. **Panel Hasil, Perbandingan & Ekspor**
   - Status akhir SPT (**Kurang Bayar PPh 29**, **Lebih Bayar PPh 28A**, atau **Nihil**) beserta kode billing (`KAP 411125 - KJS 200` dan `KAP 411128 - KJS 420`).
   - Kertas Kerja Perhitungan SPT, rincian lapisan tarif progresif UU HPP, rincian kredit pajak, estimasi angsuran PPh Pasal 25 tahun berikutnya (termasuk alternatif WP OPPT 0,75%), perbandingan skema Final 0,5% vs NPPN, dan perbandingan `KK` vs `PH/MT`.
   - Auto-save ke `localStorage`, tombol **Salin Ringkasan**, dan **Cetak PDF**.

7. **Laporan Simulasi (Cetak / Simpan PDF)**
   - Tombol **Cetak PDF** membuka pratinjau dokumen A4 terpisah, bukan mencetak tampilan halaman aplikasi.
   - Isi laporan: kop + nomor dokumen + tanggal simulasi, banner status akhir (Kurang Bayar / Lebih Bayar / Nihil beserta kode billing), lalu bagian bernomor: **A** Identitas & Status Perpajakan, **B** Ringkasan Hasil, **C** Rincian Sumber Penghasilan (C.1 bukti potong non-final, C.2 bukti potong final, C.3 usaha & pekerjaan bebas non-final, C.4 PPh Final UMKM 0,5%, C.5 penghasilan final Pasal 4(2) & lainnya Lampiran 2A, C.6 kredit pajak mandiri Lampiran 1E, C.7 kredit pajak luar negeri Lampiran 2C, C.8 PPh dibayar sendiri Induk 10b-10d), **D** Kertas Kerja Perhitungan SPT, **E** Rincian Lapisan Tarif Pasal 17, **F** Rekapitulasi Kredit Pajak, **G** Estimasi Angsuran PPh Pasal 25 tahun berikutnya (termasuk alternatif WP OPPT), **H** Lembar Penghitungan Proporsional PH/MT, **I** Perbandingan skema Final 0,5% vs NPPN, **J** Perbandingan status KK vs PH/MT, **K** Catatan, Dasar Hukum & Disclaimer.
   - Paginasi dihitung dari tinggi blok nyata: tabel panjang terpotong rapi dengan header berulang dan label "(lanjutan)", dan setiap halaman memuat footer `Halaman X dari N`.
   - Mode cetak hanya mengeluarkan dokumen laporan, sehingga elemen antarmuka aplikasi (header, tombol, toast) tidak ikut tercetak.
   - Alur simpan: buka pratinjau, tekan **Cetak / Simpan PDF**, lalu pilih tujuan **Simpan sebagai PDF** di dialog cetak browser (juga berfungsi di Android/iOS).

8. **Header & Footer**
   - Header: tombol **Reset isian** dan tombol dukungan **Donate** (`https://saweria.co/Hansdev`, terbuka di tab baru).
   - Footer: kanal kirim kritik, saran, masukan, atau laporan bug ke email **email@hansdev.web.id** (tautan `mailto:` dengan subjek otomatis).
   - Tombol donasi dan footer aplikasi tidak ikut tercetak karena mode cetak hanya mencetak dokumen laporan.

## Struktur Proyek

```text
spt-op/
├── dist/
│   └── index.html    # Aplikasi lengkap (HTML, CSS, dan JS dalam 1 file)
├── tests/
│   └── regression.js # Skrip uji regresi mesin hitung (Node.js)
├── .gitignore
└── README.md
```

## Uji Regresi Mesin Hitung

```bash
node tests/regression.js
```

## Menjalankan Secara Lokal

Karena seluruh aplikasi berada dalam satu file statis tanpa dependensi runtime:

```bash
cd dist
python3 -m http.server 8765
```

Lalu buka `http://localhost:8765` di browser.

## Deploy ke Cloudflare Pages

```bash
npx wrangler pages deploy dist --project-name=spt-op --branch=main
```

## Catatan

Aplikasi ini ditujukan sebagai sarana edukasi dan simulasi mandiri perpajakan. Pelaporan resmi tetap mengacu pada ketentuan peraturan perundang-undangan perpajakan dan sistem Coretax DJP.
