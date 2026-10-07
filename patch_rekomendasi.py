import re

with open('index.html', 'r') as f:
    content = f.read()

target = r"    // 4\. Implikasi & Rekomendasi Langkah\n    concHTML \+= `<div style=\"margin-bottom: 24px;\">`;\n    concHTML \+= `<h5 style=\"color: #1a3a5c; border-bottom: 1px solid #e0e0e0; padding-bottom: 8px; margin-bottom: 12px; font-weight: bold;\">### 4\. Implikasi & Rekomendasi Langkah</h5><ul style=\"line-height: 1\.6; padding-left: 20px; margin: 0;\">`;\n    if \(winner\) \{\n        concHTML \+= `<li style=\"margin-bottom: 8px;\"><b>Tindak Lanjut Pemenang:</b> Mengingat tingkat penerimaan panelis terhadap formulasi <b>\$\{escapeHtml\(winner\.name\)\}</b> sangat dominan, prototipe ini direkomendasikan secara kuat untuk dilanjutkan ke siklus produksi massal \(<i>scale-up</i>\)\. Terapkan sistem <i>Quality Control</i> \(QC\) yang ketat pada titik kritis parameter sensoris yang menonjol agar kualitasnya tidak luntur di level pabrik\.</li>`;\n    \}\n    if \(second\) \{\n        concHTML \+= `<li style=\"margin-bottom: 8px;\"><b>Pengamanan Alternatif Cadangan:</b> Pertahankan dan dokumentasikan profil resep <b>\$\{escapeHtml\(second\.name\)\}</b> sebagai matriks <i>backup plan</i>\. Seandainya di kemudian hari terjadi krisis ketersediaan bahan mentah atau tantangan efisiensi marjin \(<i>COGS</i>\) pada formulasi utama, sampel runner-up ini terbukti merupakan substitusi resep teraman yang masih bisa diterima lidah panelis\.</li>`;\n    \}\n        concHTML \+= `<li style=\"margin-bottom: 8px;\"><b>Insight Bisnis Kolektif atas Kemiripan Atribut:</b> Profil sensoris yang terbukti setara di mata panelis mengandung dua pisau analisis\. Apabila \*key objective\* proyek perancangan ini adalah pemangkasan biaya resep atau pencarian substitusi <i>supplier</i> \(<i>Cost-Reduction Strategy</i>\), maka kesetaraan uji merupakan <b>sinyal kemenangan mutlak</b> \(penurunan standar tidak berdampak pada selera perasa\)\. Sebaliknya, apabila tujuan objektifnya adalah inovasi mendisrupsi <i>market</i> atau merombak formula standar, dapat disimpulkan bahwa arsitektur resep terkini <b>belum melahirkan diferensiasi lonjakan <i>added-value</i> yang solid</b> di sensor perasa manusia\.</li>`;\n    concHTML \+= `</ul></div>`;"

