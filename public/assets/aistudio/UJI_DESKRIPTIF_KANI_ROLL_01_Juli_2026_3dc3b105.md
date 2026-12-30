# Uji Deskriptif Kani Roll — 01 Juli 2026 (Panel 1–25)

> Hasil ekspor dari `UJI DESKRIPTIF - KANI ROLL - 01 Juli 2026 (1-25).xlsx`. Format: tabel Markdown yang mudah dibaca AI. Bagian 7 memuat spesifikasi layout Excel asli supaya data bisa di-export balik ke tampilan yang sama.

## 1. Ringkasan

| Item | Nilai |
|---|---|
| Jenis uji | Uji deskriptif tekstur (skala 1–5) + ranking kesukaan, produk Kani Roll |
| Tanggal panel | 2026-07-02 |
| Jumlah panelis | 25 (ID 1–25) |
| Jumlah sampel | 3 (Sampel 1, 2, 3 = blok kolom L–U, V–AE, AF–AO; ranking memakai kode A/B/C) |
| Jumlah atribut per sampel | 10 (skala 1–5) |
| Sumber | Sheet `Sheet1`, rentang A1:AT27 (1 baris header, 25 baris data, 1 baris ringkasan) |

### Catatan penting

1. **Pemetaan kode sampel tidak ada di file.** Ranking memakai huruf A/B/C. Di ekspor ini A = Sampel 1, B = Sampel 2, C = Sampel 3 (urutan blok kolom), tetapi ini asumsi dan belum dikonfirmasi. Komentar panelis menyebut kode 715, 946, dan 203 tanpa menyatakan huruf atau blok mana yang mana.
2. **Rumus kolom Rank 1/2/3 di Excel asli tidak bekerja.** `AQ=LEFT(AP,8)`, `AR=MID(AP,10,8)`, `AS=MID(AP,19,8)` dirancang untuk teks yang lebih panjang. Karena isi kolom AP hanya `C;B;A;`, hasilnya: Rank 1 berisi seluruh string (mis. `C;B;A;`), Rank 2 dan Rank 3 kosong. Di tabel bagian 5, Rank 1/2/3 sudah dihitung ulang dengan benar dari kolom AP.
3. **Baris ringkasan (baris 27) hanya menghitung rata-rata atribut Kepadatan** untuk tiap sampel. Atribut lain tidak punya rata-rata di file sumber (lihat bagian 6).
4. Judul kolom sampel 2 dan 3 di Excel diberi akhiran angka otomatis (mis. `...Sangat padat3`, `...Sangat kompak2`). Akhiran itu artefak, bukan bagian pertanyaan, dan dihapus di ekspor ini. Nilai persisnya dicatat di bagian 7.
5. Kolom `Email` selalu `anonymous`, kolom `Nama` dan `Waktu terakhir diubah` selalu kosong, sehingga tidak ditampilkan di tabel. Nama panelis ada di kolom `Nama Panelis`.
6. Spasi di akhir teks dipangkas. Penulisan departemen dibiarkan seperti aslinya, belum dinormalisasi (mis. `QC` dan `Quality control`, `marketing` dan `Marketing`, `GA` dan `General Affair`).

## 2. Kamus atribut dan skala

Semua atribut memakai skala 1–5. Kolom sumber: Sampel 1 / Sampel 2 / Sampel 3.

