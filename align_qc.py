import re

with open('index.html', 'r') as f:
    text = f.read()

# 1. Update ANOVA HTML for QC (around line 1397)
old_anova_qc = r"if \(sigAttrs\.length > 0\) html \+= `<li><b>Fokus Quality Control \(QC\):<\/b> Pengawasan mutu harus diperketat pada atribut <b>\$\{sigAttrs\.map\(a=>escapeHtml\(a\)\)\.join\(', '\)\}<\/b>\. Karena ini adalah daya tarik utama produk, sedikit saja melenceng dari standar akan langsung disadari konsumen\.<\/li>`;"
new_anova_qc = r"""if (mostVariedAttr) {
    html += `<li><b>Fokus Kendali Mutu (Quality Control):</b> Standarisasi dan pengawasan mutu harus diprioritaskan pada atribut <b>${escapeHtml(mostVariedAttr.label)}</b>. Mengingat signifikansinya bagi penerimaan produk, fluktuasi kualitas pada parameter ini dapat secara langsung memengaruhi ekspektasi konsumen.</li>`;
}"""
text = re.sub(old_anova_qc, new_anova_qc, text)

# 2. Update Excel 1 for QC (around line 2383)
old_excel1_qc = r"""            if \(sigAttrs\.length > 0\) \{
                writeItem\(`🔎 Fokus Quality Control \(QC\)`, `Pengawasan mutu harus diperketat pada atribut \$\{sigAttrs\.join\(', '\)\}\. Karena ini adalah daya tarik utama produk, sedikit saja melenceng dari standar akan langsung disadari konsumen\.\`\);
            \}"""
new_excel1_qc = r"""            if (mostVariedAttr) {
                writeItem(`🔎 Fokus Kendali Mutu (Quality Control)`, `Standarisasi dan pengawasan mutu harus diprioritaskan pada atribut ${mostVariedAttr.label}. Mengingat signifikansinya bagi penerimaan produk, fluktuasi kualitas pada parameter ini dapat secara langsung memengaruhi ekspektasi konsumen.`);
            }"""
text = re.sub(old_excel1_qc, new_excel1_qc, text)

# 3. Update Excel 2 for QC (around line 2908)
old_excel2_qc = r"""            if \(sigAttrs\.length > 0\) \{
                writeItem\(`🔎 Fokus Quality Control \(QC\)`, `Pengawasan mutu harus diperketat pada atribut \$\{sigAttrs\.join\(', '\)\}\. Karena ini adalah daya tarik utama produk, sedikit saja melenceng dari standar akan langsung disadari konsumen\.\`\);
            \}"""
text = re.sub(old_excel2_qc, new_excel1_qc, text)

with open('index.html', 'w') as f:
    f.write(text)

print("Aligned QC logic.")
