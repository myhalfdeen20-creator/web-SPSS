# Hasil SPSS Konsistensi Kaniroll — One-Way ANOVA + Duncan

> Hasil ekspor dari `Hasil_SPSS_Konsistensi_Kaniroll.xlsx` (output IBM SPSS yang ditempel ke Excel). Berisi syntax, Descriptives, ANOVA, Duncan post hoc, dan 10 means plot. Angka di bagian 5 ditulis dengan presisi penuh seperti tersimpan di sel Excel (Excel menampilkannya dibulatkan, lihat bagian 6). Bagian 6 memuat spesifikasi layout Excel asli untuk export balik.

## 1. Ringkasan

| Item | Nilai |
|---|---|
| Analisis | `ONEWAY` (One-Way ANOVA) 10 variabel tekstur menurut `Nama_produk`, dengan `/STATISTICS DESCRIPTIVES`, `/PLOT MEANS`, dan `/POSTHOC=DUNCAN ALPHA(0.05)` |
| Output dibuat | 02-JUL-2026 15:13:50 |
| Dataset | `Uji Deskriptif 3 kode.sav` (DataSet1), 75 baris |
| Kelompok | 3 produk × 25 data: Kaniroll 203, Kaniroll 946, Kaniroll 715 |
| Derajat bebas ANOVA | Between = 2, Within = 72, Total = 74 |
| Variabel | 10 (lihat bagian 2) |
| Taraf uji | α = 0,05 |
| Sheet | `Sheet1` (output SPSS, A1:J235 + 10 gambar di baris 237–246), `Sheet2` (daftar 10 label variabel) |

### Catatan penting

1. **Kode produk cocok dengan file uji deskriptif sebelumnya.** Rata-rata dan standar deviasi di Descriptives identik dengan hitungan ulang dari `UJI DESKRIPTIF - KANI ROLL - 01 Juli 2026 (1-25).xlsx` untuk semua 30 kombinasi atribut × sampel. Jadi **Kaniroll 203 = Sampel 1 (kolom L–U), Kaniroll 946 = Sampel 2 (V–AE), Kaniroll 715 = Sampel 3 (AF–AO)**. Pemetaan huruf ranking A/B/C ke kode ini belum dinyatakan di file mana pun; dugaan A = 203, B = 946, C = 715 konsisten dengan komentar panelis tetapi belum dikonfirmasi.
2. **Hasil yang signifikan pada α = 0,05** (Sig. di tabel ANOVA < 0,05): Kelembutan Isian, Juiciness Isian, dan Overall Tekstur. Tujuh variabel lain tidak berbeda nyata. Ringkasan lengkap ada di bagian 4.
3. **Duncan:** produk yang berada di subset yang sama tidak berbeda nyata pada α = 0,05. Catatan kaki SPSS yang sama muncul di setiap tabel Duncan: `Means for groups in homogeneous subsets are displayed.` dan `a. Uses Harmonic Mean Sample Size = 25.000.`
4. **Off Flavor:** skor tinggi berarti rasa asing lebih kuat (1 = tidak ada, 5 = sangat kuat), jadi nilai rendah lebih baik.
5. **Sumbu-Y means plot dipotong mengikuti rentang rata-rata** (tidak mulai dari 1), sehingga selisih kecil tampak besar. Contoh: plot Off Flavor hanya mencakup sekitar 1,80–1,84. Bandingkan angkanya, bukan kemiringan garisnya.
6. **Catatan metodologi (ditambahkan saat ekspor, bukan bagian dari output SPSS):** `ONEWAY` memperlakukan 75 baris sebagai 3 kelompok independen (N = 25 per produk). Menurut file uji deskriptif, 25 panelis yang sama menilai ketiga sampel, sehingga datanya sebenarnya berpasangan.
7. Output SPSS menampilkan nama variabel hanya di baris pertama tiap kelompok (sel digabung). Di tabel Markdown di bawah, nama variabel diulang di setiap baris supaya mudah dibaca AI.

## 2. Pemetaan variabel dan produk

Urutan variabel sama di syntax, Descriptives, ANOVA, Duncan, dan means plot. Kolom terakhir menunjukkan kode atribut yang sepadan di file uji deskriptif (rata-ratanya identik).

| No | Variabel SPSS | Label di output SPSS | Label di Sheet2 | Kode atribut di file uji deskriptif |
|---:|---|---|---|---|
| 1 | `Padat_isian` | Padat isian | Kepadatan isian | padat |
| 2 | `Kekompakan_Isian_saat_digigit` | Kekompakan Isian saat digigit | Kekompakan Isian saat digigit | kompak |
| 3 | `Kelembutan_Isian` | Kelembutan Isian | Kelembutan Isian | lembut |
| 4 | `Juiciness_Isian` | Juiciness Isian | Juiciness Isian | juicy |
| 5 | `Kekenyalan_Isian` | Kekenyalan Isian | Kekenyalan Isian | kenyal |
| 6 | `Kekerasan_Isian` | Kekerasan Isian | Kekerasan Isian | keras |
| 7 | `Biteability_Kemudahan_Digigit` | Biteability Kemudahan Digigit | Biteability/ Kemudahan Digigit | mudah |
| 8 | `Kerekatan_Cohesiveness` | Kerekatan Cohesiveness | Kerekatan/Cohesiveness isian | menyatu |
| 9 | `Off_Flavor` | Off Flavor | Off Flavor (Rasa Asing) | offflavor |
| 10 | `Overall_Tekstur` | Overall Tekstur | Overall Penerimaan Tekstur | overall |

