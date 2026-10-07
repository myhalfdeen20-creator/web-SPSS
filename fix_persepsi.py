import re

with open('index.html', 'r') as f:
    text = f.read()

text = text.replace("divalidasi secara empiris oleh persepsi panelis", "divalidasi secara empiris oleh preferensi panelis")

with open('index.html', 'w') as f:
    f.write(text)
