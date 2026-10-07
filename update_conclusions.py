import re

with open('index.html', 'r') as f:
    text = f.read()

# 1. Update HTML ANOVA Report (around line 1388)
old_anova_marketing = """if (bestSample && worstSample && mostVariedAttr) html += `<li><b>Senjata Promosi (Marketing):</b> Gunakan kekuatan di atribut <b>${escapeHtml(mostVariedAttr.label)}</b> sebagai <i>Unique Selling Point (USP)</i> di kemasan atau materi iklan. Ini adalah keunggulan sampel Anda yang paling mencolok dan terbukti nyata diakui oleh panelis.</li>`;"""
new_anova_marketing = """if (bestSample && worstSample && mostVariedAttr) {
    let isHedonik = AppConfig.testMode === TestMode.HEDONIK;
    let labelPromo = isHedonik ? "Strategi Komunikasi Pemasaran" : "Fokus Komunikasi Produk (Karakteristik Dominan)";
    let descPromo = isHedonik ? 
        `Gunakan kekuatan di atribut <b>${escapeHtml(mostVariedAttr.label)}</b> sebagai <i>Unique Selling Point (USP)</i> di kemasan atau materi iklan. Ini adalah keunggulan sampel Anda yang paling mencolok dan terbukti nyata disukai oleh panelis.` : 
        `Atribut <b>${escapeHtml(mostVariedAttr.label)}</b> merupakan profil yang paling membedakan produk ini dari sampel lain. Karakteristik ini dapat difokuskan sebagai identitas utama produk dalam komunikasi kepada konsumen, mengingat profil ini telah divalidasi secara objektif oleh panelis.`;
    html += `<li><b>${labelPromo}:</b> ${descPromo}</li>`;
}"""
text = text.replace(old_anova_marketing, new_anova_marketing)

old_anova_reformula = """if (nonSigAttrs.length > 0) {
    html += `<li><b>Tugas Reformulasi (Opsional):</b> Jika di masa depan perusahaan ingin merilis "versi upgrade", tim R&D harus berfokus mencari cara untuk meningkatkan kualitas <b>${nonSigAttrs.map(a=>escapeHtml(a)).join(', ')}</b>, karena saat ini atribut-atribut tersebut masih terasa standar (setara) dan belum memberikan efek "wow" yang membedakannya dari produk lain.</li>`;
}"""
new_anova_reformula = """if (nonSigAttrs.length > 0) {
    let isHedonik = AppConfig.testMode === TestMode.HEDONIK;
    let labelRef = isHedonik ? "Peluang Optimasi Lanjutan (Reformulasi)" : "Evaluasi Stabilitas Formulasi";
    let descRef = isHedonik ?
        `Jika di masa depan perusahaan ingin merilis "versi upgrade", tim R&D harus berfokus mencari cara untuk meningkatkan kesukaan pada <b>${nonSigAttrs.map(a=>escapeHtml(a)).join(', ')}</b>, karena saat ini atribut-atribut tersebut masih terasa standar (setara) dan belum memberikan efek "wow" yang membedakannya.` :
        `Atribut <b>${nonSigAttrs.map(a=>escapeHtml(a)).join(', ')}</b> merupakan area yang paling stabil dan tidak menunjukkan perbedaan signifikan antar sampel. Jika di masa depan R&D ingin mengubah arah profil produk pada dimensi ini, diperlukan reformulasi yang sangat drastis untuk bisa menggeser persepsi panelis.`;
    html += `<li><b>${labelRef}:</b> ${descRef}</li>`;
}"""
text = text.replace(old_anova_reformula, new_anova_reformula)

