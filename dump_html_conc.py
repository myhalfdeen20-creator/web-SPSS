import re
with open('index.html', 'r') as f:
    text = f.read()

start = text.find("const conclusionTitle = AppConfig.testMode === TestMode.HEDONIK")
end = text.find("addOutputSection('📝 Kesimpulan Akhir & Keputusan Bisnis', concHTML, isGold);")
if start != -1 and end != -1:
    with open('conc_html.js', 'w') as out:
        out.write(text[start:end])
    print("Extracted to conc_html.js")
