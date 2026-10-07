import re

with open('index.html', 'r') as f:
    text = f.read()

# Fix Insight Bisnis Kolektif in Excel
old_insight = "Karena tidak ada perbedaan signifikan pada atribut-atribut di atas, hasil ini bisa dimaknai dua hal. Jika tujuan pengujian ini adalah untuk efisiensi biaya (cost-reduction), ini adalah kabar baik karena perubahan resep tidak merubah kualitas di mata panelis. Namun, jika tujuannya adalah pengembangan produk baru, formulasi saat ini belum cukup kuat untuk memberikan perbedaan kualitas (lonjakan rasa/visual) yang nyata dibandingkan produk sebelumnya."
new_insight = "Kesetaraan ini memberikan implikasi strategis. Apabila tujuan inovasi difokuskan pada efisiensi biaya (cost reduction) atau substitusi bahan, maka ketiadaan perbedaan signifikan merupakan indikasi keberhasilan mempertahankan standar kualitas. Sebaliknya, apabila pengujian ditujukan untuk pembaharuan produk (product upgrade), maka formulasi sampel belum terbukti mampu memberikan diferensiasi yang bermakna dibandingkan varian lainnya."

text = text.replace(old_insight, new_insight)

# Add getDriverOfLiking function
helper_func = """
function getDriverOfLiking() {
    if (AppConfig.testMode !== TestMode.HEDONIK || !activeVariables.includes('overall')) return null;
    
    const rowAttrs = getActiveRowAttrsForMatrix();
    const target = 'overall';
    if (rowAttrs.length === 0) return null;
    
    const xAll = {};
    const yAll = {};
    rowAttrs.forEach(sensory => {
        xAll[sensory] = [];
        yAll[sensory] = [];
    });
    
    for (let s = 1; s <= numSamples; s++) {
        const sampleData = getSampleData(s);
        sampleData.forEach(row => {
            const valT = parseFloat(row[target]) || 0;
            rowAttrs.forEach(sensory => {
                const valS = parseFloat(row[sensory]) || 0;
                if (valS > 0 && valT > 0) {
                    xAll[sensory].push(valS);
                    yAll[sensory].push(valT);
                }
            });
        });
    }
    
    const correlations = [];
    rowAttrs.forEach(sensory => {
        const x = xAll[sensory];
        const y = yAll[sensory];
        if (x.length >= 3 && y.length >= 3) {
            const stats = somersDFullStats(x, y);
            if (stats.symmetric.p <= 0.05) {
                correlations.push({
                    attr: variableDefs[sensory]?.label || sensory,
                    val: stats.symmetric.value,
                    absVal: Math.abs(stats.symmetric.value)
                });
            }
        }
    });
    
    if (correlations.length > 0) {
        correlations.sort((a,b) => b.absVal - a.absVal);
        return correlations;
    }
    return null;
}
"""

if "function getDriverOfLiking()" not in text:
    text = text.replace("function somersDFullStats(x, y) {", helper_func + "\nfunction somersDFullStats(x, y) {")

# Add Driver of Liking to HTML conclusion
html_target = """    // Rekomendasi Strategis dan Implikasi Manajerial
    concHTML += `<h6 style="color: #004085; background: #cce5ff; padding: 5px; margin: 10px 0 5px 0;">🎯 Rekomendasi Strategis dan Implikasi Manajerial</h6>`;"""

html_injection = """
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
    concHTML += `<h6 style="color: #004085; background: #cce5ff; padding: 5px; margin: 10px 0 5px 0;">🎯 Rekomendasi Strategis dan Implikasi Manajerial</h6>`;"""

text = text.replace(html_target, html_injection)


# Add Driver of Liking to Excel block 1 (Export PDF layout)
excel_target1 = """            // 4. Rekomendasi Bisnis
            writeSectionHeader('🎯 Rekomendasi Strategis dan Implikasi Manajerial');"""

excel_injection1 = """
            const driversExcel1 = getDriverOfLiking();
            if (driversExcel1) {
                writeSectionHeader('🚀 Driver of Liking (Pendorong Utama Kesukaan)');
                const topDriver = driversExcel1[0];
                writeItem(`📈 Atribut Kunci: ${topDriver.attr}`, `Berdasarkan analisis korelasi (Somers' d), atribut ${topDriver.attr} memiliki hubungan yang paling kuat (d = ${topDriver.val.toFixed(2)}) dan signifikan terhadap Overall Liking (Kesukaan Keseluruhan). Artinya, peningkatan kualitas pada atribut ini akan memberikan dampak paling besar dalam mendongkrak penerimaan (kesukaan) konsumen terhadap produk. Fokuskan inovasi dan pengawasan mutu pada atribut ini.`);
                if (driversExcel1.length > 1) {
                    const secondary = driversExcel1.slice(1, 3).map(c => `${c.attr} (d = ${c.val.toFixed(2)})`).join(', ');
                    writeItem(`Pendukung Tambahan`, `Selain atribut utama, ${secondary} juga berkontribusi positif secara signifikan terhadap kesukaan keseluruhan dan dapat dijadikan fokus perbaikan sekunder.`);
                }
                ws11.addRow([]);
            }
            
            // 4. Rekomendasi Bisnis
            writeSectionHeader('🎯 Rekomendasi Strategis dan Implikasi Manajerial');"""

text = text.replace(excel_target1, excel_injection1)

# Add Driver of Liking to Excel block 2 (Export Raw layout)
excel_target2 = """            // 4. Rekomendasi Bisnis
            writeSectionHeader('🎯 Rekomendasi Strategis dan Implikasi Manajerial');"""

# Wait, replace will replace both instances if they match exactly.
# Let's check how many times the target appears.

with open('index.html', 'w') as f:
    f.write(text)

print("Done inserting driver of liking.")