old_anova_validasi = """html += `<li><b>Validasi Pasar (Consumer Test):</b> Diperlukan uji konsumen (consumer test) dengan skala sampel yang lebih representatif (n > 30) pada segmen target pasar yang sesungguhnya. Validasi ini penting untuk mengkonfirmasi bahwa preferensi panelis berskala terbatas ini dapat digeneralisasi pada ekosistem pasar yang lebih luas.</li>`;"""
new_anova_validasi = """let isHedonik = AppConfig.testMode === TestMode.HEDONIK;
html += `<li><b>${isHedonik ? 'Rekomendasi Validasi Eksternal' : 'Validasi Konsumen (Consumer Liking)'}:</b> ${isHedonik ? 
    'Diperlukan uji konsumen (consumer test) dengan skala sampel yang lebih representatif (n > 30) pada segmen target pasar yang sesungguhnya. Validasi ini penting untuk mengkonfirmasi bahwa tingkat penerimaan panelis internal dapat digeneralisasi pada ekosistem pasar yang lebih luas.' : 
    'Meskipun panelis terlatih telah memetakan profil intensitas sensoris secara objektif, direkomendasikan untuk tetap melakukan uji kesukaan (consumer test, n > 30) ke target market aktual. Validasi ini penting untuk memastikan apakah profil sensoris pemenang ini benar-benar disukai oleh konsumen awam.'}</li>`;"""
text = text.replace(old_anova_validasi, new_anova_validasi)

# 2. Update Excel Reports (in `generateExcelReport`)
old_excel_promo = """writeItem(`📢 Strategi Komunikasi Pemasaran`, `Atribut ${mostVariedAttr.label} merupakan pembeda terkuat. Karakteristik ini dapat difokuskan sebagai Nilai Jual Unik (Unique Selling Proposition / USP) pada kampanye pemasaran, mengingat keunggulan ini telah divalidasi secara empiris oleh persepsi panelis.`);"""
new_excel_promo = """let isHedonik = AppConfig.testMode === TestMode.HEDONIK;
                let labelPromo = isHedonik ? "📢 Strategi Komunikasi Pemasaran" : "📢 Fokus Komunikasi Produk (Karakteristik Dominan)";
                let descPromo = isHedonik ? 
                    `Atribut ${mostVariedAttr.label} merupakan pembeda terkuat. Karakteristik ini dapat difokuskan sebagai Nilai Jual Unik (Unique Selling Proposition / USP) pada kampanye pemasaran, mengingat keunggulan ini telah divalidasi secara empiris oleh preferensi panelis.` : 
                    `Atribut ${mostVariedAttr.label} merupakan profil yang paling membedakan produk ini dari sampel lain. Karakteristik ini dapat difokuskan sebagai identitas utama produk dalam komunikasi kepada konsumen, mengingat profil ini telah dipetakan secara objektif oleh panelis.`;
                writeItem(labelPromo, descPromo);"""
text = text.replace(old_excel_promo, new_excel_promo)

old_excel_reformula = """writeItem(`🛠️ Peluang Optimasi Lanjutan (Reformulasi)`, `Untuk inisiatif pengembangan produk generasi berikutnya, tim Riset dan Pengembangan (R&D) dapat memusatkan inovasi pada peningkatan ${nonSigAttrs.join(', ')}. Saat ini, dimensi atribut tersebut belum menunjukkan diferensiasi yang substansial antar formulasi.`);"""
new_excel_reformula = """let isHedonik = AppConfig.testMode === TestMode.HEDONIK;
                let labelRef = isHedonik ? "🛠️ Peluang Optimasi Lanjutan (Reformulasi)" : "🛠️ Evaluasi Stabilitas Formulasi";
                let descRef = isHedonik ?
                    `Untuk inisiatif pengembangan produk generasi berikutnya, tim Riset dan Pengembangan (R&D) dapat memusatkan inovasi pada peningkatan kesukaan di ${nonSigAttrs.join(', ')}. Saat ini, dimensi atribut tersebut belum menunjukkan diferensiasi yang substansial antar formulasi.` :
                    `Atribut ${nonSigAttrs.join(', ')} merupakan area yang paling stabil dan tidak menunjukkan perbedaan intensitas signifikan antar sampel. Jika di masa depan R&D ingin mengubah arah profil produk pada dimensi ini, diperlukan reformulasi bahan baku yang sangat drastis (bukan sekadar minor tweak) untuk bisa menggeser persepsi panelis.`;
                writeItem(labelRef, descRef);"""
