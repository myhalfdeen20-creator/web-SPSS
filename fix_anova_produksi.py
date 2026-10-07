with open('index.html', 'r') as f:
    text = f.read()

old_anova_produksi = "if (winner) html += `<li><b>Keputusan Produksi:</b> Kunci formulasi pada <b>${escapeHtml(winner.name)}</b>. Pastikan tim Produksi melakukan <i>scale-up</i> pabrik tanpa mengubah karakter resep yang memenangkan persentase preferensi tertinggi (${winner.percentage.toFixed(1)}%).</li>`;"
new_anova_produksi = "if (winner) html += `<li><b>Keputusan Produksi:</b> Kunci formulasi pada <b>${escapeHtml(winner.name)}</b>. Pastikan tim Produksi melakukan <i>scale-up</i> pabrik tanpa mengubah karakter resep yang memenangkan ${AppConfig.testMode === TestMode.HEDONIK ? 'persentase preferensi' : 'akumulasi peringkat'} tertinggi (${winner.percentage.toFixed(1)}%).</li>`;"

text = text.replace(old_anova_produksi, new_anova_produksi)

with open('index.html', 'w') as f:
    f.write(text)
