import sys
import re

with open('index.html', 'r') as f:
    text = f.read()

# Fix in generateDynamicSummaryHTML
old_html_rnd = """html += `<h3>📋 Rekomendasi & Tindak Lanjut R&D</h3>`;
html += `<div style="background:#e8f5e9;border-left:4px solid #4caf50;padding:15px;margin:10px 0;border-radius:4px;"><ol style="line-height:1.8;">`;

if (winner) html += `<li><b>Keputusan Produksi:</b> Kunci formulasi pada <b>${escapeHtml(winner.name)}</b>. Pastikan tim Produksi melakukan <i>scale-up</i> pabrik tanpa mengubah karakter resep yang memenangkan persentase preferensi tertinggi (${winner.percentage.toFixed(1)}%).</li>`;

if (bestSample && worstSample && mostVariedAttr) html += `<li><b>Senjata Promosi (Marketing):</b> Gunakan kekuatan di atribut <b>${escapeHtml(mostVariedAttr.label)}</b> sebagai <i>Unique Selling Point (USP)</i> di kemasan atau materi iklan. Ini adalah keunggulan paling mencolok dibanding sampel lain.</li>`;

if (sigAttrs.length > 0) html += `<li><b>Fokus Quality Control (QC):</b> Pengawasan mutu harus diperketat pada atribut <b>${sigAttrs.map(a=>escapeHtml(a)).join(', ')}</b>. Panelis sangat sensitif terhadap perubahan di area ini; sedikit saja melenceng dari standar akan langsung disadari konsumen.</li>`;

if (targetEval.total > 0 && targetEval.passCount < targetEval.total) {
    const failedAttrs = targetEval.details.filter(d => !d.pass).map(d => escapeHtml(d.attr));
    html += `<li><b>Tugas Reformulasi:</b> Tim R&D perlu melakukan revisi (trial ulang) khusus untuk memperbaiki: <b style="color:#d93025;">${failedAttrs.join(', ')}</b> agar bisa lolos 100% dari benchmark.</li>`;
}

if (worstSample && sampleMeansData[sampleNames.indexOf(worstSample.name)]) {
    const worstData = sampleMeansData[sampleNames.indexOf(worstSample.name)];
    html += `<li><b>Prioritas Perbaikan Resep:</b> Formulasi pada <b>${escapeHtml(worstSample.name)}</b> memerlukan perbaikan terutama di atribut <b>${escapeHtml(worstData.minLabel)}</b> (skor terendah ${worstData.min.toFixed(2)}).</li>`;
}

html += `<li><b>Validasi Pasar (Consumer Test):</b> Lakukan uji coba skala lebih besar ke target konsumen aktual di lapangan (n > 30) untuk memvalidasi apakah selera panelis internal ini sejalan dengan kondisi pasar di luar.</li>`;
html += `</ol></div></div>`;"""


new_html_rnd = """html += `<h3>📋 Rekomendasi & Tindak Lanjut R&D</h3>`;
html += `<div style="background:#e8f5e9;border-left:4px solid #4caf50;padding:15px;margin:10px 0;border-radius:4px;"><ol style="line-height:1.8;">`;

if (winner) html += `<li><b>Keputusan Produksi:</b> Kunci formulasi pada <b>${escapeHtml(winner.name)}</b>. Pastikan tim Produksi melakukan <i>scale-up</i> pabrik tanpa mengubah karakter resep yang memenangkan persentase preferensi tertinggi (${winner.percentage.toFixed(1)}%).</li>`;

if (bestSample && worstSample && mostVariedAttr) html += `<li><b>Senjata Promosi (Marketing):</b> Gunakan kekuatan di atribut <b>${escapeHtml(mostVariedAttr.label)}</b> sebagai <i>Unique Selling Point (USP)</i> di kemasan atau materi iklan. Ini adalah keunggulan sampel Anda yang paling mencolok dan terbukti nyata diakui oleh panelis.</li>`;

if (sigAttrs.length > 0) html += `<li><b>Fokus Quality Control (QC):</b> Pengawasan mutu harus diperketat pada atribut <b>${sigAttrs.map(a=>escapeHtml(a)).join(', ')}</b>. Karena ini adalah daya tarik utama produk, sedikit saja melenceng dari standar akan langsung disadari konsumen.</li>`;

if (nonSigAttrs.length > 0) {
    html += `<li><b>Tugas Reformulasi (Opsional):</b> Jika di masa depan perusahaan ingin merilis "versi upgrade", tim R&D harus berfokus mencari cara untuk meningkatkan kualitas <b>${nonSigAttrs.map(a=>escapeHtml(a)).join(', ')}</b>, karena saat ini atribut-atribut tersebut masih terasa standar (setara) dan belum memberikan efek "wow" yang membedakannya dari produk lain.</li>`;
}

html += `<li><b>Validasi Pasar (Consumer Test):</b> Lakukan uji coba skala lebih besar ke target konsumen aktual di lapangan (n > 30) untuk memvalidasi apakah selera panelis internal ini sejalan dengan kondisi pasar di luar.</li>`;
html += `</ol></div></div>`;"""

