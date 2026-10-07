import sys

with open('index.html', 'r') as f:
    text = f.read()

# Update downloadSummaryPDF
old_summary_pdf = """const style = `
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

pdfWindow.document.write(`<!DOCTYPE html><html><head><title>WebSPSS Summary Report</title><style>${style}</style></head><body><h1>📊 WebSPSS v3.2 — Executive Summary Report</h1>${html}<script>window.onload=function(){setTimeout(function(){window.print();setTimeout(function(){window.close();},500);},800);}<\/script></body></html>`);"""

new_summary_pdf = """const style = `
    @page { margin: 15mm 15mm 20mm 15mm; }
    body { font-family: 'Segoe UI', system-ui, sans-serif; font-size: 11pt; padding: 0; margin: 0; color: #333; line-height: 1.6; }
    h1 { color: #1a3a5c; border-bottom: 2px solid #1a3a5c; padding-bottom: 10px; text-align: center; font-size: 18pt; margin-bottom: 20px; break-after: avoid; page-break-after: avoid; }
    h2 { color: #1a3a5c; margin-top: 25px; font-size: 16pt; break-after: avoid; page-break-after: avoid; }
    h3 { color: #2c3e50; background: #e8ecf1; padding: 10px 15px; border-left: 5px solid #1a3a5c; margin-top: 20px; font-size: 13pt; border-radius: 0 4px 4px 0; break-after: avoid; page-break-after: avoid; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    h4, h5 { color: #1a3a5c; margin-top: 15px; font-size: 12pt; font-weight: bold; break-after: avoid; page-break-after: avoid; }
    table { width: 100%; border-collapse: collapse; margin: 15px 0; font-size: 10pt; break-inside: avoid; page-break-inside: avoid; }
    tr { break-inside: avoid; page-break-inside: avoid; }
    th { background: #34495e !important; color: white !important; padding: 10px; text-align: center; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    td { padding: 8px 10px; border: 1px solid #ddd; text-align: center; }
    tr:nth-child(even) td { background: #f8f9fa !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    p { text-align: justify; margin-bottom: 12px; }
    ul, ol { margin-left: 20px; margin-bottom: 15px; }
    li { margin-bottom: 8px; line-height: 1.6; break-inside: avoid-page; }
    b, strong { font-weight: 600; }
    
    /* Box Styles */
    .insight, .success-box, .warning-box, .conclusion-box {
        padding: 15px; margin: 15px 0; border-radius: 4px; break-inside: avoid; page-break-inside: avoid; border: 1px solid #ddd;
    }
    .insight { background: #e8f5e9 !important; border-left: 4px solid #4caf50 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .warning-box { background: #fff3e0 !important; border-left: 4px solid #ff9800 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .conclusion-box { background: #f8f9fa !important; border-left: 4px solid #1a73e8 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    
    .print-footer { position: fixed; bottom: 0; left: 0; right: 0; text-align: center; font-size: 9pt; color: #666; padding-top: 10px; border-top: 1px solid #ddd; background: white; }
    @media print {
        thead { display: table-header-group; }
        tfoot { display: table-footer-group; }
        .print-footer { display: block; }
    }
`;

const timestamp = new Date().toLocaleString();
pdfWindow.document.write(`<!DOCTYPE html><html><head><title>WebSPSS Summary Report</title><style>${style}</style></head><body>
<div class="print-footer">Dicetak dari WebSPSS v3.2 pada ${timestamp}</div>
<table>
  <thead><tr><td><div style="height: 10px;"></div></td></tr></thead>
  <tbody>
    <tr><td>
      <h1>📊 WebSPSS v3.2 — Executive Summary Report</h1>${html}
    </td></tr>
  </tbody>
  <tfoot><tr><td><div style="height: 30px;"></div></td></tr></tfoot>
</table>
<script>window.onload=function(){setTimeout(function(){window.print();setTimeout(function(){window.close();},500);},800);}<\/script></body></html>`);"""

if old_summary_pdf in text:
    text = text.replace(old_summary_pdf, new_summary_pdf)
else:
    print("WARNING: Summary PDF style not found")


# Update downloadPDF
old_main_pdf = """  const style = `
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
  
  pdfWindow.document.write(`<!DOCTYPE html><html><head><title>WebSPSS Report</title><style>${style}</style></head><body><h2>📊 WebSPSS v3.2 — ${modeLabel}</h2><p><b>${dataRows.length} Panelis | ${numSamples} Sampel</b><br><span style="color:#666; font-size:9pt;">Dicetak: ${new Date().toLocaleString()}</span></p>${outputHTML}${summaryHTML ? '<h2>📊 Executive Summary Report</h2>' + summaryHTML : ''}<script>window.onload=function(){setTimeout(function(){window.print();setTimeout(function(){window.close();},500);},800);}<\/script></body></html>`);"""

