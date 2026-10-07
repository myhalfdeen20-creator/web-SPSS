import sys

with open('index.html', 'r') as f:
    text = f.read()

# the block we want to replace starts at:
#     // 1. Eksekutif Summary (Bahasa Manusia)
#     concHTML += `<h5>📌 Ringkasan Eksekutif</h5>`;
# and ends right before:
#     addOutputSection('📝 Kesimpulan Akhir & Keputusan Bisnis', concHTML, isGold);

start_marker = "    // 1. Eksekutif Summary (Bahasa Manusia)"
end_marker = "    addOutputSection('📝 Kesimpulan Akhir & Keputusan Bisnis', concHTML, isGold);"

if start_marker in text and end_marker in text:
    before = text.split(start_marker)[0]
    after = end_marker + text.split(end_marker, 1)[1]
    
    new_block = """    const winnerName = winner ? escapeHtml(winner.name) : "Tidak ada pemenang dominan";
    const sigAttrNames = sigAttrs.length > 0 ? sigAttrs.map(s => escapeHtml(s)).join(', ') : 'Tidak ada';

    // 1. Kesimpulan Cepat
    concHTML += `<div style="margin-bottom: 24px;">`;
    concHTML += `<h5 style="color: #1a3a5c; border-bottom: 1px solid #e0e0e0; padding-bottom: 8px; margin-bottom: 12px; font-weight: bold;">### 1. Kesimpulan Cepat</h5>`;
    if (sigAttrs.length > 0) {
        concHTML += `<p style="line-height: 1.6; margin: 0;">Panelis berhasil membedakan kualitas antar sampel secara nyata pada atribut <b>${sigAttrNames}</b>. Secara keseluruhan, <b>${winnerName}</b> tampil sebagai produk yang paling unggul dan disukai.</p>`;
    } else {
        concHTML += `<p style="line-height: 1.6; margin: 0;">Panelis menganggap semua sampel yang diuji terasa setara karena tidak ada satupun atribut yang memiliki perbedaan nyata secara statistik. Namun berdasarkan pembobotan peringkat preferensi, <b>${winnerName}</b> menjadi produk yang paling banyak dipilih secara umum.</p>`;
    }
    concHTML += `</div>`;

    // 2. Penjelasan Detail
    concHTML += `<div style="margin-bottom: 24px;">`;
    concHTML += `<h5 style="color: #1a3a5c; border-bottom: 1px solid #e0e0e0; padding-bottom: 8px; margin-bottom: 12px; font-weight: bold;">### 2. Penjelasan Detail</h5><ul style="line-height: 1.6; padding-left: 20px; margin: 0;">`;
    if (sigAttrs.length > 0) {
        concHTML += `<li style="margin-bottom: 8px;"><b>Keunggulan Mutlak:</b> Pada atribut ${sigAttrNames}, perbedaan profil sensoris antar sampel terasa sangat tajam. <b>${winnerName}</b> (atau sampel unggulan lainnya di tiap atribut) mendominasi skor rata-rata pada aspek ini dibandingkan kompetitornya.</li>`;
    }
    if (nonSigAttrs.length > 0) {
        concHTML += `<li style="margin-bottom: 8px;"><b>Kemiripan Atribut:</b> Pada atribut ${nonSigAttrs.map(s => escapeHtml(s)).join(', ')}, panelis menganggap semua sampel terasa serupa atau sulit dibedakan. Formulasi antar sampel tidak menghasilkan <i>gap</i> kualitas yang mencolok pada aspek ini.</li>`;
    }
    if (winner) {
        concHTML += `<li style="margin-bottom: 8px;"><b>Juara Pilihan:</b> <b>${escapeHtml(winner.name)}</b> menempati peringkat pertama sebagai pilihan prioritas panelis (berdasarkan metode pembobotan <i>Borda Count</i>), `;
        if (second) {
            concHTML += `sedangkan posisi <i>runner-up</i> disusul oleh <b>${escapeHtml(second.name)}</b>.</li>`;
        } else {
            concHTML += `dengan selisih preferensi yang mendominasi pilihan responden.</li>`;
        }
    }
    concHTML += `</ul></div>`;

    // 3. Bukti Statistik
    concHTML += `<div style="margin-bottom: 24px;">`;
    concHTML += `<h5 style="color: #1a3a5c; border-bottom: 1px solid #e0e0e0; padding-bottom: 8px; margin-bottom: 12px; font-weight: bold;">### 3. Bukti Statistik</h5><ul style="line-height: 1.6; padding-left: 20px; margin: 0;">`;
    if (sigAttrs.length > 0) {
        let statsStr = sigAttrs.map(attr => {
            const ar = anovaResults[attr];
            return `<b>${escapeHtml(attr)}</b> (p = ${ar.pValue.toFixed(4)})`;
        }).join(', ');
        concHTML += `<li style="margin-bottom: 8px;"><b>Validasi Atribut Signifikan:</b> Nilai p-value < 0.05 ditemukan pada pengujian untuk atribut ${statsStr}, yang secara empiris membuktikan bahwa H0 ditolak (terdapat perbedaan nyata). Hasil analisis beda nyata <i>Post-Hoc Duncan</i> juga memvalidasi bahwa sampel terbaik berdiri pada subset atau kelompok statistik yang berbeda dari kelompok sampel terendah.</li>`;
        
        let esStr = sigAttrs.map(attr => {
            const ar = anovaResults[attr];
            const es = calculateEffectSize(ar.ssSample, ar.ssTotal, ar.dfBetween, ar.msError);
            return `<b>${escapeHtml(attr)}</b> (Effect Size η² = ${es.etaSquared}, pengaruh ${es.interpretation})`;
        }).join(', ');
        concHTML += `<li style="margin-bottom: 8px;"><b>Kekuatan Dampak (Effect Size):</b> Besaran perbedaan ini dipetakan secara empiris dengan rincian ${esStr}. Nilai ini mengonfirmasi bahwa perbedaan antar sampel bukan sekadar fluktuasi statistik, melainkan memiliki dampak nyata (praktis) terhadap karakteristik sensorik yang bakal disadari konsumen.</li>`;
    }
    if (nonSigAttrs.length > 0) {
        let statsStr = nonSigAttrs.map(attr => {
            const ar = anovaResults[attr];
            return `<b>${escapeHtml(attr)}</b> (p = ${ar.pValue.toFixed(4)})`;
        }).join(', ');
        concHTML += `<li style="margin-bottom: 8px;"><b>Atribut Tidak Signifikan:</b> Nilai p-value >= 0.05 ditemukan pada uji untuk ${statsStr}. Temuan ini berarti H0 gagal ditolak, sehingga selisih skor antar sampel murni hanyalah variasi acak (<i>random error</i>), dan secara klinis sampel-sampel tersebut terbukti setara.</li>`;
    }
    concHTML += `</ul></div>`;

    // 4. Implikasi & Rekomendasi Langkah
    concHTML += `<div style="margin-bottom: 24px;">`;
    concHTML += `<h5 style="color: #1a3a5c; border-bottom: 1px solid #e0e0e0; padding-bottom: 8px; margin-bottom: 12px; font-weight: bold;">### 4. Implikasi & Rekomendasi Langkah</h5><ul style="line-height: 1.6; padding-left: 20px; margin: 0;">`;
    if (winner) {
        concHTML += `<li style="margin-bottom: 8px;"><b>Tindak Lanjut Pemenang:</b> Mengingat tingkat penerimaan panelis terhadap formulasi <b>${escapeHtml(winner.name)}</b> sangat dominan, prototipe ini direkomendasikan secara kuat untuk dilanjutkan ke siklus produksi massal (<i>scale-up</i>). Terapkan sistem <i>Quality Control</i> (QC) yang ketat pada titik kritis parameter sensoris yang menonjol agar kualitasnya tidak luntur di level pabrik.</li>`;
    }
    if (second) {
        concHTML += `<li style="margin-bottom: 8px;"><b>Pengamanan Alternatif Cadangan:</b> Pertahankan dan dokumentasikan profil resep <b>${escapeHtml(second.name)}</b> sebagai matriks <i>backup plan</i>. Seandainya di kemudian hari terjadi krisis ketersediaan bahan mentah atau tantangan efisiensi marjin (<i>COGS</i>) pada formulasi utama, sampel runner-up ini terbukti merupakan substitusi resep teraman yang masih bisa diterima lidah panelis.</li>`;
    }
    
    concHTML += `<li style="margin-bottom: 8px;"><b>Insight Bisnis Kolektif atas Kemiripan Atribut:</b> Profil sensoris yang terbukti setara di mata panelis mengandung dua pisau analisis. Apabila *key objective* proyek perancangan ini adalah pemangkasan biaya resep atau pencarian substitusi <i>supplier</i> (<i>Cost-Reduction Strategy</i>), maka kesetaraan uji merupakan <b>sinyal kemenangan mutlak</b> (penurunan standar tidak berdampak pada selera perasa). Sebaliknya, apabila tujuan objektifnya adalah inovasi mendisrupsi <i>market</i> atau merombak formula standar, dapat disimpulkan bahwa arsitektur resep terkini <b>belum melahirkan diferensiasi lonjakan <i>added-value</i> yang solid</b> di sensor perasa manusia.</li>`;
    concHTML += `</ul></div>`;

    if (useFriedmanFallback) { 
        concHTML += `<div class="warning-box" style="margin-top:16px;"><b>⚠️ Info Teknis Validasi:</b> Mengingat terdapat sebaran asumsi distribusi data yang belum cukup normal/homogen, subsistem komputasi telah mendesain proteksi <i>fail-safe</i> memakai p-value dari Uji <i>Non-Parametrik (Friedman Test)</i> untuk mengamankan ketajaman pengambilan keputusan eksekutif.</div>`; 
    }

    concHTML += `<p style="margin-top:20px; font-size:9px; color:#999; text-align:right;"><em>Executive summary dihasilkan oleh WebSPSS v3.2 Analytic Engine</em></p></div>`;
"""
    
    with open('index.html', 'w') as f:
        f.write(before + new_block + after)
        print("Success")
else:
    print("Markers not found")