if old_html_rnd in text:
    text = text.replace(old_html_rnd, new_html_rnd)
else:
    print("WARNING: HTML R&D block not found")


# Replace for ws11
old_ws11_rnd = """            // 4. Rekomendasi Bisnis
            writeSectionHeader('🎯 Saran Keputusan Bisnis (Rekomendasi)');
            let recIndex = 1;
            if (winner) {
                writeItem(`${recIndex++}. 🏆 Jadikan Patokan Utama`, `${winner.name} memenangkan preferensi dengan ${winner.percentage.toFixed(1)}% bobot poin. Formulasi ini paling layak didorong ke tahap selanjutnya karena konsisten dengan selera responden.`);
            }
            if (second) {
                writeItem(`${recIndex++}. 🥈 Pertimbangkan Alternatif`, `${second.name} menempati posisi kedua (${second.percentage.toFixed(1)}%). Sampel ini bisa disimpan sebagai backup plan jika sampel pemenang ternyata terlalu mahal atau sulit diproduksi massal.`);
            }
            if (bestSample && worstSample && mostVariedAttr) {
                writeItem(`${recIndex++}. 📢 Senjata Promosi (Marketing)`, `Gunakan kekuatan di atribut ${mostVariedAttr.label} sebagai Unique Selling Point (USP) di kemasan atau materi iklan. Ini adalah keunggulan paling mencolok dibanding sampel lain.`);
            }
            if (targetEval.total > 0) {
                writeItem(`${recIndex++}. 🎯 Evaluasi Target (Top 2 Box)`, `${targetEval.passCount} dari ${targetEval.total} target atribut (${((targetEval.passCount/targetEval.total)*100).toFixed(0)}%) sukses dipenuhi. ${targetEval.passCount === targetEval.total ? 'Formulasi berhasil memenuhi seluruh target pembanding yang ditetapkan.' : 'Masih ada gap kualitas yang tertinggal dari spesifikasi target.'}`);
            }

        }

        ws11.getColumn(1).width = 30;"""

new_ws11_rnd = """            // 4. Rekomendasi Bisnis
            writeSectionHeader('🎯 Saran Keputusan Bisnis (Rekomendasi)');
            if (winner) {
                writeItem(`🏆 Keputusan Produksi`, `Kunci formulasi pada ${winner.name}. Pastikan tim Produksi melakukan scale-up pabrik tanpa mengubah karakter resep yang memenangkan persentase preferensi tertinggi (${winner.percentage.toFixed(1)}%).`);
            }
            if (second) {
                writeItem(`🥈 Alternatif Cadangan`, `${second.name} menempati posisi kedua (${second.percentage.toFixed(1)}%). Sampel ini bisa disimpan sebagai backup plan jika sampel pemenang ternyata terlalu mahal atau sulit diproduksi massal.`);
            }
            if (bestSample && worstSample && mostVariedAttr) {
                writeItem(`📢 Senjata Promosi (Marketing)`, `Gunakan kekuatan di atribut ${mostVariedAttr.label} sebagai Unique Selling Point (USP) di kemasan atau materi iklan. Ini adalah keunggulan sampel Anda yang paling mencolok dan terbukti nyata diakui oleh panelis.`);
            }
            if (sigAttrs.length > 0) {
                writeItem(`🔎 Fokus Quality Control (QC)`, `Pengawasan mutu harus diperketat pada atribut ${sigAttrs.join(', ')}. Karena ini adalah daya tarik utama produk, sedikit saja melenceng dari standar akan langsung disadari konsumen.`);
            }
            if (nonSigAttrs.length > 0) {
                writeItem(`🛠️ Tugas Reformulasi (Opsional)`, `Jika di masa depan perusahaan ingin merilis "versi upgrade", tim R&D harus berfokus mencari cara untuk meningkatkan kualitas ${nonSigAttrs.join(', ')}, karena saat ini atribut-atribut tersebut masih terasa standar (setara) dan belum memberikan efek "wow" yang membedakannya dari produk lain.`);
            }
            writeItem(`📈 Validasi Pasar (Consumer Test)`, `Lakukan uji coba skala lebih besar ke target konsumen aktual di lapangan (n > 30) untuk memvalidasi apakah selera panelis internal ini sejalan dengan kondisi pasar di luar.`);

            if (targetEval.total > 0) {
                writeItem(`🎯 Evaluasi Target (Top 2 Box)`, `${targetEval.passCount} dari ${targetEval.total} target atribut (${((targetEval.passCount/targetEval.total)*100).toFixed(0)}%) sukses dipenuhi. ${targetEval.passCount === targetEval.total ? 'Formulasi berhasil memenuhi seluruh target pembanding yang ditetapkan.' : 'Masih ada gap kualitas yang tertinggal dari spesifikasi target.'}`);
            }

        }

        ws11.getColumn(1).width = 30;"""

