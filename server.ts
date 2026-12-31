import express from 'express';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
const PORT = process.env.NODE_ENV === 'production' ? (process.env.PORT || 3000) : 3001;

app.set('trust proxy', 1);
app.disable('x-powered-by');

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

app.use(express.json({ limit: '64kb' }));
app.use(
  (
    err: { status?: number; type?: string } | undefined,
    _req: express.Request,
    res: express.Response,
    next: express.NextFunction
  ) => {
    if (!err) return next();
    if (err.type === 'entity.too.large' || err.status === 413) {
      return res.status(413).json({ error: 'Ukuran permintaan melebihi batas maksimal (64 KB).' });
    }
    if (err.type === 'entity.parse.failed' || err.status === 400) {
      return res.status(400).json({ error: 'Format JSON permintaan tidak valid.' });
    }
    return next(err);
  }
);
app.use(express.static(path.join(process.cwd(), 'dist')));

interface RateLimitEntry {
  count: number;
  resetTime: number;
}

interface ChatAction {
  label: string;
  action:
    | 'run_standard'
    | 'run_pro'
    | 'export_excel'
    | 'export_summary_pdf'
    | 'open_variables'
    | 'open_target'
    | 'open_import'
    | 'toggle_mode'
    | 'add_row'
    | 'load_sample_1'
    | 'load_sample_2'
    | 'load_sample_4'
    | 'load_sample_5'
    | 'explain_last'
    | 'quick_reply';
  payload?: string;
  variant?: 'primary' | 'amber' | 'emerald' | 'rose' | 'neutral';
}

const RATE_LIMIT_WINDOW_MS = 60_000;
const MAX_RATE_LIMIT_KEYS = 5_000;
const MAX_CHAT_MESSAGE_LEN = 2_000;
const userRateLimits = new Map<string, RateLimitEntry>();

function pruneExpiredRateLimits(now: number): void {
  for (const [key, entry] of userRateLimits.entries()) {
    if (now > entry.resetTime) {
      userRateLimits.delete(key);
    }
  }
  while (userRateLimits.size >= MAX_RATE_LIMIT_KEYS) {
    const oldestKey = userRateLimits.keys().next().value;
    if (oldestKey === undefined) break;
    userRateLimits.delete(oldestKey);
  }
}

setInterval(() => pruneExpiredRateLimits(Date.now()), 5 * 60_000).unref();