| Kode | Atribut | Pertanyaan | 1 | 2 | 3 | 4 | 5 | Kolom sumber |
|---|---|---|---|---|---|---|---|---|
| padat | Kepadatan | Seberapa padat isian Kani Roll yang Anda rasakan? | Sangat tidak padat | Tidak padat | Cukup padat | Padat | Sangat padat | L / V / AF |
| kompak | Kekompakan | Seberapa kompak isian Kani Roll saat digigit? | Sangat tidak kompak | Tidak kompak | Cukup kompak | Kompak | Sangat kompak | M / W / AG |
| lembut | Kelembutan | Seberapa lembut tekstur isian Kani Roll? | Sangat tidak lembut | Tidak lembut | Cukup lembut | Lembut | Sangat lembut | N / X / AH |
| juicy | Juiciness | Seberapa juicy (berair/lembap) isian Kani Roll saat dikunyah? | Sangat kering | Agak kering | Cukup juicy | Juicy | Sangat juicy | O / Y / AI |
| kenyal | Kekenyalan | Seberapa kenyal tekstur isian Kani Roll? | Sangat tidak kenyal | Tidak kenyal | Cukup kenyal | Kenyal | Sangat kenyal | P / Z / AJ |
| keras | Kekerasan | Seberapa keras tekstur isian saat digigit? | Sangat lunak | Lunak | Sedang | Keras | Sangat keras | Q / AA / AK |
| mudah | Kemudahan digigit & dikunyah | Seberapa mudah Kani Roll digigit dan dikunyah? | Sangat sulit digigit dan dikunyah | Sulit | Cukup mudah | Mudah | Sangat mudah | R / AB / AL |
| menyatu | Kemenyatuan | Seberapa menyatu isian Kani Roll selama dikunyah (tidak mudah hancur)? | Sangat mudah hancur | Mudah hancur | Cukup menyatu | Menyatu | Sangat menyatu | S / AC / AM |
| offflavor | Off-flavor | Apakah terdapat rasa asing (off-flavor) pada Kani Roll? | Tidak ada off-flavor | Sangat lemah | Sedang | Kuat | Sangat kuat | T / AD / AN |
| overall | Tekstur keseluruhan | Bagaimana penilaian Anda terhadap tekstur Kani Roll secara keseluruhan? | Sangat tidak baik | Tidak baik | Cukup baik | Baik | Sangat baik | U / AE / AO |

Catatan arah skala: pada `keras` 1 = Sangat lunak dan 5 = Sangat keras; pada `offflavor` 1 = Tidak ada off-flavor dan 5 = Sangat kuat (skor tinggi berarti lebih buruk); pada `juicy` 1 = Sangat kering dan 5 = Sangat juicy.

## 3. Data panelis

| ID | Waktu mulai | Waktu selesai | Tanggal panel | Nama panelis | Jenis kelamin | Usia | Departemen |
|---:|---|---|---|---|---|---|---|
| 1 | 2026-07-02 10:24:25 | 2026-07-02 10:28:30 | 2026-07-02 | Fadil | Laki - Laki | 2. 26 - 30 tahun | QA |
| 2 | 2026-07-02 10:23:40 | 2026-07-02 10:30:02 | 2026-07-02 | Nia Hanjani | Perempuan | 2. 26 - 30 tahun | QA |
| 3 | 2026-07-02 10:24:02 | 2026-07-02 10:30:04 | 2026-07-02 | Riyadi | Laki - Laki | 2. 26 - 30 tahun | QA |
| 4 | 2026-07-02 10:24:36 | 2026-07-02 10:30:47 | 2026-07-02 | Deny Christine Sidabutar | Perempuan | 2. 26 - 30 tahun | QC |
| 5 | 2026-07-02 10:24:45 | 2026-07-02 10:31:33 | 2026-07-02 | Familia Nurvitasari | Perempuan | 3. 31 - 35 tahun | Quality control |
| 6 | 2026-07-02 10:23:13 | 2026-07-02 10:32:33 | 2026-07-02 | Handaru | Laki - Laki | 4. 36 - 40 tahun | QC |
| 7 | 2026-07-02 10:27:53 | 2026-07-02 10:35:17 | 2026-07-02 | Wanda | Perempuan | 3. 31 - 35 tahun | QA |
| 8 | 2026-07-02 10:25:56 | 2026-07-02 10:35:25 | 2026-07-02 | Andreas HM | Laki - Laki | 3. 31 - 35 tahun | GA |
| 9 | 2026-07-02 10:28:36 | 2026-07-02 10:35:43 | 2026-07-02 | Silvi | Perempuan | 2. 26 - 30 tahun | Finance |
| 10 | 2026-07-02 10:25:19 | 2026-07-02 10:36:03 | 2026-07-02 | Ratu | Perempuan | 2. 26 - 30 tahun | R&D |
| 11 | 2026-07-02 10:30:13 | 2026-07-02 10:37:35 | 2026-07-02 | Abhelia Nafhal | Perempuan | 1. 21 - 25 tahun | Accounting |
| 12 | 2026-07-02 10:34:42 | 2026-07-02 10:38:11 | 2026-07-02 | Rixo Trisno Utomo | Laki - Laki | 2. 26 - 30 tahun | Finance |
| 13 | 2026-07-02 10:32:00 | 2026-07-02 10:38:33 | 2026-07-02 | Fajar | Laki - Laki | 2. 26 - 30 tahun | Finance |
| 14 | 2026-07-02 10:26:56 | 2026-07-02 10:39:35 | 2026-07-02 | Sylvia | Perempuan | 2. 26 - 30 tahun | Accounting |
| 15 | 2026-07-02 10:36:46 | 2026-07-02 10:41:19 | 2026-07-02 | Mutiara | Perempuan | 2. 26 - 30 tahun | PR |
| 16 | 2026-07-02 10:28:25 | 2026-07-02 10:42:10 | 2026-07-02 | Muhammad Miftah | Laki - Laki | 3. 31 - 35 tahun | General Affair |
| 17 | 2026-07-02 10:31:35 | 2026-07-02 10:42:39 | 2026-07-02 | Heri Heryanto | Laki - Laki | 3. 31 - 35 tahun | Manufacturing |
| 18 | 2026-07-02 10:30:05 | 2026-07-02 10:43:40 | 2026-07-02 | Yeni Afrianti | Perempuan | 4. 36 - 40 tahun | GA |
| 19 | 2026-07-02 11:00:08 | 2026-07-02 11:07:28 | 2026-07-02 | Amanda | Perempuan | 4. 36 - 40 tahun | QC |
| 20 | 2026-07-02 11:01:36 | 2026-07-02 11:09:00 | 2026-07-02 | Najwa | Perempuan | 1. 21 - 25 tahun | QA |
| 21 | 2026-07-02 11:25:01 | 2026-07-02 11:33:43 | 2026-07-02 | Bagus Rudi Wiliyono | Laki - Laki | 3. 31 - 35 tahun | Marketing |
| 22 | 2026-07-02 11:32:12 | 2026-07-02 11:38:01 | 2026-07-02 | Fitri | Perempuan | 4. 36 - 40 tahun | Marketing |
| 23 | 2026-07-02 11:29:15 | 2026-07-02 11:39:13 | 2026-07-02 | Ida ayu putu jasmine | Perempuan | 2. 26 - 30 tahun | Msia |
| 24 | 2026-07-02 11:37:14 | 2026-07-02 11:41:26 | 2026-07-02 | Elpram | Laki - Laki | 2. 26 - 30 tahun | HCM |
| 25 | 2026-07-02 11:36:35 | 2026-07-02 11:41:46 | 2026-07-02 | bram | Laki - Laki | 4. 36 - 40 tahun | marketing |

