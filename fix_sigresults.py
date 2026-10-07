import re

with open('index.html', 'r') as f:
    text = f.read()

old_sig = "sigResults[sl[i]] = { isSig: sig, verySig: verySig, pctA: pcts[0].pct, pctB: pcts[1].pct, tStat: t_p, pValue: pValue_t };"
new_sig = "sigResults[sl[i]] = { isSig: sig, verySig: verySig, pctA: pcts[0].pct, pctB: pcts[1].pct, tStat: t_p, pValue: pValue_t, df: df_t };"
if old_sig in text:
    text = text.replace(old_sig, new_sig)
    print("sigResults updated in HTML generator.")

old_excel = r"""                        `${sigRes.isSig ? 'Significant' : 'Not Sig'}\nt(N/A)=${sigRes.tStat?.toFixed(3) || 0}\np=${sigRes.pValue?.toFixed(4) || 0}`,"""
new_excel = r"""                        `${sigRes.isSig ? 'Significant' : 'Not Sig'}\nt(${sigRes.df !== undefined ? sigRes.df : 'N/A'})=${sigRes.tStat?.toFixed(3) || 0}\np=${sigRes.pValue?.toFixed(4) || 0}`,"""
if old_excel in text:
    text = text.replace(old_excel, new_excel)
    print("Excel updated.")

with open('index.html', 'w') as f:
    f.write(text)
