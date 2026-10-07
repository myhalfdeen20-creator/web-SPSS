import re

with open('index.html', 'r') as f:
    text = f.read()

old_block = """        // ========== 7. HEDONIK N% ==========
        const ws7 = workbook.addWorksheet('7. Hedonik N%');
        ws7.addRow([`HEDONIK N% (Skor ≥ ${scale.threshold} = ${scale.thresholdLabel})`]).font = titleStyle.font;
        ws7.mergeCells('A1:' + getColLetter(numSamples + 1) + '1');
        ws7.addRow([]);
        const hedHeaders = ['Atribut', ...sampleNames];
        ws7.addRow(hedHeaders);
        ws7.getRow(3).eachCell(cell => Object.assign(cell, headerStyle));
        pk.forEach((p, i) => {
            const rowData = [sl[i]];
            for (let s = 1; s <= numSamples; s++) {
                const d = getSampleData(s).map(x => x[p]).filter(v => v > 0);
                const c = d.filter(v => v >= scale.threshold).length;
                const pct = d.length > 0 ? (c / d.length * 100) : 0;
                rowData.push(`${pct.toFixed(1)}% (${c}/${d.length})`);
            }
            const row = ws7.addRow(rowData);
            row.eachCell(cell => Object.assign(cell, cellStyle));
        });
        ws7.columns.forEach(col => { col.width = 20; });"""

new_block = """        // ========== 7. HEDONIK N% ==========
        const ws7 = workbook.addWorksheet('7. Hedonik N%');
        const sheetTitle = AppConfig.testMode === TestMode.HEDONIK ? `HEDONIK N% (Skor ≥ ${scale.threshold} = ${scale.thresholdLabel})` : `INTENSITAS N% (Skor ≥ ${scale.threshold} = ${scale.thresholdLabel})`;
        ws7.addRow([sheetTitle]).font = titleStyle.font;
        const extraCols = numSamples === 2 ? 2 : 1;
        ws7.mergeCells('A1:' + getColLetter(numSamples + extraCols) + '1');
        ws7.addRow([]);
        const hedHeaders = ['Atribut', ...sampleNames];
        if (numSamples === 2) {
            hedHeaders.push('Paired t-test', 'Keterangan');
        } else {
            hedHeaders.push('Signifikansi & Duncan');
        }
        ws7.addRow(hedHeaders);
        ws7.getRow(3).eachCell(cell => Object.assign(cell, headerStyle));
        
        const ar = lastAnalysisResults?.anovaResults || {};
        const fr = lastAnalysisResults?.friedResults || {};
        const sr = lastAnalysisResults?.sigResults || {};
        const useFriedmanFallback = Object.values(lastAnalysisResults?.normalityResults || {}).flat().some(x => !x.isNormal) || Object.values(lastAnalysisResults?.leveneResults || {}).some(x => !x.isHomogeneous);

        pk.forEach((p, i) => {
            const rowData = [sl[i]];
            for (let s = 1; s <= numSamples; s++) {
                const d = getSampleData(s).map(x => x[p]).filter(v => v > 0);
                const c = d.filter(v => v >= scale.threshold).length;
                const pct = d.length > 0 ? (c / d.length * 100) : 0;
                rowData.push(`${pct.toFixed(1)}% (${c}/${d.length})`);
            }
            
            if (numSamples === 2) {
                const sigRes = sr[sl[i]];
                if (sigRes) {
                    rowData.push(
                        `${sigRes.isSig ? 'Significant' : 'Not Sig'}\\nt(N/A)=${sigRes.tStat?.toFixed(3) || 0}\\np=${sigRes.pValue?.toFixed(4) || 0}`,
                        sigRes.isSig ? (sigRes.verySig ? 'Sangat nyata' : 'Nyata') : 'Tidak signifikan'
                    );
                } else {
                    rowData.push('-', '-');
                }
            } else {
                const aRes = ar[sl[i]];
                const fRes = fr[sl[i]];
                const isSig = useFriedmanFallback ? (fRes?.isSig || false) : (aRes?.sig || false);
                const sigLabel = isSig ? 'Signifikan (p<0.05)' : 'Tidak Signifikan';
                let duncanInfo = '';
                if (aRes && aRes.duncanGroups && isSig) {
                    duncanInfo = sampleNames.map((sn, idx) => `${getColLetter(idx)}(${aRes.duncanGroups[idx]})`).join(', ');
                }
                rowData.push(`${sigLabel}${duncanInfo ? '\\n' + duncanInfo : ''}`);
            }
            
            const row = ws7.addRow(rowData);
            row.eachCell(cell => Object.assign(cell, cellStyle));
            row.getCell(row.actualCellCount).alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
            if (numSamples === 2) row.getCell(row.actualCellCount - 1).alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
        });
        ws7.columns.forEach(col => { col.width = 20; });"""

if old_block in text:
    print("Found exact old block.")
    text = text.replace(old_block, new_block)
else:
    print("Old block not found.")

with open('index.html', 'w') as f:
    f.write(text)
