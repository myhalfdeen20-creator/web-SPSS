import re

with open('index.html', 'r') as f:
    content = f.read()

content = content.replace(r"concHTML \+= `<li style=\"margin-bottom: 8px;\"><b>Insight Bisnis Kolektif atas Kemiripan Atribut:</b> Profil sensoris yang terbukti setara di mata panelis mengandung dua pisau analisis\. Apabila \*key objective\* proyek perancangan ini adalah pemangkasan biaya resep atau pencarian substitusi <i>supplier</i> \(<i>Cost-Reduction Strategy</i>\), maka kesetaraan uji merupakan <b>sinyal kemenangan mutlak</b> \(penurunan standar tidak berdampak pada selera perasa\)\. Sebaliknya, apabila tujuan objektifnya adalah inovasi mendisrupsi <i>market</i> atau merombak formula standar, dapat disimpulkan bahwa arsitektur resep terkini <b>belum melahirkan diferensiasi lonjakan <i>added-value</i> yang solid</b> di sensor perasa manusia\.</li>`;",
r"    concHTML += `<li style=\"margin-bottom: 8px;\"><b>Insight Bisnis Kolektif atas Kemiripan Atribut:</b> Profil sensoris yang terbukti setara di mata panelis mengandung dua pisau analisis. Apabila *key objective* proyek perancangan ini adalah pemangkasan biaya resep atau pencarian substitusi <i>supplier</i> (<i>Cost-Reduction Strategy</i>), maka kesetaraan uji merupakan <b>sinyal kemenangan mutlak</b> (penurunan standar tidak berdampak pada selera perasa). Sebaliknya, apabila tujuan objektifnya adalah inovasi mendisrupsi <i>market</i> atau merombak formula standar, dapat disimpulkan bahwa arsitektur resep terkini <b>belum melahirkan diferensiasi lonjakan <i>added-value</i> yang solid</b> di sensor perasa manusia.</li>`;")

content = content.replace(r"concHTML \+= `</ul></div>`;", r"concHTML += `</ul></div>`;")

with open('index.html', 'w') as f:
    f.write(content)