## 4. Skor atribut per sampel

Kolom: ID, nama panelis, lalu 10 atribut (kode di bagian 2).

### 4.1 Sampel 1 (kolom L–U)

| ID | Nama panelis | padat | kompak | lembut | juicy | kenyal | keras | mudah | menyatu | offflavor | overall |
|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | Fadil | 4 | 5 | 5 | 4 | 4 | 2 | 5 | 5 | 1 | 5 |
| 2 | Nia Hanjani | 3 | 3 | 3 | 2 | 3 | 3 | 3 | 3 | 2 | 3 |
| 3 | Riyadi | 3 | 3 | 4 | 3 | 4 | 2 | 4 | 3 | 3 | 3 |
| 4 | Deny Christine Sidabutar | 3 | 3 | 3 | 4 | 3 | 3 | 4 | 4 | 2 | 4 |
| 5 | Familia Nurvitasari | 4 | 4 | 4 | 3 | 3 | 2 | 4 | 4 | 4 | 4 |
| 6 | Handaru | 3 | 3 | 3 | 3 | 3 | 2 | 4 | 3 | 1 | 3 |
| 7 | Wanda | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 2 | 3 |
| 8 | Andreas HM | 4 | 4 | 3 | 5 | 4 | 4 | 4 | 4 | 1 | 4 |
| 9 | Silvi | 4 | 4 | 4 | 4 | 4 | 2 | 5 | 4 | 1 | 4 |
| 10 | Ratu | 3 | 3 | 4 | 4 | 3 | 2 | 4 | 3 | 1 | 4 |
| 11 | Abhelia Nafhal | 4 | 4 | 4 | 4 | 4 | 3 | 4 | 4 | 1 | 4 |
| 12 | Rixo Trisno Utomo | 4 | 4 | 4 | 4 | 4 | 3 | 4 | 4 | 1 | 4 |
| 13 | Fajar | 4 | 4 | 4 | 4 | 4 | 1 | 5 | 4 | 1 | 5 |
| 14 | Sylvia | 4 | 4 | 4 | 2 | 4 | 2 | 3 | 4 | 4 | 3 |
| 15 | Mutiara | 3 | 4 | 4 | 3 | 4 | 3 | 3 | 4 | 2 | 3 |
| 16 | Muhammad Miftah | 4 | 3 | 4 | 4 | 4 | 2 | 2 | 4 | 1 | 3 |
| 17 | Heri Heryanto | 4 | 4 | 3 | 3 | 3 | 3 | 3 | 3 | 1 | 3 |
| 18 | Yeni Afrianti | 4 | 4 | 4 | 4 | 3 | 3 | 4 | 4 | 3 | 3 |
| 19 | Amanda | 2 | 2 | 5 | 3 | 4 | 1 | 4 | 4 | 4 | 3 |
| 20 | Najwa | 3 | 4 | 4 | 4 | 4 | 1 | 2 | 4 | 1 | 3 |
| 21 | Bagus Rudi Wiliyono | 3 | 2 | 3 | 2 | 3 | 3 | 3 | 3 | 2 | 3 |
| 22 | Fitri | 2 | 4 | 4 | 4 | 3 | 2 | 4 | 3 | 2 | 3 |
| 23 | Ida ayu putu jasmine | 3 | 4 | 4 | 4 | 4 | 2 | 4 | 4 | 1 | 4 |
| 24 | Elpram | 4 | 4 | 3 | 4 | 4 | 3 | 3 | 3 | 1 | 3 |
| 25 | bram | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 2 | 3 |

