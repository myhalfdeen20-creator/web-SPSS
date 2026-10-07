import sys

with open('index.html', 'r') as f:
    text = f.read()

bad_getcellref = "function getCellRef(row, col) { let colStr = '', c = col; do { colStr = getColLetter((c % 26)) + colStr; c = Math.floor(c / 26) - 1; } while (c >= 0); return colStr + (row + 1); }\nfunction getColLetter(c) { let colStr = ''; do { colStr = getColLetter((c % 26)) + colStr; c = Math.floor(c / 26) - 1; } while (c >= 0); return colStr; }"

good_getcellref = "function getColLetter(c) { let colStr = ''; do { colStr = String.fromCharCode(65 + (c % 26)) + colStr; c = Math.floor(c / 26) - 1; } while (c >= 0); return colStr; }\nfunction getCellRef(row, col) { return getColLetter(col) + (row + 1); }"

text = text.replace(bad_getcellref, good_getcellref)

with open('index.html', 'w') as f:
    f.write(text)
