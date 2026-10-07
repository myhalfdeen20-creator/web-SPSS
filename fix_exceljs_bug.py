import sys

with open('index.html', 'r') as f:
    text = f.read()

old_load = """        reader.onload = (e) => {
            const buffer = e.target.result;
            
            // Gunakan setTimeout agar UI loading sempat ter-render sebelum thread terblokir oleh ExcelJS
            setTimeout(async () => {
                try {
                    const wb = new ExcelJS.Workbook();
                    await wb.xlsx.load(buffer);
                    importWorkbook = wb;
                    importRawData = {};
                    
                    const select = document.getElementById('importSheetSelect');
                    select.innerHTML = '';
                    
                    // Hanya baca daftar sheet, jangan ekstrak data baris untuk semua sheet agar cepat
                    wb.eachSheet((worksheet, id) => {
                        const sheetName = worksheet.name;
                        const opt = document.createElement('option');
                        opt.value = sheetName;
                        opt.textContent = sheetName;
                        select.appendChild(opt);
                    });
                    
                    if (select.options.length > 0) {
                        currentImportSheet = select.options[0].value;
                        handleSheetSelection();
                    }
                    
                    document.getElementById('importExcelLoading').style.display = 'none';
                    document.getElementById('importExcelContent').style.display = 'block';
                } catch (err) {
                    console.error(err);
                    customAlert('Gagal membaca struktur file Excel. File mungkin korup atau format tidak didukung.');
                    closeImportModal();
                }
            }, 50);
        };"""

new_load = """        reader.onload = (e) => {
            const buffer = e.target.result;
            
            // Gunakan setTimeout agar UI loading sempat ter-render sebelum thread terblokir oleh file besar
            setTimeout(() => {
                try {
                    // Gunakan SheetJS (XLSX) untuk membaca karena lebih tangguh (menghindari error xml node)
                    const wb = XLSX.read(buffer, { type: 'array' });
                    importWorkbook = wb; // Kita simpan objek wb dari SheetJS
                    importRawData = {};
                    
                    const select = document.getElementById('importSheetSelect');
                    select.innerHTML = '';
                    
                    wb.SheetNames.forEach(sheetName => {
                        const opt = document.createElement('option');
                        opt.value = sheetName;
                        opt.textContent = sheetName;
                        select.appendChild(opt);
                    });
                    
                    if (select.options.length > 0) {
                        currentImportSheet = select.options[0].value;
                        handleSheetSelection();
                    }
                    
                    document.getElementById('importExcelLoading').style.display = 'none';
                    document.getElementById('importExcelContent').style.display = 'block';
                } catch (err) {
                    console.error(err);
                    customAlert('Gagal membaca struktur file Excel. File mungkin korup atau format tidak didukung.');
                    closeImportModal();
                }
            }, 50);
        };"""

if old_load in text:
    text = text.replace(old_load, new_load)
    print("Replaced loadExcelFile parsing logic")
else:
    print("load block not found")

old_handle = """function handleSheetSelection() {
    const select = document.getElementById('importSheetSelect');
    currentImportSheet = select.value;
    
    // Ekstrak data hanya untuk sheet yang dipilih (Lazy Loading)
    if (!importRawData[currentImportSheet] && importWorkbook) {
        const worksheet = importWorkbook.getWorksheet(currentImportSheet);
        const data = [];
        worksheet.eachRow((row, rowNumber) => {
            data.push(row.values.map(v => typeof v === 'object' && v !== null && v.result !== undefined ? v.result : (typeof v === 'object' && v !== null && v.text !== undefined ? v.text : v)));
        });
        importRawData[currentImportSheet] = data;
    }
    
    let raw = importRawData[currentImportSheet] || [];"""

new_handle = """function handleSheetSelection() {
    const select = document.getElementById('importSheetSelect');
    currentImportSheet = select.value;
    
    // Ekstrak data hanya untuk sheet yang dipilih (Lazy Loading) menggunakan SheetJS
    if (!importRawData[currentImportSheet] && importWorkbook) {
        const worksheet = importWorkbook.Sheets[currentImportSheet];
        // Konversi ke format array 2D
        const sheetData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
        // Simulasikan struktur ExcelJS (1-indexed untuk nilai tiap baris) dengan unshift undefined
        const data = sheetData.map(row => [undefined, ...row]);
        importRawData[currentImportSheet] = data;
    }
    
    let raw = importRawData[currentImportSheet] || [];"""

if old_handle in text:
    text = text.replace(old_handle, new_handle)
    print("Replaced handleSheetSelection lazy loading logic")
else:
    print("handle block not found")

with open('index.html', 'w') as f:
    f.write(text)