### 4.2 Sampel 2 (kolom V–AE)

| ID | Nama panelis | padat | kompak | lembut | juicy | kenyal | keras | mudah | menyatu | offflavor | overall |
|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | Fadil | 5 | 4 | 2 | 2 | 2 | 4 | 2 | 3 | 1 | 2 |
| 2 | Nia Hanjani | 3 | 3 | 3 | 2 | 3 | 2 | 2 | 2 | 2 | 3 |
| 3 | Riyadi | 3 | 3 | 3 | 3 | 2 | 3 | 3 | 4 | 2 | 3 |
| 4 | Deny Christine Sidabutar | 3 | 3 | 3 | 3 | 3 | 3 | 4 | 3 | 2 | 4 |
| 5 | Familia Nurvitasari | 4 | 4 | 3 | 3 | 5 | 3 | 4 | 4 | 4 | 4 |
| 6 | Handaru | 2 | 3 | 3 | 4 | 2 | 2 | 4 | 3 | 2 | 2 |
| 7 | Wanda | 3 | 3 | 2 | 2 | 3 | 3 | 3 | 3 | 2 | 2 |
| 8 | Andreas HM | 4 | 4 | 4 | 4 | 5 | 4 | 4 | 5 | 1 | 5 |
| 9 | Silvi | 4 | 4 | 4 | 4 | 4 | 2 | 4 | 4 | 1 | 4 |
| 10 | Ratu | 3 | 3 | 4 | 4 | 3 | 2 | 4 | 3 | 1 | 4 |
| 11 | Abhelia Nafhal | 3 | 4 | 3 | 4 | 4 | 3 | 4 | 3 | 1 | 4 |
| 12 | Rixo Trisno Utomo | 3 | 4 | 3 | 4 | 5 | 3 | 3 | 4 | 1 | 3 |
| 13 | Fajar | 4 | 4 | 3 | 3 | 3 | 3 | 3 | 3 | 1 | 3 |
| 14 | Sylvia | 5 | 5 | 4 | 3 | 5 | 2 | 4 | 4 | 4 | 3 |
| 15 | Mutiara | 4 | 4 | 3 | 3 | 4 | 3 | 3 | 4 | 2 | 4 |
| 16 | Muhammad Miftah | 4 | 3 | 4 | 5 | 4 | 2 | 4 | 2 | 1 | 4 |
| 17 | Heri Heryanto | 3 | 4 | 3 | 3 | 4 | 3 | 3 | 3 | 1 | 3 |
| 18 | Yeni Afrianti | 4 | 4 | 4 | 3 | 3 | 3 | 4 | 4 | 4 | 4 |
| 19 | Amanda | 4 | 4 | 3 | 2 | 2 | 4 | 3 | 4 | 1 | 3 |
| 20 | Najwa | 5 | 3 | 4 | 4 | 3 | 2 | 4 | 3 | 1 | 4 |
| 21 | Bagus Rudi Wiliyono | 5 | 5 | 2 | 1 | 2 | 4 | 2 | 4 | 3 | 2 |
| 22 | Fitri | 3 | 3 | 3 | 3 | 3 | 2 | 3 | 3 | 2 | 3 |
| 23 | Ida ayu putu jasmine | 3 | 4 | 4 | 3 | 3 | 2 | 4 | 4 | 2 | 3 |
| 24 | Elpram | 5 | 3 | 3 | 2 | 2 | 3 | 2 | 3 | 1 | 3 |
| 25 | bram | 4 | 3 | 2 | 2 | 3 | 3 | 3 | 3 | 2 | 2 |

