import re

with open('index.html', 'r') as f:
    text = f.read()

# Just print the HTML conclusion generation block to see exactly what texts are used
start = text.find('// 0. Ringkasan Eksekutif')
end = text.find('concHTML += `</details></div>`;')
if start != -1 and end != -1:
    print(text[start:end])
else:
    print("Not found")
