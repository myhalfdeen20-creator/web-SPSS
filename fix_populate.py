import re

with open('index.html', 'r') as f:
    text = f.read()

old_func = """function populateConclusionWorksheet(ws) {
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
    }"""

new_func = """function populateConclusionWorksheet(ws) {
    const isHedonik = AppConfig.testMode === TestMode.HEDONIK;
    const n = dataRows.length;
    const k = numSamples;
    const pk = activeVariables;
    const sl = getActiveSL();
    
    const ar = lastAnalysisResults?.anovaResults || {};
    const fr = lastAnalysisResults?.friedResults || {};
    const useFriedmanFallback = Object.values(lastAnalysisResults?.normalityResults || {}).flat().some(x => !x.isNormal) || Object.values(lastAnalysisResults?.leveneResults || {}).some(x => !x.isHomogeneous);

    let sigAttrs = Object.entries(ar).filter(([, v]) => v.sig).map(([k]) => k);
    let nonSigAttrs = Object.entries(ar).filter(([, v]) => !v.sig).map(([k]) => k);"""

text = text.replace(old_func, new_func)

old_stats = """    if (sigAttrs.length > 0) {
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
    }"""

new_stats = """    if (sigAttrs.length > 0) {
        let statsStr = sigAttrs.map(attr => {
            const pVal = ar[attr]?.pValue;
            return `${attr} (p = ${pVal !== undefined ? pVal.toFixed(4) : 'N/A'})`;
        }).join(', ');
        writeItem('Validasi Atribut Signifikan', `Nilai p-value < 0.05 ditemukan pada pengujian untuk atribut ${statsStr}, yang secara empiris membuktikan bahwa H0 ditolak (terdapat perbedaan nyata). Hasil analisis beda nyata (Post-Hoc) juga memvalidasi bahwa sampel terbaik berdiri pada subset atau kelompok statistik yang berbeda dari kelompok sampel terendah.`);
        
        let esStr = sigAttrs.map(attr => {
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
            const pVal = ar[attr]?.pValue;
            return `${attr} (p = ${pVal !== undefined ? pVal.toFixed(4) : 'N/A'})`;
        }).join(', ');
        writeItem('Atribut Tidak Signifikan', `Nilai p-value >= 0.05 ditemukan pada uji untuk ${statsStr}. Temuan ini berarti H0 gagal ditolak, sehingga selisih skor antar sampel murni hanyalah variasi acak (random error), dan secara klinis sampel-sampel tersebut terbukti setara.`);
    }"""

text = text.replace(old_stats, new_stats)

old_makna = """            if (k > 2 && ar[attr]) {
                const es = calculateEffectSize(ar[attr].ssSample, ar[attr].ssTotal, ar[attr].dfBetween, ar[attr].msError);
                if (es.etaSquared >= 0.14) {
                    makna += `Karakteristik atribut ini pada sampel tersebut sangat menonjol; sehingga jika produk ini diluncurkan, konsumen berpotensi besar akan langsung menyadari keunggulannya.`;
                } else if (es.etaSquared >= 0.06) {
                    makna += `Karakteristiknya cukup menonjol, dan bisa menjadi nilai tambah yang membedakan ${maxSample} dari kompetitor.`;
                } else {
                    makna += `Meski secara statistik berbeda, selisih angkanya cukup tipis sehingga konsumen awam mungkin tidak terlalu menyadarinya.`;
                }
            }"""

new_makna = """            if (ar[attr]) {
                const es = calculateEffectSize(ar[attr].ssSample, ar[attr].ssTotal, ar[attr].dfBetween, ar[attr].msError);
                if (es.etaSquared >= 0.14) {
                    makna += `Karakteristik atribut ini pada sampel tersebut sangat menonjol; sehingga jika produk ini diluncurkan, konsumen berpotensi besar akan langsung menyadari keunggulannya.`;
                } else if (es.etaSquared >= 0.06) {
                    makna += `Karakteristiknya cukup menonjol, dan bisa menjadi nilai tambah yang membedakan ${maxSample} dari kompetitor.`;
                } else {
                    makna += `Meski secara statistik berbeda, selisih angkanya cukup tipis sehingga konsumen awam mungkin tidak terlalu menyadarinya.`;
                }
            }"""

text = text.replace(old_makna, new_makna)

with open('index.html', 'w') as f:
    f.write(text)
print("done")
