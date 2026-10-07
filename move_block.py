import re

with open('index.html', 'r') as f:
    content = f.read()

# The block starts at `    // Add detail table hidden in a details tag`
# and ends at `    concHTML += `</div></details>`;`
block_pattern = r"    // Add detail table hidden in a details tag.*?    concHTML \+= `</div></details>`;\n"

match = re.search(block_pattern, content, flags=re.DOTALL)
if match:
    block = match.group(0)
    # Remove block from current position
    new_content = content.replace(block, "")
    
    # Insert block after Section 4's closing tag
    target = r"    concHTML \+= `<li style=\"margin-bottom: 8px;\"><b>Insight Bisnis Kolektif atas Kemiripan Atribut:</b> Profil sensoris yang terbukti setara di mata panelis mengandung dua pisau analisis\. Apabila \*key objective\* proyek perancangan ini adalah pemangkasan biaya resep atau pencarian substitusi <i>supplier</i> \(<i>Cost-Reduction Strategy</i>\), maka kesetaraan uji merupakan <b>sinyal kemenangan mutlak</b> \(penurunan standar tidak berdampak pada selera perasa\)\. Sebaliknya, apabila tujuan objektifnya adalah inovasi mendisrupsi <i>market</i> atau merombak formula standar, dapat disimpulkan bahwa arsitektur resep terkini <b>belum melahirkan diferensiasi lonjakan <i>added-value</i> yang solid</b> di sensor perasa manusia\.</li>`;\n    concHTML \+= `</ul></div>`;\n"
    
    if target in new_content:
        # We need to insert after `concHTML += \`</ul></div>\`;` in section 4. But we need to use regex since target is hard.
        pass
    
    new_content = re.sub(target, target + "\n" + block, new_content, count=1)
    
    with open('index.html', 'w') as f:
        f.write(new_content)
    print("Move successful")
else:
    print("Block not found")
