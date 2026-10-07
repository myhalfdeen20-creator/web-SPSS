import sys
import re

with open('index.html', 'r') as f:
    text = f.read()

old_pdf = """async function downloadPDF() { 
  const outputHTML = document.getElementById('outputContent').innerHTML; 
  const summaryHTML = document.getElementById('summaryPanel').style.display !== 'none' ? document.getElementById('summaryContent').innerHTML : '';
  const modeLabel = getModeLabel(); 
  const pdfWindow = window.open('','_blank','width=1000,height=800'); 
  if (!pdfWindow) { await customAlert('Popup diblokir!'); return; } 
  pdfWindow.document.write(`<!DOCTYPE html><html><head><title>WebSPSS Report</title><style>body{font-family:'Segoe UI',sans-serif;font-size:11px;line-height:1.5;padding:20px;}.output-section{margin-bottom:16px;border:1px solid #ddd;}.output-table{width:100%;border-collapse:collapse;}.output-table th{background:#34495e;color:white;padding:5px 7px;border:1px solid #2c3e50;}.output-table td{padding:4px 7px;border:1px solid #ddd;}canvas{max-width:100%;}</style></head><body><h2>📊 WebSPSS v3.2 — ${modeLabel}</h2><p>${dataRows.length} Panelis | ${numSamples} Sampel | ${new Date().toLocaleString()}</p>${outputHTML}${summaryHTML ? '<h2>📊 Summary Report</h2>' + summaryHTML : ''}<script>window.onload=function(){window.print();setTimeout(function(){window.close();},500);}<\/script></body></html>`); 
  pdfWindow.document.close(); 
}"""

new_pdf = """async function downloadPDF() { 
  const outputDiv = document.getElementById('outputContent').cloneNode(true);
  const summaryDiv = document.getElementById('summaryContent').cloneNode(true);
  
  // Replace canvas with image in output
  const outputCanvases = document.getElementById('outputContent').querySelectorAll('canvas');
  const clonedOutputCanvases = outputDiv.querySelectorAll('canvas');
  for (let i = 0; i < outputCanvases.length; i++) {
    try {
      const img = document.createElement('img');
      img.src = outputCanvases[i].toDataURL('image/png');
      img.style.maxWidth = '100%';
      img.style.height = 'auto';
      clonedOutputCanvases[i].parentNode.replaceChild(img, clonedOutputCanvases[i]);
    } catch(e) {}
  }
  
  // Replace canvas with image in summary
  const summaryCanvases = document.getElementById('summaryContent').querySelectorAll('canvas');
  const clonedSummaryCanvases = summaryDiv.querySelectorAll('canvas');
  for (let i = 0; i < summaryCanvases.length; i++) {
    try {
      const img = document.createElement('img');
      img.src = summaryCanvases[i].toDataURL('image/png');
      img.style.maxWidth = '100%';
      img.style.height = 'auto';
      clonedSummaryCanvases[i].parentNode.replaceChild(img, clonedSummaryCanvases[i]);
    } catch(e) {}
  }

  const outputHTML = outputDiv.innerHTML; 
  const summaryHTML = document.getElementById('summaryPanel').style.display !== 'none' ? summaryDiv.innerHTML : '';
  const modeLabel = getModeLabel(); 
  const pdfWindow = window.open('','_blank','width=1000,height=800'); 
  if (!pdfWindow) { await customAlert('Popup diblokir!'); return; } 
  
  const style = `
    @page { margin: 15mm; }
    body { font-family: 'Segoe UI', system-ui, sans-serif; font-size: 10pt; line-height: 1.6; padding: 0; margin: 0; color: #333; }
    h1, h2 { color: #1a3a5c; border-bottom: 2px solid #1a3a5c; padding-bottom: 8px; page-break-after: avoid; margin-bottom: 15px; }
    h3 { color: #2c3e50; background: #e8ecf1; padding: 8px 12px; border-left: 5px solid #1a3a5c; margin-top: 20px; border-radius: 0 4px 4px 0; page-break-after: avoid; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    h4, h5 { color: #1a3a5c; margin-top: 15px; page-break-after: avoid; }
    .output-section { margin-bottom: 20px; page-break-inside: avoid; border: 1px solid #ddd; border-radius: 4px; overflow: hidden; }
    .output-section-title { background: #1a3a5c; color: white; padding: 8px 12px; font-weight: bold; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    table { width: 100%; border-collapse: collapse; margin: 10px 0; font-size: 9pt; }
    th { background: #34495e !important; color: white !important; padding: 8px; text-align: center; -webkit-print-color-adjust: exact; print-color-adjust: exact; border: 1px solid #2c3e50; }
    td { padding: 6px 8px; border: 1px solid #ddd; text-align: center; }
    tr:nth-child(even) td { background: #f8f9fa !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .sig-yes, .normal-yes, .rank-1 { background: #d4edda !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .sig-no, .normal-no { background: #f8d7da !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    p { text-align: justify; margin-bottom: 10px; }
    img { max-width: 100%; height: auto; max-height: 500px; display: block; margin: 0 auto; }
    .spider-chart-container { text-align: center; padding: 15px; background: white; border: 1px solid #ddd; border-radius: 4px; margin: 15px 0; page-break-inside: avoid; }
    .insight, .warning-box, .conclusion-box { padding: 12px; margin: 12px 0; border-radius: 4px; page-break-inside: avoid; border: 1px solid #ddd; }
    .insight { background: #e8f5e9 !important; border-left: 4px solid #4caf50 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .warning-box { background: #fff3e0 !important; border-left: 4px solid #ff9800 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .conclusion-box { background: #f8f9fa !important; border-left: 4px solid #1a73e8 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  `;
  
  pdfWindow.document.write(`<!DOCTYPE html><html><head><title>WebSPSS Report</title><style>${style}</style></head><body><h2>📊 WebSPSS v3.2 — ${modeLabel}</h2><p><b>${dataRows.length} Panelis | ${numSamples} Sampel</b><br><span style="color:#666; font-size:9pt;">Dicetak: ${new Date().toLocaleString()}</span></p>${outputHTML}${summaryHTML ? '<h2>📊 Executive Summary Report</h2>' + summaryHTML : ''}<script>window.onload=function(){setTimeout(function(){window.print();setTimeout(function(){window.close();},500);},800);}<\/script></body></html>`); 
  pdfWindow.document.close(); 
}"""

if old_pdf in text:
    text = text.replace(old_pdf, new_pdf)
    with open('index.html', 'w') as f:
        f.write(text)
    print("Success")
else:
    print("Not found")

