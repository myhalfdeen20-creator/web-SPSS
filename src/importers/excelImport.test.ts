import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as XLSX from 'xlsx';
import {
  buildDatasetFromSheet,
  normalizePanelDate,
  parseCsvText,
  parseSpreadsheetBuffer,
} from './excelImport';

describe('Smart Excel / CSV Importer', () => {
  it('auto-detects Horizontal WebSPSS layout and populates variables + samples', () => {
    const csv = [
      'Nama Panelis,Jenis Kelamin,Usia,Departement,HEDONIK PENAMPILAN,HEDONIK RASA,OVERALL LIKING,HEDONIK PENAMPILAN2,HEDONIK RASA2,OVERALL LIKING2,PREFERENSI,ALASAN',
      'P01,1,2,RND,4,5,5,3,3,3,Sampel A;Sampel B,"manis, pas"',
      'P02,2,1,QA,5,4,4,2,3,3,Sampel A;Sampel B,"aroma kuat"',
    ].join('\n');

    const sheet = parseCsvText(csv);
    const dataset = buildDatasetFromSheet(sheet, 'auto', 'hedonik');

    assert.equal(dataset.detectedLayout, 'horizontal');
    assert.equal(dataset.numSamples, 2);
    assert.deepEqual(dataset.sampleNames, ['Sampel A', 'Sampel B']);
    assert.deepEqual(dataset.activeVariables, ['penampilan', 'rasa', 'overall']);
    assert.equal(dataset.dataRows.length, 2);
    assert.equal(dataset.dataRows[0]['HEDONIK RASA'], 5);
    assert.equal(dataset.dataRows[0]['HEDONIK RASA2'], 3);
    assert.equal(dataset.dataRows[0]['ALASAN'], 'manis, pas');
    assert.equal(dataset.dataRows[0]['PREFERENSI'], 'Sampel A;Sampel B');
  });

  it('auto-detects Horizontal suffixed layout (Rasa_312, Rasa_487)', () => {
    const csv = [
      'Panelis,Warna (312),Rasa (312),Warna (487),Rasa (487)',
      'Andi,4,5,3,4',
      'Budi,5,4,4,3',
    ].join('\n');

    const sheet = parseCsvText(csv);
    const dataset = buildDatasetFromSheet(sheet, 'auto', 'hedonik');

    assert.equal(dataset.detectedLayout, 'horizontal');
    assert.equal(dataset.numSamples, 2);
    assert.deepEqual(dataset.sampleNames, ['312', '487']);
    assert.deepEqual(dataset.activeVariables, ['warna', 'rasa']);
    assert.equal(dataset.dataRows[0]['HEDONIK RASA'], 5);
    assert.equal(dataset.dataRows[0]['HEDONIK RASA2'], 4);
  });

  it('auto-detects Vertical (Long) layout and pivots into horizontal WebSPSS rows', () => {
    const csv = [
      'Nama Panelis,Kode Sampel,Aroma,Rasa,Overall Liking',
      'P01,Formula A,4,5,5',
      'P01,Formula B,3,3,3',
      'P02,Formula A,5,4,4',
      'P02,Formula B,2,2,2',
    ].join('\n');

    const sheet = parseCsvText(csv);
    const dataset = buildDatasetFromSheet(sheet, 'auto', 'hedonik');

    assert.equal(dataset.detectedLayout, 'vertical');
    assert.equal(dataset.numSamples, 2);
    assert.deepEqual(dataset.sampleNames, ['Formula A', 'Formula B']);
    assert.deepEqual(dataset.activeVariables, ['aroma', 'rasa', 'overall']);
    assert.equal(dataset.dataRows.length, 2);
    assert.equal(dataset.dataRows[0]['Nama Panelis'], 'P01');
    assert.equal(dataset.dataRows[0]['HEDONIK RASA'], 5);
    assert.equal(dataset.dataRows[0]['HEDONIK RASA2'], 3);
    assert.equal(dataset.dataRows[1]['OVERALL LIKING2'], 2);
  });

  it('parses raw Microsoft Forms sensory export with multi-line Skala headers, artifact digits, serial date, and trailing AVERAGE row', () => {
    const q1 =
      'Seberapa padat isian Kani Roll yang Anda rasakan?\nSkala:1 = Sangat tidak padat2 = Tidak padat3 = Cukup padat4 = Padat5 = Sangat padat';
    const q2 =
      'Seberapa lembut tekstur isian Kani Roll?\nSkala:1 = Sangat tidak lembut2 = Tidak lembut3 = Cukup lembut4 = Lembut5 = Sangat lembut';
    const q3 =
      'Bagaimana penilaian Anda terhadap tekstur Kani Roll secara keseluruhan?\nSkala:1 = Sangat tidak baik2 = Tidak baik3 = Cukup baik4 = Baik5 = Sangat baik';

    const headers = [
      'ID',
      'Waktu mulai',
      'Waktu selesai',
      'Email',
      'Nama',
      'Waktu terakhir diubah',
      'Tanggal Panel',
      'Nama Panelis',
      'Jenis Kelamin',
      'Usia',
      'Departemen',
      // Sample 1
      q1,
      q2,
      q3,
      // Sample 2 (erratic trailing digits 3, 2, 2)
      `${q1}3`,
      `${q2}2`,
      `${q3}2`,
      // Sample 3 (erratic trailing digits 5, 3, 3)
      `${q1}5`,
      `${q2}3`,
      `${q3}3`,
      // Preference ranking, broken Rank 1..3 formulas, and Alasan containing "Ranking 1"
      'Silakan urutkan sampel berikut berdasarkan tingkat kesukaan Anda,\ndimulai dari yang paling disukai (ranking 1) hingga yang paling tidak disukai (ranking terakhir).',
      'Rank 1',
      'Rank 2',
      'Rank 3',
      'Apa alasan Anda memilih sampel produk tersebut dengan\u00A0Ranking 1 (paling disukai)?',
    ];

    const sheet = {
      name: 'Sheet1',
      headers,
      rows: [
        [
          1, '7/2/26 10:24:25', '7/2/26 10:28:30', 'anonymous', '', '', 46205,
          'Fadil', 'Laki - Laki', '2. 26 - 30 tahun', 'QA',
          4, 5, 5,
          5, 2, 2,
          4, 4, 4,
          'C;B;A;', 'C;B;A;', '', '', 'Teksur paling lembut dan juicy',
        ],
        [
          2, '7/2/26 10:23:40', '7/2/26 10:30:02', 'anonymous', '', '', 46205,
          'Nia Hanjani', 'Perempuan', '2. 26 - 30 tahun', 'QA',
          3, 3, 3,
          3, 3, 3,
          3, 3, 4,
          'C;A;B;', 'C;A;B;', '', '', 'Paling enak diantara yg lain',
        ],
        // Trailing Excel summary row (row 27 in original file)
        [
          '', '', '', '', '', '', '',
          '', '', '', '',
          3.5, '', '',
          4.0, '', '',
          3.5, '', '',
          '', '', '', '', '',
        ],
      ],
    };

    const dataset = buildDatasetFromSheet(sheet, 'auto', 'hedonik');

    assert.equal(dataset.isMsForms, true);
    assert.equal(dataset.detectedLayout, 'horizontal');
    assert.equal(dataset.detectedMode, 'deskriptif');
    assert.equal(dataset.panelDate, '2026-07-02');
    assert.equal(dataset.numSamples, 3);
    assert.deepEqual(dataset.sampleNames, ['Sampel A', 'Sampel B', 'Sampel C']);
    assert.equal(dataset.activeVariables.length, 3);
    // Trailing =AVERAGE row must be stripped -> only 2 panelists remain
    assert.equal(dataset.dataRows.length, 2);
    assert.equal(dataset.dataRows[0]['Nama Panelis'], 'Fadil');
    assert.equal(dataset.dataRows[1]['Nama Panelis'], 'Nia Hanjani');
    assert.equal(dataset.dataRows[0]['PREFERENSI'], 'C;B;A;');
    assert.equal(dataset.dataRows[0]['ALASAN'], 'Teksur paling lembut dan juicy');

    // Verify 1-5 scaleLabels dictionary extracted cleanly without trailing artifact digits
    const firstVarKey = dataset.activeVariables[0];
    assert.deepEqual(dataset.variableDefs[firstVarKey].scaleLabels, [
      'Sangat tidak padat',
      'Tidak padat',
      'Cukup padat',
      'Padat',
      'Sangat padat',
    ]);

    // Verify scores mapped across all 3 samples
    const firstColS1 = dataset.variableDefs[firstVarKey].hedonik;
    assert.equal(dataset.dataRows[0][firstColS1], 4);
    assert.equal(dataset.dataRows[0][`${firstColS1}2`], 5);
    assert.equal(dataset.dataRows[0][`${firstColS1}3`], 4);
  });

  it('parseCsvText handles multi-line quoted MS Forms headers cleanly', () => {
    const csv = [
      'Nama Panelis,"Seberapa padat isian?\nSkala:1 = Sangat tidak padat2 = Tidak padat3 = Cukup padat4 = Padat5 = Sangat padat","Seberapa padat isian?\nSkala:1 = Sangat tidak padat2 = Tidak padat3 = Cukup padat4 = Padat5 = Sangat padat3"',
      'Fadil,4,5',
      'Nia,3,3',
    ].join('\n');

    const sheet = parseCsvText(csv);
    assert.equal(sheet.headers.length, 3);
    assert.equal(sheet.rows.length, 2);
    const dataset = buildDatasetFromSheet(sheet, 'auto', 'hedonik');
    assert.equal(dataset.isMsForms, true);
    assert.equal(dataset.numSamples, 2);
    assert.equal(dataset.activeVariables.length, 1);
  });

  it('imports per-sample Komentar columns cleanly in both Horizontal and Vertical layouts without polluting ALASAN', () => {
    const horizontalCsv = [
      'Nama Panelis,Warna (312),Rasa (312),Komentar (312),Warna (487),Rasa (487),Komentar (487),PREFERENSI,ALASAN',
      'Andi,4,5,"Warna cerah, rasa pas",3,4,"Sedikit pucat",312;487,"Lebih seimbang"',
      'Budi,5,4,"Sangat bagus",4,3,"Agak keras",312;487,"Tekstur lebih enak"',
    ].join('\n');

    const hDataset = buildDatasetFromSheet(parseCsvText(horizontalCsv), 'auto', 'hedonik');
    assert.equal(hDataset.numSamples, 2);
    assert.deepEqual(hDataset.activeVariables, ['warna', 'rasa']);
    assert.equal(hDataset.dataRows[0]['KOMENTAR'], 'Warna cerah, rasa pas');
    assert.equal(hDataset.dataRows[0]['KOMENTAR2'], 'Sedikit pucat');
    assert.equal(hDataset.dataRows[0]['ALASAN'], 'Lebih seimbang');

    const verticalCsv = [
      'Nama Panelis,Kode Sampel,Aroma,Rasa,Komentar',
      'P01,Formula A,4,5,"Aroma sedap"',
      'P01,Formula B,3,3,"Kurang gurih"',
      'P02,Formula A,5,4,"Pas"',
      'P02,Formula B,2,2,"Hambar"',
    ].join('\n');

    const vDataset = buildDatasetFromSheet(parseCsvText(verticalCsv), 'auto', 'hedonik');
    assert.equal(vDataset.detectedLayout, 'vertical');
    assert.equal(vDataset.numSamples, 2);
    assert.deepEqual(vDataset.activeVariables, ['aroma', 'rasa']);
    assert.equal(vDataset.dataRows[0]['KOMENTAR'], 'Aroma sedap');
    assert.equal(vDataset.dataRows[0]['KOMENTAR2'], 'Kurang gurih');
    assert.equal(vDataset.dataRows[1]['KOMENTAR2'], 'Hambar');
  });

  it('parses Beef Teriyaki MS Forms 25-row descriptive export without splitting parentheticals or slashes, estimates sample codes, and supports .xls BIFF8', async () => {
    // Reconstruct the exact 49-column MS Forms export from the reference fixture
    const mdPath = path.resolve(
      process.cwd(),
      'public/assets/aistudio/Uji_Deskriptif_Beef_Teriyaki_18_Nov_2026_f9c87a34.md'
    );
    const md = fs.readFileSync(mdPath, 'utf-8');

    const parseSectionTable = (heading: string): string[][] => {
      const idx = md.indexOf(heading);
      assert.ok(idx !== -1, `Missing section ${heading}`);
      const slice = md.slice(idx).split('\n');
      const rows: string[][] = [];
      for (const line of slice.slice(1)) {
        if (line.startsWith('## ') || line.startsWith('### ')) break;
        if (!line.startsWith('|')) continue;
        const cells = line.split('|').slice(1, -1).map((c) => c.trim());
        if (cells.every((c) => /^-+$/.test(c))) continue;
        rows.push(cells);
      }
      return rows;
    };

    const panelisRows = parseSectionTable('## 1. Data Panelis').slice(1);
    const s1Table = parseSectionTable('### Sampel 1 (kolom L–W)');
    const s1AttrHeaders = s1Table[0].slice(2); // 11 attributes + Komentar panelis
    const s1Rows = s1Table.slice(1);
    const s2Rows = parseSectionTable('### Sampel 2 (kolom X–AI)').slice(1);
    const s3Rows = parseSectionTable('### Sampel 3 (kolom AJ–AU)').slice(1);
    const prefRows = parseSectionTable('## 3. Preferensi Keseluruhan').slice(1);

    assert.equal(panelisRows.length, 25);
    assert.equal(s1AttrHeaders.length, 12);

    const headers = [
      'ID',
      'Waktu mulai',
      'Waktu selesai',
      'Email',
      'Nama',
      'Waktu terakhir diubah',
      'Tanggal Panel',
      'Nama Panelis',
      'Jenis Kelamin',
      'Usia',
      'Departemen',
      ...s1AttrHeaders,
      ...s1AttrHeaders.map((h) => `${h}2`),
      ...s1AttrHeaders.map((h) => `${h}3`),
      'Pilihlah produk yang paling disukai secara overall acceptance (penerimaan keseluruhan)',
      'Alasan memilih sample tersebut',
    ];

    const aoaRows: (string | number)[][] = panelisRows.map((p, i) => {
      const [id, nama, jk, usia, dept, tgl, mulai, selesai] = p;
      const toScores = (cells: string[]) => [
        ...cells.slice(2, 13).map((v) => Number(v)),
        cells[13] || '',
      ];
      const prefStr = `${prefRows[i][2]};${prefRows[i][3]};${prefRows[i][4]};`;
      const alasan = prefRows[i][5] || '';
      return [
        Number(id),
        mulai,
        selesai,
        'anonymous',
        '',
        '',
        tgl,
        nama,
        jk,
        usia,
        dept,
        ...toScores(s1Rows[i]),
        ...toScores(s2Rows[i]),
        ...toScores(s3Rows[i]),
        prefStr,
        alasan,
      ];
    });

    // 1) Test direct sheet import with filename hint
    const sheet = { name: 'Sheet1', headers, rows: aoaRows };
    const dataset = buildDatasetFromSheet(sheet, 'auto', 'hedonik', {
      fileName: 'UJI DESKRIPTIF - BEEF TERIYAKI - 18 November 2026(1-25).xlsx',
    });

    assert.equal(dataset.isMsForms, true);
    assert.equal(dataset.detectedLayout, 'horizontal');
    assert.equal(dataset.detectedMode, 'deskriptif');
    assert.equal(dataset.panelDate, '2026-11-18');
    assert.equal(dataset.numSamples, 3);
    assert.equal(dataset.activeVariables.length, 11);
    assert.equal(dataset.dataRows.length, 25);

    // Auto-estimation should identify the 3 blind codes and map Blok 1..3 accurately
    assert.equal(dataset.sampleMappingEstimated, true);
    assert.deepEqual(
      [...(dataset.extractedPrefCodes || [])].sort(),
      ['Kode 182', 'Kode 754', 'Kode 875']
    );
    assert.deepEqual(dataset.sampleNames, ['Kode 754', 'Kode 875', 'Kode 182']);

    // Check first panelist scores, per-sample comments, preference & reason
    const firstVar = dataset.activeVariables[0];
    const firstCol = dataset.variableDefs[firstVar].hedonik;
    assert.equal(dataset.dataRows[0]['Nama Panelis'], 'Nia Hanjani');
    assert.equal(dataset.dataRows[0][firstCol], 1);
    assert.equal(dataset.dataRows[0][`${firstCol}2`], 2);
    assert.equal(dataset.dataRows[0][`${firstCol}3`], 4);
    assert.equal(dataset.dataRows[0]['KOMENTAR'], 'Rasa oke tekstur hancur');
    assert.equal(dataset.dataRows[0]['KOMENTAR2'], 'Hancur tekatur dagingnya');
    assert.equal(
      dataset.dataRows[0]['KOMENTAR3'],
      'Tekstur daging cukup oke tapi glazing nya kurang sesuai dengan teriyaki hokben'
    );
    assert.equal(dataset.dataRows[0]['PREFERENSI'], 'Kode 182;Kode 754;Kode 875;');
    assert.equal(dataset.dataRows[0]['ALASAN'], 'Tekstur lebih oke');

    // 2) Test stripping MS Forms left metadata (ID..Waktu terakhir diubah) still yields 3 samples x 11 variables
    const strippedSheet = {
      name: 'Stripped',
      headers: headers.slice(6),
      rows: aoaRows.map((r) => r.slice(6)),
    };
    const strippedDataset = buildDatasetFromSheet(strippedSheet, 'auto', 'hedonik');
    assert.equal(strippedDataset.detectedLayout, 'horizontal');
    assert.equal(strippedDataset.numSamples, 3);
    assert.equal(strippedDataset.activeVariables.length, 11);
    assert.equal(strippedDataset.panelDate, '2026-11-18');
    assert.deepEqual(strippedDataset.sampleNames, ['Kode 754', 'Kode 875', 'Kode 182']);

    // 3) Test explicit modeOverride
    const hedonikOverride = buildDatasetFromSheet(sheet, 'auto', 'deskriptif', {
      fileName: 'UJI DESKRIPTIF - BEEF TERIYAKI.xlsx',
      modeOverride: 'hedonik',
    });
    assert.equal(hedonikOverride.detectedMode, 'hedonik');

    // 4) Test reading a real binary Excel 97-2003 (.xls / BIFF8) buffer via parseSpreadsheetBuffer
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([headers, ...aoaRows]);
    XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
    const xlsBytes = XLSX.write(wb, { type: 'array', bookType: 'biff8' }) as ArrayBuffer;
    const parsedSheets = await parseSpreadsheetBuffer(
      xlsBytes,
      'UJI DESKRIPTIF - BEEF TERIYAKI - 18 November 2026.xls'
    );
    assert.equal(parsedSheets.length, 1);
    const xlsDataset = buildDatasetFromSheet(parsedSheets[0], 'auto', 'hedonik', {
      fileName: 'UJI DESKRIPTIF - BEEF TERIYAKI - 18 November 2026.xls',
    });
    assert.equal(xlsDataset.isMsForms, true);
    assert.equal(xlsDataset.numSamples, 3);
    assert.equal(xlsDataset.activeVariables.length, 11);
    assert.equal(xlsDataset.dataRows.length, 25);
    assert.equal(xlsDataset.panelDate, '2026-11-18');
    assert.deepEqual(xlsDataset.sampleNames, ['Kode 754', 'Kode 875', 'Kode 182']);
  });

  it('normalizes both DD/MM/YYYY and MM/DD/YYYY date strings cleanly', () => {
    assert.equal(normalizePanelDate('18/11/2026'), '2026-11-18');
    assert.equal(normalizePanelDate('11/18/2026'), '2026-11-18');
    assert.equal(normalizePanelDate('18/11/26'), '2026-11-18');
    assert.equal(normalizePanelDate('2026-11-18'), '2026-11-18');
    assert.equal(normalizePanelDate(46205), '2026-07-02');
  });

  it('imports Onigiri MS Forms Hedonik + Ranking + Persepsi Harga (88 cols) and matches Summary Panel 354 math across Excel & LHP Word', async () => {
    const { runFullAnalysis } = await import('../stats/statistics');
    const { buildHedonikPanelReport } = await import('../reports/hedonikPanelReport');
    const { buildSummaryWorkbook } = await import('../exporters/excelExport');
    const { buildLhpDocxBuffer } = await import('../exporters/docxExport');
    const JSZip = (await import('jszip')).default;

    const mdPath = path.resolve(
      process.cwd(),
      'public/assets/aistudio/Uji_Hedonik_Ranking_Onigiri_2_Des_2026_b96472c7.md'
    );
    const md = fs.readFileSync(mdPath, 'utf-8');

    const parseSectionTable = (heading: string): string[][] => {
      const idx = md.indexOf(heading);
      assert.ok(idx !== -1, `Missing section ${heading}`);
      const slice = md.slice(idx).split('\n');
      const rows: string[][] = [];
      for (const line of slice.slice(1)) {
        if (line.startsWith('## ') || line.startsWith('### ') || line.startsWith('#### ')) break;
        if (!line.startsWith('|')) continue;
        const cells = line.split('|').slice(1, -1).map((c) => c.trim());
        if (cells.every((c) => /^-+$/.test(c))) continue;
        rows.push(cells);
      }
      return rows;
    };

    const panelisRows = parseSectionTable('## 1. Data Panelis').slice(1);
    const qTable = parseSectionTable('## 2. Teks Pertanyaan').slice(1);
    const qTemplates = qTable.map((r) => r[1]); // 19 per-sample questions
    assert.equal(panelisRows.length, 25);
    assert.equal(qTemplates.length, 19);

    const codes = ['211', '515', '983', '612'];
    const sampleTables = codes.map((code) => ({
      code,
      scores: parseSectionTable(`#### Skor – Kode ${code}`).slice(1),
      attrComments: parseSectionTable(`#### Komentar per atribut – Kode ${code}`).slice(1),
      generalComments: parseSectionTable(`#### Komentar umum – Kode ${code}`).slice(1),
    }));
    const rankRows = parseSectionTable('## 4. Uji Ranking').slice(1);

    const headers: string[] = [
      'ID',
      'Start time',
      'Completion time',
      'Email',
      'Name',
      'Last modified time',
      'Tanggal Panel Test',
      'Nama Panelis',
      'Jenis Kelamin',
      'Usia',
      'Departemen',
    ];
    codes.forEach((code) => {
      qTemplates.forEach((tpl, qi) => {
        // Real 88-col workbook: Kode 515 block has 18 cols (no Harga); Kode 983 block has Harga with typo "MENU KODE 515"
        if (code === '515' && qi === 8) return;
        const targetCode = code === '983' && qi === 8 ? '515' : code;
        headers.push(tpl.replace(/\[kode\]/g, targetCode));
      });
    });
    headers.push(
      'Silakan cicipi setiap sampel yang disajikan, kemudian urutkan sampel dari yang paling disukai. Mohon berikan jawaban secara jujur dan sesuai dengan kesan Anda setelah mencicipi produk.',
      'Mohon jelaskan alasan Anda memilih produk tersebut.'
    );

    const aoaRows: (string | number)[][] = panelisRows.map((p, i) => {
      const [id, nama, jk, usia, dept, tgl, start, end] = p;
      const row: (string | number)[] = [Number(id), start, end, 'anonymous', '', '', tgl, nama, jk, usia, dept];
      sampleTables.forEach((st) => {
        const sc = st.scores[i];
        const ac = st.attrComments[i];
        const gc = st.generalComments[i];
        // 8 numeric hedonic scores + optional price perception string (absent on Kode 515) + 5 attr comments + 5 general comments
        for (let c = 2; c <= 9; c++) row.push(Number(sc[c]));
        if (st.code !== '515') row.push(sc[10]); // Harga e.g. "4. Murah"
        for (let c = 2; c <= 6; c++) row.push(ac[c] || '');
        for (let c = 2; c <= 6; c++) row.push(gc[c] || '');
      });
      const rr = rankRows[i];
      row.push(`${rr[2]};${rr[3]};${rr[4]};${rr[5]};`, rr[6] || '');
      return row;
    });

    assert.equal(headers.length, 88); // 11 meta + 19 + 18 + 19 + 19 + 2 ranking/alasan = A..CJ

    const dataset = buildDatasetFromSheet({ name: 'Sheet1', headers, rows: aoaRows }, 'auto', 'hedonik', {
      fileName: 'Uji Hedonik & Uji Ranking - Menu Onigiri Japanese - Indonesia (2 Desember 2026).xlsx',
    });

    assert.equal(dataset.isMsForms, true);
    assert.equal(dataset.detectedMode, 'hedonik');
    assert.equal(dataset.numSamples, 4);
    assert.deepEqual(dataset.sampleNames, ['Kode 211', 'Kode 515', 'Kode 983', 'Kode 612']);
    assert.deepEqual(dataset.activeVariables, [
      'penampilan',
      'aroma',
      'tekstur',
      'rasa',
      'aftertaste',
      'overall',
      'recommended',
      'purchase_intent',
    ]);
    assert.equal(dataset.panelDate, '2026-12-02');
    assert.equal(dataset.recommendedHedonikFormat, 'panel_komersial');
    assert.equal(dataset.hasPriceData, true);
    assert.equal(dataset.priceRangeLabel, 'Rp15.000 - Rp18.000');
    assert.equal(dataset.structuredCommentCount, 40);
    assert.ok(dataset.warnings.some((w) => w.includes('515') && w.includes('Kode 983')));
    assert.equal(dataset.dataRows[0]['PREFERENSI'], 'Kode 515;Kode 211;Kode 612;Kode 983;');

    // Run full statistical analysis in Panel Komersial format
    const results = runFullAnalysis({
      dataRows: dataset.dataRows,
      numSamples: dataset.numSamples,
      sampleNames: dataset.sampleNames,
      activeVariables: dataset.activeVariables,
      variableDefs: dataset.variableDefs,
      testMode: 'hedonik',
      targetConfig: { enabled: false, rawInput: '', treatments: [], baselines: [], numericTarget: 4, isValid: true },
      isGold: true,
      panelDate: dataset.panelDate,
      hedonikReportFormat: dataset.recommendedHedonikFormat,
      t2bAcceptanceThreshold: 75,
      priceRangeLabel: dataset.priceRangeLabel,
    });

    assert.equal(results.hedonikReportFormat, 'panel_komersial');
    assert.equal(results.t2bAcceptanceThreshold, 75);

    // Verify exact Joint T2B values matching Summary Panel 354
    const t2b211 = results.t2bTables[0];
    const t2b515 = results.t2bTables[1];
    const row211Pen = t2b211.rows.find((r) => r.sensoryKey === 'penampilan')!;
    const row211Ov = t2b211.rows.find((r) => r.sensoryKey === 'overall')!;
    const row515Ov = t2b515.rows.find((r) => r.sensoryKey === 'overall')!;
    assert.equal(Number(row211Pen.jointByTarget['overall'].pct.toFixed(1)), 76.0);
    assert.equal(Number(row211Pen.jointByTarget['purchase_intent'].pct.toFixed(1)), 72.0);
    assert.equal(Number(row211Ov.jointByTarget['overall'].pct.toFixed(1)), 84.0);
    assert.equal(Number(row515Ov.jointByTarget['overall'].pct.toFixed(1)), 88.0);
    assert.equal(row211Pen.dislikeCount, 0); // B2B skor 1-2 = 0% for Kode 211 Penampilan

    // Verify exact Somers' d Symmetric values matching Summary Panel 354
    const s211 = results.somersPerSample[0];
    const s983 = results.somersPerSample[2];
    assert.equal(Number(s211.cells['penampilan']['overall'].symmetric.value.toFixed(2)), 0.36);
    assert.ok(s211.cells['penampilan']['overall'].symmetric.p >= 0.05); // ns
    assert.equal(Number(s211.cells['rasa']['overall'].symmetric.value.toFixed(2)), 0.83);
    assert.ok(s211.cells['rasa']['overall'].symmetric.p < 0.05); // *
    assert.equal(Number(s983.cells['rasa']['overall'].symmetric.value.toFixed(2)), 1.0);
    assert.ok(s983.cells['rasa']['overall'].symmetric.p < 0.05); // *

    // Verify exact Borda Ranking matching Summary Panel 354 (515=77, 211=71, 612=54, 983=48)
    assert.deepEqual(
      results.preference.ranking.map((r) => ({ name: r.name, score: r.score })),
      [
        { name: 'Kode 515', score: 77 },
        { name: 'Kode 211', score: 71 },
        { name: 'Kode 612', score: 54 },
        { name: 'Kode 983', score: 48 },
      ]
    );

    // Verify exact Price Perception matching Summary Panel 354 (Kode 211, Kode 983 with typo resilience, Kode 612)
    assert.equal(results.pricePerception.hasData, true);
    assert.deepEqual(results.pricePerception.samples[0].counts, [0, 1, 11, 12, 1]);
    assert.equal(Math.round(results.pricePerception.samples[0].favorablePct), 96);
    assert.deepEqual(results.pricePerception.samples[2].counts, [0, 1, 11, 13, 0]);
    assert.equal(Math.round(results.pricePerception.samples[2].favorablePct), 96);
    assert.deepEqual(results.pricePerception.samples[3].counts, [0, 1, 12, 12, 0]);
    assert.equal(Math.round(results.pricePerception.samples[3].favorablePct), 96);

    // Verify Hedonik Panel Report narrative engine
    const panelReport = buildHedonikPanelReport(results, dataset.dataRows);
    assert.equal(panelReport.t2bTables.length, 4);
    assert.equal(panelReport.somersTables.length, 4);
    assert.equal(panelReport.keteranganBySample.length, 4);
    assert.equal(panelReport.kesimpulanT2B.length, 6); // 5 sensory + Overall
    assert.equal(panelReport.priceConclusions.length, 4);
    assert.ok(panelReport.executiveSummary.point1Overall.includes('≥75%'));

    // Verify Summary Excel workbook has all 5 tabs + Panel Komersial Tab 1 + live formulas in Tab 5
    const wb = buildSummaryWorkbook(results, dataset.dataRows, 'Onigiri Japanese - Indonesia', dataset.panelDate);
    assert.deepEqual(
      wb.worksheets.map((ws) => ws.name),
      ['SUMMARY REPORT', 'Spider Web', 'ANOVA & Duncan', 'Uji Ranking & Komentar', 'Data Panelis']
    );
    const ws1Texts: string[] = [];
    wb.getWorksheet('SUMMARY REPORT')!.eachRow((row) => {
      row.eachCell((cell) => {
        if (cell.value !== null && cell.value !== undefined) ws1Texts.push(String(cell.value));
      });
    });
    const ws1Joined = ws1Texts.join('\n');
    assert.ok(ws1Joined.includes('Tabel 1. Tabel Silang T2B'));
    assert.ok(ws1Joined.includes("Tabel 2. Correlation with Somers' d"));
    assert.ok(ws1Joined.includes('EXECUTIVE SUMMARY'));
    assert.ok(ws1Joined.includes('B. UJI RANKING'));
    assert.ok(ws1Joined.includes('Tabel 2. Persepsi Harga Jual Menu (Rp15.000 - Rp18.000)'));

    // Verify optional Price Perception is hidden when HARGA columns are absent
    const rowsNoPrice = dataset.dataRows.map((r) => {
      const copy = { ...r };
      delete copy['HARGA'];
      delete copy['HARGA2'];
      delete copy['HARGA3'];
      delete copy['HARGA4'];
      return copy;
    });
    const resNoPrice = runFullAnalysis({
      dataRows: rowsNoPrice,
      numSamples: dataset.numSamples,
      sampleNames: dataset.sampleNames,
      activeVariables: dataset.activeVariables,
      variableDefs: dataset.variableDefs,
      testMode: 'hedonik',
      targetConfig: { enabled: false, rawInput: '', treatments: [], baselines: [], numericTarget: 4, isValid: true },
      isGold: true,
      panelDate: dataset.panelDate,
      hedonikReportFormat: 'panel_komersial',
      t2bAcceptanceThreshold: 75,
    });
    assert.equal(resNoPrice.pricePerception.hasData, false);
    const wbNoPrice = buildSummaryWorkbook(resNoPrice, rowsNoPrice, 'Onigiri Tanpa Harga', dataset.panelDate);
    const ws1NoPriceTexts: string[] = [];
    wbNoPrice.getWorksheet('SUMMARY REPORT')!.eachRow((row) => {
      row.eachCell((cell) => {
        if (cell.value !== null && cell.value !== undefined) ws1NoPriceTexts.push(String(cell.value));
      });
    });
    assert.ok(!ws1NoPriceTexts.join('\n').includes('Persepsi Harga Jual Menu'));

    // Verify comprehensive LHP Word (.docx) export for Panel Komersial
    const docxBytes = await buildLhpDocxBuffer({
      results,
      dataRows: dataset.dataRows,
      projectName: 'Onigiri Japanese - Indonesia',
      panelDate: dataset.panelDate,
      logoBytes: null,
      spiderChartBytes: null,
    });
    assert.equal(docxBytes[0], 0x50);
    assert.equal(docxBytes[1], 0x4b);
    const zip = await JSZip.loadAsync(docxBytes);
    const docXml = await zip.file('word/document.xml')!.async('string');
    assert.ok(docXml.includes('Tabel Silang Joint T2B'));
    assert.ok(docXml.includes("Korelasi Somers' d") || docXml.includes('Korelasi Somers&apos; d'));
    assert.ok(docXml.includes('Ringkasan Uji Beda Statistik'));
    assert.ok(docXml.includes('Hasil Uji Ranking Produk'));
    assert.ok(docXml.includes('Persepsi Harga Jual Menu'));
    assert.ok(docXml.includes('EXECUTIVE SUMMARY'));
    assert.ok(docXml.includes('Ringkasan Status Penerimaan per Sampel'));
  });

  it('groups vertical rows without panelist column cleanly, backfills metadata on later rows, and rejects oversized buffers', async () => {
    const { MAX_SPREADSHEET_BYTES } = await import('./excelImport');

    // 1. Vertical layout without Nama Panelis column: 2 panelists x 2 samples = 4 rows -> 2 panelists
    const noPanelisVertical = [
      'Kode Sampel,Aroma,Rasa,PREFERENSI,ALASAN',
      'Formula A,4,5,,',
      'Formula B,3,3,"Formula A;Formula B","Aroma lebih sedap"',
      'Formula A,5,4,"Formula A;Formula B","Lebih gurih"',
      'Formula B,2,2,,',
    ].join('\n');

    const vDataset = buildDatasetFromSheet(parseCsvText(noPanelisVertical), 'vertical', 'hedonik');
    assert.equal(vDataset.detectedLayout, 'vertical');
    assert.equal(vDataset.numSamples, 2);
    assert.equal(vDataset.dataRows.length, 2);
    assert.equal(vDataset.dataRows[0]['Nama Panelis'], 'P01');
    assert.equal(vDataset.dataRows[0]['HEDONIK AROMA'], 4);
    assert.equal(vDataset.dataRows[0]['HEDONIK AROMA2'], 3);
    assert.equal(vDataset.dataRows[0]['PREFERENSI'], 'Formula A;Formula B');
    assert.equal(vDataset.dataRows[0]['ALASAN'], 'Aroma lebih sedap');
    assert.equal(vDataset.dataRows[1]['Nama Panelis'], 'P02');
    assert.equal(vDataset.dataRows[1]['HEDONIK RASA'], 4);
    assert.equal(vDataset.dataRows[1]['HEDONIK RASA2'], 2);

    // 2. Oversized buffer (> 15 MB) is rejected cleanly
    const oversized = new ArrayBuffer(MAX_SPREADSHEET_BYTES + 1);
    await assert.rejects(
      () => parseSpreadsheetBuffer(oversized, 'huge.xlsx'),
      /melebihi batas maksimal 15 MB/i
    );
  });

  it('disambiguates "Penampilan secara keseluruhan" vs "KESELURUHAN" and groups repeated suffixes (penampilan, penampilan2, penampilan3) into 3 samples without duplication', () => {
    const csv = [
      'Nama Panelis,Penampilan secara keseluruhan,Aroma secara keseluruhan,Tekstur secara keseluruhan,Rasa secara keseluruhan,KESELURUHAN,Penampilan secara keseluruhan2,Aroma secara keseluruhan2,Tekstur secara keseluruhan2,Rasa secara keseluruhan2,KESELURUHAN2,Penampilan secara keseluruhan3,Aroma secara keseluruhan3,Tekstur secara keseluruhan3,Rasa secara keseluruhan3,KESELURUHAN3',
      'Malla,4,4,4,5,5,3,4,3,4,4,5,4,4,4,4',
      'Yeni,5,4,4,4,4,4,3,3,3,3,4,4,5,5,5',
      'Anton,4,3,4,4,4,4,4,4,4,4,3,3,4,3,3',
    ].join('\n');

    const ds = buildDatasetFromSheet(parseCsvText(csv), 'auto', 'hedonik');
    assert.equal(ds.detectedLayout, 'horizontal');
    assert.equal(ds.numSamples, 3);
    assert.deepEqual(ds.activeVariables, ['penampilan', 'aroma', 'tekstur', 'rasa', 'overall']);
    assert.equal(ds.variableDefs['penampilan'].label, 'Penampilan');
    assert.equal(ds.variableDefs['overall'].label, 'Overall Liking');
    assert.equal(ds.dataRows.length, 3);
    assert.equal(ds.dataRows[0]['HEDONIK PENAMPILAN'], 4);
    assert.equal(ds.dataRows[0]['HEDONIK PENAMPILAN2'], 3);
    assert.equal(ds.dataRows[0]['HEDONIK PENAMPILAN3'], 5);
    assert.equal(ds.dataRows[0]['OVERALL LIKING'], 5);
    assert.equal(ds.dataRows[0]['OVERALL LIKING2'], 4);
    assert.equal(ds.dataRows[0]['OVERALL LIKING3'], 4);

    // Also test explicit 1/2/3 suffix (penampilan1, penampilan2, penampilan3)
    const csv123 = [
      'Panelis,Penampilan1,KESELURUHAN1,Penampilan2,KESELURUHAN2,Penampilan3,KESELURUHAN3',
      'Andi,4,5,3,3,5,4',
      'Budi,5,4,4,4,3,3',
    ].join('\n');
    const ds123 = buildDatasetFromSheet(parseCsvText(csv123), 'horizontal', 'hedonik');
    assert.equal(ds123.numSamples, 3);
    assert.deepEqual(ds123.activeVariables, ['penampilan', 'overall']);
    assert.equal(ds123.dataRows[0]['HEDONIK PENAMPILAN'], 4);
    assert.equal(ds123.dataRows[0]['HEDONIK PENAMPILAN2'], 3);
    assert.equal(ds123.dataRows[0]['HEDONIK PENAMPILAN3'], 5);
  });

  it('pairs interleaved [Score] -> [Review/Ulasan] columns, merges Peringkat 1..4, strips 5 Excel summary/footer rows (25 stays 25), and guards against Vertical mode corruption', () => {
    const codes = ['211', '515', '983', '612'];
    const headers: string[] = ['ID', 'Nama Panelis', 'Jenis Kelamin', 'Usia', 'Departemen'];

    // Interleaved layout matching user screenshot: [Score Penampilan] | [Tolong tuliskan... PENAMPILAN] | [Score Aroma] | ...
    codes.forEach((code) => {
      headers.push(
        `Seberapa suka atau tidak suka Anda terhadap PENAMPILAN KODE ${code} secara keseluruhan?`,
        `Tolong tuliskan hal-hal apa saja yang Anda Suka dan/atau Tidak Suka dari PENAMPILAN KODE ${code} secara keseluruhan?`,
        `Seberapa suka atau tidak suka Anda terhadap AROMA KODE ${code} secara keseluruhan?`,
        `Tolong tuliskan hal-hal apa saja yang Anda Suka dan/atau Tidak Suka dari AROMA KODE ${code} secara keseluruhan?`,
        `Seberapa suka atau tidak suka Anda terhadap TEKSTUR KODE ${code} secara keseluruhan?`,
        `Tolong tuliskan hal-hal apa saja yang Anda Suka dan/atau Tidak Suka dari TEKSTUR KODE ${code} secara keseluruhan?`,
        `Seberapa suka atau tidak suka Anda terhadap RASA KODE ${code} secara keseluruhan?`,
        `Tolong tuliskan hal-hal apa saja yang Anda Suka dan/atau Tidak Suka dari RASA KODE ${code} secara keseluruhan?`,
        `Seberapa suka atau tidak suka Anda terhadap AFTERTASTE KODE ${code} secara keseluruhan?`,
        `Tolong tuliskan hal-hal apa saja yang Anda Suka dan/atau Tidak Suka dari AFTERTASTE KODE ${code} secara keseluruhan?`,
        `Seberapa suka atau tidak suka Anda terhadap KESELURUHAN KODE ${code}?`,
        `Apakah KODE ${code} direkomendasikan sebagai produk baru di HokBen?`,
        `Jika KODE ${code} dijual di HokBen, seberapa Anda berkeinginan untuk membelinya?`,
        `Menurut Anda harga jual sebesar Rp15.000 - Rp18.000 sesuai untuk MENU KODE ${code}?`
      );
    });
    // Separate ranking columns Peringkat 1..4 (matching Onigiri .md Section 4) + Alasan
    headers.push('Peringkat 1', 'Peringkat 2', 'Peringkat 3', 'Peringkat 4', 'Mohon jelaskan alasan Anda memilih produk tersebut.');

    const rows: (string | number)[][] = [];
    for (let i = 1; i <= 25; i++) {
      const r: (string | number)[] = [i, `Panelis ${i}`, i % 2 === 0 ? 'Perempuan' : 'Laki-Laki', '21 - 30 tahun', 'QA'];
      codes.forEach((code, si) => {
        const base = si === 1 ? 5 : 4;
        r.push(
          base, `Penampilan menarik kode ${code} #${i}`,
          4, `Aroma gurih kode ${code} #${i}`,
          4, `Tekstur lembut kode ${code} #${i}`,
          base, `Rasa enak kode ${code} #${i}`,
          4, `Aftertaste bersih kode ${code} #${i}`,
          base, base, 4, '4. Murah'
        );
      });
      r.push('Kode 515', 'Kode 211', 'Kode 612', 'Kode 983', `Alasan panelis ${i}`);
      rows.push(r);
    }

    // Append 5 typical Excel footer/summary rows that used to inflate 25 panelists -> 30!
    const makeFooterRow = (label: string, scoreVal: number | string) => {
      const r: (string | number)[] = ['', label, '', '', ''];
      codes.forEach(() => {
        r.push(scoreVal, '', scoreVal, '', scoreVal, '', scoreVal, '', scoreVal, '', scoreVal, scoreVal, scoreVal, '');
      });
      r.push('', '', '', '', '');
      return r;
    };
    rows.push(makeFooterRow('Rata-rata', 4.16));
    rows.push(makeFooterRow('SD', 0.48));
    rows.push(makeFooterRow('T2B (%)', 88));
    rows.push(makeFooterRow('', 3.92)); // unlabeled Excel =AVERAGE() row
    rows.push(['26', '', '', '', '', ...new Array(headers.length - 5).fill('')]); // blank ID-only row

    const sheet = { name: 'Sheet1', headers, rows };

    // 1. Auto mode
    const autoDs = buildDatasetFromSheet(sheet, 'auto', 'hedonik');
    assert.equal(autoDs.detectedLayout, 'horizontal');
    assert.equal(autoDs.numSamples, 4);
    assert.deepEqual(autoDs.sampleNames, ['Kode 211', 'Kode 515', 'Kode 983', 'Kode 612']);
    assert.deepEqual(autoDs.activeVariables, [
      'penampilan', 'aroma', 'tekstur', 'rasa', 'aftertaste', 'overall', 'recommended', 'purchase_intent',
    ]);
    assert.equal(autoDs.dataRows.length, 25); // Strictly 25 panelists — all 5 footer rows stripped!
    assert.equal(autoDs.recommendedHedonikFormat, 'panel_komersial');
    assert.deepEqual(autoDs.pairedCommentAttributes, ['penampilan', 'aroma', 'tekstur', 'rasa', 'aftertaste']);
    assert.equal(autoDs.reconstructedRankingCols, 4);
    assert.equal(autoDs.dataRows[0]['PREFERENSI'], 'Kode 515;Kode 211;Kode 612;Kode 983');
    assert.equal(autoDs.dataRows[0]['ALASAN'], 'Alasan panelis 1');
    assert.equal(autoDs.dataRows[0]['__CMT_penampilan'], 'Penampilan menarik kode 211 #1');
    assert.equal(autoDs.dataRows[0]['__CMT_rasa2'], 'Rasa enak kode 515 #1');
    assert.equal(autoDs.dataRows[0]['__CMT_aroma4'], 'Aroma gurih kode 612 #1');

    // 2. Forcing Vertical on this wide horizontal sheet MUST NOT hijack Peringkat 1 or duplicate variables!
    const guardedDs = buildDatasetFromSheet(sheet, 'vertical', 'hedonik');
    assert.equal(guardedDs.detectedLayout, 'horizontal');
    assert.equal(guardedDs.numSamples, 4);
    assert.equal(guardedDs.activeVariables.length, 8);
    assert.equal(guardedDs.dataRows.length, 25);
    assert.ok(guardedDs.warnings.some((w) => /Horizontal/i.test(w)));

    // 3. Non-MS-Forms edited Excel with short interleaved headers (Penampilan | Ulasan | Aroma | Ulasan2 ...)
    const shortInterleavedCsv = [
      'Nama Panelis,Penampilan,Ulasan,Aroma,Ulasan2,Rasa,Ulasan3,KESELURUHAN,Penampilan2,Ulasan4,Aroma2,Ulasan5,Rasa2,Ulasan6,KESELURUHAN2',
      'Malla,4,"Warna cerah",4,"Aroma gurih",5,"Rasa pas",5,3,"Agak pucat",4,"Cukup harum",3,"Kurang asin",3',
      'Yeni,5,"Rapi sekali",4,"Wangi rempah",4,"Seimbang",4,4,"Biasa saja",3,"Tipis aromanya",4,"Oke",4',
    ].join('\n');
    const shortDs = buildDatasetFromSheet(parseCsvText(shortInterleavedCsv), 'auto', 'hedonik');
    assert.equal(shortDs.isMsForms, false);
    assert.equal(shortDs.numSamples, 2);
    assert.deepEqual(shortDs.activeVariables, ['penampilan', 'aroma', 'rasa', 'overall']);
    assert.equal(shortDs.recommendedHedonikFormat, 'panel_komersial');
    assert.deepEqual(shortDs.pairedCommentAttributes, ['penampilan', 'aroma', 'rasa']);
    assert.equal(shortDs.dataRows[0]['__CMT_penampilan'], 'Warna cerah');
    assert.equal(shortDs.dataRows[0]['__CMT_aroma'], 'Aroma gurih');
    assert.equal(shortDs.dataRows[0]['__CMT_rasa'], 'Rasa pas');
    assert.equal(shortDs.dataRows[0]['__CMT_penampilan2'], 'Agak pucat');
    assert.equal(shortDs.dataRows[0]['__CMT_rasa2'], 'Kurang asin');
  });

  it('merges mixed-case panelist names cleanly and strips footer rows in true Vertical format', () => {
    const verticalCsv = [
      'Nama Panelis,Kode Sampel,Penampilan secara keseluruhan,Rasa secara keseluruhan,KESELURUHAN',
      'Malla,Kode 211,4,5,5',
      'malla ,Kode 515,3,4,4',
      'Yeni,Kode 211,5,4,4',
      'YENI,Kode 515,4,3,3',
      'Rata-rata,,4.0,4.0,4.0',
      'SD,,0.7,0.7,0.7',
    ].join('\n');

    const vDs = buildDatasetFromSheet(parseCsvText(verticalCsv), 'auto', 'hedonik');
    assert.equal(vDs.detectedLayout, 'vertical');
    assert.equal(vDs.numSamples, 2);
    assert.deepEqual(vDs.sampleNames, ['Kode 211', 'Kode 515']);
    assert.deepEqual(vDs.activeVariables, ['penampilan', 'rasa', 'overall']);
    assert.equal(vDs.dataRows.length, 2);
    assert.equal(vDs.dataRows[0]['Nama Panelis'], 'Malla');
    assert.equal(vDs.dataRows[0]['HEDONIK PENAMPILAN'], 4);
    assert.equal(vDs.dataRows[0]['HEDONIK PENAMPILAN2'], 3);
    assert.equal(vDs.dataRows[0]['OVERALL LIKING'], 5);
    assert.equal(vDs.dataRows[0]['OVERALL LIKING2'], 4);
  });
});





