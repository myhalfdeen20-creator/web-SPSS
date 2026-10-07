import re

with open('index.html', 'r', encoding='utf-8') as f:
    text = f.read()

# 1. Add Project Name input in Header
old_header_part = """<span id="panelCount" class="text-[11px] bg-slate-800 border border-slate-700 px-3 py-1 rounded-full font-medium shadow-inner whitespace-nowrap">Panelis: 0</span>
      </div>"""

new_header_part = """<span id="panelCount" class="text-[11px] bg-slate-800 border border-slate-700 px-3 py-1 rounded-full font-medium shadow-inner whitespace-nowrap">Panelis: 0</span>
        <div class="flex items-center gap-1.5 bg-slate-800 border border-slate-700 px-2.5 py-1 rounded-full text-[11px] shadow-inner">
          <span class="text-slate-300 font-semibold flex items-center gap-1">📁 Project:</span>
          <input type="text" id="headerProjectNameInput" value="" oninput="setProjectName(this.value)" placeholder="Nama Project..." class="bg-slate-900 border border-slate-600 text-white px-2 py-0.5 rounded text-[11px] font-medium focus:outline-none focus:border-blue-400 w-28 sm:w-36" />
        </div>
      </div>"""

if old_header_part in text:
    text = text.replace(old_header_part, new_header_part)
    print("Header project input added.")
else:
    print("Could not find old_header_part")

# 2. Add exportModal HTML next to customDialog
old_modal_dialog = """  <div class="modal-overlay" id="customDialog" style="z-index:9999;" onclick="if(event.target===this)closeCustomDialog()">"""

new_modal_dialog = """  <div class="modal-overlay" id="exportModal" style="z-index:9999;" onclick="if(event.target===this)closeExportModal()" onkeydown="if(event.key==='Enter')confirmExportModal(); else if(event.key==='Escape')closeExportModal();">
    <div class="modal-content" onclick="event.stopPropagation()" style="max-width: 480px; border-radius: 12px;">
      <div class="flex items-center justify-between border-b border-slate-200 pb-3 mb-4">
        <h3 class="text-base font-bold text-slate-800 flex items-center gap-2 m-0">
          <span>📥 Export & Edit Nama File</span>
        </h3>
        <button onclick="closeExportModal()" class="text-slate-400 hover:text-slate-600 text-lg font-bold leading-none">&times;</button>
      </div>
      
      <div class="space-y-4 text-xs text-slate-700 text-left">
        <div>
          <label class="block font-semibold mb-1 text-slate-700">🏷️ Nama Project:</label>
          <input type="text" id="exportModalProjectName" oninput="onExportProjectNameInput(this.value)" class="w-full px-3 py-2 border border-slate-300 rounded text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none" placeholder="Contoh: Formulasi Teh Hijau">
        </div>

        <div>
          <label class="block font-semibold mb-1 text-slate-700">📄 Nama File Expor:</label>
          <input type="text" id="exportModalFileName" oninput="onExportFileNameInput()" class="w-full px-3 py-2 border border-slate-300 rounded text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none font-mono" placeholder="Nama file...">
          <p class="text-[10px] text-slate-500 mt-1 italic" id="exportModalHint">Anda dapat mengubah nama file secara langsung sebelum mendownload.</p>
        </div>
      </div>

      <div class="flex justify-end gap-2 mt-6 pt-3 border-t border-slate-200">
        <button onclick="closeExportModal()" class="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold text-xs rounded transition">Batal</button>
        <button id="btnConfirmExport" onclick="confirmExportModal()" class="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded transition flex items-center gap-1 shadow-sm">
          <span>📥 Download</span>
        </button>
      </div>
    </div>
  </div>

  <div class="modal-overlay" id="customDialog" style="z-index:9999;" onclick="if(event.target===this)closeCustomDialog()">"""

if old_modal_dialog in text:
    text = text.replace(old_modal_dialog, new_modal_dialog)
    print("exportModal HTML added.")
else:
    print("Could not find customDialog HTML")

