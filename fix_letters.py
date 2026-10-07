import re

with open('index.html', 'r') as f:
    text = f.read()

# Add getColLetter after getCellRef
old_getcellref = "function getCellRef(row, col) { let colStr = '', c = col; do { colStr = String.fromCharCode(65 + (c % 26)) + colStr; c = Math.floor(c / 26) - 1; } while (c >= 0); return colStr + (row + 1); }"
new_getcellref = old_getcellref + "\nfunction getColLetter(c) { let colStr = ''; do { colStr = String.fromCharCode(65 + (c % 26)) + colStr; c = Math.floor(c / 26) - 1; } while (c >= 0); return colStr; }"

text = text.replace(old_getcellref, new_getcellref)

# Replace String.fromCharCode(65 + i) with getColLetter(i)
# Replace String.fromCharCode(64 + i) with getColLetter(i - 1)
# 
# Let's do it carefully using regex.

replacements = [
    (r"String\.fromCharCode\(65\s*\+\s*([^)]+)\)", r"getColLetter(\1)"),
    (r"String\.fromCharCode\(64\s*\+\s*([^)]+)\)", r"getColLetter((\1) - 1)"),
]

for old, new in replacements:
    text = re.sub(old, new, text)

with open('index.html', 'w') as f:
    f.write(text)
