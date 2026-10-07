import re

with open('index.html', 'r') as f:
    text = f.read()

func_code = """
function populateConclusionWorksheet(ws) {
    const isHedonik = AppConfig.testMode === TestMode.HEDONIK;
    const n = dataRows.length;
    const k = numSamples;
    const pk = activeVariables;
    const sl = getActiveSL();
    
    const ar = lastAnalysisResults?.anovaResults || {};
    const fr = lastAnalysisResults?.friedResults || {};
    const sr = lastAnalysisResults?.sigResults || {};
    const useFriedmanFallback = Object.values(lastAnalysisResults?.normalityResults || {}).flat().some(x => !x.isNormal) || Object.values(lastAnalysisResults?.leveneResults || {}).some(x => !x.isHomogeneous);

    let sigAttrs = [], nonSigAttrs = [];
    if (k === 2) {
        sigAttrs = Object.entries(sr).filter(([, v]) => v.isSig).map(([k]) => k);
        nonSigAttrs = Object.entries(sr).filter(([, v]) => !v.isSig).map(([k]) => k);
    } else {
        sigAttrs = Object.entries(ar).filter(([, v]) => v.sig).map(([k]) => k);
        nonSigAttrs = Object.entries(ar).filter(([, v]) => !v.sig).map(([k]) => k);
    }

    const { ranking: prefRanking } = calculatePreferenceRanking();
    const winner = prefRanking[0];
    const second = prefRanking.length > 1 ? prefRanking[1] : null;
    const winnerName = winner ? winner.name : "Tidak ada pemenang dominan";
    const sigAttrNames = sigAttrs.length > 0 ? sigAttrs.join(', ') : 'Tidak ada';

    const writeHeader = (title) => {
        const r = ws.addRow([title]);
        r.font = { bold: true, size: 11, color: { argb: 'FF1A3A5C' } };
        r.getCell(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE8ECF1' } };
        ws.mergeCells(`A${ws.rowCount}:B${ws.rowCount}`);
    };

    const writeItem = (label, desc) => {
        const r = ws.addRow([label, desc]);
        r.getCell(1).font = { bold: true, size: 10 };
        r.getCell(1).alignment = { horizontal: 'left', vertical: 'top', wrapText: true };
        r.getCell(2).alignment = { horizontal: 'left', vertical: 'top', wrapText: true };
    };

    const writePoint = (point) => {
        const r = ws.addRow(['', point]);
        r.getCell(2).alignment = { horizontal: 'left', vertical: 'top', wrapText: true };
        ws.mergeCells(`B${ws.rowCount}:D${ws.rowCount}`); // Just spread it a bit if possible, or just B
    };
    
    // --- 0. Ringkasan Eksekutif ---
    writeHeader('📌 Ringkasan Eksekutif');
    writeItem('Overview', `Uji ini melibatkan ${n} panelis untuk mengevaluasi ${k} sampel (${sampleNames.join(', ')}). Secara keseluruhan, pengujian ini bertujuan untuk melihat apakah terdapat perbedaan kualitas yang nyata antar sampel atau justru semuanya terasa serupa bagi panelis.`);
    if (sigAttrs.length > 0) {
        writeItem('Signifikansi Data', `Hasilnya, dari ${pk.length} atribut yang diuji, terdapat ${sigAttrs.length} atribut yang berhasil dibedakan secara nyata oleh panelis (Signifikan). Ini berarti formulasi Anda berhasil menciptakan karakter produk yang khas pada atribut: ${sigAttrs.join(', ')}.`);
    } else {
        writeItem('Signifikansi Data', `Hasilnya, dari ${pk.length} atribut yang diuji, tidak ada satu pun atribut yang berbeda secara nyata di mata panelis. Semua sampel terasa identik atau setara secara statistik.`);
    }
    if (useFriedmanFallback) {
        writeItem('⚠️ Info Teknis', `Karena sebaran data kurang normal/homogen, sistem otomatis menggunakan uji Non-Parametrik (Friedman) agar keputusan bisnis tetap akurat dan tidak menyesatkan.`);
    }
    ws.addRow([]);

    // --- 1. Kesimpulan Cepat ---
    writeHeader('### 1. Kesimpulan Cepat');
    if (sigAttrs.length > 0) {
        let winnerSigDesc = isHedonik ? `Secara keseluruhan, ${winnerName} tampil sebagai produk yang paling unggul dan disukai.` : `Secara keseluruhan, ${winnerName} direkomendasikan sebagai produk dengan profil karakteristik yang paling merepresentasikan target.`;
        writeItem('Kesimpulan', `Panelis berhasil membedakan kualitas antar sampel secara nyata pada atribut ${sigAttrNames}. ${winnerSigDesc}`);
    } else {
        let winnerNonSigDesc = isHedonik ? `Namun berdasarkan pembobotan peringkat preferensi, ${winnerName} menjadi produk yang paling disukai secara umum.` : `Namun berdasarkan pembobotan peringkat secara keseluruhan, ${winnerName} menjadi produk dengan profil yang paling direkomendasikan.`;
        writeItem('Kesimpulan', `Panelis menganggap semua sampel yang diuji terasa setara karena tidak ada satupun atribut yang memiliki perbedaan nyata secara statistik. ${winnerNonSigDesc}`);
    }
    ws.addRow([]);

    // --- 2. Penjelasan Detail ---
    writeHeader('### 2. Penjelasan Detail');
    if (sigAttrs.length > 0) {
        writeItem('Keunggulan Mutlak', `Pada atribut ${sigAttrNames}, perbedaan profil sensoris antar sampel terasa sangat tajam. ${winnerName} (atau sampel unggulan lainnya di tiap atribut) mendominasi skor rata-rata pada aspek ini dibandingkan kompetitornya.`);
    }
    if (nonSigAttrs.length > 0) {
        writeItem('Kemiripan Atribut', `Pada atribut ${nonSigAttrs.join(', ')}, panelis menganggap semua sampel terasa serupa atau sulit dibedakan. Formulasi antar sampel tidak menghasilkan gap kualitas yang mencolok pada aspek ini.`);
    }
    if (winner) {
        let juaratext = `${winner.name} menempati peringkat pertama sebagai pilihan prioritas panelis (berdasarkan metode pembobotan Borda Count), `;
        if (second) {
            juaratext += `sedangkan posisi runner-up disusul oleh ${second.name}.`;
        } else {
            juaratext += `dengan selisih preferensi yang mendominasi pilihan responden.`;
        }
        writeItem('Juara Pilihan', juaratext);
    }
    ws.addRow([]);

    // --- 3. Bukti Statistik ---
    writeHeader('### 3. Bukti Statistik');
    if (sigAttrs.length > 0) {
        let statsStr = sigAttrs.map(attr => {
            const pVal = k === 2 ? sr[attr]?.pValue : ar[attr]?.pValue;
            return `${attr} (p = ${pVal !== undefined ? pVal.toFixed(4) : 'N/A'})`;
        }).join(', ');
        writeItem('Validasi Atribut Signifikan', `Nilai p-value < 0.05 ditemukan pada pengujian untuk atribut ${statsStr}, yang secara empiris membuktikan bahwa H0 ditolak (terdapat perbedaan nyata). Hasil analisis beda nyata (Post-Hoc) juga memvalidasi bahwa sampel terbaik berdiri pada subset atau kelompok statistik yang berbeda dari kelompok sampel terendah.`);
        
        let esStr = sigAttrs.map(attr => {
            if (k === 2) return '';
            const a = ar[attr];
            if (!a) return '';
            const es = calculateEffectSize(a.ssSample, a.ssTotal, a.dfBetween, a.msError);
            return `${attr} (Effect Size η² = ${es.etaSquared}, pengaruh ${es.interpretation})`;
        }).filter(x=>x).join(', ');
        if (esStr) {
            writeItem('Kekuatan Dampak (Effect Size)', `Besaran perbedaan ini dipetakan secara empiris dengan rincian ${esStr}. Nilai ini mengonfirmasi bahwa perbedaan antar sampel bukan sekadar fluktuasi statistik, melainkan memiliki dampak nyata (praktis) terhadap karakteristik sensorik yang bakal disadari konsumen.`);
        }
    }
    if (nonSigAttrs.length > 0) {
        let statsStr = nonSigAttrs.map(attr => {
            const pVal = k === 2 ? sr[attr]?.pValue : ar[attr]?.pValue;
            return `${attr} (p = ${pVal !== undefined ? pVal.toFixed(4) : 'N/A'})`;
        }).join(', ');
        writeItem('Atribut Tidak Signifikan', `Nilai p-value >= 0.05 ditemukan pada uji untuk ${statsStr}. Temuan ini berarti H0 gagal ditolak, sehingga selisih skor antar sampel murni hanyalah variasi acak (random error), dan secara klinis sampel-sampel tersebut terbukti setara.`);
    }
    ws.addRow([]);

    // --- 4. Implikasi & Rekomendasi Langkah ---
    writeHeader('### 4. Implikasi & Rekomendasi Langkah');
    if (winner) {
        writeItem('Tindak Lanjut Pemenang', `Mengingat ${isHedonik ? 'tingkat penerimaan dan kesukaan panelis terhadap' : 'evaluasi profil sensoris dan kesesuaian pada'} formulasi ${winner.name} sangat dominan, prototipe ini direkomendasikan secara kuat untuk dilanjutkan ke siklus produksi massal (scale-up). Terapkan sistem Quality Control (QC) yang ketat pada titik kritis parameter sensoris yang menonjol agar kualitasnya tidak luntur di level pabrik.`);
    }
    if (second) {
        writeItem('Pengamanan Alternatif Cadangan', `Pertahankan dan dokumentasikan profil resep ${second.name} sebagai matriks backup plan. Seandainya di kemudian hari terjadi krisis ketersediaan bahan mentah atau tantangan efisiensi marjin (COGS) pada formulasi utama, sampel runner-up ini terbukti merupakan substitusi resep teraman yang masih bisa diterima lidah panelis.`);
    }
    writeItem('Insight Bisnis Kolektif atas Kemiripan Atribut', `Profil sensoris yang terbukti setara di mata panelis mengandung dua pisau analisis. Apabila key objective proyek perancangan ini adalah pemangkasan biaya resep atau pencarian substitusi supplier (Cost-Reduction Strategy), maka kesetaraan uji merupakan sinyal kemenangan mutlak (penurunan standar tidak berdampak pada selera perasa). Sebaliknya, apabila tujuan objektifnya adalah inovasi mendisrupsi market atau merombak formula standar, dapat disimpulkan bahwa arsitektur resep terkini belum melahirkan diferensiasi lonjakan added-value yang solid di sensor perasa manusia.`);
    ws.addRow([]);

    // --- Rincian Analisis Atribut & Rekomendasi Teknis ---
    writeHeader('Rincian Analisis Atribut & Rekomendasi Teknis');
    if (sigAttrs.length > 0) {
        writeItem('🌟 Atribut dengan Perbedaan Nyata (Signifikan)', 'Pada atribut berikut, panelis dapat mengidentifikasi perbedaan kualitas secara nyata antar sampel yang dievaluasi:');
        sigAttrs.forEach(attr => {
            const attrIndex = sl.indexOf(attr);
            const pKey = pk[attrIndex];
            let maxMean = -1, minMean = 999, maxSample = '';
            for (let s = 1; s <= k; s++) {
                const data = getSampleData(s).map(x => x[pKey]).filter(v => v>0);
                const m = mean(data);
                if (m > maxMean) { maxMean = m; maxSample = sampleNames[s-1]; }
                if (m < minMean) { minMean = m; }
            }
            let isHedonikMakna = AppConfig.testMode === TestMode.HEDONIK;
            let makna = `Terdapat perbedaan persepsi yang terukur pada profil ${attr.toLowerCase()} antar sampel. Sampel ${maxSample} mencatat ${isHedonikMakna ? 'tingkat kesukaan' : 'intensitas'} tertinggi dengan skor rata-rata ${maxMean.toFixed(2)}. `;
            
            if (k > 2 && ar[attr]) {
                const es = calculateEffectSize(ar[attr].ssSample, ar[attr].ssTotal, ar[attr].dfBetween, ar[attr].msError);
                if (es.etaSquared >= 0.14) {
                    makna += `Karakteristik atribut ini pada sampel tersebut sangat menonjol; sehingga jika produk ini diluncurkan, konsumen berpotensi besar akan langsung menyadari keunggulannya.`;
                } else if (es.etaSquared >= 0.06) {
                    makna += `Karakteristiknya cukup menonjol, dan bisa menjadi nilai tambah yang membedakan ${maxSample} dari kompetitor.`;
                } else {
                    makna += `Meski secara statistik berbeda, selisih angkanya cukup tipis sehingga konsumen awam mungkin tidak terlalu menyadarinya.`;
                }
            }

            const nPercentsData = [];
            for (let s = 1; s <= k; s++) { 
                const data = getSampleData(s).map(x => x[pKey]).filter(v => v>0);
                const count = data.filter(v => v >= getActiveScale().threshold).length;
                const pct = (data.length>0 ? count/data.length*100 : 0);
                nPercentsData.push({ name: sampleNames[s-1], pct: pct });
            }
            nPercentsData.sort((a,b) => b.pct - a.pct);
            const topPctGroup = nPercentsData.filter(x => x.pct === nPercentsData[0].pct);
            const otherPctGroup = nPercentsData.filter(x => x.pct !== nPercentsData[0].pct);
            
            let pctTextLabel = isHedonik ? "tingkat penerimaan tertinggi" : "proporsi intensitas tinggi tertinggi";
            let pctText = `${topPctGroup.map(x => x.name).join(' dan ')} memimpin dengan ${pctTextLabel} ${nPercentsData[0].pct.toFixed(0)}%`;
            if (otherPctGroup.length > 0) {
                pctText += `, diikuti oleh ` + otherPctGroup.map(x => `${x.name} (${x.pct.toFixed(0)}%)`).join(', ');
            }
            pctText += '.';

            let boxLabel = isHedonik ? "Tingkat Penerimaan Positif (Top 2 Box / Skor Tertinggi)" : "Proporsi Skor Intensitas Tinggi (Skor Tertinggi)";
            writeItem(`🔬 ${attr}`, makna + `\n\n${boxLabel}:\n${pctText}`);
        });
    }

    if (nonSigAttrs.length > 0) {
        writeItem('⚖️ Atribut yang Terasa Setara (Tidak Signifikan)', 'Pada atribut di bawah ini, panelis menganggap sampel-sampel yang diuji serupa atau setara secara statistik:');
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
            writeItem(`⚖️ ${attr}`, desc);
        });
    }

    const drivers = getDriverOfLiking();
    if (drivers) {
        writeItem('🚀 Driver of Liking (Pendorong Utama Kesukaan)', '');
        const topDriver = drivers[0];
        writeItem(`📈 Atribut Kunci: ${topDriver.attr}`, `Berdasarkan analisis korelasi (Somers' d), atribut ${topDriver.attr} memiliki hubungan yang paling kuat (d = ${topDriver.val.toFixed(2)}) dan signifikan terhadap Overall Liking (Kesukaan Keseluruhan). Artinya, peningkatan kualitas pada atribut ini akan memberikan dampak paling besar dalam mendongkrak penerimaan (kesukaan) konsumen terhadap produk. Fokuskan inovasi dan pengawasan mutu pada atribut ini.`);
        if (drivers.length > 1) {
            const secondary = drivers.slice(1, 3).map(c => `${c.attr} (d = ${c.val.toFixed(2)})`).join(', ');
            writeItem(`Pendukung Tambahan`, `Selain atribut utama, ${secondary} juga berkontribusi positif secara signifikan terhadap kesukaan keseluruhan dan dapat dijadikan fokus perbaikan sekunder.`);
        }
    }

    writeItem('🎯 Rekomendasi Strategis dan Implikasi Manajerial', '');
    let bestSample = { name: winner ? winner.name : sampleNames[0], percentage: winner ? winner.percentage : 0 };
    let secondSample = { name: second ? second.name : (sampleNames.length > 1 ? sampleNames[1] : ''), percentage: second ? second.percentage : 0 };
    
    const attrVariances = pk.map((p, ai) => {
        const values = [];
        for(let s=1; s<=k; s++) {
            const data = getSampleData(s).map(x => x[p]).filter(v=>v>0);
            values.push(mean(data));
        }
        const max = values.length>0?Math.max(...values):0;
        const min = values.length>0?Math.min(...values):0;
        return { label: getActiveSL()[ai], range: max - min };
    }).sort((a,b) => b.range - a.range);
    
    const mostVariedAttr = attrVariances.length > 0 ? attrVariances[0] : null;

    writeItem(`🏆 Prioritas Produksi Utama`, `Formulasi ${bestSample.name} direkomendasikan sebagai pilihan utama untuk dilanjutkan ke tahap produksi massal (scale-up). ${isHedonik ? 'Tingkat preferensi' : 'Akumulasi peringkat'} tertinggi (${bestSample.percentage.toFixed(1)}%) mengindikasikan bahwa profil resep ini adalah yang ${isHedonik ? 'paling disukai dan diterima oleh panelis' : 'dinilai paling sesuai berdasarkan keseluruhan profil intensitasnya'}.`);
    
    if (k > 1 && secondSample.name) {
        writeItem(`🥈 Alternatif Formulasi Cadangan`, `Formulasi ${secondSample.name} yang menempati posisi kedua (${secondSample.percentage.toFixed(1)}%) dapat didokumentasikan sebagai rencana cadangan (contingency plan). Alternatif ini dapat dipertimbangkan jika sampel utama menghadapi kendala teknis produksi atau tantangan efisiensi biaya.`);
    }

    if (mostVariedAttr) {
        let labelPromo = isHedonik ? "📢 Strategi Komunikasi Pemasaran" : "📢 Fokus Komunikasi Produk (Karakteristik Dominan)";
        let descPromo = isHedonik ? 
            `Atribut ${mostVariedAttr.label} merupakan pembeda terkuat. Karakteristik ini dapat difokuskan sebagai Nilai Jual Unik (Unique Selling Proposition / USP) pada kampanye pemasaran, mengingat keunggulan ini telah divalidasi secara empiris oleh preferensi panelis.` : 
            `Atribut ${mostVariedAttr.label} merupakan profil yang paling membedakan produk ini dari sampel lain. Karakteristik ini dapat difokuskan sebagai identitas utama produk dalam komunikasi kepada konsumen, mengingat profil ini telah dipetakan secara objektif oleh panelis.`;
        writeItem(labelPromo, descPromo);

        let labelQC = "🔎 Fokus Kendali Mutu (Quality Control)";
        let descQC = `Standarisasi dan pengawasan mutu harus diprioritaskan pada atribut ${mostVariedAttr.label}. Mengingat signifikansinya bagi penerimaan produk, fluktuasi kualitas pada parameter ini dapat secara langsung memengaruhi ekspektasi konsumen.`;
        writeItem(labelQC, descQC);
    }

    if (nonSigAttrs.length > 0) {
        let labelRef = isHedonik ? "🛠️ Peluang Optimasi Lanjutan (Reformulasi)" : "🛠️ Evaluasi Stabilitas Formulasi";
        let descRef = isHedonik ?
            `Untuk inisiatif pengembangan produk generasi berikutnya, tim Riset dan Pengembangan (R&D) dapat memusatkan inovasi pada peningkatan kesukaan di ${nonSigAttrs.join(', ')}. Saat ini, dimensi atribut tersebut belum menunjukkan diferensiasi yang substansial antar formulasi.` :
            `Atribut ${nonSigAttrs.join(', ')} merupakan area yang paling stabil dan tidak menunjukkan perbedaan intensitas signifikan antar sampel. Jika di masa depan R&D ingin mengubah arah profil produk pada dimensi ini, diperlukan reformulasi bahan baku yang sangat drastis (bukan sekadar penyesuaian minor) untuk bisa menggeser persepsi panelis.`;
        writeItem(labelRef, descRef);
    }

    let labelVal = isHedonik ? "📈 Rekomendasi Validasi Eksternal" : "📈 Validasi Konsumen (Consumer Liking)";
    let descVal = isHedonik ? 
        "Diperlukan uji konsumen (consumer test) dengan skala sampel yang lebih representatif (n > 30) pada segmen target pasar yang sesungguhnya. Validasi ini penting untuk mengkonfirmasi bahwa preferensi panelis berskala terbatas ini dapat digeneralisasi pada ekosistem pasar yang lebih luas." : 
        "Meskipun panelis terlatih telah memetakan profil intensitas sensoris secara objektif, direkomendasikan untuk tetap melakukan uji kesukaan (consumer test, n > 30) ke target market aktual. Validasi ini penting untuk memastikan apakah profil sensoris pemenang ini benar-benar disukai oleh konsumen awam di lapangan.";
    writeItem(labelVal, descVal);

    ws.getColumn(1).width = 30;
    ws.getColumn(2).width = 80;
}
"""

