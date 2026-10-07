import sys

with open('index.html', 'r') as f:
    text = f.read()

old_pdf = """async function downloadSummaryPDF() { 
if (lastAnalysisResults && lastAnalysisResults.isQC) { await customAlert('⚠️ Fitur Summary PDF tidak tersedia untuk mode QC 1 Sampel.'); return; }
const html = generateDynamicSummaryHTML(); 
const pdfWindow = window.open('','_blank','width=1000,height=800'); 
if(!pdfWindow){await customAlert('Popup diblokir!');return;} 
pdfWindow.document.write(`<!DOCTYPE html><html><head><title>WebSPSS Summary</title><style>body{font-family:'Segoe UI',sans-serif;font-size:12px;padding:20px;}h2{color:#1a3a5c;border-bottom:3px solid #1a3a5c;}h3{color:#2c3e50;background:#e8ecf1;padding:8px 12px;border-left:5px solid #1a3a5c;}table{width:100%;border-collapse:collapse;margin:10px 0;}th{background:#34495e;color:white;padding:8px;}td{padding:6px 8px;border:1px solid #ddd;}p{line-height:1.8;text-align:justify;}</style></head><body><h1>📊 WebSPSS v3.2 — Summary</h1>${html}<script>window.onload=function(){window.print();setTimeout(function(){window.close();},500);}<\/script></body></html>`); 
pdfWindow.document.close(); 
}"""

new_pdf = """async function downloadSummaryPDF() { 
if (lastAnalysisResults && lastAnalysisResults.isQC) { await customAlert('⚠️ Fitur Summary PDF tidak tersedia untuk mode QC 1 Sampel.'); return; }
let html = generateDynamicSummaryHTML(); 

// Convert canvas to image if available
const spCanvas = document.querySelector('canvas[id^="summarySpiderChart_"]') || document.querySelector('canvas[id^="spiderChart"]');
if (spCanvas) {
    const imgData = spCanvas.toDataURL('image/png');
    html = html.replace(/<div class="spider-chart-container">.*?<\/div>/, `<div class="spider-chart-container" style="text-align:center; margin: 20px 0; page-break-inside: avoid;"><img src="${imgData}" style="max-width: 100%; height: auto; max-height: 500px;" alt="Spider Chart"></div>`);
}

const pdfWindow = window.open('','_blank','width=1000,height=800'); 
if(!pdfWindow){await customAlert('Popup diblokir!');return;} 

const style = `
    @page { margin: 15mm; }
    body { font-family: 'Segoe UI', system-ui, sans-serif; font-size: 11pt; padding: 0; margin: 0; color: #333; line-height: 1.6; }
    h1 { color: #1a3a5c; border-bottom: 2px solid #1a3a5c; padding-bottom: 10px; text-align: center; font-size: 18pt; margin-bottom: 20px; page-break-after: avoid; }
    h2 { color: #1a3a5c; margin-top: 25px; font-size: 16pt; page-break-after: avoid; }
    h3 { color: #2c3e50; background: #e8ecf1; padding: 10px 15px; border-left: 5px solid #1a3a5c; margin-top: 20px; font-size: 13pt; border-radius: 0 4px 4px 0; page-break-after: avoid; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    h4, h5 { color: #1a3a5c; margin-top: 15px; font-size: 12pt; font-weight: bold; page-break-after: avoid; }
    table { width: 100%; border-collapse: collapse; margin: 15px 0; font-size: 10pt; page-break-inside: avoid; }
    th { background: #34495e !important; color: white !important; padding: 10px; text-align: center; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    td { padding: 8px 10px; border: 1px solid #ddd; text-align: center; }
    tr:nth-child(even) td { background: #f8f9fa !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    p { text-align: justify; margin-bottom: 12px; }
    ul, ol { margin-left: 20px; margin-bottom: 15px; }
    li { margin-bottom: 8px; line-height: 1.6; }
    b, strong { font-weight: 600; }
    
    /* Box Styles */
    .insight, .success-box, .warning-box, .conclusion-box {
        padding: 15px; margin: 15px 0; border-radius: 4px; page-break-inside: avoid; border: 1px solid #ddd;
    }
    .insight { background: #e8f5e9 !important; border-left: 4px solid #4caf50 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .warning-box { background: #fff3e0 !important; border-left: 4px solid #ff9800 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .conclusion-box { background: #f8f9fa !important; border-left: 4px solid #1a73e8 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
`;

pdfWindow.document.write(`<!DOCTYPE html><html><head><title>WebSPSS Summary Report</title><style>${style}</style></head><body><h1>📊 WebSPSS v3.2 — Executive Summary Report</h1>${html}<script>window.onload=function(){setTimeout(function(){window.print();setTimeout(function(){window.close();},500);},800);}<\/script></body></html>`); 
pdfWindow.document.close(); 
}"""

if old_pdf in text:
    text = text.replace(old_pdf, new_pdf)
    with open('index.html', 'w') as f:
        f.write(text)
    print("Success")
else:
    print("Not found")