# 3. Add JS functions for Export File Name Modal
export_js = """
let currentProjectName = '';
let exportModalResolve = null;
let currentExportType = 'report_excel';
let isExportFileNameUserModified = false;

function setProjectName(val) {
    currentProjectName = val || '';
    const headerInput = document.getElementById('headerProjectNameInput');
    if (headerInput && headerInput.value !== currentProjectName) {
        headerInput.value = currentProjectName;
    }
}

function getFormattedDateDDMMYY() {
    const d = new Date();
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = String(d.getFullYear()).slice(-2);
    return `${day}-${month}-${year}`;
}

function generateDefaultFileName(exportType, projName) {
    const isHedonik = AppConfig.testMode === TestMode.HEDONIK;
    const modeText = isHedonik ? 'Hedonik' : 'Deskriptif';
    const proj = projName !== undefined && projName !== null && projName.trim() !== '' ? projName.trim() : 'nama project';
    const dateStr = getFormattedDateDDMMYY();

    if (exportType === 'report_excel' || exportType === 'report') {
        return `Hasil Analisa ${modeText} (${proj}) ${dateStr} (By WebSPSS).xlsx`;
    } else if (exportType === 'summary_excel' || exportType === 'summary') {
        return `Summary ${modeText} (${proj}) ${dateStr} (By WebSPSS).xlsx`;
    } else if (exportType === 'csv') {
        return `Hasil Analisa ${modeText} (${proj}) ${dateStr} (By WebSPSS).csv`;
    } else if (exportType === 'project') {
        return `WebSPSS_Project (${proj}) ${dateStr}.json`;
    }
    return `Hasil Analisa ${modeText} (${proj}) ${dateStr} (By WebSPSS).xlsx`;
}

function promptExportFileName(exportType) {
    return new Promise((resolve) => {
        currentExportType = exportType;
        isExportFileNameUserModified = false;
        exportModalResolve = resolve;

        const modal = document.getElementById('exportModal');
        const projInput = document.getElementById('exportModalProjectName');
        const fileInput = document.getElementById('exportModalFileName');

        projInput.value = currentProjectName;
        fileInput.value = generateDefaultFileName(exportType, projInput.value);

        modal.classList.add('show');
        setTimeout(() => {
            fileInput.focus();
            fileInput.select();
        }, 50);
    });
}

function onExportProjectNameInput(val) {
    setProjectName(val);
    if (!isExportFileNameUserModified) {
        const fileInput = document.getElementById('exportModalFileName');
        fileInput.value = generateDefaultFileName(currentExportType, val);
    }
}

function onExportFileNameInput() {
    isExportFileNameUserModified = true;
}

function closeExportModal() {
    const modal = document.getElementById('exportModal');
    if (modal) modal.classList.remove('show');
    if (exportModalResolve) {
        exportModalResolve(null);
        exportModalResolve = null;
    }
}

function confirmExportModal() {
    const fileInput = document.getElementById('exportModalFileName');
    let finalFileName = fileInput ? fileInput.value.trim() : '';
    const modal = document.getElementById('exportModal');
    if (modal) modal.classList.remove('show');

    if (exportModalResolve) {
        const res = exportModalResolve;
        exportModalResolve = null;
        res(finalFileName || null);
    }
}
"""

# Insert export_js before downloadExcel
target_pos = text.find("async function downloadExcel() {")
if target_pos != -1:
    text = text[:target_pos] + export_js + "\n" + text[target_pos:]
    print("Export JS logic injected.")
else:
    print("Could not find downloadExcel")

# 4. Update downloadExcel link trigger
old_dl_excel_end = """        const a = document.createElement('a');
        a.href = url;
        a.download = `WebSPSS_Report_${modeLabel}_${new Date().toISOString().slice(0, 10)}.xlsx`;
        a.click();"""

new_dl_excel_start = """async function downloadExcel() {
    try {
        if (lastAnalysisResults && lastAnalysisResults.isQC) {
            await customAlert('⚠️ Fitur Excel Utama tidak dirancang untuk mode QC 1 Sampel.');
            return;
        }

        const fileName = await promptExportFileName('report_excel');
        if (!fileName) return;"""

text = text.replace("async function downloadExcel() {// ==================== EXPORT EXCEL UTAMA (LENGKAP) ====================\n    try {\n        if (lastAnalysisResults && lastAnalysisResults.isQC) {\n            await customAlert('⚠️ Fitur Excel Utama tidak dirancang untuk mode QC 1 Sampel.');\n            return;\n        }", new_dl_excel_start)

text = text.replace("""        a.download = `WebSPSS_Report_${modeLabel}_${new Date().toISOString().slice(0, 10)}.xlsx`;""", """        a.download = fileName.endsWith('.xlsx') ? fileName : `${fileName}.xlsx`;""")

# 5. Update downloadSummaryExcel
new_dl_summary_start = """async function downloadSummaryExcel() {
    try {
        if (lastAnalysisResults && lastAnalysisResults.isQC) {
            await customAlert('⚠️ Fitur Summary Excel tidak tersedia untuk mode QC 1 Sampel.');
            return;
        }
        if (!lastAnalysisResults || !lastAnalysisResults.anovaResults) {
            await customAlert('⚠️ Jalankan analisis terlebih dahulu!');
            return;
        }

        const fileName = await promptExportFileName('summary_excel');
        if (!fileName) return;"""

