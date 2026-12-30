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
});