| Produk di SPSS | Sampel di file uji deskriptif | Kolom di Excel uji deskriptif |
|---|---|---|
| Kaniroll 203 | Sampel 1 | L–U |
| Kaniroll 946 | Sampel 2 | V–AE |
| Kaniroll 715 | Sampel 3 | AF–AO |

## 3. Skala atribut

Semua atribut dinilai 1–5. Skor 3 = cukup/sedang. Arah skala per atribut ada di bagian 2 file uji deskriptif; untuk `Kekerasan Isian` 1 = sangat lunak dan 5 = sangat keras, untuk `Off Flavor` 1 = tidak ada dan 5 = sangat kuat.

## 4. Ringkasan hasil (diambil dari tabel bagian 5)

Rata-rata dibulatkan 2 desimal, F dan Sig. 3 desimal (sama seperti tampilan SPSS). Nomor subset mengikuti tabel Duncan; produk dalam satu subset tidak berbeda nyata.

| No | Variabel | Mean 203 | Mean 946 | Mean 715 | F | Sig. | Sig. < 0,05 | Duncan (subset berisi kode produk) |
|---:|---|---:|---:|---:|---:|---:|:-:|---|
| 1 | Padat isian | 3.40 | 3.72 | 3.64 | 1.224 | 0.300 | Tidak | S1: 203, 715, 946 |
| 2 | Kekompakan Isian saat digigit | 3.56 | 3.64 | 3.56 | 0.120 | 0.887 | Tidak | S1: 203, 715, 946 |
| 3 | Kelembutan Isian | 3.72 | 3.16 | 3.64 | 5.864 | 0.004 | Ya | S1: 946; S2: 715, 203 |
| 4 | Juiciness Isian | 3.48 | 3.04 | 3.76 | 4.965 | 0.010 | Ya | S1: 946, 203; S2: 203, 715 |
| 5 | Kekenyalan Isian | 3.56 | 3.28 | 3.60 | 1.396 | 0.254 | Tidak | S1: 946, 203, 715 |
| 6 | Kekerasan Isian | 2.40 | 2.80 | 2.64 | 2.297 | 0.108 | Tidak | S1: 203, 715; S2: 715, 946 |
| 7 | Biteability Kemudahan Digigit | 3.64 | 3.32 | 3.52 | 1.327 | 0.272 | Tidak | S1: 946, 715, 203 |
| 8 | Kerekatan Cohesiveness | 3.64 | 3.40 | 3.44 | 0.877 | 0.420 | Tidak | S1: 946, 715, 203 |
| 9 | Off Flavor | 1.80 | 1.80 | 1.84 | 0.012 | 0.988 | Tidak | S1: 203, 946, 715 |
| 10 | Overall Tekstur | 3.48 | 3.24 | 3.80 | 3.861 | 0.026 | Ya | S1: 946, 203; S2: 203, 715 |

## 5. Salinan output SPSS

### 5.1 Syntax (Sheet1, baris 1–18)

```spss
GET
  FILE='C:\Users\febriasari.saputri\Documents\RUBI\Uji Deskriptif 3 kode.sav'.
DATASET NAME DataSet1 WINDOW=FRONT.
DATASET ACTIVATE DataSet1.

SAVE OUTFILE='C:\Users\febriasari.saputri\Documents\RUBI\Uji Deskriptif 3 kode.sav'
  /COMPRESSED.
DATASET ACTIVATE DataSet1.

SAVE OUTFILE='C:\Users\febriasari.saputri\Documents\RUBI\Uji Deskriptif 3 kode.sav'
  /COMPRESSED.
ONEWAY Padat_isian Kekompakan_Isian_saat_digigit Kelembutan_Isian Juiciness_Isian Kekenyalan_Isian
    Kekerasan_Isian Biteability_Kemudahan_Digigit Kerekatan_Cohesiveness Off_Flavor Overall_Tekstur BY
    Nama_produk
  /STATISTICS DESCRIPTIVES
  /PLOT MEANS
  /MISSING ANALYSIS
  /POSTHOC=DUNCAN ALPHA(0.05).
```

### 5.2 Notes (Sheet1, baris 21–36)

Judul output: `Oneway`.

| Bagian | Item | Nilai |
|---|---|---|
| Output Created |  | 02-JUL-2026 15:13:50 |
| Comments |  |  |
| Input | Data | `C:\Users\febriasari.saputri\Documents\RUBI\Uji Deskriptif 3 kode.sav` |
|  | Active Dataset | DataSet1 |
|  | Filter | <none> |
|  | Weight | <none> |
|  | Split File | <none> |
|  | N of Rows in Working Data File | 75 |
| Missing Value Handling | Definition of Missing | User-defined missing values are treated as missing. |
|  | Cases Used | Statistics for each analysis are based on cases with no missing data for any variable in the analysis. |
| Syntax |  | `ONEWAY Padat_isian Kekompakan_Isian_saat_digigit Kelembutan_Isian Juiciness_Isian Kekenyalan_Isian     Kekerasan_Isian Biteability_Kemudahan_Digigit Kerekatan_Cohesiveness Off_Flavor Overall_Tekstur BY     Nama_produk   /STATISTICS DESCRIPTIVES   /PLOT MEANS   /MISSING ANALYSIS   /POSTHOC=DUNCAN ALPHA(0.05).` |
| Resources | Processor Time | 00:00:03.45 |
|  | Elapsed Time | 00:00:02.63 |