new_main_pdf = """  const style = `
    @page { margin: 15mm 15mm 20mm 15mm; }
    body { font-family: 'Segoe UI', system-ui, sans-serif; font-size: 10pt; line-height: 1.6; padding: 0; margin: 0; color: #333; }
    h1, h2 { color: #1a3a5c; border-bottom: 2px solid #1a3a5c; padding-bottom: 8px; break-after: avoid; page-break-after: avoid; margin-bottom: 15px; }
    h3 { color: #2c3e50; background: #e8ecf1; padding: 8px 12px; border-left: 5px solid #1a3a5c; margin-top: 20px; border-radius: 0 4px 4px 0; break-after: avoid; page-break-after: avoid; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    h4, h5 { color: #1a3a5c; margin-top: 15px; break-after: avoid; page-break-after: avoid; }
    .output-section { margin-bottom: 20px; break-inside: avoid; page-break-inside: avoid; border: 1px solid #ddd; border-radius: 4px; overflow: hidden; }
    .output-section-title { background: #1a3a5c; color: white; padding: 8px 12px; font-weight: bold; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    table { width: 100%; border-collapse: collapse; margin: 10px 0; font-size: 9pt; break-inside: avoid; page-break-inside: avoid; }
    tr { break-inside: avoid; page-break-inside: avoid; }
    th { background: #34495e !important; color: white !important; padding: 8px; text-align: center; -webkit-print-color-adjust: exact; print-color-adjust: exact; border: 1px solid #2c3e50; }
    td { padding: 6px 8px; border: 1px solid #ddd; text-align: center; }
    tr:nth-child(even) td { background: #f8f9fa !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .sig-yes, .normal-yes, .rank-1 { background: #d4edda !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .sig-no, .normal-no { background: #f8d7da !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    p { text-align: justify; margin-bottom: 10px; }
    img { max-width: 100%; height: auto; max-height: 500px; display: block; margin: 0 auto; break-inside: avoid; page-break-inside: avoid; }
    .spider-chart-container { text-align: center; padding: 15px; background: white; border: 1px solid #ddd; border-radius: 4px; margin: 15px 0; break-inside: avoid; page-break-inside: avoid; }
    .insight, .warning-box, .conclusion-box { padding: 12px; margin: 12px 0; border-radius: 4px; break-inside: avoid; page-break-inside: avoid; border: 1px solid #ddd; }
    .insight { background: #e8f5e9 !important; border-left: 4px solid #4caf50 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .warning-box { background: #fff3e0 !important; border-left: 4px solid #ff9800 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .conclusion-box { background: #f8f9fa !important; border-left: 4px solid #1a73e8 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    
    .print-footer { position: fixed; bottom: 0; left: 0; right: 0; text-align: center; font-size: 9pt; color: #666; padding-top: 10px; border-top: 1px solid #ddd; background: white; }
    @media print {
        thead { display: table-header-group; }
        tfoot { display: table-footer-group; }
        .print-footer { display: block; }
    }
  `;
  
  const timestamp = new Date().toLocaleString();
  pdfWindow.document.write(`<!DOCTYPE html><html><head><title>WebSPSS Report</title><style>${style}</style></head><body>
  <div class="print-footer">Dicetak dari WebSPSS v3.2 pada ${timestamp}</div>
  <table>
    <thead><tr><td><div style="height: 10px;"></div></td></tr></thead>
    <tbody>
      <tr><td>
        <h2>📊 WebSPSS v3.2 — ${modeLabel}</h2>
        <p><b>${dataRows.length} Panelis | ${numSamples} Sampel</b></p>
        ${outputHTML}
        ${summaryHTML ? '<h2>📊 Executive Summary Report</h2>' + summaryHTML : ''}
      </td></tr>
    </tbody>
    <tfoot><tr><td><div style="height: 30px;"></div></td></tr></tfoot>
  </table>
  <script>window.onload=function(){setTimeout(function(){window.print();setTimeout(function(){window.close();},500);},800);}<\/script></body></html>`);"""

if old_main_pdf in text:
    text = text.replace(old_main_pdf, new_main_pdf)
else:
    print("WARNING: Main PDF style not found")

with open('index.html', 'w') as f:
    f.write(text)
print("Done")
