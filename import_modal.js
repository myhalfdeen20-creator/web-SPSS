const fs = require('fs');

let html = fs.readFileSync('index.html', 'utf8');

const importModalHtml = `
  <div class="modal-overlay" id="importExcelModal" onclick="if(event.target===this)closeImportModal()">
    <div class="modal-content" onclick="event.stopPropagation()" style="max-width: 800px; width: 95%;">
      <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #ddd; padding-bottom: 10px; margin-bottom: 15px;">
        <h3 style="margin: 0; color: #1a3a5c;">📥 Smart Import Excel</h3>
        <button onclick="closeImportModal()" style="background: none; border: none; font-size: 20px; cursor: pointer; color: #666;">&times;</button>
      </div>
      
      <div id="importExcelLoading" style="display: none; text-align: center; padding: 20px;">
        <div style="display: inline-block; width: 30px; height: 30px; border: 3px solid #f3f3f3; border-top: 3px solid #3498db; border-radius: 50%; animation: spin 1s linear infinite;"></div>
        <p style="margin-top: 10px; color: #666; font-size: 12px;">Membaca file Excel...</p>
      </div>
      
      <div id="importExcelContent" style="display: none;">
        <div style="background: #f8f9fa; padding: 10px; border-radius: 4px; border: 1px solid #e2e8f0; margin-bottom: 15px; font-size: 11px;">
          <p style="margin: 0 0 5px 0;"><strong>ℹ️ Informasi File:</strong> <span id="importFileName"></span></p>
          <div style="display: flex; gap: 15px; align-items: center;">
            <label style="font-weight: bold;">Pilih Sheet:</label>
            <select id="importSheetSelect" onchange="handleSheetSelection()" style="padding: 4px; border: 1px solid #ccc; border-radius: 3px; font-size: 11px;"></select>
          </div>
        </div>

        <div style="margin-bottom: 15px;">
            <label style="font-weight: bold; display: block; margin-bottom: 5px; font-size: 12px;">Struktur Data:</label>
            <select id="importFormatSelect" onchange="detectAndMapExcel()" style="width: 100%; padding: 8px; border: 1px solid #ccc; border-radius: 4px; font-size: 12px; background: white;">
                <option value="vertical">Format Vertikal (Satu baris = 1 Panelis & 1 Sampel)</option>
                <option value="horizontal">Format Horizontal (Satu baris = 1 Panelis, beberapa atribut & sampel ke samping)</option>
            </select>
        </div>

        <div id="importMappingContainer" style="margin-bottom: 15px; border: 1px solid #ddd; border-radius: 4px; padding: 10px; max-height: 250px; overflow-y: auto;">
            <!-- Mappings will be injected here -->
        </div>

        <div style="margin-top: 15px;">
            <h4 style="margin: 0 0 10px 0; font-size: 12px; border-bottom: 1px solid #eee; padding-bottom: 5px;">Preview Data Terdeteksi (5 Baris Pertama)</h4>
            <div style="overflow-x: auto; border: 1px solid #eee; border-radius: 4px;">
                <table class="output-table" id="importPreviewTable" style="margin: 0; font-size: 10px; min-width: 100%;">
                </table>
            </div>
        </div>
      </div>
      
      <div style="display: flex; justify-content: flex-end; gap: 10px; margin-top: 20px; border-top: 1px solid #eee; padding-top: 15px;">
        <button onclick="closeImportModal()" class="px-3 py-1.5 bg-slate-200 text-slate-800 rounded font-medium hover:bg-slate-300 transition text-[11px]">Batal</button>
        <button onclick="executeExcelImport()" id="btnExecuteImport" class="px-3 py-1.5 bg-blue-600 text-white rounded font-medium hover:bg-blue-700 transition text-[11px]" disabled>Import Data</button>
      </div>
    </div>
  </div>
`;

// Insert right before varModal
html = html.replace('<div class="modal-overlay" id="varModal"', importModalHtml + '\n  <div class="modal-overlay" id="varModal"');

fs.writeFileSync('index.html', html);