Baris 39 berisi label dataset: `[DataSet1] C:\Users\febriasari.saputri\Documents\RUBI\Uji Deskriptif 3 kode.sav`

### 5.3 Descriptives (Sheet1, baris 41–83)

Kolom `CI 95% bawah/atas` = 95% Confidence Interval for Mean (Lower Bound / Upper Bound).

| Variabel | Produk | N | Mean | Std. Deviation | Std. Error | CI 95% bawah | CI 95% atas | Minimum | Maximum |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Padat isian | Kaniroll 203 | 25 | 3.4 | 0.645497224367903 | 0.129099444873581 | 3.13355184141846 | 3.66644815858154 | 2 | 4 |
| Padat isian | Kaniroll 946 | 25 | 3.72 | 0.842614977317636 | 0.168522995463527 | 3.3721856320616 | 4.0678143679384 | 2 | 5 |
| Padat isian | Kaniroll 715 | 25 | 3.64 | 0.757187779440036 | 0.151437555888007 | 3.3274482462263 | 3.9525517537737 | 2 | 5 |
| Padat isian | Total | 75 | 3.58666666666667 | 0.755043104789448 | 0.0871848679599918 | 3.41294702513481 | 3.76038630819852 | 2 | 5 |
| Kekompakan Isian saat digigit | Kaniroll 203 | 25 | 3.56 | 0.711805216802087 | 0.142361043360417 | 3.26618124737659 | 3.85381875262341 | 2 | 5 |
| Kekompakan Isian saat digigit | Kaniroll 946 | 25 | 3.64 | 0.637704215656966 | 0.127540843131393 | 3.37676863731231 | 3.90323136268769 | 3 | 5 |
| Kekompakan Isian saat digigit | Kaniroll 715 | 25 | 3.56 | 0.650640709864771 | 0.130128141972954 | 3.29142871495471 | 3.82857128504529 | 2 | 5 |
| Kekompakan Isian saat digigit | Total | 75 | 3.58666666666667 | 0.659511148469042 | 0.0761537878204321 | 3.43492693211171 | 3.73840640122163 | 2 | 5 |
| Kelembutan Isian | Kaniroll 203 | 25 | 3.72 | 0.613731754650732 | 0.122746350930146 | 3.4666639828702 | 3.9733360171298 | 3 | 5 |
| Kelembutan Isian | Kaniroll 946 | 25 | 3.16 | 0.687992248018343 | 0.137598449603669 | 2.87601075778076 | 3.44398924221924 | 2 | 4 |
| Kelembutan Isian | Kaniroll 715 | 25 | 3.64 | 0.568624070307733 | 0.113724814061547 | 3.40528351983698 | 3.87471648016302 | 3 | 5 |
| Kelembutan Isian | Total | 75 | 3.50666666666667 | 0.665223663531689 | 0.076813412242266 | 3.35361260176072 | 3.65972073157261 | 2 | 5 |
| Juiciness Isian | Kaniroll 203 | 25 | 3.48 | 0.770281333886089 | 0.154056266777218 | 3.16204349258874 | 3.79795650741126 | 2 | 5 |
| Juiciness Isian | Kaniroll 946 | 25 | 3.04 | 0.934523051258412 | 0.186904610251682 | 2.65424784373993 | 3.42575215626007 | 1 | 5 |
| Juiciness Isian | Kaniroll 715 | 25 | 3.76 | 0.723417813807024 | 0.144683562761405 | 3.46138780292554 | 4.05861219707446 | 2 | 5 |
| Juiciness Isian | Total | 75 | 3.42666666666667 | 0.85697982147447 | 0.0989555061236725 | 3.22949351662765 | 3.62383981670569 | 1 | 5 |
| Kekenyalan Isian | Kaniroll 203 | 25 | 3.56 | 0.506622805119022 | 0.101324561023804 | 3.35087638424539 | 3.76912361575461 | 3 | 4 |
| Kekenyalan Isian | Kaniroll 946 | 25 | 3.28 | 1.02143689640297 | 0.204287379280594 | 2.85837157174405 | 3.70162842825595 | 2 | 5 |
| Kekenyalan Isian | Kaniroll 715 | 25 | 3.6 | 0.577350269189626 | 0.115470053837925 | 3.36168152197281 | 3.83831847802719 | 3 | 5 |
| Kekenyalan Isian | Total | 75 | 3.48 | 0.741802042508829 | 0.0856559217855773 | 3.30932685022246 | 3.65067314977754 | 2 | 5 |
| Kekerasan Isian | Kaniroll 203 | 25 | 2.4 | 0.763762615825973 | 0.152752523165195 | 2.08473428715432 | 2.71526571284568 | 1 | 4 |
| Kekerasan Isian | Kaniroll 946 | 25 | 2.8 | 0.707106781186547 | 0.14142135623731 | 2.50812066627835 | 3.09187933372165 | 2 | 4 |
| Kekerasan Isian | Kaniroll 715 | 25 | 2.64 | 0.489897948556636 | 0.0979795897113271 | 2.4377800657259 | 2.8422199342741 | 2 | 3 |
| Kekerasan Isian | Total | 75 | 2.61333333333333 | 0.675704503889516 | 0.0780236354426509 | 2.45786784606174 | 2.76879882060492 | 1 | 4 |
| Biteability Kemudahan Digigit | Kaniroll 203 | 25 | 3.64 | 0.810349718742881 | 0.162069943748576 | 3.3055040762142 | 3.9744959237858 | 2 | 5 |
| Biteability Kemudahan Digigit | Kaniroll 946 | 25 | 3.32 | 0.748331477354788 | 0.149666295470958 | 3.01110394805332 | 3.62889605194668 | 2 | 4 |
| Biteability Kemudahan Digigit | Kaniroll 715 | 25 | 3.52 | 0.509901951359279 | 0.101980390271856 | 3.30952281920367 | 3.73047718079633 | 3 | 4 |
| Biteability Kemudahan Digigit | Total | 75 | 3.49333333333333 | 0.704681897437827 | 0.0813696566357572 | 3.33120075329868 | 3.65546591336798 | 2 | 5 |
| Kerekatan Cohesiveness | Kaniroll 203 | 25 | 3.64 | 0.568624070307733 | 0.113724814061547 | 3.40528351983698 | 3.87471648016302 | 3 | 5 |
| Kerekatan Cohesiveness | Kaniroll 946 | 25 | 3.4 | 0.707106781186548 | 0.14142135623731 | 3.10812066627835 | 3.69187933372165 | 2 | 5 |
| Kerekatan Cohesiveness | Kaniroll 715 | 25 | 3.44 | 0.768114574786861 | 0.153622914957372 | 3.1229378867864 | 3.7570621132136 | 2 | 5 |
| Kerekatan Cohesiveness | Total | 75 | 3.49333333333333 | 0.685236856531776 | 0.0791243367154548 | 3.33567465090048 | 3.65099201576619 | 2 | 5 |
| Off Flavor | Kaniroll 203 | 25 | 1.8 | 1.04083299973307 | 0.208166599946613 | 1.37036525379122 | 2.22963474620878 | 1 | 4 |
| Off Flavor | Kaniroll 946 | 25 | 1.8 | 1 | 0.2 | 1.38722028767442 | 2.21277971232558 | 1 | 4 |
| Off Flavor | Kaniroll 715 | 25 | 1.84 | 1.14309521329882 | 0.228619042659763 | 1.36815348669377 | 2.31184651330623 | 1 | 5 |
| Off Flavor | Total | 75 | 1.81333333333333 | 1.04872294712179 | 0.121096095165221 | 1.57204409662011 | 2.05462257004656 | 1 | 5 |
| Overall Tekstur | Kaniroll 203 | 25 | 3.48 | 0.653197264742181 | 0.130639452948436 | 3.21037342096787 | 3.74962657903213 | 3 | 5 |
| Overall Tekstur | Kaniroll 946 | 25 | 3.24 | 0.830662386291807 | 0.166132477258361 | 2.89711941914679 | 3.58288058085321 | 2 | 5 |
| Overall Tekstur | Kaniroll 715 | 25 | 3.8 | 0.645497224367903 | 0.129099444873581 | 3.53355184141846 | 4.06644815858154 | 3 | 5 |
| Overall Tekstur | Total | 75 | 3.50666666666667 | 0.74204489798841 | 0.0856839643208794 | 3.33593764091782 | 3.67739569241552 | 2 | 5 |

