const conclusionTitle = AppConfig.testMode === TestMode.HEDONIK ? '📝 KESIMPULAN & MAKNA BISNIS HEDONIK' : '📝 KESIMPULAN & MAKNA BISNIS DESKRIPTIF';

    let concHTML = `<div class="conclusion-box${isGold?' gold':''}"><h4>${conclusionTitle}</h4>`;
    
    const winnerName = winner ? escapeHtml(winner.name) : "Tidak ada pemenang dominan";
    const sigAttrNames = sigAttrs.length > 0 ? sigAttrs.map(s => escapeHtml(s)).join(', ') : 'Tidak ada';

    // 0. Ringkasan Eksekutif
    concHTML += `<div style="margin-bottom: 24px;">`;
    concHTML += `<h5 style="color: #1a3a5c; border-bottom: 1px solid #e0e0e0; padding-bottom: 8px; margin-bottom: 12px; font-weight: bold;">📌 Ringkasan Eksekutif</h5>`;
    concHTML += `<table class="output-table" style="text-align:left; margin-bottom: 24px;">`;
    concHTML += `<tr><td style="font-weight:bold; width: 25%; text-align:left; background-color: #f8f9fa;">Overview</td><td style="text-align:left;">Uji ini melibatkan ${n} panelis untuk mengevaluasi ${k} sampel (${sampleNames.map(s => escapeHtml(s)).join(', ')}). Secara keseluruhan, pengujian ini bertujuan untuk melihat apakah terdapat perbedaan kualitas yang nyata antar sampel atau justru semuanya terasa serupa bagi panelis.</td></tr>`;
    
    if (sigAttrs.length > 0) {
        concHTML += `<tr><td style="font-weight:bold; text-align:left; background-color: #f8f9fa;">Signifikansi Data</td><td style="text-align:left;">Hasilnya, dari ${pk.length} atribut yang diuji, terdapat ${sigAttrs.length} atribut yang berhasil dibedakan secara nyata oleh panelis (Signifikan). Ini berarti formulasi Anda berhasil menciptakan karakter produk yang khas pada atribut: ${sigAttrs.map(s => escapeHtml(s)).join(', ')}.</td></tr>`;
    } else {
        concHTML += `<tr><td style="font-weight:bold; text-align:left; background-color: #f8f9fa;">Signifikansi Data</td><td style="text-align:left;">Hasilnya, dari ${pk.length} atribut yang diuji, tidak ada satu pun atribut yang berbeda secara nyata di mata panelis. Semua sampel terasa identik atau setara secara statistik.</td></tr>`;
    }
    
    if (useFriedmanFallback) {
        concHTML += `<tr><td style="font-weight:bold; text-align:left; background-color: #f8f9fa;">⚠️ Info Teknis</td><td style="text-align:left;">Karena sebaran data kurang normal/homogen, sistem otomatis menggunakan uji Non-Parametrik (Friedman) agar keputusan bisnis tetap akurat dan tidak menyesatkan.</td></tr>`;
    }
    
    concHTML += `</table></div>`;

    // 1. Kesimpulan Cepat
    concHTML += `<div style="margin-bottom: 24px;">`;
    concHTML += `<h5 style="color: #1a3a5c; border-bottom: 1px solid #e0e0e0; padding-bottom: 8px; margin-bottom: 12px; font-weight: bold;">### 1. Kesimpulan Cepat</h5>`;
    if (sigAttrs.length > 0) {
        let isHedonik = AppConfig.testMode === TestMode.HEDONIK;
        let winnerSigDesc = isHedonik ? `Secara keseluruhan, <b>${winnerName}</b> tampil sebagai produk yang paling unggul dan disukai.` : `Secara keseluruhan, <b>${winnerName}</b> direkomendasikan sebagai produk dengan profil karakteristik yang paling merepresentasikan target.`;
        concHTML += `<p style="line-height: 1.6; margin: 0;">Panelis berhasil membedakan kualitas antar sampel secara nyata pada atribut <b>${sigAttrNames}</b>. ${winnerSigDesc}</p>`;
    } else {
        let isHedonik = AppConfig.testMode === TestMode.HEDONIK;
        let winnerNonSigDesc = isHedonik ? `Namun berdasarkan pembobotan peringkat preferensi, <b>${winnerName}</b> menjadi produk yang paling disukai secara umum.` : `Namun berdasarkan pembobotan peringkat secara keseluruhan, <b>${winnerName}</b> menjadi produk dengan profil yang paling direkomendasikan.`;
        concHTML += `<p style="line-height: 1.6; margin: 0;">Panelis menganggap semua sampel yang diuji terasa setara karena tidak ada satupun atribut yang memiliki perbedaan nyata secara statistik. ${winnerNonSigDesc}</p>`;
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
        concHTML += `<li style="margin-bottom: 8px;"><b>Tindak Lanjut Pemenang:</b> Mengingat ${AppConfig.testMode === TestMode.HEDONIK ? 'tingkat penerimaan dan kesukaan panelis terhadap' : 'evaluasi profil sensoris dan kesesuaian pada'} formulasi <b>${escapeHtml(winner.name)}</b> sangat dominan, prototipe ini direkomendasikan secara kuat untuk dilanjutkan ke siklus produksi massal (<i>scale-up</i>). Terapkan sistem <i>Quality Control</i> (QC) yang ketat pada titik kritis parameter sensoris yang menonjol agar kualitasnya tidak luntur di level pabrik.</li>`;
    }
    if (second) {
        concHTML += `<li style="margin-bottom: 8px;"><b>Pengamanan Alternatif Cadangan:</b> Pertahankan dan dokumentasikan profil resep <b>${escapeHtml(second.name)}</b> sebagai matriks <i>backup plan</i>. Seandainya di kemudian hari terjadi krisis ketersediaan bahan mentah atau tantangan efisiensi marjin (<i>COGS</i>) pada formulasi utama, sampel runner-up ini terbukti merupakan substitusi resep teraman yang masih bisa diterima lidah panelis.</li>`;
    }
    
        concHTML += `<li style=\"margin-bottom: 8px;\"><b>Insight Bisnis Kolektif atas Kemiripan Atribut:</b> Profil sensoris yang terbukti setara di mata panelis mengandung dua pisau analisis. Apabila *key objective* proyek perancangan ini adalah pemangkasan biaya resep atau pencarian substitusi <i>supplier</i> (<i>Cost-Reduction Strategy</i>), maka kesetaraan uji merupakan <b>sinyal kemenangan mutlak</b> (penurunan standar tidak berdampak pada selera perasa). Sebaliknya, apabila tujuan objektifnya adalah inovasi mendisrupsi <i>market</i> atau merombak formula standar, dapat disimpulkan bahwa arsitektur resep terkini <b>belum melahirkan diferensiasi lonjakan <i>added-value</i> yang solid</b> di sensor perasa manusia.</li>`;
    concHTML += `</ul></div>`;

    // Add detail table hidden in a details tag
    concHTML += `<details style="margin-bottom: 24px; border: 1px solid #ddd; border-radius: 4px; background: #fff;">`;
    concHTML += `<summary style="font-weight: bold; cursor: pointer; color: #1a3a5c; background-color: #f8f9fa; padding: 10px; border-bottom: 1px solid #ddd;">Rincian Analisis Atribut & Rekomendasi Teknis (Klik untuk memperluas)</summary>`;
    concHTML += `<div style="padding: 10px; font-size: 11px;">`;
    
    // Atribut Signifikan
    if (sigAttrs.length > 0) {
        concHTML += `<h6 style="color: #155724; background: #d4edda; padding: 5px; margin: 10px 0 5px 0;">🌟 Atribut dengan Perbedaan Nyata (Signifikan)</h6>`;
        concHTML += `<p style="margin-bottom: 5px;">Pada atribut berikut, panelis dapat mengidentifikasi perbedaan kualitas secara nyata antar sampel yang dievaluasi:</p>`;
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
            let isHedonikMakna = AppConfig.testMode === TestMode.HEDONIK;
            let makna = `Terdapat perbedaan persepsi yang terukur pada profil ${attr.toLowerCase()} antar sampel. Sampel ${maxSample} mencatat ${isHedonikMakna ? 'tingkat kesukaan' : 'intensitas'} tertinggi dengan skor rata-rata ${maxMean.toFixed(2)}. `;
            if (es.etaSquared >= 0.14) {
                makna += `Karakteristik ini memiliki pengaruh yang kuat (pengaruh besar). Jika produk ini dipasarkan, konsumen berpotensi tinggi untuk secara langsung menyadari keunggulan tersebut.`;
            } else if (es.etaSquared >= 0.06) {
                makna += `Karakteristik ini memiliki pengaruh tingkat menengah (pengaruh sedang) dan dapat difungsikan sebagai nilai tambah pembeda bagi Sampel ${maxSample} dibandingkan sampel lainnya.`;
            } else {
                makna += `Meskipun terdapat perbedaan secara statistik, ukuran pengaruhnya tergolong kecil, sehingga selisih kualitas tersebut mungkin kurang disadari secara praktis oleh konsumen awam.`;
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
            let isHedonik = AppConfig.testMode === TestMode.HEDONIK;
            let pctTextLabel = isHedonik ? "tingkat penerimaan tertinggi" : "proporsi intensitas tinggi tertinggi";
            let pctText = `${topPctGroup.map(x => x.name).join(' dan ')} mencapai ${pctTextLabel} sebesar ${nPercentsData[0].pct.toFixed(0)}%`;
            if (otherPctGroup.length > 0) {
                pctText += `, diikuti oleh ` + otherPctGroup.map(x => `${x.name} (${x.pct.toFixed(0)}%)`).join(', ');
            }
            pctText += `.`;
            
            let boxLabel = isHedonik ? "Tingkat Penerimaan Positif (Top 2 Box / Skor Tertinggi)" : "Proporsi Skor Intensitas Tinggi (Skor Tertinggi)";
            concHTML += `<tr><td style="font-weight:bold; width: 25%; text-align:left;">🔬 ${escapeHtml(attr)}</td><td style="text-align:left;">${makna}<br><br><b>${boxLabel}:</b><br>${pctText}</td></tr>`;
        });
        concHTML += `</table>`;
    }
    
    // Atribut Tidak Signifikan
    if (nonSigAttrs.length > 0) {
        concHTML += `<h6 style="color: #383d41; background: #e2e3e5; padding: 5px; margin: 10px 0 5px 0;">👥 Atribut yang Terasa Setara (Tidak Signifikan)</h6>`;
        concHTML += `<p style="margin-bottom: 5px;">Pada kelompok atribut berikut, sampel yang diuji dinilai memiliki kesetaraan kualitas secara statistik:</p>`;
        concHTML += `<table class="output-table" style="text-align: left; margin-bottom: 15px;">`;
        nonSigAttrs.forEach(attr => {
            let desc = '';
            const lowerAttr = attr.toLowerCase();
            if (lowerAttr.includes('penampilan') || lowerAttr.includes('warna') || lowerAttr.includes('visual')) {
                desc = `Secara visual, seluruh sampel dinilai memiliki karakteristik yang serupa tanpa ada perbedaan profil yang nyata.`;
            } else if (lowerAttr.includes('aroma') || lowerAttr.includes('wangi') || lowerAttr.includes('bau')) {
                desc = `Karakteristik aroma antar sampel teridentifikasi seimbang tanpa adanya perbedaan persepsi penciuman yang bermakna.`;
            } else if (lowerAttr.includes('tekstur') || lowerAttr.includes('mouthfeel')) {
                desc = `Sensasi tekstur atau perabaan di dalam mulut (mouthfeel) dinilai konsisten dan setara antar seluruh sampel.`;
            } else if (lowerAttr.includes('aftertaste')) {
                desc = `Sensasi akhir yang tertinggal (aftertaste) setelah konsumsi dinilai ekuivalen pada semua sampel.`;
            } else {
                desc = `Panelis mengevaluasi bahwa karakteristik sampel pada dimensi atribut ini berada pada tingkat yang setara.`;
            }
            concHTML += `<tr><td style="font-weight:bold; width: 25%; text-align:left;">⚖️ ${escapeHtml(attr)}</td><td style="text-align:left;">${desc}</td></tr>`;
        });
        concHTML += `<tr><td style="font-weight:bold; text-align:left; background-color:#fff3cd;">💡 Insight Bisnis Kolektif</td><td style="text-align:left; background-color:#fff3cd;">Kesetaraan ini memberikan implikasi strategis. Apabila tujuan inovasi difokuskan pada efisiensi biaya (cost reduction) atau substitusi bahan, maka ketiadaan perbedaan signifikan merupakan indikasi keberhasilan mempertahankan standar kualitas. Sebaliknya, apabila pengujian ditujukan untuk pembaharuan produk (product upgrade), maka formulasi sampel belum terbukti mampu memberikan diferensiasi yang bermakna dibandingkan varian lainnya.</td></tr>`;
        concHTML += `</table>`;
    }
    

    // Driver of Liking (Pendorong Utama Kesukaan)
    const drivers = getDriverOfLiking();
    if (drivers) {
        concHTML += `<h6 style="color: #856404; background: #fff3cd; padding: 5px; margin: 10px 0 5px 0;">🚀 Driver of Liking (Pendorong Utama Kesukaan)</h6>`;
        concHTML += `<table class="output-table" style="text-align: left; margin-bottom: 15px;">`;
        const topDriver = drivers[0];
        concHTML += `<tr><td style="font-weight:bold; width: 25%; text-align:left;">📈 Atribut Kunci: ${escapeHtml(topDriver.attr)}</td><td style="text-align:left;">Berdasarkan analisis korelasi (Somers' d), atribut <b>${escapeHtml(topDriver.attr)}</b> memiliki hubungan yang paling kuat (d = ${topDriver.val.toFixed(2)}) dan signifikan terhadap <b>Overall Liking</b> (Kesukaan Keseluruhan). Artinya, peningkatan kualitas pada atribut ini akan memberikan dampak paling besar dalam mendongkrak penerimaan (kesukaan) konsumen terhadap produk. Fokuskan inovasi dan pengawasan mutu pada atribut ini.</td></tr>`;
        
        if (drivers.length > 1) {
            const secondary = drivers.slice(1, 3).map(c => `<b>${escapeHtml(c.attr)}</b> (d = ${c.val.toFixed(2)})`).join(', ');
            concHTML += `<tr><td style="font-weight:bold; text-align:left;">Pendukung Tambahan</td><td style="text-align:left;">Selain atribut utama, ${secondary} juga berkontribusi positif secara signifikan terhadap kesukaan keseluruhan dan dapat dijadikan fokus perbaikan sekunder.</td></tr>`;
        }
        concHTML += `</table>`;
    }

    // Rekomendasi Strategis dan Implikasi Manajerial
    concHTML += `<h6 style="color: #004085; background: #cce5ff; padding: 5px; margin: 10px 0 5px 0;">🎯 Rekomendasi Strategis dan Implikasi Manajerial</h6>`;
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

    let isHedonik = AppConfig.testMode === TestMode.HEDONIK;
    concHTML += `<tr><td style="font-weight:bold; width: 25%; text-align:left;">🏆 Prioritas Produksi Utama</td><td style="text-align:left;">Formulasi <b>${escapeHtml(bestSample.name)}</b> direkomendasikan sebagai pilihan utama untuk dilanjutkan ke tahap produksi massal (<i>scale-up</i>). ${isHedonik ? 'Tingkat preferensi' : 'Akumulasi peringkat'} tertinggi (${bestSample.percentage.toFixed(1)}%) mengindikasikan bahwa profil resep ini adalah yang ${isHedonik ? 'paling disukai dan diterima oleh panelis' : 'dinilai paling sesuai berdasarkan keseluruhan profil intensitasnya'}.</td></tr>`;
    if (k > 1 && secondSample.name) {
        concHTML += `<tr><td style="font-weight:bold; text-align:left;">🥈 Alternatif Formulasi Cadangan</td><td style="text-align:left;">Formulasi <b>${escapeHtml(secondSample.name)}</b> yang menempati posisi kedua (${secondSample.percentage.toFixed(1)}%) dapat didokumentasikan sebagai rencana cadangan (<i>contingency plan</i>). Alternatif ini dapat dipertimbangkan jika sampel utama menghadapi kendala teknis produksi atau tantangan efisiensi biaya.</td></tr>`;
    }
    if (mostVariedAttr) {
        let labelPromoHtml = isHedonik ? "📢 Strategi Komunikasi Pemasaran" : "📢 Fokus Komunikasi Produk (Karakteristik Dominan)";
        let descPromoHtml = isHedonik ? 
            `Atribut <b>${escapeHtml(mostVariedAttr.label)}</b> merupakan pembeda terkuat. Karakteristik ini dapat difokuskan sebagai Nilai Jual Unik (<i>Unique Selling Proposition</i> / USP) pada kampanye pemasaran, mengingat keunggulan ini telah divalidasi secara empiris oleh preferensi panelis.` : 
            `Atribut <b>${escapeHtml(mostVariedAttr.label)}</b> merupakan profil yang paling membedakan produk ini dari sampel lain. Karakteristik ini dapat difokuskan sebagai identitas utama produk dalam komunikasi kepada konsumen, mengingat profil ini telah dipetakan secara objektif oleh panelis.`;
        concHTML += `<tr><td style="font-weight:bold; text-align:left;">${labelPromoHtml}</td><td style="text-align:left;">${descPromoHtml}</td></tr>`;
        
        let labelQCHtml = "🔎 Fokus Kendali Mutu (Quality Control)";
        let descQCHtml = `Standarisasi dan pengawasan mutu harus diprioritaskan pada atribut <b>${escapeHtml(mostVariedAttr.label)}</b>. Mengingat signifikansinya bagi penerimaan produk, fluktuasi kualitas pada parameter ini dapat secara langsung memengaruhi ekspektasi konsumen.`;
        concHTML += `<tr><td style="font-weight:bold; text-align:left;">${labelQCHtml}</td><td style="text-align:left;">${descQCHtml}</td></tr>`;
    }
    if (nonSigAttrs.length > 0) {
        let labelRefHtml = isHedonik ? "🛠️ Peluang Optimasi Lanjutan (Reformulasi)" : "🛠️ Evaluasi Stabilitas Formulasi";
        let descRefHtml = isHedonik ?
            `Untuk inisiatif pengembangan produk generasi berikutnya, tim Riset dan Pengembangan (R&D) dapat memusatkan inovasi pada peningkatan kesukaan di <b>${nonSigAttrs.map(a => escapeHtml(a)).join(', ')}</b>. Saat ini, dimensi atribut tersebut belum menunjukkan diferensiasi yang substansial antar formulasi.` :
            `Atribut <b>${nonSigAttrs.map(a => escapeHtml(a)).join(', ')}</b> merupakan area yang paling stabil dan tidak menunjukkan perbedaan intensitas signifikan antar sampel. Jika di masa depan R&D ingin mengubah arah profil produk pada dimensi ini, diperlukan reformulasi bahan baku yang sangat drastis (bukan sekadar penyesuaian minor) untuk bisa menggeser persepsi panelis.`;
        concHTML += `<tr><td style="font-weight:bold; text-align:left;">${labelRefHtml}</td><td style="text-align:left;">${descRefHtml}</td></tr>`;
    }
    let labelValHtml = isHedonik ? "📈 Rekomendasi Validasi Eksternal" : "📈 Validasi Konsumen (Consumer Liking)";
    let descValHtml = isHedonik ? 
        "Diperlukan uji konsumen (<i>consumer test</i>) dengan skala sampel yang lebih representatif (n > 30) pada segmen target pasar yang sesungguhnya. Validasi ini penting untuk mengkonfirmasi bahwa preferensi panelis berskala terbatas ini dapat digeneralisasi pada ekosistem pasar yang lebih luas." : 
        "Meskipun panelis terlatih telah memetakan profil intensitas sensoris secara objektif, direkomendasikan untuk tetap melakukan uji kesukaan (<i>consumer test</i>, n > 30) ke target market aktual. Validasi ini penting untuk memastikan apakah profil sensoris pemenang ini benar-benar disukai oleh konsumen awam di lapangan.";
    concHTML += `<tr><td style="font-weight:bold; text-align:left;">${labelValHtml}</td><td style="text-align:left;">${descValHtml}</td></tr>`;
    
    concHTML += `</table>`;
    concHTML += `</div></details>`;

    if (useFriedmanFallback) { 
        concHTML += `<div class="warning-box" style="margin-top:16px;"><b>⚠️ Info Teknis Validasi:</b> Mengingat terdapat sebaran asumsi distribusi data yang belum cukup normal/homogen, subsistem komputasi telah mendesain proteksi <i>fail-safe</i> memakai p-value dari Uji <i>Non-Parametrik (Friedman Test)</i> untuk mengamankan ketajaman pengambilan keputusan eksekutif.</div>`; 
    }

    concHTML += `<p style="margin-top:20px; font-size:9px; color:#999; text-align:right;"><em>Executive summary dihasilkan oleh WebSPSS v3.2 Analytic Engine</em></p></div>`;
    