app.post('/api/chat', async (req, res) => {
  try {
    const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
    const { messages, message } = body as { messages?: unknown; message?: unknown };
    const uid = String(req.ip || req.socket?.remoteAddress || 'anon');
    const now = Date.now();

    if (userRateLimits.size >= 500) {
      pruneExpiredRateLimits(now);
    }

    let limit = userRateLimits.get(uid);
    if (!limit || now > limit.resetTime) {
      limit = { count: 0, resetTime: now + RATE_LIMIT_WINDOW_MS };
      userRateLimits.set(uid, limit);
    }
    if (limit.count >= 60) {
      return res.status(429).json({
        error: 'Terlalu banyak permintaan dalam 1 menit. Silakan tunggu sebentar.',
      });
    }
    limit.count++;

    let rawMessage = '';
    if (typeof message === 'string' && message.trim()) {
      rawMessage = message;
    } else if (Array.isArray(messages) && messages.length > 0) {
      for (let i = messages.length - 1; i >= 0; i--) {
        const entry = messages[i];
        if (entry && typeof entry === 'object' && typeof (entry as { content?: unknown }).content === 'string') {
          rawMessage = (entry as { content: string }).content;
          break;
        }
      }
    }
    const lastMessage = rawMessage.slice(0, MAX_CHAT_MESSAGE_LEN).toLowerCase();

    let text = '';
    let actions: ChatAction[] = [];

    if (
      lastMessage.includes('analisis lengkap') ||
      lastMessage.includes('pilih uji') ||
      lastMessage.includes('jalankan analisis') ||
      lastMessage.includes('proses analisis') ||
      lastMessage.includes('cara analisis') ||
      (lastMessage.includes('lengkap') && lastMessage.includes('profesional'))
    ) {
      text =
        'Panduan Memilih & Menjalankan **Analisis**:\n' +
        '1. **Metode Statistik (Sidebar)**: Pilih **One-Way ANOVA + Duncan (IBM SPSS)** sebagai default standar R&D, atau **Auto-Fallback** bila ingin sistem otomatis beralih ke **Friedman / Two-Way RCBD** saat asumsi normalitas (**Shapiro-Wilk**) / homogenitas (**Levene**) tidak terpenuhi.\n' +
        '2. **Standar vs Profesional**: Mode **Profesional** melengkapi analisis dengan uji asumsi, **Wilcoxon (k=2)**, **Cronbach Alpha**, dan korelasi **Spearman**.\n' +
        '3. **Mode 1 Sampel**: Otomatis aktif saat memilih **1 Sampel**. Jika Target QC aktif akan dijalankan **One-Sample t-test**; jika Target dinonaktifkan tampil sebagai **Profil Deskriptif 1 Sampel**.';
      actions = [
        { label: 'Jalankan Lengkap', action: 'run_standard', variant: 'primary' },
        { label: 'Jalankan Profesional', action: 'run_pro', variant: 'amber' },
      ];
    } else if (
      lastMessage.includes('import') ||
      lastMessage.includes('unggah') ||
      lastMessage.includes('xlsx') ||
      lastMessage.includes('file excel')
    ) {
      text =
        'Panduan **Smart Import Excel / CSV**:\n' +
        '1. Klik tombol **Import Excel** di toolbar Data Editor.\n' +
        '2. Pilih file `.xlsx` atau `.csv` (mendukung ekspor **MS Forms**, format **Horizontal** WebSPSS, maupun format **Vertikal** 1 baris = 1 panelis × 1 sampel).\n' +
        '3. Aplikasi otomatis mendeteksi sampel, atribut sensoris, tanggal pengujian, kolom `KOMENTAR` per sampel, demografi, `PREFERENSI`, dan `ALASAN`.';
      actions = [{ label: 'Buka Import Excel/CSV', action: 'open_import', variant: 'emerald' }];
    } else if (
      lastMessage.includes('ekspor') ||
      lastMessage.includes('export') ||
      lastMessage.includes('excel') ||
      lastMessage.includes('pdf') ||
      lastMessage.includes('docx') ||
      lastMessage.includes('word') ||
      lastMessage.includes('lhp') ||
      lastMessage.includes('csv') ||
      lastMessage.includes('download')
    ) {
      text =
        'Panduan **Ekspor & Laporan**:\n' +
        '- **LHP (.docx)**: Laporan Hasil Pengujian Word resmi siap cetak (header kop PT Eka Bogainti, metadata dinamis, tabel ANOVA & Duncan, Spider Plot resolusi tinggi, Uji Ranking, Tabel 12 komentar kualitatif, kesimpulan & tanda tangan; otomatis menyesuaikan 1-sampel maupun mode tanpa target).\n' +
        '- **Summary Excel (.xlsx)**: Workbook eksekutif multi-tab (Summary, Raw Data, Statistik, Duncan, Spider Web, Komentar).\n' +
        '- **Excel Lengkap (.xlsx)**: Workbook teknis lengkap (11 sheet multi-sampel / 4 sheet 1-sampel) beserta grafik Spider Plot.\n' +
        '- **PDF Lengkap & Summary PDF**: Cetak bersih langsung lewat iframe tanpa pop-up.\n' +
        '- **CSV / Save Project (.json)**: Menyimpan data mentah atau seluruh proyek.';
      actions = [
        { label: 'Ekspor Excel', action: 'export_excel', variant: 'emerald' },
        { label: 'Summary PDF', action: 'export_summary_pdf', variant: 'rose' },
      ];
    } else if (lastMessage.includes('toolbar') || lastMessage.includes('navigasi')) {
      text =
        'Navigasi **Panel Kontrol** WebSPSS:\n' +
        '- **Nama Proyek & Tanggal Pengujian**: Menentukan judul laporan, tanggal di Summary Excel, dan Halaman 1 LHP (`.docx`).\n' +
        '- **Preset (1–5 Sampel)**: Memuat template contoh data (otomatis menyesuaikan Target dan dapat di-Undo).\n' +
        '- **Variabel**: Tambah, ubah, urutkan, atau hapus atribut sensoris.\n' +
        '- **Target**: Atur formula benchmark (`B >= A` / `B, C >= A`), nilai target QC (`1–5`), atau **nonaktifkan target** untuk uji komparatif murni.\n' +
        '- **Standar / Profesional**: Eksekusi analisis statistik selaras IBM SPSS.';
      actions = [
        { label: 'Kelola Variabel', action: 'open_variables', variant: 'neutral' },
        { label: 'Import Excel', action: 'open_import', variant: 'emerald' },
      ];
    } else if (lastMessage.includes('variabel') || lastMessage.includes('atribut')) {
      text =
        'Cara mengatur **Variabel / Atribut**:\n' +
        '1. Klik tombol **Variabel** pada panel Parameter.\n' +
        '2. Tambah atribut baru, ubah label tampilan atau nama kolom, urutkan naik/turun, atau hapus.\n' +
        '3. Klik **Terapkan** — data yang sudah terisi serta kolom komentar per sampel tetap terjaga.';
      actions = [{ label: 'Buka Kelola Variabel', action: 'open_variables', variant: 'primary' }];
    } else if (lastMessage.includes('target') || lastMessage.includes('qc') || lastMessage.includes('gold standard')) {
      text =
        'Cara menggunakan **Target Benchmark & Mode Tanpa Target**:\n' +
        '1. Untuk **2–5 Sampel**, masukkan formula perbandingan seperti `B >= A` atau `B, C >= A` (atau gunakan kode sampel seperti `875, 754 >= 182`).\n' +
        '2. Untuk **1 Sampel**, masukkan angka target skala 1–5 (misal `4.0`) untuk menjalankan **One-Sample t-test**.\n' +
        '3. **Target Opsional**: Anda bisa **menonaktifkan** toggle Target jika pengujian bersifat komparatif murni atau profil deskriptif tanpa standar — seluruh tabel, Summary, Excel, PDF, dan LHP (`.docx`) akan otomatis menyesuaikan.';
      actions = [
        { label: 'Buka Pengaturan Target', action: 'open_target', variant: 'primary' },
        { label: 'Coba Preset 1 Sampel (QC)', action: 'load_sample_1', variant: 'neutral' },
      ];
    } else if (lastMessage.includes('mode') || lastMessage.includes('hedonik') || lastMessage.includes('deskriptif')) {
      text =
        'Cara mengubah **Mode Uji**:\n' +
        '1. Pilih **Hedonik** atau **Deskriptif** di sidebar (skor panelis tetap aman).\n' +
        '2. **Mode Hedonik**: Skala 1–5 (Sangat Tidak Suka → Sangat Suka), mencakup **Joint T2B** (Atribut ≥ 4 & Target ≥ 4) dan korelasi **Somers d**.\n' +
        '3. **Mode Deskriptif**: Skala 1–5 (Sangat Lemah → Sangat Kuat) untuk pemetaan intensitas atribut.';
      actions = [{ label: 'Ubah Mode Uji', action: 'toggle_mode', variant: 'primary' }];
    } else if (
      lastMessage.includes('upload') ||
      lastMessage.includes('paste') ||
      lastMessage.includes('data') ||
      lastMessage.includes('load') ||
      lastMessage.includes('save') ||
      lastMessage.includes('baris')
    ) {
      text =
        'Panduan **Input & Kelola Data**:\n' +
        '1. **Import Excel / CSV**: Klik **Import Excel** untuk memuat `.xlsx`/`.csv` dan mengisi variabel otomatis.\n' +
        '2. **Copy-Paste Excel**: Seleksi sel di Excel lalu tekan `Ctrl+V` di tabel Data Editor (kolom teks seperti `PREFERENSI` dan `ALASAN` aman dari pemotongan angka).\n' +
        '3. **Save / Load Project**: Simpan seluruh konfigurasi dan data ke berkas `.json`.';
      actions = [
        { label: 'Import Excel', action: 'open_import', variant: 'emerald' },
        { label: 'Tambah Baris', action: 'add_row', variant: 'neutral' },
      ];
    } else if (
      lastMessage.includes('metode') ||
      lastMessage.includes('metodologi') ||
      lastMessage.includes('statistik') ||
      lastMessage.includes('anova') ||
      lastMessage.includes('friedman') ||
      lastMessage.includes('duncan') ||
      lastMessage.includes('somers') ||
      lastMessage.includes('t2b') ||
      lastMessage.includes('normalitas') ||
      lastMessage.includes('levene') ||
      lastMessage.includes('wilcoxon')
    ) {
      text =
        'Metode statistik selaras **IBM SPSS** di WebSPSS:\n' +
        '- **Shapiro-Wilk (Royston AS R94)** & **Levene (Mean-based, exact p)**: Uji asumsi parametrik di Mode Profesional.\n' +
        '- **One-Way / Two-Way ANOVA RCBD**: Uji parametrik dengan exact F p-value dan Effect Size (η², ω²).\n' +
        '- **Friedman Test (Global Fallback)**: Koreksi ties + exact Chi-Square p-value saat asumsi tidak terpenuhi.\n' +
        '- **Duncan Post Hoc (SPSS Protection Rule)**: Tabel kritis lengkap mulai `df = 1` + subset `Sig.`.\n' +
        '- **Wilcoxon Signed-Rank & Paired t-test (k=2)**: Uji berpasangan untuk 2 sampel.\n' +
        '- **One-Sample t-test (QC 1 Sampel)**: Menguji perbedaan mean aktual terhadap nilai target.\n' +
        '- **Somers d (Directional & Symmetric)** & **Joint T2B** (Atribut ≥ 4 & Target ≥ 4).';
    } else if (
      lastMessage.includes('template') ||
      lastMessage.includes('contoh') ||
      lastMessage.includes('format') ||
      lastMessage.includes('preset') ||
      lastMessage.includes('sampel')
    ) {
      text = 'Pilih contoh preset data di bawah ini untuk langsung mencoba analisis:';
      actions = [
        { label: '1 Sampel (QC)', action: 'load_sample_1', variant: 'neutral' },
        { label: '2 Sampel', action: 'load_sample_2', variant: 'neutral' },
        { label: '4 Sampel', action: 'load_sample_4', variant: 'primary' },
        { label: '5 Sampel', action: 'load_sample_5', variant: 'neutral' },
      ];
    } else if (
      lastMessage.includes('cara') ||
      lastMessage.includes('penggunaan') ||
      lastMessage.includes('pakai') ||
      lastMessage.includes('langkah') ||
      lastMessage.includes('tutorial') ||
      lastMessage.includes('alur') ||
      lastMessage.includes('mulai')
    ) {
      text =
        'Alur Penggunaan WebSPSS (4 Langkah):\n' +
        '1. **Siapkan Data**: Import file `.xlsx`/`.csv`, pilih preset **1–5 Sampel**, atau paste dari Excel (`Ctrl+V`). Skor di luar skala 1–5 otomatis ditandai merah.\n' +
        '2. **Atur Parameter**: Isi **Nama Proyek** & **Tanggal Pengujian**, sesuaikan nama sampel, **Variabel**, **Metode Statistik**, serta **Target** (bisa dinonaktifkan jika tidak ada standar).\n' +
        '3. **Jalankan Analisis**: Klik **Analisis Profesional** atau **Analisis Standar**.\n' +
        '4. **Tinjau & Ekspor**: Buka **Executive Summary**, lalu ekspor ke **LHP (.docx)**, **Summary Excel**, **Excel Lengkap**, atau **PDF**.';
      actions = [
        { label: 'Jalankan Profesional', action: 'run_pro', variant: 'amber' },
        { label: 'Baca Hasil Terakhir', action: 'explain_last', variant: 'primary' },
      ];
    } else if (
      lastMessage.includes('terima kasih') ||
      lastMessage.includes('makasih') ||
      lastMessage.includes('thanks')
    ) {
      text = 'Sama-sama! Semoga analisis data sensori Anda berjalan lancar dan akurat.';
    } else {
      text =
        'Silakan pilih topik panduan sistematis di bawah ini atau ketik kata kunci seperti **alur**, **import excel**, **pilih uji**, **variabel**, **target**, **metode**, atau **ekspor**:';
      actions = [
        { label: 'Alur Kerja', action: 'quick_reply', payload: 'Jelaskan cara penggunaan aplikasi ini secara singkat.' },
        { label: 'Import Excel', action: 'quick_reply', payload: 'Cara import file excel' },
        { label: 'Lengkap vs Profesional', action: 'quick_reply', payload: 'Cara menggunakan Analisis Lengkap' },
        { label: 'Baca Hasil Terakhir', action: 'explain_last', variant: 'primary' },
        { label: 'Metode SPSS', action: 'quick_reply', payload: 'Apa saja metode statistik yang dipakai?' },
      ];
    }

    res.json({ text: text.replace(/\*\*/g, ''), actions });
  } catch (error: unknown) {
    console.error('Chat error:', error);
    res.status(500).json({ error: 'Gagal memproses permintaan panduan.' });
  }
});

app.get('*', (_req, res) => {
  res.sendFile(path.join(process.cwd(), 'dist/index.html'));
});

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