### 5.4 ANOVA (Sheet1, baris 85–116)

`F` dan `Sig.` hanya ada di baris Between Groups, `Mean Square` tidak ada di baris Total (kosong di sumber).

| Variabel | Sumber | Sum of Squares | df | Mean Square | F | Sig. |
|---|---|---:|---:|---:|---:|---:|
| Padat isian | Between Groups | 1.38666666666667 | 2 | 0.693333333333335 | 1.22352941176471 | 0.300232885079386 |
| Padat isian | Within Groups | 40.8 | 72 | 0.566666666666667 |  |  |
| Padat isian | Total | 42.1866666666667 | 74 |  |  |  |
| Kekompakan Isian saat digigit | Between Groups | 0.106666666666667 | 2 | 0.0533333333333334 | 0.119700748129676 | 0.887362069443092 |
| Kekompakan Isian saat digigit | Within Groups | 32.08 | 72 | 0.445555555555556 |  |  |
| Kekompakan Isian saat digigit | Total | 32.1866666666667 | 74 |  |  |  |
| Kelembutan Isian | Between Groups | 4.58666666666667 | 2 | 2.29333333333333 | 5.86363636363637 | 0.00437280237407577 |
| Kelembutan Isian | Within Groups | 28.16 | 72 | 0.391111111111111 |  |  |
| Kelembutan Isian | Total | 32.7466666666667 | 74 |  |  |  |
| Juiciness Isian | Between Groups | 6.58666666666666 | 2 | 3.29333333333333 | 4.96482412060301 | 0.00955191881160604 |
| Juiciness Isian | Within Groups | 47.76 | 72 | 0.663333333333333 |  |  |
| Juiciness Isian | Total | 54.3466666666667 | 74 |  |  |  |
| Kekenyalan Isian | Between Groups | 1.52 | 2 | 0.760000000000001 | 1.39591836734694 | 0.254225269797522 |
| Kekenyalan Isian | Within Groups | 39.2 | 72 | 0.544444444444444 |  |  |
| Kekenyalan Isian | Total | 40.72 | 74 |  |  |  |
| Kekerasan Isian | Between Groups | 2.02666666666667 | 2 | 1.01333333333333 | 2.29722921914358 | 0.107861207424264 |
| Kekerasan Isian | Within Groups | 31.76 | 72 | 0.441111111111111 |  |  |
| Kekerasan Isian | Total | 33.7866666666667 | 74 |  |  |  |
| Biteability Kemudahan Digigit | Between Groups | 1.30666666666667 | 2 | 0.653333333333335 | 1.3273137697517 | 0.271598571475942 |
| Biteability Kemudahan Digigit | Within Groups | 35.44 | 72 | 0.492222222222222 |  |  |
| Biteability Kemudahan Digigit | Total | 36.7466666666667 | 74 |  |  |  |
| Kerekatan Cohesiveness | Between Groups | 0.826666666666668 | 2 | 0.413333333333334 | 0.877358490566039 | 0.420278372287949 |
| Kerekatan Cohesiveness | Within Groups | 33.92 | 72 | 0.471111111111111 |  |  |
| Kerekatan Cohesiveness | Total | 34.7466666666667 | 74 |  |  |  |
| Off Flavor | Between Groups | 0.0266666666666667 | 2 | 0.0133333333333334 | 0.0117994100294985 | 0.988271840614698 |
| Off Flavor | Within Groups | 81.36 | 72 | 1.13 |  |  |
| Off Flavor | Total | 81.3866666666667 | 74 |  |  |  |
| Overall Tekstur | Between Groups | 3.94666666666666 | 2 | 1.97333333333333 | 3.86086956521739 | 0.0255391452331556 |
| Overall Tekstur | Within Groups | 36.8 | 72 | 0.511111111111111 |  |  |
| Overall Tekstur | Total | 40.7466666666667 | 74 |  |  |  |

