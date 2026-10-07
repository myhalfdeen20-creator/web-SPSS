import re

with open('index.html', 'r') as f:
    content = f.read()

target = r"    // 1\. Kesimpulan Cepat\n    concHTML \+= `<div style=\"margin-bottom: 24px;\">`;"

replacement = """    // 0. Ringkasan Eksekutif
    concHTML += `<div style="margin-bottom: 24px;">`;
    concHTML += `<h5 style="color: #1a3a5c; border-bottom: 1px solid #e0e0e0; padding-bottom: 8px; margin-bottom: 12px; font-weight: bold;">📌 Ringkasan Eksekutif</h5>`;
    concHTML += `<table class="output-table" style="text-align:left; margin-bottom: 24px;">`;
    concHTML += `<tr><td style="font-weight:bold; width: 25%; text-align:left; background-color: #f8f9fa;">Overview</td><td style="text-align:left;">Uji ini melibatkan ${n} panelis untuk mengevaluasi ${k} sampel (${sampleNames.map(s => escapeHtml(s)).join(', ')}). Secara keseluruhan, pengujian ini bertujuan untuk melihat apakah ada sampel yang benar-benar menonjol atau justru semuanya terasa sama di lidah panelis.</td></tr>`;
    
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
    concHTML += `<div style="margin-bottom: 24px;">`;"""

new_content = re.sub(target, replacement, content, flags=re.DOTALL)

with open('index.html', 'w') as f:
    f.write(new_content)

print("Replacement successful." if content != new_content else "Replacement failed: target not found.")