### 4.3 Sampel 3 (kolom AF–AO)

| ID | Nama panelis | padat | kompak | lembut | juicy | kenyal | keras | mudah | menyatu | offflavor | overall |
|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | Fadil | 4 | 4 | 4 | 4 | 4 | 2 | 4 | 4 | 1 | 4 |
| 2 | Nia Hanjani | 3 | 3 | 3 | 4 | 4 | 3 | 3 | 4 | 2 | 4 |
| 3 | Riyadi | 4 | 3 | 4 | 4 | 4 | 2 | 3 | 3 | 3 | 3 |
| 4 | Deny Christine Sidabutar | 4 | 4 | 4 | 4 | 4 | 3 | 4 | 4 | 2 | 4 |
| 5 | Familia Nurvitasari | 4 | 3 | 3 | 2 | 3 | 3 | 3 | 3 | 3 | 3 |
| 6 | Handaru | 2 | 3 | 3 | 4 | 4 | 2 | 4 | 3 | 1 | 3 |
| 7 | Wanda | 4 | 4 | 4 | 4 | 4 | 3 | 4 | 4 | 2 | 4 |
| 8 | Andreas HM | 4 | 4 | 4 | 4 | 3 | 3 | 3 | 4 | 2 | 5 |
| 9 | Silvi | 4 | 4 | 4 | 4 | 4 | 2 | 4 | 4 | 1 | 4 |
| 10 | Ratu | 4 | 4 | 4 | 4 | 3 | 2 | 4 | 2 | 1 | 4 |
| 11 | Abhelia Nafhal | 4 | 4 | 4 | 4 | 4 | 3 | 4 | 4 | 1 | 4 |
| 12 | Rixo Trisno Utomo | 3 | 4 | 3 | 4 | 4 | 3 | 4 | 4 | 1 | 3 |
| 13 | Fajar | 4 | 4 | 3 | 4 | 4 | 3 | 3 | 3 | 1 | 4 |
| 14 | Sylvia | 5 | 5 | 5 | 4 | 5 | 2 | 4 | 5 | 2 | 5 |
| 15 | Mutiara | 4 | 4 | 4 | 4 | 4 | 3 | 3 | 3 | 2 | 4 |
| 16 | Muhammad Miftah | 3 | 2 | 4 | 5 | 4 | 2 | 4 | 2 | 1 | 3 |
| 17 | Heri Heryanto | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 1 | 3 |
| 18 | Yeni Afrianti | 5 | 4 | 4 | 5 | 4 | 3 | 4 | 4 | 5 | 5 |
| 19 | Amanda | 2 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 5 | 3 |
| 20 | Najwa | 4 | 4 | 4 | 4 | 3 | 2 | 4 | 3 | 1 | 4 |
| 21 | Bagus Rudi Wiliyono | 4 | 4 | 4 | 4 | 3 | 2 | 4 | 5 | 1 | 4 |
| 22 | Fitri | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 2 | 3 |
| 23 | Ida ayu putu jasmine | 4 | 3 | 3 | 2 | 3 | 3 | 3 | 3 | 2 | 4 |
| 24 | Elpram | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 1 | 4 |
| 25 | bram | 3 | 3 | 4 | 4 | 3 | 3 | 3 | 3 | 2 | 4 |

## 5. Ranking kesukaan dan alasan