### 5.5 Post Hoc Tests — Homogeneous Subsets, Duncan (Sheet1, baris 119–233)

Tiap tabel: `Subset for alpha = 0.05`. Sel kosong berarti produk tidak masuk subset itu. Baris `Sig.` memberi nilai signifikansi di dalam tiap subset. Catatan kaki sama untuk semua tabel (lihat catatan penting no. 3).

#### 5.5.1 Padat isian — Duncan (catatan a)

| Nama Produk | N | Subset 1 |
|---|---:|---:|
| Kaniroll 203 | 25 | 3.4 |
| Kaniroll 715 | 25 | 3.64 |
| Kaniroll 946 | 25 | 3.72 |
| **Sig.** |  | 0.160713473272022 |

#### 5.5.2 Kekompakan Isian saat digigit — Duncan (catatan a)

| Nama Produk | N | Subset 1 |
|---|---:|---:|
| Kaniroll 203 | 25 | 3.56 |
| Kaniroll 715 | 25 | 3.56 |
| Kaniroll 946 | 25 | 3.64 |
| **Sig.** |  | 0.693255746951129 |

#### 5.5.3 Kelembutan Isian — Duncan (catatan a)

| Nama Produk | N | Subset 1 | Subset 2 |
|---|---:|---:|---:|
| Kaniroll 946 | 25 | 3.16 |  |
| Kaniroll 715 | 25 |  | 3.64 |
| Kaniroll 203 | 25 |  | 3.72 |
| **Sig.** |  | 1 | 0.652436331134374 |

#### 5.5.4 Juiciness Isian — Duncan (catatan a)

| Nama Produk | N | Subset 1 | Subset 2 |
|---|---:|---:|---:|
| Kaniroll 946 | 25 | 3.04 |  |
| Kaniroll 203 | 25 | 3.48 | 3.48 |
| Kaniroll 715 | 25 |  | 3.76 |
| **Sig.** |  | 0.0601118722275338 | 0.228154355809534 |

#### 5.5.5 Kekenyalan Isian — Duncan (catatan a)

| Nama Produk | N | Subset 1 |
|---|---:|---:|
| Kaniroll 946 | 25 | 3.28 |
| Kaniroll 203 | 25 | 3.56 |
| Kaniroll 715 | 25 | 3.6 |
| **Sig.** |  | 0.152390934420535 |

#### 5.5.6 Kekerasan Isian — Duncan (catatan a)

| Nama Produk | N | Subset 1 | Subset 2 |
|---|---:|---:|---:|
| Kaniroll 203 | 25 | 2.4 |  |
| Kaniroll 715 | 25 | 2.64 | 2.64 |
| Kaniroll 946 | 25 |  | 2.8 |
| **Sig.** |  | 0.205497392857979 | 0.397189092326896 |

#### 5.5.7 Biteability Kemudahan Digigit — Duncan (catatan a)

