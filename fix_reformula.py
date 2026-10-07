with open('index.html', 'r') as f:
    text = f.read()

text = text.replace("peningkatan kesukaan <b>${nonSigAttrs.map(a => escapeHtml(a)).join(', ')}</b>", "peningkatan kesukaan di <b>${nonSigAttrs.map(a => escapeHtml(a)).join(', ')}</b>")
text = text.replace("bukan sekadar minor tweak", "bukan sekadar penyesuaian minor")

with open('index.html', 'w') as f:
    f.write(text)