text = text.replace("""async function downloadSummaryExcel() {
    try {
        if (lastAnalysisResults && lastAnalysisResults.isQC) {
            await customAlert('⚠️ Fitur Summary Excel tidak tersedia untuk mode QC 1 Sampel.');
            return;
        }
        if (!lastAnalysisResults || !lastAnalysisResults.anovaResults) {
            await customAlert('⚠️ Jalankan analisis terlebih dahulu!');
            return;
        }""", new_dl_summary_start)

text = text.replace("""        a.download = `WebSPSS_Summary_${modeLabel}_${new Date().toISOString().slice(0, 10)}.xlsx`;""", """        a.download = fileName.endsWith('.xlsx') ? fileName : `${fileName}.xlsx`;""")

# 6. Update downloadCSV
old_csv_func = """function downloadCSV() { let csv = '\\uFEFF'; csv += `=== MODE: ${getModeLabel().toUpperCase()} ===\\n=== DATA ===\\n` + dataColumns.join(',') + '\\n'; dataRows.forEach(row => { csv += dataColumns.map(c => { const v = row[c] !== undefined ? row[c] : ''; return String(v).includes(',') ? '"' + String(v).replace(/"/g, '""') + '"' : String(v); }).join(',') + '\\n'; }); const blob = new Blob([csv], {type:'text/csv'}); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = `webspss_${getModeLabel().toLowerCase()}_${new Date().toISOString().slice(0,10)}.csv`; a.click(); URL.revokeObjectURL(url); }"""

new_csv_func = """async function downloadCSV() {
    const fileName = await promptExportFileName('csv');
    if (!fileName) return;
    let csv = '\\uFEFF';
    csv += `=== MODE: ${getModeLabel().toUpperCase()} ===\\n=== DATA ===\\n` + dataColumns.join(',') + '\\n';
    dataRows.forEach(row => {
        csv += dataColumns.map(c => {
            const v = row[c] !== undefined ? row[c] : '';
            return String(v).includes(',') ? '"' + String(v).replace(/"/g, '""') + '"' : String(v);
        }).join(',') + '\\n';
    });
    const blob = new Blob([csv], {type:'text/csv'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName.endsWith('.csv') ? fileName : `${fileName}.csv`;
    a.click();
    URL.revokeObjectURL(url);
}"""

if old_csv_func in text:
    text = text.replace(old_csv_func, new_csv_func)
    print("downloadCSV updated.")
else:
    print("Could not find old_csv_func")

# 7. Update exportProject and loadProjectFile
old_export_proj = """function exportProject(){applySampleNames();const p={version:"3.2",numSamples,sampleNames,dataColumns,dataRows,variableDefs,activeVariables,testMode:AppConfig.testMode,targetConfig};const b=new Blob([JSON.stringify(p)],{type:"application/json"});const u=URL.createObjectURL(b);const a=document.createElement('a');a.href=u;a.download=`WebSPSS_Project_${new Date().toISOString().slice(0,10)}.json`;a.click();URL.revokeObjectURL(u);updateStatus('✅ Project disimpan');}"""

new_export_proj = """async function exportProject(){
    applySampleNames();
    const fileName = await promptExportFileName('project');
    if (!fileName) return;
    const p={version:"3.2",projectName:currentProjectName,numSamples,sampleNames,dataColumns,dataRows,variableDefs,activeVariables,testMode:AppConfig.testMode,targetConfig};
    const b=new Blob([JSON.stringify(p)],{type:"application/json"});
    const u=URL.createObjectURL(b);
    const a=document.createElement('a');
    a.href=u;
    a.download=fileName.endsWith('.json') ? fileName : `${fileName}.json`;
    a.click();
    URL.revokeObjectURL(u);
    updateStatus('✅ Project disimpan');
}"""

if old_export_proj in text:
    text = text.replace(old_export_proj, new_export_proj)
    print("exportProject updated.")

old_load_proj_call = """if(s.testMode)AppConfig.testMode=s.testMode;"""
new_load_proj_call = """if(s.testMode)AppConfig.testMode=s.testMode;if(s.projectName)setProjectName(s.projectName);"""
if old_load_proj_call in text:
    text = text.replace(old_load_proj_call, new_load_proj_call)
    print("loadProjectFile updated.")

with open('index.html', 'w', encoding='utf-8') as f:
    f.write(text)

print("Finished script execution.")