| Nama Produk | N | Subset 1 |
|---|---:|---:|
| Kaniroll 946 | 25 | 3.32 |
| Kaniroll 715 | 25 | 3.52 |
| Kaniroll 203 | 25 | 3.64 |
| **Sig.** |  | 0.132204167300558 |

#### 5.5.8 Kerekatan Cohesiveness — Duncan (catatan a)

| Nama Produk | N | Subset 1 |
|---|---:|---:|
| Kaniroll 946 | 25 | 3.4 |
| Kaniroll 715 | 25 | 3.44 |
| Kaniroll 203 | 25 | 3.64 |
| **Sig.** |  | 0.248955291377477 |

#### 5.5.9 Off Flavor — Duncan (catatan a)

| Nama Produk | N | Subset 1 |
|---|---:|---:|
| Kaniroll 203 | 25 | 1.8 |
| Kaniroll 946 | 25 | 1.8 |
| Kaniroll 715 | 25 | 1.84 |
| **Sig.** |  | 0.901466260583755 |

#### 5.5.10 Overall Tekstur — Duncan (catatan a)

| Nama Produk | N | Subset 1 | Subset 2 |
|---|---:|---:|---:|
| Kaniroll 946 | 25 | 3.24 |  |
| Kaniroll 203 | 25 | 3.48 | 3.48 |
| Kaniroll 715 | 25 |  | 3.8 |
| **Sig.** |  | 0.239174404701387 | 0.117915585781698 |

### 5.6 Means Plots (Sheet1, baris 235–246)

Sepuluh gambar PNG (850 × 500 px), satu per variabel, urutan sama dengan bagian 2. Sumbu-X = `Nama Produk` (Kaniroll 203, 946, 715 dari kiri ke kanan), sumbu-Y = `Mean of <variabel>`. Gambar ada di folder `images/` pada file ZIP; titik yang digambar sama dengan kolom Mean di bagian 5.3. Lihat catatan penting no. 5 tentang sumbu-Y.

| No | Variabel | File gambar | Titik (203, 946, 715) |
|---:|---|---|---|
| 1 | Padat isian | `images/means_plot_01_padat_isian.png` | 3.4, 3.72, 3.64 |
| 2 | Kekompakan Isian saat digigit | `images/means_plot_02_kekompakan_isian_saat_digigit.png` | 3.56, 3.64, 3.56 |
| 3 | Kelembutan Isian | `images/means_plot_03_kelembutan_isian.png` | 3.72, 3.16, 3.64 |
| 4 | Juiciness Isian | `images/means_plot_04_juiciness_isian.png` | 3.48, 3.04, 3.76 |
| 5 | Kekenyalan Isian | `images/means_plot_05_kekenyalan_isian.png` | 3.56, 3.28, 3.6 |
| 6 | Kekerasan Isian | `images/means_plot_06_kekerasan_isian.png` | 2.4, 2.8, 2.64 |
| 7 | Biteability Kemudahan Digigit | `images/means_plot_07_biteability_kemudahan_digigit.png` | 3.64, 3.32, 3.52 |
| 8 | Kerekatan Cohesiveness | `images/means_plot_08_kerekatan_cohesiveness.png` | 3.64, 3.4, 3.44 |
| 9 | Off Flavor | `images/means_plot_09_off_flavor.png` | 1.8, 1.8, 1.84 |
| 10 | Overall Tekstur | `images/means_plot_10_overall_tekstur.png` | 3.48, 3.24, 3.8 |

![Means plot — Padat isian](images/means_plot_01_padat_isian.png)

![Means plot — Kekompakan Isian saat digigit](images/means_plot_02_kekompakan_isian_saat_digigit.png)

![Means plot — Kelembutan Isian](images/means_plot_03_kelembutan_isian.png)

![Means plot — Juiciness Isian](images/means_plot_04_juiciness_isian.png)

![Means plot — Kekenyalan Isian](images/means_plot_05_kekenyalan_isian.png)

![Means plot — Kekerasan Isian](images/means_plot_06_kekerasan_isian.png)

![Means plot — Biteability Kemudahan Digigit](images/means_plot_07_biteability_kemudahan_digigit.png)

![Means plot — Kerekatan Cohesiveness](images/means_plot_08_kerekatan_cohesiveness.png)

![Means plot — Off Flavor](images/means_plot_09_off_flavor.png)

![Means plot — Overall Tekstur](images/means_plot_10_overall_tekstur.png)

## 6. Spesifikasi layout Excel asli (untuk export balik)

### 6.1 Workbook

| Properti | Nilai |
|---|---|
| Pembuat file | IBM SPSS Export Facility |
| Sheet | `Sheet1` (visible, teks/angka di A1:J235, ditambah 10 gambar di baris 237–246) dan `Sheet2` (visible, B2:B11) |
| Font | Calibri; ukuran dan warna per elemen di 6.3 |
| Freeze pane, autofilter, tabel, conditional formatting, formula | Tidak ada. Semua sel berisi nilai; angka disimpan sebagai angka, teks sebagai teks |
| Lebar kolom Sheet1 | A = 22,7; B = 13; C = 22,98; D = 10,35; E = 13,33; F = 9,92; G = 13,62; H = 13; I = 9,92; J = 10,22 |
| Lebar kolom Sheet2 | A, B, C = 13 |

