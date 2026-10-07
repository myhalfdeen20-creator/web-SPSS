with open('index.html', 'r') as f:
    text = f.read()

old_str = "Akumulasi peringkat tertinggi (${winner.percentage.toFixed(1)}%) mengindikasikan bahwa profil resep ini adalah yang ${prefText}."
new_str = "${isHedonikRec ? 'Tingkat preferensi' : 'Akumulasi peringkat'} tertinggi (${winner.percentage.toFixed(1)}%) mengindikasikan bahwa profil resep ini adalah yang ${prefText}."

text = text.replace(old_str, new_str)

old_str2 = "Alternatif ini dapat dipertimbangkan jika sampel utama menghadapi kendala teknis produksi atau tantangan efisiensi biaya."
new_str2 = "Alternatif ini dapat dipertimbangkan jika sampel utama menghadapi kendala teknis produksi atau tantangan efisiensi biaya."

with open('index.html', 'w') as f:
    f.write(text)