Rank 1 = paling disukai. `Urutan (kolom AP)` adalah isi mentah dari Excel; Rank 1/2/3 diurai dari kolom itu (lihat catatan penting no. 2).

| ID | Nama panelis | Urutan (kolom AP) | Rank 1 | Rank 2 | Rank 3 | Alasan memilih Rank 1 |
|---:|---|---|:-:|:-:|:-:|---|
| 1 | Fadil | C;B;A; | C | B | A | Teksur paling lembut dan juicy |
| 2 | Nia Hanjani | C;A;B; | C | A | B | Paling enak diantara yg lain dari segi tekstur dan rasa |
| 3 | Riyadi | B;A;C; | B | A | C | Rasa oke dan tekstur oke |
| 4 | Deny Christine Sidabutar | C;A;B; | C | A | B | tekstur kenyal dan isian lembut, isian padat dan juicy |
| 5 | Familia Nurvitasari | A;B;C; | A | B | C | Over all tidak terlalu signifikan bedanya |
| 6 | Handaru | A;B;C; | A | B | C | Lembut dan cukup juicy |
| 7 | Wanda | C;A;B; | C | A | B | Lbh kompak.. Menyatu.. Padat ., kenyal.. |
| 8 | Andreas HM | B;A;C; | B | A | C | Rasa dan tekstur nya enak dan pas |
| 9 | Silvi | A;C;B; | A | C | B | Berdasarkan rasa gurih asin yg lebih dominan dan tekstur juicy kami roll |
| 10 | Ratu | C;B;A; | C | B | A | Isiannya lebih padat tapi lunak, juicy, rasanya oke |
| 11 | Abhelia Nafhal | A;C;B; | A | C | B | Produk tersebut padat dna kenyal tapi mudah dikunyah serta juicy |
| 12 | Rixo Trisno Utomo | A;C;B; | A | C | B | Dari tekstur kepadatan dan kekenyalan paling pas, kulit luarnya juga garing |
| 13 | Fajar | A;B;C; | A | B | C | Secara keseluruhan tekstur dan rasa sudah terbaik, hanya tekstur kulitnya alot |
| 14 | Sylvia | C;B;A; | C | B | A | Tingkat kepadatan dan kekenyalan sudah oke tapi masih ada bau asing pas ditelan |
| 15 | Mutiara | C;A;B; | C | A | B | Tekstur ok |
| 16 | Muhammad Miftah | B;C;A; | B | C | A | Aromanya sangat tercium, teksturnya lembut padat & sangat juicy, rasa gurih manis asinnya cukup terasa |
| 17 | Heri Heryanto | B;A;C; | B | A | C | B Lebih kenyal dan padat. |
| 18 | Yeni Afrianti | C;B;A; | C | B | A | paling juicy, lembut, kenyal |
| 19 | Amanda | A;C;B; | A | C | B | 715 ada rasa tengiknya |
| 20 | Najwa | B;C;A; | B | C | A | 946 dari kulit dan isi mudah digigit sementara 715 dan 203 kulutnya agak sulit |
| 21 | Bagus Rudi Wiliyono | C;A;B; | C | A | B | Secara urutan memang yang nomor 1 paling pas dan paling mendekati existing terutama tingkat kepadatannnya |
| 22 | Fitri | C;B;A; | C | B | A | Lebih padat dan kenyaal |
| 23 | Ida ayu putu jasmine | C;B;A; | C | B | A | Sample 715 tidak terlalu juicy dibandingkan 2 sample lainnya dan isian yg padat |
| 24 | Elpram | B;A;C; | B | A | C | paling enak menurut saya |
| 25 | bram | C;A;B; | C | A | B | juicy tapi tetap berisi |

## 6. Baris ringkasan dari Excel (baris 27)

| Sel | Rumus | Nilai tersimpan | Arti |
|---|---|---:|---|
| L27 | `=AVERAGE(L2:L26)` | 3.4 | Rata-rata Kepadatan, Sampel 1 |
| V27 | `=AVERAGE(V2:V26)` | 3.72 | Rata-rata Kepadatan, Sampel 2 |
| AF27 | `=AVERAGE(AF2:AF26)` | 3.64 | Rata-rata Kepadatan, Sampel 3 |

## 7. Spesifikasi layout Excel asli (untuk export balik)

### 7.1 Sheet

