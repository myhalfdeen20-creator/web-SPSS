import re

with open('index.html', 'r') as f:
    text = f.read()

old_code = """        pk.forEach((p, i) => {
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
                        `${sigRes.isSig ? 'Significant' : 'Not Sig'}\\nt(${sigRes.df !== undefined ? sigRes.df : 'N/A'})=${sigRes.tStat?.toFixed(3) || 0}\\np=${sigRes.pValue?.toFixed(4) || 0}`,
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
        });"""

new_code = """        pk.forEach((p, i) => {
            const rowData = [sl[i]];
            for (let s = 1; s <= numSamples; s++) {
                const d = getSampleData(s).map(x => x[p]).filter(v => v > 0);
                const c = d.filter(v => v >= scale.threshold).length;
                const pct = d.length > 0 ? (c / d.length * 100) : 0;
                rowData.push(`${pct.toFixed(1)}% (${c}/${d.length})`);
            }
            
            let _isSig = false;
            if (numSamples === 2) {
                const sigRes = sr[sl[i]];
                if (sigRes) {
                    _isSig = sigRes.isSig;
                    rowData.push(
                        `${sigRes.isSig ? 'Significant' : 'Not Sig'}\\nt(${sigRes.df !== undefined ? sigRes.df : 'N/A'})=${sigRes.tStat?.toFixed(3) || 0}\\np=${sigRes.pValue?.toFixed(4) || 0}`,
                        sigRes.isSig ? (sigRes.verySig ? 'Sangat nyata' : 'Nyata') : 'Tidak signifikan'
                    );
                } else {
                    rowData.push('-', '-');
                }
            } else {
                const aRes = ar[sl[i]];
                const fRes = fr[sl[i]];
                const isSig = useFriedmanFallback ? (fRes?.isSig || false) : (aRes?.sig || false);
                _isSig = isSig;
                const sigLabel = isSig ? 'Signifikan (p<0.05)' : 'Tidak Signifikan';
                let duncanInfo = '';
                if (aRes && aRes.duncanGroups && isSig) {
                    duncanInfo = sampleNames.map((sn, idx) => `${getColLetter(idx)}(${aRes.duncanGroups[idx]})`).join(', ');
                }
                rowData.push(`${sigLabel}${duncanInfo ? '\\n' + duncanInfo : ''}`);
            }
            
            const row = ws7.addRow(rowData);
            row.eachCell(cell => Object.assign(cell, cellStyle));
            const sigColorStyle = _isSig ? sigGreen : sigYellow;
            if (numSamples === 2) {
                Object.assign(row.getCell(row.actualCellCount), sigColorStyle);
                Object.assign(row.getCell(row.actualCellCount - 1), sigColorStyle);
            } else {
                Object.assign(row.getCell(row.actualCellCount), sigColorStyle);
            }
        });"""

if old_code in text:
    text = text.replace(old_code, new_code)
    with open('index.html', 'w') as f:
        f.write(text)
    print("Replaced ws7 code.")
else:
    print("old_code not found")
