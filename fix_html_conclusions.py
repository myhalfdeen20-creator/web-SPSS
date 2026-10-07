with open('index.html', 'r') as f:
    text = f.read()

# Replace HTML Promo
old_html_promo = """    if (mostVariedAttr) {
        concHTML += `<tr><td style="font-weight:bold; text-align:left;">📢 Strategi Komunikasi Pemasaran</td><td style="text-align:left;">Atribut <b>${escapeHtml(mostVariedAttr.label)}</b> merupakan pembeda terkuat. Karakteristik ini dapat difokuskan sebagai Nilai Jual Unik (<i>Unique Selling Proposition</i> / USP) pada kampanye pemasaran, mengingat keunggulan ini telah divalidasi secara empiris oleh persepsi panelis.</td></tr>`;
        concHTML += `<tr><td style="font-weight:bold; text-align:left;">🔎 Fokus Kendali Mutu (Quality Control)</td><td style="text-align:left;">Standarisasi dan pengawasan mutu harus diprioritaskan pada atribut <b>${escapeHtml(mostVariedAttr.label)}</b>. Mengingat signifikansinya bagi penerimaan produk, fluktuasi kualitas pada parameter ini dapat secara langsung memengaruhi ekspektasi konsumen.</td></tr>`;
    }"""
new_html_promo = """    if (mostVariedAttr) {
        let labelPromoHtml = isHedonik ? "📢 Strategi Komunikasi Pemasaran" : "📢 Fokus Komunikasi Produk (Karakteristik Dominan)";
        let descPromoHtml = isHedonik ? 
            `Atribut <b>${escapeHtml(mostVariedAttr.label)}</b> merupakan pembeda terkuat. Karakteristik ini dapat difokuskan sebagai Nilai Jual Unik (<i>Unique Selling Proposition</i> / USP) pada kampanye pemasaran, mengingat keunggulan ini telah divalidasi secara empiris oleh persepsi panelis.` : 
            `Atribut <b>${escapeHtml(mostVariedAttr.label)}</b> merupakan profil yang paling membedakan produk ini dari sampel lain. Karakteristik ini dapat difokuskan sebagai identitas utama produk dalam komunikasi kepada konsumen, mengingat profil ini telah dipetakan secara objektif oleh panelis.`;
        concHTML += `<tr><td style="font-weight:bold; text-align:left;">${labelPromoHtml}</td><td style="text-align:left;">${descPromoHtml}</td></tr>`;
        
        let labelQCHtml = "🔎 Fokus Kendali Mutu (Quality Control)";
        let descQCHtml = `Standarisasi dan pengawasan mutu harus diprioritaskan pada atribut <b>${escapeHtml(mostVariedAttr.label)}</b>. Mengingat signifikansinya bagi penerimaan produk, fluktuasi kualitas pada parameter ini dapat secara langsung memengaruhi ekspektasi konsumen.`;
        concHTML += `<tr><td style="font-weight:bold; text-align:left;">${labelQCHtml}</td><td style="text-align:left;">${descQCHtml}</td></tr>`;
    }"""
if old_html_promo in text:
    text = text.replace(old_html_promo, new_html_promo)
    print("Promo replaced.")
else:
    print("Promo not found.")

# Replace HTML Reformula
old_html_reformula = """    if (nonSigAttrs.length > 0) {
        concHTML += `<tr><td style="font-weight:bold; text-align:left;">🛠️ Peluang Optimasi Lanjutan (Reformulasi)</td><td style="text-align:left;">Untuk inisiatif pengembangan produk generasi berikutnya, tim Riset dan Pengembangan (R&D) dapat memusatkan inovasi pada peningkatan <b>${nonSigAttrs.map(a => escapeHtml(a)).join(', ')}</b>. Saat ini, dimensi atribut tersebut belum menunjukkan diferensiasi yang substansial antar formulasi.</td></tr>`;
    }"""
new_html_reformula = """    if (nonSigAttrs.length > 0) {
        let labelRefHtml = isHedonik ? "🛠️ Peluang Optimasi Lanjutan (Reformulasi)" : "🛠️ Evaluasi Stabilitas Formulasi";
        let descRefHtml = isHedonik ?
            `Untuk inisiatif pengembangan produk generasi berikutnya, tim Riset dan Pengembangan (R&D) dapat memusatkan inovasi pada peningkatan kesukaan <b>${nonSigAttrs.map(a => escapeHtml(a)).join(', ')}</b>. Saat ini, dimensi atribut tersebut belum menunjukkan diferensiasi yang substansial antar formulasi.` :
            `Atribut <b>${nonSigAttrs.map(a => escapeHtml(a)).join(', ')}</b> merupakan area yang paling stabil dan tidak menunjukkan perbedaan intensitas signifikan antar sampel. Jika di masa depan R&D ingin mengubah arah profil produk pada dimensi ini, diperlukan reformulasi bahan baku yang sangat drastis (bukan sekadar penyesuaian minor) untuk bisa menggeser persepsi panelis.`;
        concHTML += `<tr><td style="font-weight:bold; text-align:left;">${labelRefHtml}</td><td style="text-align:left;">${descRefHtml}</td></tr>`;
    }"""
if old_html_reformula in text:
    text = text.replace(old_html_reformula, new_html_reformula)
    print("Reform replaced.")
else:
    print("Reform not found.")

# Replace HTML Validasi
old_html_validasi = """    concHTML += `<tr><td style="font-weight:bold; text-align:left;">📈 Rekomendasi Validasi Eksternal</td><td style="text-align:left;">Diperlukan uji konsumen (<i>consumer test</i>) dengan skala sampel yang lebih representatif (n > 30) pada segmen target pasar yang sesungguhnya. Validasi ini penting untuk mengkonfirmasi bahwa preferensi panelis berskala terbatas ini dapat digeneralisasi pada ekosistem pasar yang lebih luas.</td></tr>`;"""
new_html_validasi = """    let labelValHtml = isHedonik ? "📈 Rekomendasi Validasi Eksternal" : "📈 Validasi Konsumen (Consumer Liking)";
    let descValHtml = isHedonik ? 
        "Diperlukan uji konsumen (<i>consumer test</i>) dengan skala sampel yang lebih representatif (n > 30) pada segmen target pasar yang sesungguhnya. Validasi ini penting untuk mengkonfirmasi bahwa preferensi panelis berskala terbatas ini dapat digeneralisasi pada ekosistem pasar yang lebih luas." : 
        "Meskipun panelis terlatih telah memetakan profil intensitas sensoris secara objektif, direkomendasikan untuk tetap melakukan uji kesukaan (<i>consumer test</i>, n > 30) ke target market aktual. Validasi ini penting untuk memastikan apakah profil sensoris pemenang ini benar-benar disukai oleh konsumen awam di lapangan.";
    concHTML += `<tr><td style="font-weight:bold; text-align:left;">${labelValHtml}</td><td style="text-align:left;">${descValHtml}</td></tr>`;"""
if old_html_validasi in text:
    text = text.replace(old_html_validasi, new_html_validasi)
    print("Validasi replaced.")
else:
    print("Validasi not found.")

with open('index.html', 'w') as f:
    f.write(text)