| Properti | Nilai |
|---|---|
| Nama sheet | `Sheet1` (satu-satunya sheet, visible) |
| Rentang | A1:AT27 |
| Baris | 1 = header; 2–26 = data panelis (ID 1–25); 27 = rata-rata Kepadatan |
| Font | Calibri 11 di semua sel; tanpa bold, tanpa warna isi, tanpa border |
| Tinggi baris 1 | 150 pt, teks header `wrap text` aktif; baris lain tinggi default |
| Lebar kolom | A = 20; AP ≈ 27,28; AQ = 20; kolom lain = 13 |
| Freeze pane / autofilter / tabel / conditional formatting / data validation | Tidak ada |
| Merged cells / gambar / chart | Tidak ada |

### 7.2 Peta kolom

| Kolom | Isi | Tipe / format |
|---|---|---|
| A | ID (1–25) | Angka, General |
| B, C | Waktu mulai, Waktu selesai | Datetime, format `m/d/yy h:mm:ss` |
| D | Email (selalu `anonymous`) | Teks |
| E | Nama (kosong semua) | Teks |
| F | Waktu terakhir diubah (kosong semua) | Format `m/d/yy h:mm:ss` |
| G | Tanggal Panel | Angka serial Excel `46205` (= 2026-07-02), format General (tampil sebagai angka, bukan tanggal) |
| H | Nama Panelis | Teks |
| I | Jenis Kelamin | Teks (`Laki - Laki` / `Perempuan`) |
| J | Usia | Teks berprefiks kategori: `1. 21 - 25 tahun`, `2. 26 - 30 tahun`, `3. 31 - 35 tahun`, `4. 36 - 40 tahun` |
| K | Departemen | Teks bebas |
| L–U | 10 atribut Sampel 1 | Bilangan bulat 1–5 |
| V–AE | 10 atribut Sampel 2 | Bilangan bulat 1–5 |
| AF–AO | 10 atribut Sampel 3 | Bilangan bulat 1–5 |
| AP | Urutan ranking, mis. `C;B;A;` | Teks |
| AQ, AR, AS | Rank 1, Rank 2, Rank 3 | Rumus `=LEFT(AP{r},8)`, `=MID(AP{r},10,8)`, `=MID(AP{r},19,8)` untuk baris 2–26 |
| AT | Alasan memilih Rank 1 | Teks bebas |

### 7.3 Teks header baris 1

Kolom A–K dan AQ–AS berisi judul pendek (`ID`, `Waktu mulai`, `Waktu selesai`, `Email`, `Nama`, `Waktu terakhir diubah`, `Tanggal Panel`, `Nama Panelis`, `Jenis Kelamin`, `Usia`, `Departemen`, `Rank 1`, `Rank 2`, `Rank 3`).

Kolom L–AO: pertanyaan (bagian 2), baris baru, lalu `Skala:` diikuti label 1–5 yang disambung tanpa pemisah, mis. `Skala:1 = Sangat tidak padat2 = Tidak padat3 = Cukup padat4 = Padat5 = Sangat padat`. Header sampel 2 dan 3 memakai akhiran angka tambahan persis seperti ini:

| Kolom | Akhiran pada header |
|---|---|
| L–U (Sampel 1) | tanpa akhiran |
| V (padat, Sampel 2) | `3` |
| W–AE (kompak sampai overall, Sampel 2) | `2` |
| AF (padat, Sampel 3) | `5` |
| AG–AO (kompak sampai overall, Sampel 3) | `3` |

Kolom AP: `Silakan urutkan sampel berikut berdasarkan tingkat kesukaan Anda,` baris baru `dimulai dari yang paling disukai (ranking 1) hingga yang paling tidak disukai (ranking terakhir).` Kolom AT: `Apa alasan Anda memilih sampel produk tersebut dengan Ranking 1 (paling disukai)?` (ada spasi non-breaking di beberapa tempat).

### 7.4 Nilai tersimpan rumus (cache)

`AQ` menyimpan seluruh string AP, `AR` dan `AS` kosong, `L27 = 3.4`, `V27 = 3.72`, `AF27 = 3.64`. Saat export balik, pertahankan rumus apa adanya atau perbaiki rumus ranking (mis. `=LEFT(AP2,1)`, `=MID(AP2,3,1)`, `=MID(AP2,5,1)`) bila memang itu yang diinginkan.