### 6.2 Peta baris Sheet1

| Baris | Isi |
|---|---|
| 1–18 | Syntax SPSS, satu baris per sel kolom A (baris 5 dan 9 kosong) |
| 19–20 | Kosong |
| 21 | Judul `Oneway` |
| 23–36 | Tabel Notes (judul di baris 23) |
| 39 | Label dataset `[DataSet1] ...sav` |
| 41–83 | Descriptives: judul 41, header 42–43, data 44–83 (10 variabel × 4 baris: 3 produk + `Total`) |
| 85–116 | ANOVA: judul 85, header 86, data 87–116 (10 variabel × 3 baris) |
| 119 | Judul `Post Hoc Tests` |
| 122 | Judul `Homogeneous Subsets` |
| 124–232 | 10 tabel Duncan, tiap blok 11 baris, mulai di baris 124, 135, 146, 157, 168, 179, 190, 201, 212, 223 |
| Isi tiap blok Duncan (baris relatif r) | r = nama variabel; r+1 = `Duncana`; r+2 dan r+3 = header; r+4 sampai r+6 = 3 produk (urut dari mean terkecil); r+7 = `Sig.`; r+8 dan r+9 = catatan kaki; blok terakhir diikuti 2 baris kosong (233–234) |
| 235 | Judul `Means Plots` |
| 237–246 | Gambar 1–10, satu gambar per baris |

Blok Duncan dengan **1 subset** (kolom C saja): variabel 1, 2, 5, 7, 8, 9. Blok dengan **2 subset** (kolom C dan D): variabel 3, 4, 6, 10.

### 6.3 Gaya sel

| Elemen | Font | Isian sel | Perataan | Border |
|---|---|---|---|---|
| Syntax (A1–A18) | Calibri 10, hitam `000000` | tanpa | default | tanpa |
| Judul besar: `Oneway` (A21), `Post Hoc Tests` (A119), `Homogeneous Subsets` (A122), `Means Plots` (A235) | Calibri 14 bold, `000000` | tanpa | default | tanpa |
| Judul tabel: `Notes` (A23), `Descriptives` (A41), `ANOVA` (A85), nama variabel di blok Duncan | Calibri 11 bold, `010205` | tanpa | tengah/tengah, wrap | tanpa |
| Label dataset (A39) | Calibri 11, `000000` | tanpa | default | tanpa |
| Label baris (nama variabel, nama produk, sumber ANOVA, label Notes) | Calibri 9, `264A60` | abu-abu `E0E0E0` | kiri/atas, wrap | garis tipis atas dan bawah |
| Header kolom (baris 42–43, 86, r+2 dan r+3 di blok Duncan) | Calibri 9, `264A60` | tanpa | tengah, wrap (kolom A kiri) | garis tipis bawah, dan garis tegak tipis antar kolom |
| Angka dan nilai di dalam tabel | Calibri 9, `010205` | tanpa | kanan/atas; sel teks di Notes (C25–C34) kiri/atas, wrap | garis tipis di semua sisi |
| `Duncana` (A r+1) | Calibri 9, `000000` | putih `FFFFFF` | kiri/tengah, wrap | tanpa |
| Catatan kaki Duncan (A r+8, r+9) | Calibri 9, `010205` | tanpa | kiri/atas, wrap | tanpa |
| Sheet2 B2:B11 | Calibri 11 | tanpa | default | tanpa |

**Sel yang dicetak tebal** (Calibri 9 bold, `010205`): G93, G96, dan G114 pada tabel ANOVA, yaitu nilai Sig. yang < 0,05 (Kelembutan Isian, Juiciness Isian, Overall Tekstur). Ini cara SPSS menandai hasil signifikan.

Format angka (number format):

| Tabel | Kolom | Format |
|---|---|---|
| Notes | C31 (N of Rows) | `###0` |
| Descriptives | C (N), I (Minimum), J (Maximum) | `###0` |
| Descriptives | D (Mean), G dan H (batas bawah dan atas CI) | `###0.00` |
| Descriptives | E (Std. Deviation), F (Std. Error) | `###0.000` |
| ANOVA | C (Sum of Squares), E (Mean Square), F (F), G (Sig.) | `###0.000` |
| ANOVA | D (df) | `###0` |
| Duncan | B (N) | `###0` |
| Duncan | C dan D, baris produk (mean) | `###0.00` |
| Duncan | C dan D, baris `Sig.` | `###0.000` |

Nilai yang tersimpan di sel adalah angka presisi penuh (seperti di bagian 5); format di atas hanya mengatur tampilan.

### 6.4 Tinggi baris (pt)

Baris yang tidak tercantum memakai tinggi default.