text = text.replace(old_excel_reformula, new_excel_reformula)

old_excel_validasi = """writeItem(`📈 Rekomendasi Validasi Eksternal`, `Diperlukan uji konsumen (consumer test) dengan skala sampel yang lebih representatif (n > 30) pada segmen target pasar yang sesungguhnya. Validasi ini penting untuk mengkonfirmasi bahwa preferensi panelis berskala terbatas ini dapat digeneralisasi pada ekosistem pasar yang lebih luas.`);"""
new_excel_validasi = """let isHedonik = AppConfig.testMode === TestMode.HEDONIK;
            let labelVal = isHedonik ? "📈 Rekomendasi Validasi Eksternal" : "📈 Validasi Konsumen (Consumer Liking)";
            let descVal = isHedonik ? 
                "Diperlukan uji konsumen (consumer test) dengan skala sampel yang lebih representatif (n > 30) pada segmen target pasar yang sesungguhnya. Validasi ini penting untuk mengkonfirmasi bahwa preferensi panelis berskala terbatas ini dapat digeneralisasi pada ekosistem pasar yang lebih luas." : 
                "Meskipun panelis terlatih telah memetakan profil intensitas sensoris secara objektif, direkomendasikan untuk tetap melakukan uji kesukaan (consumer test, n > 30) ke target market aktual. Validasi ini penting untuk memastikan apakah profil sensoris pemenang ini benar-benar disukai oleh konsumen awam di lapangan.";
            writeItem(labelVal, descVal);"""
text = text.replace(old_excel_validasi, new_excel_validasi)

# 3. Update HTML Overall Conclusion Detail (around line 3723)
old_html_promo = """concHTML += `<tr><td style="font-weight:bold; text-align:left;">📢 Strategi Komunikasi Pemasaran</td><td style="text-align:left;">Atribut <b>${escapeHtml(mostVariedAttr.label)}</b> merupakan pembeda terkuat di antara seluruh sampel. Karakteristik ini direkomendasikan untuk diangkat sebagai <i>Unique Selling Proposition</i> (USP) pada kampanye marketing, mengingat keunggulan pada aspek ini telah divalidasi secara empiris oleh persepsi panelis.</td></tr>`;"""
new_html_promo = """let labelPromoHtml = isHedonik ? "📢 Strategi Komunikasi Pemasaran" : "📢 Fokus Komunikasi Produk (Karakteristik Dominan)";
        let descPromoHtml = isHedonik ? 
            `Atribut <b>${escapeHtml(mostVariedAttr.label)}</b> merupakan pembeda terkuat di antara seluruh sampel. Karakteristik ini direkomendasikan untuk diangkat sebagai <i>Unique Selling Proposition</i> (USP) pada kampanye marketing, mengingat keunggulan pada aspek ini telah divalidasi secara empiris oleh preferensi panelis.` : 
            `Atribut <b>${escapeHtml(mostVariedAttr.label)}</b> merupakan profil yang paling membedakan produk ini dari sampel lain. Karakteristik ini direkomendasikan untuk difokuskan sebagai identitas utama produk dalam komunikasi kepada konsumen, mengingat perbedaan profil ini telah terdeteksi secara objektif oleh panelis.`;
        concHTML += `<tr><td style="font-weight:bold; text-align:left;">${labelPromoHtml}</td><td style="text-align:left;">${descPromoHtml}</td></tr>`;"""
text = text.replace(old_html_promo, new_html_promo)

