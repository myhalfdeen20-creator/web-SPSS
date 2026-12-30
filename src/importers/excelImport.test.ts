import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildDatasetFromSheet, parseCsvText } from './excelImport';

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
});

