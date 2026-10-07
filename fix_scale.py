import sys

with open('index.html', 'r') as f:
    text = f.read()

target = "const sl = getActiveSL();\n        const spiderData = lastAnalysisResults.spiderData;"
replacement = "const sl = getActiveSL();\n        const scale = getActiveScale();\n        const spiderData = lastAnalysisResults.spiderData;"

text = text.replace(target, replacement)

with open('index.html', 'w') as f:
    f.write(text)
