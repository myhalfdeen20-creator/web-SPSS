import re

with open('index.html', 'r') as f:
    text = f.read()

start1 = text.find("const ws11 = workbook.addWorksheet('11. Kesimpulan & Makna Bisnis');")
if start1 != -1:
    end1 = text.find("if (Object.keys(missingHeaders).length > 0) {", start1)
    print("----- ws11 -----")
    print(text[start1:end1])

start2 = text.find("const ws5 = workbook.addWorksheet('5. Kesimpulan & Rekomendasi');")
if start2 != -1:
    end2 = text.find("const buffer = await workbook.xlsx.writeBuffer();", start2)
    print("----- ws5 -----")
    print(text[start2:end2])

