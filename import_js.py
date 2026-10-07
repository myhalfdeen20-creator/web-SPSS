import sys

with open('index.html', 'r') as f:
    text = f.read()

js_code = """
// ==================== SMART IMPORT EXCEL ====================
let importWorkbook = null;
let importRawData = []; // [sheetName] => data array
let currentImportSheet = '';
let currentImportHeaders = [];
let currentImportRows = [];

async function loadExcelFile(e) {
    const file = e.target.files[0];
    if (!file) return;
    
    document.getElementById('importExcelModal').classList.add('show');
    document.getElementById('importExcelContent').style.display = 'none';
    document.getElementById('importExcelLoading').style.display = 'block';
    document.getElementById('importFileName').textContent = file.name;
    document.getElementById('importExcelInput').value = '';
    
    try {
        const reader = new FileReader();
        reader.onload = async (e) => {
            const buffer = e.target.result;
            const wb = new ExcelJS.Workbook();
            await wb.xlsx.load(buffer);
            importWorkbook = wb;
            importRawData = {};
            
            const select = document.getElementById('importSheetSelect');
            select.innerHTML = '';
            
            wb.eachSheet((worksheet, id) => {
                const sheetName = worksheet.name;
                const data = [];
                worksheet.eachRow((row, rowNumber) => {
                    data.push(row.values.map(v => typeof v === 'object' && v !== null && v.result !== undefined ? v.result : (typeof v === 'object' && v !== null && v.text !== undefined ? v.text : v)));
                });
                // Clean empty rows at start if needed, but let's just keep raw
                importRawData[sheetName] = data;
                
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
        };
        reader.readAsArrayBuffer(file);
    } catch (err) {
        console.error(err);
        customAlert('Gagal membaca file Excel.');
        closeImportModal();
    }
}

function closeImportModal() {
    document.getElementById('importExcelModal').classList.remove('show');
    importWorkbook = null;
    importRawData = {};
}

function handleSheetSelection() {
    const select = document.getElementById('importSheetSelect');
    currentImportSheet = select.value;
    
    let raw = importRawData[currentImportSheet] || [];
    
    // Find header row (first row with > 1 columns)
    let headerRowIdx = -1;
    for (let i = 0; i < raw.length; i++) {
        const row = raw[i];
        if (row && row.filter(v => v !== undefined && v !== null && String(v).trim() !== '').length > 1) {
            headerRowIdx = i;
            break;
        }
    }
    
    if (headerRowIdx === -1) {
        document.getElementById('importMappingContainer').innerHTML = '<p style="color:red">Gagal menemukan header kolom di sheet ini.</p>';
        document.getElementById('btnExecuteImport').disabled = true;
        return;
    }
    
    // The ExcelJS array is 1-indexed for values, so index 0 is usually undefined.
    currentImportHeaders = raw[headerRowIdx].map(h => String(h || '').trim());
    currentImportRows = raw.slice(headerRowIdx + 1);
    
    // Auto detect format
    let isHorizontal = false;
    // If there are many columns containing sample names or multiple attributes repeated
    const sampleKeywords = ['sampel', 'sample', 'kode', 'produk'];
    const hasSampleCol = currentImportHeaders.some(h => sampleKeywords.some(kw => h.toLowerCase().includes(kw)));
    if (!hasSampleCol && currentImportHeaders.length > 5) {
        isHorizontal = true;
    }
    
    document.getElementById('importFormatSelect').value = isHorizontal ? 'horizontal' : 'vertical';
    detectAndMapExcel();
}

function detectAndMapExcel() {
    const format = document.getElementById('importFormatSelect').value;
    const container = document.getElementById('importMappingContainer');
    let html = '';
    
    if (format === 'vertical') {
        html += `<p style="font-size:11px; margin-bottom:10px;">Petakan kolom Excel ke struktur Data Editor (Vertikal).</p>`;
        
        // Panelis col
        html += `<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <label style="font-weight:bold; font-size:11px; width:40%;">Kolom Panelis <span style="color:red">*</span></label>
            <select id="map_panelis" style="width:55%; padding:4px; font-size:11px;">
                <option value="">-- Pilih --</option>
                ${currentImportHeaders.map((h, i) => i > 0 && h ? `<option value="${i}" ${h.toLowerCase().includes('panelis') || h.toLowerCase().includes('nama') ? 'selected' : ''}>${h}</option>` : '').join('')}
            </select>
        </div>`;
        
        // Sampel col
        html += `<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <label style="font-weight:bold; font-size:11px; width:40%;">Kolom Sampel <span style="color:red">*</span></label>
            <select id="map_sampel" style="width:55%; padding:4px; font-size:11px;">
                <option value="">-- Pilih --</option>
                ${currentImportHeaders.map((h, i) => i > 0 && h ? `<option value="${i}" ${h.toLowerCase().includes('sampel') || h.toLowerCase().includes('kode') || h.toLowerCase().includes('produk') ? 'selected' : ''}>${h}</option>` : '').join('')}
            </select>
        </div>`;
        
        html += `<hr style="margin: 10px 0; border: 0; border-top: 1px solid #eee;">`;
        html += `<p style="font-weight:bold; font-size:11px; margin-bottom:5px;">Pilih Kolom Atribut:</p>`;
        
        html += `<div style="display:flex; flex-wrap:wrap; gap:10px;">`;
        currentImportHeaders.forEach((h, i) => {
            if (i > 0 && h) {
                const isLikelyAttr = !h.toLowerCase().includes('panelis') && !h.toLowerCase().includes('nama') && !h.toLowerCase().includes('sampel') && !h.toLowerCase().includes('kode') && !h.toLowerCase().includes('produk') && !h.toLowerCase().includes('no');
                html += `<label style="font-size:11px; display:flex; align-items:center; gap:4px; background:#f0f4f8; padding:4px 8px; border-radius:4px; border:1px solid #dce4ec;">
                    <input type="checkbox" class="map_attr_chk" value="${i}" ${isLikelyAttr ? 'checked' : ''}>
                    ${escapeHtml(h)}
                </label>`;
            }
        });
        html += `</div>`;
        
    } else {
        html += `<p style="font-size:11px; margin-bottom:10px;">Petakan kolom Excel ke struktur Data Editor (Horizontal).<br>Setiap baris adalah 1 Panelis, dan kolom merepresentasikan [Atribut] dari [Sampel].</p>`;
        
        // Panelis col
        html += `<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <label style="font-weight:bold; font-size:11px; width:40%;">Kolom Panelis <span style="color:red">*</span></label>
            <select id="map_panelis" style="width:55%; padding:4px; font-size:11px;">
                <option value="">-- Pilih --</option>
                ${currentImportHeaders.map((h, i) => i > 0 && h ? `<option value="${i}" ${h.toLowerCase().includes('panelis') || h.toLowerCase().includes('nama') ? 'selected' : ''}>${h}</option>` : '').join('')}
            </select>
        </div>`;
        
        html += `<hr style="margin: 10px 0; border: 0; border-top: 1px solid #eee;">`;
        html += `<p style="font-weight:bold; font-size:11px; margin-bottom:5px;">Tentukan Pemetaan (Atribut - Sampel) untuk setiap kolom angka:</p>`;
        
        // Coba tebak daftar sampel dan atribut dari nama kolom
        html += `<div style="max-height: 150px; overflow-y: auto; border: 1px solid #eee; padding: 5px;">`;
        currentImportHeaders.forEach((h, i) => {
            if (i > 0 && h) {
                const isLikelyPanelis = h.toLowerCase().includes('panelis') || h.toLowerCase().includes('nama') || h.toLowerCase().includes('no');
                if (!isLikelyPanelis) {
                    html += `<div style="display:flex; gap:5px; margin-bottom:5px; align-items:center;">
                        <input type="checkbox" class="map_horiz_chk" value="${i}" checked style="margin:0;">
                        <span style="font-size:10px; width:100px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(h)}</span>
                        <input type="text" id="map_horiz_attr_${i}" placeholder="Atribut (cth: Rasa)" style="width:70px; padding:2px; font-size:10px;" title="Atribut">
                        <input type="text" id="map_horiz_sampel_${i}" placeholder="Sampel (cth: 312)" style="width:70px; padding:2px; font-size:10px;" title="Sampel">
                    </div>`;
                }
            }
        });
        html += `</div>`;
    }
    
    container.innerHTML = html;
    
    // Attempt auto-fill for horizontal
    if (format === 'horizontal') {
        currentImportHeaders.forEach((h, i) => {
            const attrInput = document.getElementById(`map_horiz_attr_${i}`);
            const sampInput = document.getElementById(`map_horiz_sampel_${i}`);
            if (attrInput && sampInput) {
                // Try to parse something like "Rasa_312" or "Rasa (312)"
                const text = String(h);
                let attr = text, samp = '';
                const parts = text.split(/[_ \-\(\)]+/).filter(Boolean);
                if (parts.length >= 2) {
                    // Usually attr is word, samp is number
                    const hasNum = parts.findIndex(p => !isNaN(p));
                    if (hasNum >= 0) {
                        samp = parts[hasNum];
                        attr = parts.filter((_, idx) => idx !== hasNum).join(' ');
                    } else {
                        samp = parts[parts.length-1];
                        attr = parts.slice(0, parts.length-1).join(' ');
                    }
                }
                attrInput.value = attr;
                sampInput.value = samp;
            }
        });
    }
    
    renderImportPreview();
    
    // Add event listeners to select elements to re-render preview
    const selects = container.querySelectorAll('select, input');
    selects.forEach(s => s.addEventListener('change', renderImportPreview));
}

function renderImportPreview() {
    const table = document.getElementById('importPreviewTable');
    table.innerHTML = '';
    const format = document.getElementById('importFormatSelect').value;
    
    let html = '';
    
    if (format === 'vertical') {
        const panIdx = document.getElementById('map_panelis') ? parseInt(document.getElementById('map_panelis').value) : -1;
        const sampIdx = document.getElementById('map_sampel') ? parseInt(document.getElementById('map_sampel').value) : -1;
        const attrCheckboxes = document.querySelectorAll('.map_attr_chk:checked');
        
        let cols = ['Panelis', 'Sampel'];
        let attrIndices = [];
        attrCheckboxes.forEach(chk => {
            const idx = parseInt(chk.value);
            cols.push(currentImportHeaders[idx]);
            attrIndices.push(idx);
        });
        
        html += `<tr>${cols.map(c => `<th style="background:#34495e; color:white; padding:4px;">${escapeHtml(c)}</th>`).join('')}</tr>`;
        
        let rowCount = 0;
        for (let i = 0; i < currentImportRows.length && rowCount < 5; i++) {
            const row = currentImportRows[i];
            if (!row || row.length === 0) continue;
            
            const panVal = panIdx >= 0 ? (row[panIdx] || '') : '';
            const sampVal = sampIdx >= 0 ? (row[sampIdx] || '') : '';
            if (String(panVal).trim() === '' && String(sampVal).trim() === '') continue; // Skip empty
            
            html += `<tr>`;
            html += `<td style="border:1px solid #ddd; padding:4px;">${escapeHtml(String(panVal))}</td>`;
            html += `<td style="border:1px solid #ddd; padding:4px;">${escapeHtml(String(sampVal))}</td>`;
            
            attrIndices.forEach(idx => {
                html += `<td style="border:1px solid #ddd; padding:4px;">${escapeHtml(String(row[idx] || ''))}</td>`;
            });
            
            html += `</tr>`;
            rowCount++;
        }
    } else {
        html += `<tr><th style="background:#34495e; color:white; padding:4px;">Panelis</th><th style="background:#34495e; color:white; padding:4px;">Atribut</th><th style="background:#34495e; color:white; padding:4px;">Sampel</th><th style="background:#34495e; color:white; padding:4px;">Nilai</th></tr>`;
        
        const panIdx = document.getElementById('map_panelis') ? parseInt(document.getElementById('map_panelis').value) : -1;
        const chks = document.querySelectorAll('.map_horiz_chk:checked');
        
        let mappings = [];
        chks.forEach(chk => {
            const idx = parseInt(chk.value);
            const attr = document.getElementById(`map_horiz_attr_${idx}`).value.trim();
            const samp = document.getElementById(`map_horiz_sampel_${idx}`).value.trim();
            if (attr && samp) {
                mappings.push({ idx, attr, samp });
            }
        });
        
        let rowCount = 0;
        for (let i = 0; i < currentImportRows.length && rowCount < 5; i++) {
            const row = currentImportRows[i];
            if (!row || row.length === 0) continue;
            const panVal = panIdx >= 0 ? (row[panIdx] || `P${i+1}`) : `P${i+1}`;
            if (String(panVal).trim() === '') continue;
            
            for (let m = 0; m < Math.min(mappings.length, 3); m++) {
                const map = mappings[m];
                html += `<tr>`;
                html += `<td style="border:1px solid #ddd; padding:4px;">${escapeHtml(String(panVal))}</td>`;
                html += `<td style="border:1px solid #ddd; padding:4px;">${escapeHtml(map.attr)}</td>`;
                html += `<td style="border:1px solid #ddd; padding:4px;">${escapeHtml(map.samp)}</td>`;
                html += `<td style="border:1px solid #ddd; padding:4px;">${escapeHtml(String(row[map.idx] || ''))}</td>`;
                html += `</tr>`;
                rowCount++;
            }
            if(mappings.length > 3 && rowCount < 5) {
                html += `<tr><td colspan="4" style="text-align:center; color:#999; font-size:8px;">... (${mappings.length - 3} kolom lainnya) ...</td></tr>`;
                rowCount++;
            }
        }
    }
    
    table.innerHTML = html;
    document.getElementById('btnExecuteImport').disabled = false;
}

async function executeExcelImport() {
    if (!(await customConfirm('Proses ini akan MENGGANTIKAN data editor saat ini. Lanjutkan?'))) return;
    
    const format = document.getElementById('importFormatSelect').value;
    
    let newDataRows = [];
    let detectedVars = new Set();
    let detectedSamples = new Set();
    
    if (format === 'vertical') {
        const panIdx = document.getElementById('map_panelis') ? parseInt(document.getElementById('map_panelis').value) : -1;
        const sampIdx = document.getElementById('map_sampel') ? parseInt(document.getElementById('map_sampel').value) : -1;
        const attrCheckboxes = document.querySelectorAll('.map_attr_chk:checked');
        
        if (panIdx < 0 || sampIdx < 0) {
            await customAlert('Kolom Panelis dan Sampel wajib dipilih!');
            return;
        }
        
        let attrMappings = [];
        attrCheckboxes.forEach(chk => {
            const idx = parseInt(chk.value);
            let attrName = currentImportHeaders[idx].toLowerCase().replace(/\\s+/g, '_').replace(/[^a-z0-9_]/g, '');
            if(!attrName) attrName = `attr_${idx}`;
            attrMappings.push({ idx, attrName, label: currentImportHeaders[idx] });
            detectedVars.add(attrName);
            
            // Add to variableDefs if not exist
            if (!variableDefs[attrName]) {
                variableDefs[attrName] = {
                    label: currentImportHeaders[idx],
                    hedonik: `${getActiveScale().prefix} ${currentImportHeaders[idx].toUpperCase()}`
                };
            }
        });
        
        activeVariables = Array.from(detectedVars);
        dataColumns = generateColumns();
        
        for (let i = 0; i < currentImportRows.length; i++) {
            const row = currentImportRows[i];
            if (!row || row.length === 0) continue;
            
            const panVal = String(row[panIdx] || '').trim();
            let sampVal = String(row[sampIdx] || '').trim();
            
            if (!panVal && !sampVal) continue;
            
            if (sampVal.endsWith('.0')) sampVal = sampVal.slice(0, -2); // clean 312.0 to 312
            
            detectedSamples.add(sampVal);
            
            // Find existing row for this panelis, or create new
            let dataRow = newDataRows.find(r => r.panelis === panVal);
            if (!dataRow) {
                dataRow = { panelis: panVal };
                newDataRows.push(dataRow);
            }
            
            attrMappings.forEach(map => {
                let val = parseFloat(row[map.idx]);
                if (!isNaN(val)) {
                    dataRow[`${map.attrName}_${sampVal}`] = val;
                }
            });
        }
        
    } else {
        const panIdx = document.getElementById('map_panelis') ? parseInt(document.getElementById('map_panelis').value) : -1;
        if (panIdx < 0) {
            await customAlert('Kolom Panelis wajib dipilih!');
            return;
        }
        
        const chks = document.querySelectorAll('.map_horiz_chk:checked');
        let mappings = [];
        chks.forEach(chk => {
            const idx = parseInt(chk.value);
            const attrLabel = document.getElementById(`map_horiz_attr_${idx}`).value.trim();
            let sampVal = document.getElementById(`map_horiz_sampel_${idx}`).value.trim();
            
            if (attrLabel && sampVal) {
                let attrName = attrLabel.toLowerCase().replace(/\\s+/g, '_').replace(/[^a-z0-9_]/g, '');
                if(!attrName) attrName = `attr_${idx}`;
                
                if (sampVal.endsWith('.0')) sampVal = sampVal.slice(0, -2);
                
                mappings.push({ idx, attrName, attrLabel, sampVal });
                detectedVars.add(attrName);
                detectedSamples.add(sampVal);
                
                if (!variableDefs[attrName]) {
                    variableDefs[attrName] = {
                        label: attrLabel,
                        hedonik: `${getActiveScale().prefix} ${attrLabel.toUpperCase()}`
                    };
                }
            }
        });
        
        activeVariables = Array.from(detectedVars);
        dataColumns = generateColumns();
        
        for (let i = 0; i < currentImportRows.length; i++) {
            const row = currentImportRows[i];
            if (!row || row.length === 0) continue;
            
            const panVal = String(row[panIdx] || '').trim();
            if (!panVal) continue;
            
            let dataRow = newDataRows.find(r => r.panelis === panVal);
            if (!dataRow) {
                dataRow = { panelis: panVal };
                newDataRows.push(dataRow);
            }
            
            mappings.forEach(map => {
                let val = parseFloat(row[map.idx]);
                if (!isNaN(val)) {
                    dataRow[`${map.attrName}_${map.sampVal}`] = val;
                }
            });
        }
    }
    
    // Update global state
    numSamples = detectedSamples.size;
    sampleNames = Array.from(detectedSamples).sort();
    dataRows = newDataRows;
    
    // Update UI
    document.getElementById('sampleCount').value = numSamples;
    
    // Generate empty cells for any missing ones based on the combinations
    dataColumns = generateColumns();
    
    saveState();
    initTable();
    updateChart();
    
    closeImportModal();
    updateStatus(`✅ Berhasil mengimpor data dari Excel`);
    customAlert(`Berhasil mengimpor data Excel:\n- ${dataRows.length} Panelis\n- ${numSamples} Sampel (${sampleNames.join(', ')})\n- ${activeVariables.length} Atribut`);
}
// ==================== END SMART IMPORT EXCEL ====================
"""

text = text.replace('// ==================== VARIABLE MANAGER ====================', js_code + '\n// ==================== VARIABLE MANAGER ====================')

with open('index.html', 'w') as f:
    f.write(text)
