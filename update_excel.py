import sys

with open('index.html', 'r') as f:
    text = f.read()

# Update downloadSummaryExcel
old_ws3 = """        ws3.getColumn(1).width = 25;
        for (let i = 2; i <= numSamples + 3; i++) ws3.getColumn(i).width = 18;

        // ========== 4. PREFERENSI PANELIS & PEMBAHASAN ==========
"""

new_ws3 = """        ws3.getColumn(1).width = 25;
        for (let i = 2; i <= numSamples + 3; i++) ws3.getColumn(i).width = 18;

        // Insert Spider Web Image
        try {
            const spCanvas = document.querySelector('canvas[id^="summarySpiderChart_"]') || document.querySelector('canvas[id^="spiderChart"]');
            if (spCanvas) {
                const imgData = spCanvas.toDataURL('image/png');
                const imageId = workbook.addImage({
                    base64: imgData,
                    extension: 'png',
                });
                // Place image below the narrative
                ws3.addImage(imageId, {
                    tl: { col: 0, row: ws3.rowCount + 1 },
                    ext: { width: 500, height: 500 }
                });
                
                // Add some blank rows to account for the image height
                for(let k=0; k<30; k++) ws3.addRow([]);
            }
        } catch(e) { console.error('Gagal memuat gambar spider chart ke excel', e); }

        // ========== 4. PREFERENSI PANELIS & PEMBAHASAN ==========
"""

if old_ws3 in text:
    text = text.replace(old_ws3, new_ws3)
    print("Replaced ws3 in downloadSummaryExcel")
else:
    print("WARNING: ws3 block not found!")
with open('index.html', 'w') as f:
    f.write(text)
