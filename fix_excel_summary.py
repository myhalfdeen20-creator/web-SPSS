import sys

with open('index.html', 'r') as f:
    text = f.read()

old_excel_non_sig = """            // 3. Atribut Tidak Signifikan
            if (nonSigAttrs.length > 0) {
                writeSectionHeader('⚖️ Atribut yang Terasa Setara (Tidak Signifikan)');
                ws11.addRow(['Pada atribut di bawah ini, panelis menganggap sampel-sampel yang diuji terasa mirip atau tidak bisa dibedakan:', '']);
                ws11.mergeCells(`A${ws11.rowCount}:B${ws11.rowCount}`);
                
                nonSigAttrs.forEach(attr => {
                    writeItem(`⚖️ ${attr}`, `Tidak ada sampel yang benar-benar menonjol. Jika Anda sedang melakukan efisiensi harga resep (cost-reduction) pada sampel baru, ini adalah kabar baik karena penurunan kualitasnya tidak disadari panelis. Namun, jika tujuannya adalah membuat varian baru yang lebih enak/kuat, maka formulasi saat ini belum berhasil memberikan lonjakan rasa yang nyata.`);
                });
                ws11.addRow([]);
            }"""

new_excel_non_sig = """            // 3. Atribut Tidak Signifikan
            if (nonSigAttrs.length > 0) {
                writeSectionHeader('⚖️ Atribut yang Terasa Setara (Tidak Signifikan)');
                ws11.addRow(['Pada atribut di bawah ini, panelis menganggap sampel-sampel yang diuji serupa atau setara secara statistik:', '']);
                ws11.mergeCells(`A${ws11.rowCount}:B${ws11.rowCount}`);
                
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
                writeItem('💡 Insight Bisnis Kolektif', 'Karena tidak ada perbedaan signifikan pada atribut-atribut di atas, hasil ini bisa dimaknai dua hal. Jika tujuan pengujian ini adalah untuk efisiensi biaya (cost-reduction), ini adalah kabar baik karena perubahan resep tidak merubah kualitas di mata panelis. Namun, jika tujuannya adalah pengembangan produk baru, formulasi saat ini belum cukup kuat untuk memberikan perbedaan kualitas (lonjakan rasa/visual) yang nyata dibandingkan produk sebelumnya.');
                ws11.addRow([]);
            }"""

if old_excel_non_sig in text:
    text = text.replace(old_excel_non_sig, new_excel_non_sig)
else:
    print("WARNING: ws11 non sig block not found!")


old_excel_summary_non_sig = """            // 3. Atribut Tidak Signifikan
            if (nonSigAttrs.length > 0) {
                writeSectionHeader('⚖️ Atribut yang Terasa Setara (Tidak Signifikan)');
                ws5.addRow(['Pada atribut di bawah ini, panelis menganggap sampel-sampel yang diuji terasa mirip atau tidak bisa dibedakan:', '']);
                ws5.mergeCells(`A${ws5.rowCount}:B${ws5.rowCount}`);
                
                nonSigAttrs.forEach(attr => {
                    writeItem(`⚖️ ${attr}`, `Tidak ada sampel yang benar-benar menonjol. Jika Anda sedang melakukan efisiensi harga resep (cost-reduction) pada sampel baru, ini adalah kabar baik karena penurunan kualitasnya tidak disadari panelis. Namun, jika tujuannya adalah membuat varian baru yang lebih enak/kuat, maka formulasi saat ini belum berhasil memberikan lonjakan rasa yang nyata.`);
                });
                ws5.addRow([]);
            }"""

new_excel_summary_non_sig = """            // 3. Atribut Tidak Signifikan
            if (nonSigAttrs.length > 0) {
                writeSectionHeader('⚖️ Atribut yang Terasa Setara (Tidak Signifikan)');
                ws5.addRow(['Pada atribut di bawah ini, panelis menganggap sampel-sampel yang diuji serupa atau setara secara statistik:', '']);
                ws5.mergeCells(`A${ws5.rowCount}:B${ws5.rowCount}`);
                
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
                writeItem('💡 Insight Bisnis Kolektif', 'Karena tidak ada perbedaan signifikan pada atribut-atribut di atas, hasil ini bisa dimaknai dua hal. Jika tujuan pengujian ini adalah untuk efisiensi biaya (cost-reduction), ini adalah kabar baik karena perubahan resep tidak merubah kualitas di mata panelis. Namun, jika tujuannya adalah pengembangan produk baru, formulasi saat ini belum cukup kuat untuk memberikan perbedaan kualitas (lonjakan rasa/visual) yang nyata dibandingkan produk sebelumnya.');
                ws5.addRow([]);
            }"""

if old_excel_summary_non_sig in text:
    text = text.replace(old_excel_summary_non_sig, new_excel_summary_non_sig)
else:
    print("WARNING: ws5 non sig block not found!")

with open('index.html', 'w') as f:
    f.write(text)

