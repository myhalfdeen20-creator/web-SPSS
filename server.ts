import express from 'express';
import path from 'path';
import dotenv from 'dotenv';
dotenv.config();

const app = express();
const PORT = process.env.NODE_ENV === 'production' ? (process.env.PORT || 3000) : 3001;

app.use(express.json({ limit: '10mb' }));

// Serve static files from the 'dist' directory
app.use(express.static(path.join(process.cwd(), 'dist')));

const userRateLimits = new Map();

// Systematic rule-based guide endpoint (0 AI / 0 tokens)
app.post('/api/chat', async (req, res) => {
  try {
    const { messages, userId } = req.body;
    if (!userRateLimits.has(userId)) {
      userRateLimits.set(userId, { count: 0, resetTime: Date.now() + 60000 });
    }
    const limit = userRateLimits.get(userId);
    if (Date.now() > limit.resetTime) {
      limit.count = 0;
      limit.resetTime = Date.now() + 60000;
    }
    if (limit.count >= 60) {
      return res.status(429).json({ error: "Terlalu banyak permintaan dalam 1 menit. Silakan tunggu sebentar." });
    }
    limit.count++;

    const lastMessage = Array.isArray(messages) && messages.length > 0
      ? String(messages[messages.length - 1].content || "").toLowerCase()
      : "";

    let responseText = "";

    if (lastMessage.includes("analisis lengkap") || lastMessage.includes("pilih uji") || lastMessage.includes("jalankan analisis") || lastMessage.includes("proses analisis") || lastMessage.includes("cara analisis") || (lastMessage.includes("lengkap") && lastMessage.includes("profesional"))) {
      responseText = "Panduan Memilih & Menjalankan **Analisis**:\n1. **🚀 Lengkap (One-Way ANOVA)**: Cocok untuk pemeriksaan cepat perbedaan antar sampel tanpa cek asumsi normalitas/homogenitas.\n2. **🏆 Profesional (Rekomendasi)**: Otomatis memeriksa normalitas (**Shapiro-Wilk**) & homogenitas (**Levene**), menjalankan **Two-Way ANOVA RCBD**, dan otomatis beralih ke **Friedman** jika asumsi tidak terpenuhi.\n3. **🎯 Mode QC (1 Sampel)**: Aktif otomatis saat memilih **1 Sampel** untuk membandingkan skor aktual terhadap nilai target standar.\n\n<div class=\"flex gap-2 mt-2\"><button onclick=\"runAnalysisWithAssumptionCheck(false)\" class=\"flex-1 px-2 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-md shadow-sm text-[10px] font-bold transition\">🚀 LENGKAP</button><button onclick=\"runAnalysisWithAssumptionCheck(true)\" class=\"flex-1 px-2 py-1.5 bg-amber-500 hover:bg-amber-600 text-amber-950 rounded-md shadow-sm text-[10px] font-bold transition\">🏆 PROFESIONAL</button></div>";
    } else if (lastMessage.includes("ekspor") || lastMessage.includes("export") || lastMessage.includes("excel") || lastMessage.includes("pdf") || lastMessage.includes("csv") || lastMessage.includes("download")) {
      responseText = "Panduan **Ekspor & Laporan**:\n- **📊 Export Excel Lengkap**: Menghasilkan workbook lengkap (Data Mentah, Statistik Deskriptif, ANOVA, Friedman, Duncan, Hedonik N%, Somers' d, Crosstab SPSS, Preferensi, T2B, & Kesimpulan).\n- **📋 Summary Excel**: Menghasilkan laporan ringkas 5 sheet (Informasi & Target, Signifikansi, Spider Web, Preferensi, Kesimpulan).\n- **📄 Summary PDF / PDF Lengkap**: Mencetak laporan ringkas beserta grafik radar/bar tanpa perlu pop-up.\n- **🧾 CSV / Save Project (.json)**: Menyimpan data mentah atau seluruh proyek.\n\n<div class=\"flex gap-2 mt-2\"><button onclick=\"downloadExcel()\" class=\"flex-1 px-2 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[10px] font-bold\">📊 EXCEL</button><button onclick=\"downloadSummaryPDF()\" class=\"flex-1 px-2 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded text-[10px] font-bold\">📄 SUMMARY PDF</button></div>";
    } else if (lastMessage.includes("toolbar") || lastMessage.includes("navigasi")) {
      responseText = "Navigasi **Toolbar** WebSPSS:\n- **📦 Preset (1–5 Sampel)**: Memuat template contoh data.\n- **⚙️ Variabel**: Mengelola, menambah, menghapus, atau mengurutkan atribut sensoris.\n- **🎯 Target**: Mengatur target perbandingan (`B >= A`) atau target nilai QC (1 Sampel).\n- **🚀 Lengkap / 🏆 Profesional**: Menjalankan analisis statistik.\n- **➕ Baris / ➖ Baris**: Menambah atau menghapus baris panelis di Data Editor.\n\n<div class=\"flex gap-2 mt-2\"><button onclick=\"openVariableManager()\" class=\"flex-1 px-2 py-1.5 bg-slate-700 hover:bg-slate-600 text-white rounded shadow text-[10px] font-bold\">⚙️ BUKA VARIABEL</button><button onclick=\"addRow()\" class=\"flex-1 px-2 py-1.5 bg-teal-600 hover:bg-teal-500 text-white rounded shadow text-[10px] font-bold\">➕ TAMBAH BARIS</button></div>";
    } else if (lastMessage.includes("variabel") || lastMessage.includes("atribut")) {
      responseText = "Cara mengatur **Variabel / Atribut**:\n1. Klik tombol **⚙️ Variabel** pada panel Parameter di kanan atas.\n2. Tambah atribut baru (**➕ Tambah**), ubah label tampilan/nama kolom, urutkan (**▲ / ▼**), atau hapus (**✕**).\n3. Klik **✅ Terapkan** — data yang sudah diinput tetap aman meski nama kolom diubah.\n\n<button onclick=\"openVariableManager()\" class=\"mt-2 px-3 py-1.5 bg-slate-700 hover:bg-slate-600 text-white rounded-md shadow-sm text-[10px] font-bold transition w-full\">⚙️ BUKA KELOLA VARIABEL</button>";
    } else if (lastMessage.includes("target") || lastMessage.includes("qc") || lastMessage.includes("gold standard")) {
      responseText = "Cara menggunakan **🎯 Target**:\n1. Klik tombol **🎯 Target** pada panel Parameter di kanan atas (tersedia di mode Hedonik maupun Deskriptif).\n2. Untuk **2–5 Sampel**, masukkan formula perbandingan seperti `B >= A` atau `B, C >= A`.\n3. Untuk **1 Sampel (QC Mode)**, masukkan angka target skala 1–5 (contoh: `4.0`).\n4. Klik **💾 Simpan Target** untuk mengevaluasi pencapaian target pada Summary & grafik QC.\n\n<button onclick=\"openTargetModal()\" class=\"mt-2 px-3 py-1.5 bg-purple-600 hover:bg-purple-500 text-white rounded-md shadow-sm text-[10px] font-bold transition w-full\">🎯 BUKA PENGATURAN TARGET</button>";
    } else if (lastMessage.includes("mode") || lastMessage.includes("hedonik") || lastMessage.includes("deskriptif")) {
      responseText = "Cara mengubah **Mode Uji**:\n1. Klik tombol **🔄 Ubah Mode** di kanan atas layar (skor data panelis tetap terjaga saat berganti mode).\n2. **Mode HEDONIK**: Uji tingkat kesukaan (skala 1–5: Sangat Tidak Suka → Sangat Suka), termasuk analisis T2B dan korelasi Somers' d.\n3. **Mode DESKRIPTIF**: Uji intensitas atribut (skala 1–5: Sangat Lemah → Sangat Kuat).\n\n<button onclick=\"toggleTestMode()\" class=\"mt-2 px-3 py-1.5 bg-gradient-to-r from-blue-600 to-teal-600 hover:opacity-90 text-white rounded-md shadow-sm text-[10px] font-bold transition w-full\">🔄 UBAH MODE SEKARANG</button>";
    } else if (lastMessage.includes("upload") || lastMessage.includes("paste") || lastMessage.includes("data") || lastMessage.includes("load") || lastMessage.includes("save") || lastMessage.includes("baris")) {
      responseText = "Panduan **Input & Kelola Data**:\n1. **Copy-Paste Excel**: Seleksi sel di Excel lalu tekan `Ctrl+V` langsung pada sel tabel WebSPSS.\n2. **Save / Load Project**: Gunakan **💾 Save Project** dan **📂 Load Project** untuk menyimpan/memuat file `.json`.\n3. **Tambah/Hapus Panelis**: Klik **➕ Baris** / **➖ Baris** di toolbar.\n\n<div class=\"flex gap-2 mt-2\"><button onclick=\"addRow()\" class=\"flex-1 px-2 py-1.5 bg-teal-600 hover:bg-teal-500 text-white rounded shadow text-[10px] font-bold\">➕ TAMBAH BARIS</button><button onclick=\"loadSample4()\" class=\"flex-1 px-2 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded shadow text-[10px] font-bold\">📦 MUAT CONTOH 4 SAMPEL</button></div>";
    } else if (lastMessage.includes("metode") || lastMessage.includes("metodologi") || lastMessage.includes("statistik") || lastMessage.includes("anova") || lastMessage.includes("friedman") || lastMessage.includes("duncan") || lastMessage.includes("somers") || lastMessage.includes("t2b") || lastMessage.includes("normalitas") || lastMessage.includes("levene")) {
      responseText = "Metode statistik yang digunakan WebSPSS:\n- **One-Way / Two-Way ANOVA RCBD**: Uji parametrik untuk melihat perbedaan nyata antar sampel (signifikan jika `p < 0.05`).\n- **Shapiro-Wilk & Levene (Mode Profesional)**: Cek normalitas dan homogenitas varians, dengan auto-fallback ke **Friedman Test** jika asumsi tidak terpenuhi.\n- **Duncan Post Hoc**: Pengelompokan notasi huruf (`a`, `b`, `c`) untuk melihat pasangan sampel yang berbeda nyata.\n- **Somers' d & Driver of Liking**: Mengukur atribut sensoris mana yang paling memengaruhi **Overall Liking**.\n- **Top 2 Box (T2B)**: Persentase panelis yang memberi skor `4–5` (Suka/Sangat Suka).";
    } else if (lastMessage.includes("template") || lastMessage.includes("contoh") || lastMessage.includes("format") || lastMessage.includes("preset") || lastMessage.includes("sampel")) {
      responseText = "Anda dapat memuat contoh template data melalui tombol preset **1–5 Sampel** di panel kontrol atas, atau langsung klik preset di bawah ini:\n\n<div class=\"flex gap-1.5 mt-2\"><button onclick=\"loadSample2()\" class=\"flex-1 px-2 py-1.5 bg-slate-700 hover:bg-slate-600 text-white rounded text-[10px] font-bold\">2 Sampel</button><button onclick=\"loadSample4()\" class=\"flex-1 px-2 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded text-[10px] font-bold\">4 Sampel</button><button onclick=\"loadSample5()\" class=\"flex-1 px-2 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded text-[10px] font-bold\">5 Sampel</button></div>";
    } else if (lastMessage.includes("menu") || lastMessage.includes("fitur") || lastMessage.includes("fungsi")) {
      responseText = "Peta Menu Utama WebSPSS:\n1. **Data Editor (Kiri)**: Input tabel panelis, copy-paste Excel, tambah/hapus baris, Load/Save `.json`.\n2. **Panel Kontrol (Atas)**: Preset 1–5 sampel, nama sampel, Pengelola Variabel, Target, Ubah Mode (Hedonik/Deskriptif), Eksekusi Analisis.\n3. **Output & Summary Viewer (Kanan)**: Hasil statistik lengkap, Summary Report, Spider Web Chart, & Ekspor Excel/PDF/CSV.";
    } else if (lastMessage.includes("cara") || lastMessage.includes("penggunaan") || lastMessage.includes("pakai") || lastMessage.includes("langkah") || lastMessage.includes("tutorial") || lastMessage.includes("alur") || lastMessage.includes("mulai")) {
      responseText = "Alur Penggunaan WebSPSS (4 Langkah Sistematis):\n1. **Siapkan Data**: Pilih preset **1–5 Sampel**, paste dari Excel (`Ctrl+V`), atau ketik skor panelis.\n2. **Atur Parameter (Opsional)**: Sesuaikan **⚙️ Variabel**, **🎯 Target**, dan **🔄 Mode Uji**.\n3. **Jalankan Analisis**: Klik **🏆 Profesional** (direkomendasikan) atau **🚀 Lengkap**.\n4. **Baca & Ekspor**: Klik **📊 Jelaskan Hasil Terakhir** untuk ringkasan otomatis, lalu unduh Excel/PDF.\n\n<div class=\"flex gap-2 mt-2\"><button onclick=\"runAnalysisWithAssumptionCheck(true)\" class=\"flex-1 px-2 py-1.5 bg-amber-500 hover:bg-amber-600 text-amber-950 rounded shadow text-[10px] font-bold\">🏆 JALANKAN PROFESIONAL</button><button onclick=\"explainLastAnalysisSystematic()\" class=\"flex-1 px-2 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded shadow text-[10px] font-bold\">📊 BACA HASIL</button></div>";
    } else if (lastMessage.includes("halo") || lastMessage.includes("hai") || lastMessage.includes("hi") || lastMessage.includes("bantuan") || lastMessage.includes("help")) {
      responseText = "Halo! Saya **Panduan Sistematis WebSPSS** (100% lokal & tanpa AI). Silakan pilih topik bantuan cepat di bawah ini atau ketik kata kunci (misal: *cara analisis*, *target*, *variabel*, *ekspor*, *metode*):\n\n<div class=\"flex flex-wrap gap-1.5 mt-2\"><button onclick=\"sendQuickReply('Jelaskan cara penggunaan aplikasi ini secara singkat.')\" class=\"px-2 py-1 bg-white border border-blue-300 text-blue-700 rounded text-[10px] font-semibold\">📚 Alur Kerja</button><button onclick=\"sendQuickReply('Cara menggunakan Analisis Lengkap')\" class=\"px-2 py-1 bg-white border border-blue-300 text-blue-700 rounded text-[10px] font-semibold\">🔬 Pilih Uji</button><button onclick=\"sendQuickReply('Cara menggunakan Target')\" class=\"px-2 py-1 bg-white border border-blue-300 text-blue-700 rounded text-[10px] font-semibold\">🎯 Target</button><button onclick=\"sendQuickReply('Panduan Ekspor Excel dan PDF')\" class=\"px-2 py-1 bg-white border border-blue-300 text-blue-700 rounded text-[10px] font-semibold\">💾 Ekspor</button></div>";
    } else if (lastMessage.includes("terima kasih") || lastMessage.includes("makasih") || lastMessage.includes("thanks")) {
      responseText = "Sama-sama! Semoga analisis data sensori Anda berjalan lancar.";
    } else {
      responseText = "Topik tidak ditemukan. Pilih menu panduan sistematis di bawah ini atau ketik kata kunci seperti **alur**, **variabel**, **target**, **mode**, **metode**, atau **ekspor**:\n\n<div class=\"flex flex-wrap gap-1.5 mt-2\"><button onclick=\"sendQuickReply('Jelaskan cara penggunaan aplikasi ini secara singkat.')\" class=\"px-2 py-1 bg-white border border-blue-300 text-blue-700 rounded text-[10px] font-semibold\">📚 Alur Penggunaan</button><button onclick=\"sendQuickReply('Cara menggunakan Analisis Lengkap')\" class=\"px-2 py-1 bg-white border border-blue-300 text-blue-700 rounded text-[10px] font-semibold\">🔬 Lengkap vs Profesional</button><button onclick=\"sendQuickReply('Jelaskan hasil analisis terakhir secara sistematis.')\" class=\"px-2 py-1 bg-white border border-purple-300 text-purple-700 rounded text-[10px] font-semibold\">📊 Baca Hasil Terakhir</button><button onclick=\"sendQuickReply('Panduan Ekspor Excel dan PDF')\" class=\"px-2 py-1 bg-white border border-blue-300 text-blue-700 rounded text-[10px] font-semibold\">💾 Ekspor</button><button onclick=\"sendQuickReply('Apa saja metode statistik yang dipakai?')\" class=\"px-2 py-1 bg-white border border-blue-300 text-blue-700 rounded text-[10px] font-semibold\">📐 Metode Statistik</button></div>";
    }

    res.json({ text: responseText });
  } catch (error: any) {
    console.error("Chat error:", error);
    res.status(500).json({ error: "Gagal memproses permintaan panduan." });
  }
});

app.get('*', (req, res) => {
  res.sendFile(path.join(process.cwd(), 'dist/index.html'));
});

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