old_html_reformula = """concHTML += `<tr><td style="font-weight:bold; text-align:left;">🛠️ Peluang Optimasi Lanjutan (Reformulasi)</td><td style="text-align:left;">Untuk inisiatif pengembangan produk generasi berikutnya, tim Riset dan Pengembangan (R&D) dapat memusatkan inovasi pada peningkatan kualitas <b>${nonSigAttrs.map(a=>escapeHtml(a)).join(', ')}</b>. Saat ini, dimensi atribut tersebut belum menunjukkan diferensiasi substansial antar sampel, sehingga belum mampu memberikan efek "<i>wow</i>" di benak panelis.</td></tr>`;"""
new_html_reformula = """let labelRefHtml = isHedonik ? "🛠️ Peluang Optimasi Lanjutan (Reformulasi)" : "🛠️ Evaluasi Stabilitas Formulasi";
        let descRefHtml = isHedonik ?
            `Untuk inisiatif pengembangan produk generasi berikutnya, tim Riset dan Pengembangan (R&D) dapat memusatkan inovasi pada peningkatan kesukaan di <b>${nonSigAttrs.map(a=>escapeHtml(a)).join(', ')}</b>. Saat ini, dimensi atribut tersebut belum menunjukkan diferensiasi preferensi yang substansial antar sampel, sehingga belum mampu memberikan efek "<i>wow</i>" di benak panelis.` :
            `Atribut <b>${nonSigAttrs.map(a=>escapeHtml(a)).join(', ')}</b> merupakan area yang paling stabil dan tidak menunjukkan perbedaan intensitas signifikan antar sampel. Jika di masa depan R&D ingin mengubah arah profil produk pada dimensi ini, diperlukan reformulasi resep yang sangat drastis (bukan sekadar penyesuaian minor) untuk bisa benar-benar menggeser persepsi objektif panelis.`;
        concHTML += `<tr><td style="font-weight:bold; text-align:left;">${labelRefHtml}</td><td style="text-align:left;">${descRefHtml}</td></tr>`;"""
text = text.replace(old_html_reformula, new_html_reformula)

old_html_validasi = """concHTML += `<tr><td style="font-weight:bold; text-align:left;">📈 Rekomendasi Validasi Eksternal</td><td style="text-align:left;">Diperlukan pelaksanaan uji konsumen (<i>consumer test</i>) dengan skala sampel yang lebih representatif secara statistik (n > 30) pada segmen target pasar yang sesungguhnya. Proses validasi ini esensial untuk mengkonfirmasi bahwa preferensi internal berskala terbatas ini valid dan dapat digeneralisasi pada ekosistem pasar yang sesungguhnya.</td></tr>`;"""
new_html_validasi = """let labelValHtml = isHedonik ? "📈 Rekomendasi Validasi Eksternal" : "📈 Validasi Konsumen (Consumer Liking)";
    let descValHtml = isHedonik ? 
        "Diperlukan pelaksanaan uji konsumen (<i>consumer test</i>) dengan skala sampel yang lebih representatif secara statistik (n > 30) pada segmen target pasar yang sesungguhnya. Proses validasi ini esensial untuk mengkonfirmasi bahwa preferensi internal berskala terbatas ini valid dan dapat digeneralisasi pada ekosistem pasar konsumen yang sesungguhnya." : 
        "Meskipun panelis terlatih telah berhasil memetakan profil intensitas sensoris secara objektif, sangat direkomendasikan untuk melanjutkan ke tahap uji kesukaan (<i>consumer liking test</i>, n > 30) dengan target market aktual. Validasi ini vital untuk memastikan bahwa profil sensoris (intensitas) yang dimiliki oleh sampel pemenang ini benar-benar disukai secara hedonik oleh konsumen awam di lapangan.";
    concHTML += `<tr><td style="font-weight:bold; text-align:left;">${labelValHtml}</td><td style="text-align:left;">${descValHtml}</td></tr>`;"""
text = text.replace(old_html_validasi, new_html_validasi)

with open('index.html', 'w') as f:
    f.write(text)

print("Done updating conclusions based on Hedonik vs Deskriptif mode.")

