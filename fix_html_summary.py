import sys
import re

with open('index.html', 'r') as f:
    text = f.read()

# Replace significant attribute texts in HTML
text = text.replace('Perbedaan rasanya <b>sangat mencolok</b>', 'Karakteristik atribut ini <b>sangat menonjol</b>')
text = text.replace('Perbedaan rasanya sangat mencolok', 'Karakteristik atribut ini sangat menonjol')

# Now let's handle the non-significant attributes in HTML
old_non_sig_block = """    if (nonSigAttrs.length > 0) {
        concHTML += `<h5>⚖️ Atribut yang Terasa Setara (Tidak Signifikan)</h5>`;
        concHTML += `<p>Pada atribut di bawah ini, panelis menganggap sampel-sampel yang diuji <b>terasa mirip atau tidak bisa dibedakan</b>:</p>`;
        
        nonSigAttrs.forEach(attr => {
            const ar = anovaResults[attr];
            const fr = friedResults[attr];
            
            concHTML += `<div class="warning-box" style="margin-bottom:12px;"><b>${escapeHtml(attr)}</b><br>`;
            concHTML += `<div style="margin-top:5px;"><b>💡 Makna Praktis:</b> Tidak ada sampel yang benar-benar menonjol. <br>- Jika Anda sedang melakukan <b>efisiensi harga resep (cost-reduction)</b> pada sampel baru, ini adalah <b>kabar baik</b> karena penurunan kualitasnya tidak disadari panelis.<br>- Namun, jika tujuannya adalah membuat varian baru yang <b>lebih enak/kuat</b>, maka formulasi saat ini <b>belum berhasil</b> memberikan lonjakan rasa yang nyata di lidah panelis.</div>`;
            concHTML += `<details style="margin-top:8px; font-size:10px; color:#666; background:#fff; padding:6px; border-radius:4px;"><summary style="cursor:pointer; font-weight:600;"><i>Lihat Logika Statistik</i></summary>
            F(${ar.dfBetween}, ${ar.dfError}) = ${ar.F.toFixed(3)}, p-value = ${ar.pValue.toFixed(4)}. ${fr ? `Friedman: χ²(${fr.df}) = ${fr.chi2.toFixed(2)}.` : ''}
            </details></div>`;
        });
    }"""

new_non_sig_block = """    if (nonSigAttrs.length > 0) {
        concHTML += `<h5>⚖️ Atribut yang Terasa Setara (Tidak Signifikan)</h5>`;
        concHTML += `<p>Pada atribut di bawah ini, panelis menganggap sampel-sampel yang diuji <b>serupa atau setara secara statistik</b>:</p>`;
        
        concHTML += `<ul style="margin-bottom:12px; padding-left:20px;">`;
        nonSigAttrs.forEach(attr => {
            const ar = anovaResults[attr];
            const fr = friedResults[attr];
            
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
            
            concHTML += `<li style="margin-bottom:6px;"><b>${escapeHtml(attr)}:</b> ${desc}`;
            concHTML += ` <details style="display:inline-block; margin-left:8px; font-size:10px; color:#666; background:#f0f0f0; padding:2px 6px; border-radius:4px;"><summary style="cursor:pointer; font-weight:600;"><i>Statistik</i></summary>F(${ar.dfBetween}, ${ar.dfError}) = ${ar.F.toFixed(3)}, p = ${ar.pValue.toFixed(4)}. ${fr ? `Friedman: p = ${fr.isSig ? '<0.05' : '>0.05'}` : ''}</details></li>`;
        });
        concHTML += `</ul>`;
        
        concHTML += `<div class="warning-box" style="margin-bottom:12px;"><b>💡 Insight Bisnis Kolektif:</b> Karena tidak ada perbedaan signifikan pada atribut-atribut di atas, hasil ini bisa dimaknai dua hal. Jika tujuan pengujian ini adalah untuk efisiensi biaya (cost-reduction), ini adalah kabar baik karena perubahan resep tidak merubah kualitas di mata panelis. Namun, jika tujuannya adalah pengembangan produk baru, formulasi saat ini belum cukup kuat untuk memberikan perbedaan kualitas (lonjakan rasa/visual) yang nyata dibandingkan produk sebelumnya.</div>`;
    }"""

if old_non_sig_block in text:
    text = text.replace(old_non_sig_block, new_non_sig_block)
else:
    print("WARNING: HTML block not found!")


# Now for Excel export in worksheet 11 (Main Excel) and worksheet 5 (Summary Excel)

with open('index.html', 'w') as f:
    f.write(text)