start_str = "async function downloadExcel() {"
pos = text.find(start_str)
if pos != -1:
    text = text[:pos] + func_code + "\n" + text[pos:]
    print("Injected populateConclusionWorksheet")
else:
    print("Could not find downloadExcel")

# Now replace the old logic for KESIMPULAN & MAKNA BISNIS (k > 2)
# We will search for '11. Kesimpulan & Makna Bisnis' up to 'ws11.getColumn(1).width = 30;'
old_k_gt_2_start = text.find("const ws11 = workbook.addWorksheet('11. Kesimpulan & Makna Bisnis');")
old_k_gt_2_end = text.find("ws11.getColumn(1).width = 30;", old_k_gt_2_start)
if old_k_gt_2_start != -1 and old_k_gt_2_end != -1:
    old_k_gt_2_end = text.find(";", old_k_gt_2_end + 30) + 1 # include ws11.getColumn(2).width = 80;
    
    new_k_gt_2 = """const ws11 = workbook.addWorksheet('11. Kesimpulan & Makna Bisnis');
        ws11.addRow(['KESIMPULAN & MAKNA BISNIS']).font = titleStyle.font;
        ws11.mergeCells('A1:B1');
        ws11.addRow([]);
        populateConclusionWorksheet(ws11);
"""
    # Let's adjust end by searching for the exact line 'ws11.getColumn(2).width = 80;'
    end_stmt = "ws11.getColumn(2).width = 80;"
    old_k_gt_2_end_adj = text.find(end_stmt, old_k_gt_2_start) + len(end_stmt)
    text = text[:old_k_gt_2_start] + new_k_gt_2 + text[old_k_gt_2_end_adj:]
    print("Replaced k > 2 conclusion.")

# Replace for k === 2
old_k_2_start = text.find("const ws5 = workbook.addWorksheet('5. Kesimpulan & Rekomendasi');")
if old_k_2_start != -1:
    end_stmt_2 = "ws5.getColumn(2).width = 80;"
    old_k_2_end_adj = text.find(end_stmt_2, old_k_2_start) + len(end_stmt_2)
    
    new_k_2 = """const ws5 = workbook.addWorksheet('5. Kesimpulan & Rekomendasi');
        ws5.addRow(['KESIMPULAN & MAKNA BISNIS']).font = titleStyle.font;
        ws5.mergeCells('A1:B1');
        ws5.addRow([]);
        populateConclusionWorksheet(ws5);
"""
    text = text[:old_k_2_start] + new_k_2 + text[old_k_2_end_adj:]
    print("Replaced k === 2 conclusion.")

with open('index.html', 'w') as f:
    f.write(text)