replacement = """    // 4. Implikasi & Rekomendasi Langkah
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
    
    // Add detail table hidden in a details tag
    concHTML += `<details style="margin-bottom: 24px; border: 1px solid #ddd; border-radius: 4px; padding: 10px; background: #fff;">`;
    concHTML += `<summary style="font-weight: bold; cursor: pointer; color: #1a3a5c;">Rincian Analisis Atribut & Rekomendasi Teknis (Klik untuk memperluas)</summary>`;
    concHTML += `<div style="margin-top: 10px; font-size: 11px;">`;
    
    // Atribut Signifikan
    if (sigAttrs.length > 0) {
        concHTML += `<h6 style="color: #155724; background: #d4edda; padding: 5px; margin: 10px 0 5px 0;">🌟 Atribut dengan Perbedaan Nyata (Signifikan)</h6>`;
        concHTML += `<p style="margin-bottom: 5px;">Pada atribut di bawah ini, panelis bisa merasakan perbedaan kualitas yang jelas antar sampel:</p>`;
        concHTML += `<table class="output-table" style="text-align: left; margin-bottom: 15px;">`;
        sigAttrs.forEach(attr => {
            const r = anovaResults[attr];
            const attrIndex = sl.indexOf(attr);
            const pKey = pk[attrIndex];
            let maxMean = -1, minMean = 999, maxSample = '', minSample = '';
            for (let s = 1; s <= k; s++) {
                const data = getSampleData(s).map(x => x[pKey]).filter(v => v>0);
                const m = mean(data);
                if (m > maxMean) { maxMean = m; maxSample = sampleNames[s-1]; }
                if (m < minMean) { minMean = m; minSample = sampleNames[s-1]; }
            }
            const es = calculateEffectSize(r.ssSample, r.ssTotal, r.dfBetween, r.msError);
            let makna = `Panelis dapat membedakan profil ${attr.toLowerCase()} antar sampel dengan sangat jelas. ${maxSample} tampil paling dominan/disukai, mencetak skor rata-rata tertinggi (${maxMean.toFixed(2)}). `;
            if (es.etaSquared >= 0.14) {
                makna += `Karakteristik atribut ini pada sampel tersebut sangat menonjol; sehingga jika produk ini diluncurkan, konsumen berpotensi besar akan langsung menyadari keunggulannya.`;
            } else if (es.etaSquared >= 0.06) {
                makna += `Karakteristiknya cukup menonjol, dan bisa menjadi nilai tambah yang membedakan ${maxSample} dari kompetitor.`;
            } else {
                makna += `Meski secara statistik berbeda, selisih angkanya cukup tipis sehingga konsumen awam mungkin tidak terlalu menyadarinya.`;
            }
            
            const nPercentsData = [];
            for (let s = 1; s <= k; s++) {
                 const data = getSampleData(s).map(x => x[pKey]).filter(v => v>0);
                 const count = data.filter(v => v >= scale.threshold).length;
                 const pct = (data.length>0 ? count/data.length*100 : 0);
                 nPercentsData.push({ name: sampleNames[s-1], pct: pct });
            }
            nPercentsData.sort((a,b) => b.pct - a.pct);
            const topPctGroup = nPercentsData.filter(x => x.pct === nPercentsData[0].pct);
            const otherPctGroup = nPercentsData.filter(x => x.pct !== nPercentsData[0].pct);
            let pctText = `${topPctGroup.map(x => x.name).join(' dan ')} memimpin dengan tingkat penerimaan ${nPercentsData[0].pct.toFixed(0)}%`;
            if (otherPctGroup.length > 0) {
                pctText += `, diikuti oleh ` + otherPctGroup.map(x => `${x.name} (${x.pct.toFixed(0)}%)`).join(', ');
            }
            pctText += `.`;
            
            concHTML += `<tr><td style="font-weight:bold; width: 20%; text-align:left;">🔬 ${escapeHtml(attr)}</td><td style="text-align:left;">${makna}<br><br><b>Tingkat Penerimaan Positif (Top 2 Box):</b><br>${pctText}</td></tr>`;
        });
        concHTML += `</table>`;
    }
    
    // Atribut Tidak Signifikan
    if (nonSigAttrs.length > 0) {
        concHTML += `<h6 style="color: #383d41; background: #e2e3e5; padding: 5px; margin: 10px 0 5px 0;">👥 Atribut yang Terasa Setara (Tidak Signifikan)</h6>`;
        concHTML += `<p style="margin-bottom: 5px;">Pada atribut di bawah ini, panelis menganggap sampel-sampel yang diuji serupa atau setara secara statistik:</p>`;
        concHTML += `<table class="output-table" style="text-align: left; margin-bottom: 15px;">`;
        nonSigAttrs.forEach(attr => {
            let desc = '';
            const lowerAttr = attr.toLowerCase();
            if (lowerAttr.includes('penampilan') || lowerAttr.includes('warna') || lowerAttr.includes('visual')) {
                desc = `Secara visual, panelis menilai semua sampel terlihat serupa; tidak ada yang paling menonjol.`;
            } else if (lowerAttr.includes('aroma') || lowerAttr.includes('wangi') || lowerAttr.includes('bau')) {
                desc = `Profil wangi atau aroma antar sampel tercium seimbang tanpa ada perbedaan yang mencolok.`;
            } else if (lowerAttr.includes('tekstur') || lowerAttr.includes('mouthfeel')) {
                desc = `Sensasi tekstur (mouthfeel) pada semua sampel terasa sama.`;
            } else if (lowerAttr.includes('aftertaste')) {
                desc = `Sensasi akhir yang ditinggalkan setelah dikonsumsi (aftertaste) pada semua sampel terasa sama.`;
            } else {
                desc = `Panelis menganggap karakteristik sampel pada atribut ini setara dan sulit dibedakan.`;
            }
            concHTML += `<tr><td style="font-weight:bold; width: 20%; text-align:left;">⚖️ ${escapeHtml(attr)}</td><td style="text-align:left;">${desc}</td></tr>`;
        });
        concHTML += `<tr><td style="font-weight:bold; text-align:left;">💡 Insight Bisnis Kolektif</td><td style="text-align:left;">Karena tidak ada perbedaan signifikan pada atribut-atribut di atas, hasil ini bisa dimaknai dua hal. Jika tujuan pengujian ini adalah untuk efisiensi biaya (cost-reduction), ini adalah kabar baik karena perubahan resep tidak merubah kualitas di mata panelis. Namun, jika tujuannya adalah pengembangan produk baru, formulasi saat ini belum cukup kuat untuk memberikan perbedaan kualitas (lonjakan rasa/visual) yang nyata dibandingkan produk sebelumnya.</td></tr>`;
        concHTML += `</table>`;
    }
    
    // Saran Keputusan Bisnis (Rekomendasi)
    concHTML += `<h6 style="color: #004085; background: #cce5ff; padding: 5px; margin: 10px 0 5px 0;">🎯 Saran Keputusan Bisnis (Rekomendasi)</h6>`;
    concHTML += `<table class="output-table" style="text-align: left; margin-bottom: 15px;">`;
    
    let bestSample = { name: winner ? winner.name : sampleNames[0], avg: winner ? winner.average : 0, percentage: winner ? winner.percentage : 0 };
    let secondSample = { name: second ? second.name : (sampleNames.length > 1 ? sampleNames[1] : ''), percentage: second ? second.percentage : 0 };
    
    // Most varied attr
    const attrVariances = pk.map((p, ai) => {
        const values = [];
        for(let s=1; s<=k; s++) {
            const data = getSampleData(s).map(x => x[p]).filter(v=>v>0);
            values.push(mean(data));
        }
        const max = values.length>0?Math.max(...values):0;
        const min = values.length>0?Math.min(...values):0;
        return { label: variableDefs[p]?.label || p, range: max - min };
    }).sort((a,b) => b.range - a.range);
    
    const mostVariedAttr = attrVariances.length > 0 ? attrVariances[0] : null;
    const lowestAttr = attrVariances.length > 0 ? [...attrVariances].reverse()[0] : null;

    concHTML += `<tr><td style="font-weight:bold; width: 25%; text-align:left;">🏆 Keputusan Produksi</td><td style="text-align:left;">Kunci formulasi pada <b>${escapeHtml(bestSample.name)}</b>. Pastikan tim Produksi melakukan <i>scale-up</i> pabrik tanpa mengubah karakter resep yang memenangkan persentase preferensi tertinggi (${bestSample.percentage.toFixed(1)}%).</td></tr>`;
    if (k > 1 && secondSample.name) {
        concHTML += `<tr><td style="font-weight:bold; text-align:left;">🥈 Alternatif Cadangan</td><td style="text-align:left;"><b>${escapeHtml(secondSample.name)}</b> menempati posisi kedua (${secondSample.percentage.toFixed(1)}%). Sampel ini bisa disimpan sebagai <i>backup plan</i> jika sampel pemenang ternyata terlalu mahal atau sulit diproduksi massal.</td></tr>`;
    }
    if (mostVariedAttr) {
        concHTML += `<tr><td style="font-weight:bold; text-align:left;">📢 Senjata Promosi (Marketing)</td><td style="text-align:left;">Gunakan kekuatan di atribut <b>${escapeHtml(mostVariedAttr.label)}</b> sebagai <i>Unique Selling Point</i> (USP) di kemasan atau materi iklan. Ini adalah keunggulan sampel Anda yang paling mencolok dan terbukti nyata diakui oleh panelis.</td></tr>`;
        concHTML += `<tr><td style="font-weight:bold; text-align:left;">🔎 Fokus Quality Control (QC)</td><td style="text-align:left;">Pengawasan mutu harus diperketat pada atribut <b>${escapeHtml(mostVariedAttr.label)}</b>. Karena ini adalah daya tarik utama produk, sedikit saja melenceng dari standar akan langsung disadari konsumen.</td></tr>`;
    }
    if (nonSigAttrs.length > 0) {
        concHTML += `<tr><td style="font-weight:bold; text-align:left;">🛠️ Tugas Reformulasi (Opsional)</td><td style="text-align:left;">Jika di masa depan perusahaan ingin merilis "versi upgrade", tim R&D harus berfokus mencari cara untuk meningkatkan kualitas <b>${nonSigAttrs.map(a => escapeHtml(a)).join(', ')}</b>, karena saat ini atribut-atribut tersebut masih terasa standar (setara) dan belum memberikan efek "wow" yang membedakannya dari produk lain.</td></tr>`;
    }
    concHTML += `<tr><td style="font-weight:bold; text-align:left;">📈 Validasi Pasar (Consumer Test)</td><td style="text-align:left;">Lakukan uji coba skala lebih besar ke target konsumen aktual di lapangan (n > 30) untuk memvalidasi apakah selera panelis internal ini sejalan dengan kondisi pasar di luar.</td></tr>`;
    
    concHTML += `</table>`;
    concHTML += `</div></details>`;"""

new_content = re.sub(target, replacement, content, flags=re.DOTALL)

with open('index.html', 'w') as f:
    f.write(new_content)

print("Replacement successful." if content != new_content else "Replacement failed.")
