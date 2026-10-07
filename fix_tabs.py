import sys

with open('index.html', 'r') as f:
    text = f.read()

# Remove the trailing Spider Chart tab in downloadSummaryExcel
old_trailing_summary = """        ws5.getColumn(2).width = 80;
        const spCanvas = document.querySelector('canvas[id^="spiderChart"]');
        if (spCanvas) {
            const imgData = spCanvas.toDataURL('image/png');
            const imageId = workbook.addImage({
                base64: imgData,
                extension: 'png',
            });
            const wsChart = workbook.addWorksheet('Spider Chart');
            wsChart.addImage(imageId, {
                tl: { col: 1, row: 1 },
                ext: { width: spCanvas.width, height: spCanvas.height }
            });
        }"""

new_trailing_summary = """        ws5.getColumn(2).width = 80;"""

if old_trailing_summary in text:
    text = text.replace(old_trailing_summary, new_trailing_summary)
    print("Replaced trailing Spider Chart tab in downloadSummaryExcel")
else:
    print("WARNING: trailing Spider Chart tab in downloadSummaryExcel not found!")

# Remove the trailing Spider Chart tab in downloadExcel
old_trailing_excel = """        for (let i = 3; i <= 10; i++) ws11.getColumn(i).width = 15;

        const spCanvas = document.querySelector('canvas[id^="spiderChart"]');
        if (spCanvas) {
            const imgData = spCanvas.toDataURL('image/png');
            const imageId = workbook.addImage({
                base64: imgData,
                extension: 'png',
            });
            const wsChart = workbook.addWorksheet('Spider Chart');
            wsChart.addImage(imageId, {
                tl: { col: 1, row: 1 },
                ext: { width: spCanvas.width, height: spCanvas.height }
            });
        }"""

new_trailing_excel = """        for (let i = 3; i <= 10; i++) ws11.getColumn(i).width = 15;"""

if old_trailing_excel in text:
    text = text.replace(old_trailing_excel, new_trailing_excel)
    print("Replaced trailing Spider Chart tab in downloadExcel")
else:
    print("WARNING: trailing Spider Chart tab in downloadExcel not found!")

with open('index.html', 'w') as f:
    f.write(text)
