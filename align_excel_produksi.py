import re

with open('index.html', 'r') as f:
    text = f.read()

old_excel1_produksi = r"""            if \(winner\) \{
                let isHedonikRec = AppConfig\.testMode === TestMode\.HEDONIK;
                let prefText = isHedonikRec \? "paling disukai dan diterima oleh panelis" : "dinilai paling sesuai berdasarkan keseluruhan profil intensitasnya";
                writeItem\(`🏆 Prioritas Produksi Utama`, `Formulasi \$\{winner\.name\} direkomendasikan sebagai pilihan utama untuk dilanjutkan ke tahap produksi massal \(scale-up\)\. Akumulasi peringkat tertinggi \(\$\{winner\.percentage\.toFixed\(1\)\\}%\) mengindikasikan bahwa profil resep ini adalah yang \$\{prefText\}\.`\);
            \}"""

new_excel1_produksi = r"""            if (winner) {
                let isHedonikRec = AppConfig.testMode === TestMode.HEDONIK;
                let prefText = isHedonikRec ? "paling disukai dan diterima oleh panelis" : "dinilai paling sesuai berdasarkan keseluruhan profil intensitasnya";
                let prefType = isHedonikRec ? "Tingkat preferensi" : "Akumulasi peringkat";
                writeItem(`🏆 Prioritas Produksi Utama`, `Formulasi ${winner.name} direkomendasikan sebagai pilihan utama untuk dilanjutkan ke tahap produksi massal (scale-up). ${prefType} tertinggi (${winner.percentage.toFixed(1)}%) mengindikasikan bahwa profil resep ini adalah yang ${prefText}.`);
            }"""

if old_excel1_produksi in text:
    print("Found match!")
text = re.sub(old_excel1_produksi, new_excel1_produksi, text)

with open('index.html', 'w') as f:
    f.write(text)