if old_ws11_rnd in text:
    text = text.replace(old_ws11_rnd, new_ws11_rnd)
else:
    print("WARNING: ws11 rnd block not found")

# Replace for ws5
old_ws5_rnd = """            // 4. Rekomendasi Bisnis
            writeSectionHeader('🎯 Saran Keputusan Bisnis (Rekomendasi)');
            let recIndex = 1;
            if (winner) {
                const ket = sigAttrs.length > 0 ? 'Ini mengindikasikan bahwa keunggulannya pada atribut di atas konsisten dengan selera responden.' : 'Meski semua atribut terasa setara, sampel ini paling disukai panelis berdasarkan pembobotan peringkat.';
                writeItem(`${recIndex++}. 🏆 Jadikan Patokan Utama`, `${winner.name} memenangkan preferensi dengan ${winner.percentage.toFixed(1)}% bobot poin. ${ket} Formulasi ini paling layak didorong ke tahap selanjutnya.`);
            }
            if (second) {
                writeItem(`${recIndex++}. 🥈 Pertimbangkan Alternatif`, `${second.name} menempati posisi kedua (${second.percentage.toFixed(1)}%). Sampel ini bisa disimpan sebagai backup plan jika sampel pemenang ternyata terlalu mahal atau sulit diproduksi massal.`);
            }
            
            let bestSample, worstSample, mostVariedAttr;
            if (spiderData) {
                const spiderLabels = pk.map(p => variableDefs[p]?.label || p);
                const sampleMeansData = [];
                for (let si = 0; si < numSamples; si++) {
                    const means = pk.map((p, pi) => spiderData[sl[pi]] ? spiderData[sl[pi]][si] || 0 : 0);
                    const avg = means.reduce((a,b) => a+b, 0) / (means.length||1);
                    sampleMeansData.push({ name: sampleNames[si], means: means, avg: avg });
                }
                const sortedSamples = [...sampleMeansData].sort((a,b) => b.avg - a.avg);
                bestSample = sortedSamples[0];
                worstSample = sortedSamples[sortedSamples.length - 1];
                
                const attrVariances = spiderLabels.map((label, ai) => {
                    const values = sampleMeansData.map(s => s.means[ai]||0);
                    const max = values.length>0?Math.max(...values):0;
                    const min = values.length>0?Math.min(...values):0;
                    return { label, range: max - min };
                }).sort((a,b) => b.range - a.range);
                mostVariedAttr = attrVariances[0];
            }

            if (bestSample && worstSample && mostVariedAttr) {
                writeItem(`${recIndex++}. 📢 Senjata Promosi (Marketing)`, `Gunakan kekuatan di atribut ${mostVariedAttr.label} sebagai Unique Selling Point (USP) di kemasan atau materi iklan. Ini adalah keunggulan paling mencolok dibanding sampel lain.`);
            }
            if (targetEval.total > 0) {
                writeItem(`${recIndex++}. 🎯 Evaluasi Target (Top 2 Box)`, `${targetEval.passCount} dari ${targetEval.total} target atribut (${((targetEval.passCount/targetEval.total)*100).toFixed(0)}%) sukses dipenuhi. ${targetEval.passCount === targetEval.total ? 'Formulasi berhasil memenuhi seluruh target pembanding yang ditetapkan.' : 'Masih ada gap kualitas yang tertinggal dari spesifikasi target.'}`);
            }
        }

        ws5.getColumn(1).width = 30;"""


