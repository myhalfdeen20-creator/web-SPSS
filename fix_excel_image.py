import sys

with open('index.html', 'r') as f:
    text = f.read()

old_ws3 = """        });
        ws3.columns.forEach(col => { col.width = 14; });

        // ========== 4. ANOVA =========="""

new_ws3 = """        });
        ws3.columns.forEach(col => { col.width = 14; });
        
        // Insert Spider Web Image
        try {
            const spCanvas = document.querySelector('canvas[id^="spiderChart"]') || document.querySelector('canvas[id^="summarySpiderChart_"]');
            if (spCanvas) {
                const imgData = spCanvas.toDataURL('image/png');
                const imageId = workbook.addImage({
                    base64: imgData,
                    extension: 'png',
                });
                ws3.addImage(imageId, {
                    tl: { col: 0, row: ws3.rowCount + 2 },
                    ext: { width: 500, height: 500 }
                });
            }
        } catch(e) { console.error('Gagal memuat gambar spider chart ke excel', e); }

        // ========== 4. ANOVA =========="""

if old_ws3 in text:
    text = text.replace(old_ws3, new_ws3)
    print("Replaced ws3 image in downloadExcel")
else:
    print("WARNING: ws3 main block not found!")

with open('index.html', 'w') as f:
    f.write(text)
