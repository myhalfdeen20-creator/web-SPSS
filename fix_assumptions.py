with open('index.html', 'r') as f:
    text = f.read()

count = 0

# 1. Quick Conclusion
old_qc = """        concHTML += `<p style="line-height: 1.6; margin: 0;">Panelis berhasil membedakan kualitas antar sampel secara nyata pada atribut <b>${sigAttrNames}</b>. Secara keseluruhan, <b>${winnerName}</b> tampil sebagai produk yang paling unggul dan disukai.</p>`;
    } else {
        concHTML += `<p style="line-height: 1.6; margin: 0;">Panelis menganggap semua sampel yang diuji terasa setara karena tidak ada satupun atribut yang memiliki perbedaan nyata secara statistik. Namun berdasarkan pembobotan peringkat preferensi, <b>${winnerName}</b> menjadi produk yang paling banyak dipilih secara umum.</p>`;
    }"""
new_qc = """        let isHedonik = AppConfig.testMode === TestMode.HEDONIK;
        let winnerSigDesc = isHedonik ? `Secara keseluruhan, <b>${winnerName}</b> tampil sebagai produk yang paling unggul dan disukai.` : `Secara keseluruhan, <b>${winnerName}</b> direkomendasikan sebagai produk dengan profil karakteristik yang paling merepresentasikan target.`;
        concHTML += `<p style="line-height: 1.6; margin: 0;">Panelis berhasil membedakan kualitas antar sampel secara nyata pada atribut <b>${sigAttrNames}</b>. ${winnerSigDesc}</p>`;
    } else {
        let isHedonik = AppConfig.testMode === TestMode.HEDONIK;
        let winnerNonSigDesc = isHedonik ? `Namun berdasarkan pembobotan peringkat preferensi, <b>${winnerName}</b> menjadi produk yang paling disukai secara umum.` : `Namun berdasarkan pembobotan peringkat secara keseluruhan, <b>${winnerName}</b> menjadi produk dengan profil yang paling direkomendasikan.`;
        concHTML += `<p style="line-height: 1.6; margin: 0;">Panelis menganggap semua sampel yang diuji terasa setara karena tidak ada satupun atribut yang memiliki perbedaan nyata secara statistik. ${winnerNonSigDesc}</p>`;
    }"""
if old_qc in text:
    text = text.replace(old_qc, new_qc)
    count += 1
else:
    print("Missed QC")

# 2. Excel makna 1 (line ~2225 and 2696)
old_excel_makna = "let makna = `Panelis dapat membedakan profil ${attr.toLowerCase()} antar sampel dengan sangat jelas. ${maxSample} tampil paling dominan/disukai, mencetak skor rata-rata tertinggi (${maxMean.toFixed(2)}). `;"
new_excel_makna = """let isHedonikMakna = AppConfig.testMode === TestMode.HEDONIK;
                    let makna = `Terdapat perbedaan persepsi yang terukur pada profil ${attr.toLowerCase()} antar sampel. Sampel ${maxSample} mencatat ${isHedonikMakna ? 'tingkat kesukaan' : 'intensitas'} tertinggi dengan skor rata-rata ${maxMean.toFixed(2)}. `;"""
if old_excel_makna in text:
    text = text.replace(old_excel_makna, new_excel_makna)
    count += 1
else:
    print("Missed Excel Makna")


# 3. HTML makna (line ~3632)
old_html_makna = "let makna = `Terdapat perbedaan persepsi yang terukur pada profil ${attr.toLowerCase()} antar sampel. Sampel ${maxSample} memperoleh preferensi tertinggi dengan skor rata-rata ${maxMean.toFixed(2)}. `;"
new_html_makna = """let isHedonikMakna = AppConfig.testMode === TestMode.HEDONIK;
            let makna = `Terdapat perbedaan persepsi yang terukur pada profil ${attr.toLowerCase()} antar sampel. Sampel ${maxSample} mencatat ${isHedonikMakna ? 'tingkat kesukaan' : 'intensitas'} tertinggi dengan skor rata-rata ${maxMean.toFixed(2)}. `;"""
if old_html_makna in text:
    text = text.replace(old_html_makna, new_html_makna)
    count += 1
else:
    print("Missed HTML Makna")

# 4. Excel Recommendation (Kunci formulasi pada...)
old_excel_rec = "writeItem(`🏆 Keputusan Produksi`, `Kunci formulasi pada ${winner.name}. Pastikan tim Produksi melakukan scale-up pabrik tanpa mengubah karakter resep yang memenangkan persentase preferensi tertinggi (${winner.percentage.toFixed(1)}%).`);"
new_excel_rec = """let isHedonikRec = AppConfig.testMode === TestMode.HEDONIK;
                let prefText = isHedonikRec ? "paling disukai dan diterima oleh panelis" : "dinilai paling sesuai berdasarkan keseluruhan profil intensitasnya";
                writeItem(`🏆 Keputusan Produksi`, `Formulasi ${winner.name} direkomendasikan sebagai pilihan utama untuk dilanjutkan ke tahap produksi massal (scale-up). Akumulasi peringkat tertinggi (${winner.percentage.toFixed(1)}%) mengindikasikan bahwa profil resep ini adalah yang ${prefText}.`);"""
if old_excel_rec in text:
    text = text.replace(old_excel_rec, new_excel_rec)
    count += 1
else:
    print("Missed Excel Rec")

# 5. HTML Recommendation Detail Block (Line ~3712)
old_html_rec = "Tingkat preferensi tertinggi (${bestSample.percentage.toFixed(1)}%) mengindikasikan bahwa profil resep ini adalah yang paling diterima oleh panelis."
new_html_rec = "${isHedonik ? 'Tingkat preferensi' : 'Akumulasi peringkat'} tertinggi (${bestSample.percentage.toFixed(1)}%) mengindikasikan bahwa profil resep ini adalah yang ${isHedonik ? 'paling disukai dan diterima oleh panelis' : 'dinilai paling sesuai berdasarkan keseluruhan profil intensitasnya'}."
if old_html_rec in text:
    text = text.replace(old_html_rec, new_html_rec)
    count += 1
else:
    print("Missed HTML Rec Detail")

# 6. HTML Tindak Lanjut Pemenang
old_tindak = "Mengingat tingkat penerimaan panelis terhadap formulasi <b>${escapeHtml(winner.name)}</b> sangat dominan, prototipe ini direkomendasikan secara kuat untuk dilanjutkan ke siklus produksi massal (<i>scale-up</i>)."
new_tindak = "Mengingat ${AppConfig.testMode === TestMode.HEDONIK ? 'tingkat penerimaan dan kesukaan panelis terhadap' : 'evaluasi profil sensoris dan kesesuaian pada'} formulasi <b>${escapeHtml(winner.name)}</b> sangat dominan, prototipe ini direkomendasikan secara kuat untuk dilanjutkan ke siklus produksi massal (<i>scale-up</i>)."
if old_tindak in text:
    text = text.replace(old_tindak, new_tindak)
    count += 1
else:
    print("Missed Tindak")


with open('index.html', 'w') as f:
    f.write(text)

print(f"Updated {count} sections to respect Hedonic vs Descriptive assumptions.")