new_ws5_rnd = """            // 4. Rekomendasi Bisnis
            writeSectionHeader('🎯 Saran Keputusan Bisnis (Rekomendasi)');
            
            let bestSample, worstSample, mostVariedAttr;
            if (spiderData) {
                const spiderLabels = pk.map(p => variableDefs[p]?.label || p);
                const sampleMeansData = [];
                for (let si = 0; si < numSamples; si++) {
                    const means = pk.map((p, pi) => spiderData[sl[pi]] ? spiderData[sl[pi]][si] || 0 : 0);
                    const avg = means.reduce((a,b) => a+b, 0) / (means.length||1);
                    sampleMeansData.push({ name: sampleNames[si], means: means, avg: avg });
                }
                const sortedSamples = [...sampleMeansData].sort((a,b) => b.avg - a.avg);
                bestSample = sortedSamples[0];
                worstSample = sortedSamples[sortedSamples.length - 1];
                
                const attrVariances = spiderLabels.map((label, ai) => {
                    const values = sampleMeansData.map(s => s.means[ai]||0);
                    const max = values.length>0?Math.max(...values):0;
                    const min = values.length>0?Math.min(...values):0;
                    return { label, range: max - min };
                }).sort((a,b) => b.range - a.range);
                mostVariedAttr = attrVariances[0];
            }
            
            if (winner) {
                writeItem(`🏆 Keputusan Produksi`, `Kunci formulasi pada ${winner.name}. Pastikan tim Produksi melakukan scale-up pabrik tanpa mengubah karakter resep yang memenangkan persentase preferensi tertinggi (${winner.percentage.toFixed(1)}%).`);
            }
            if (second) {
                writeItem(`🥈 Alternatif Cadangan`, `${second.name} menempati posisi kedua (${second.percentage.toFixed(1)}%). Sampel ini bisa disimpan sebagai backup plan jika sampel pemenang ternyata terlalu mahal atau sulit diproduksi massal.`);
            }
            if (bestSample && worstSample && mostVariedAttr) {
                writeItem(`📢 Senjata Promosi (Marketing)`, `Gunakan kekuatan di atribut ${mostVariedAttr.label} sebagai Unique Selling Point (USP) di kemasan atau materi iklan. Ini adalah keunggulan sampel Anda yang paling mencolok dan terbukti nyata diakui oleh panelis.`);
            }
            if (sigAttrs.length > 0) {
                writeItem(`🔎 Fokus Quality Control (QC)`, `Pengawasan mutu harus diperketat pada atribut ${sigAttrs.join(', ')}. Karena ini adalah daya tarik utama produk, sedikit saja melenceng dari standar akan langsung disadari konsumen.`);
            }
            if (nonSigAttrs.length > 0) {
                writeItem(`🛠️ Tugas Reformulasi (Opsional)`, `Jika di masa depan perusahaan ingin merilis "versi upgrade", tim R&D harus berfokus mencari cara untuk meningkatkan kualitas ${nonSigAttrs.join(', ')}, karena saat ini atribut-atribut tersebut masih terasa standar (setara) dan belum memberikan efek "wow" yang membedakannya dari produk lain.`);
            }
            writeItem(`📈 Validasi Pasar (Consumer Test)`, `Lakukan uji coba skala lebih besar ke target konsumen aktual di lapangan (n > 30) untuk memvalidasi apakah selera panelis internal ini sejalan dengan kondisi pasar di luar.`);

            if (targetEval.total > 0) {
                writeItem(`🎯 Evaluasi Target (Top 2 Box)`, `${targetEval.passCount} dari ${targetEval.total} target atribut (${((targetEval.passCount/targetEval.total)*100).toFixed(0)}%) sukses dipenuhi. ${targetEval.passCount === targetEval.total ? 'Formulasi berhasil memenuhi seluruh target pembanding yang ditetapkan.' : 'Masih ada gap kualitas yang tertinggal dari spesifikasi target.'}`);
            }
        }

        ws5.getColumn(1).width = 30;"""

if old_ws5_rnd in text:
    text = text.replace(old_ws5_rnd, new_ws5_rnd)
else:
    print("WARNING: ws5 rnd block not found")


with open('index.html', 'w') as f:
    f.write(text)