| Baris | Tinggi |
|---|---:|
| 21 | 18,75 |
| 23 | 21 |
| 24–25 | 17 |
| 26 | 46 |
| 27–30 | 17 |
| 31 | 30 |
| 32 | 46 |
| 33 | 72 |
| 34 | 259 |
| 35–36 | 17 |
| 41 | 21 |
| 42 | 29 |
| 43 | 16 |
| 44–83 | 17 |
| 85 | 21 |
| 86 | 29 |
| 87–116 | 17 |
| 119 | 18,75 |
| 122 | 18,75 |
| 124 | 21 |
| 126 | 29 |
| 127 | 16 |
| 128–131 | 17 |
| 132 | 25 |
| 133 | 30 |
| 135 | 21 |
| 137 | 29 |
| 138 | 16 |
| 139–142 | 17 |
| 143 | 25 |
| 144 | 30 |
| 146 | 21 |
| 148–149 | 16 |
| 150–153 | 17 |
| 154 | 25 |
| 155 | 17 |
| 157 | 21 |
| 159–160 | 16 |
| 161–164 | 17 |
| 165 | 25 |
| 166 | 17 |
| 168 | 21 |
| 170 | 29 |
| 171 | 16 |
| 172–175 | 17 |
| 176 | 25 |
| 177 | 30 |
| 179 | 21 |
| 181–182 | 16 |
| 183–186 | 17 |
| 187 | 25 |
| 188 | 17 |
| 190 | 21 |
| 192 | 29 |
| 193 | 16 |
| 194–197 | 17 |
| 198 | 25 |
| 199 | 30 |
| 201 | 21 |
| 203 | 29 |
| 204 | 16 |
| 205–208 | 17 |
| 209 | 25 |
| 210 | 30 |
| 212 | 21 |
| 214 | 29 |
| 215 | 16 |
| 216–219 | 17 |
| 220 | 25 |
| 221 | 30 |
| 223 | 21 |
| 225–226 | 16 |
| 227–230 | 17 |
| 231 | 25 |
| 232 | 17 |
| 235 | 18,75 |
| 237–246 | 375 |

### 6.5 Sel yang digabung (92 rentang)

| Area | Rentang yang digabung |
|---|---|
| Notes (baris 23–36) | A23:C23, A24:B24, A25:B25, A26:A31, A32:A33, A34:B34, A35:A36 |
| Descriptives, judul dan header (baris 41–43) | A41:J41, A42:B43, C42:C43, D42:D43, E42:E43, F42:F43, G42:H42, I42:I43, J42:J43 |
| Descriptives, nama variabel | A44:A47, A48:A51, A52:A55, A56:A59, A60:A63, A64:A67, A68:A71, A72:A75, A76:A79, A80:A83 |
| ANOVA, judul dan header (baris 85–86) | A85:G85, A86:B86 |
| ANOVA, nama variabel | A87:A89, A90:A92, A93:A95, A96:A98, A99:A101, A102:A104, A105:A107, A108:A110, A111:A113, A114:A116 |
| Duncan variabel 1 (baris 124–133) | A124:C124, A126:A127, B126:B127, A132:C132, A133:C133 |
| Duncan variabel 2 (baris 135–144) | A135:C135, A137:A138, B137:B138, A143:C143, A144:C144 |
| Duncan variabel 3 (baris 146–155) | A146:D146, A148:A149, B148:B149, C148:D148, A154:D154, A155:D155 |
| Duncan variabel 4 (baris 157–166) | A157:D157, A159:A160, B159:B160, C159:D159, A165:D165, A166:D166 |
| Duncan variabel 5 (baris 168–177) | A168:C168, A170:A171, B170:B171, A176:C176, A177:C177 |
| Duncan variabel 6 (baris 179–188) | A179:D179, A181:A182, B181:B182, C181:D181, A187:D187, A188:D188 |
| Duncan variabel 7 (baris 190–199) | A190:C190, A192:A193, B192:B193, A198:C198, A199:C199 |
| Duncan variabel 8 (baris 201–210) | A201:C201, A203:A204, B203:B204, A209:C209, A210:C210 |
| Duncan variabel 9 (baris 212–221) | A212:C212, A214:A215, B214:B215, A220:C220, A221:C221 |
| Duncan variabel 10 (baris 223–232) | A223:D223, A225:A226, B225:B226, C225:D225, A231:D231, A232:D232 |

### 6.6 Gambar

| Properti | Nilai |
|---|---|
| Jumlah | 10 gambar PNG, masing-masing 850 × 500 px (8.089.900 × 4.762.500 EMU) |
| Posisi | Gambar ke-n berangkat dari kolom A di baris 236+n (A237 sampai A246), melebar sampai kolom H; tiap baris 237–246 setinggi 375 pt supaya satu gambar pas satu baris |
| Jenis anchor | `twoCellAnchor` dengan `editAs="oneCell"`, tanpa garis tepi |
| Urutan | Gambar 1–10 = variabel 1–10 (bagian 2), file `images/means_plot_01_...png` sampai `..._10_...png` |

### 6.7 Sheet2

Sel B2:B11 berisi 10 label variabel (satu per sel, urutan sama dengan variabel SPSS), B1 kosong:

| Sel | Isi |
|---|---|
| B2 | Kepadatan isian |
| B3 | Kekompakan Isian saat digigit |
| B4 | Kelembutan Isian |
| B5 | Juiciness Isian |
| B6 | Kekenyalan Isian |
| B7 | Kekerasan Isian |
| B8 | Biteability/ Kemudahan Digigit |
| B9 | Kerekatan/Cohesiveness isian |
| B10 | Off Flavor (Rasa Asing) |
| B11 | Overall Penerimaan Tekstur |
