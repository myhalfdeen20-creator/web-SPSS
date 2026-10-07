import express from 'express';
import path from 'path';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import dotenv from 'dotenv';
dotenv.config();

const app = express();
const PORT = process.env.NODE_ENV === 'production' ? (process.env.PORT || 3000) : 3001;

app.use(express.json({ limit: '10mb' }));

// Serve static files from the 'dist' directory
app.use(express.static(path.join(process.cwd(), 'dist')));

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || '',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

const userRateLimits = new Map();

// API endpoint for chatbot
app.post('/api/chat', async (req, res) => {
  try {
    const { messages, userId } = req.body;
    // rudimentary rate limiting
    if (!userRateLimits.has(userId)) {
      userRateLimits.set(userId, { count: 0, resetTime: Date.now() + 60000 });
    }
    const limit = userRateLimits.get(userId);
    if (Date.now() > limit.resetTime) {
      limit.count = 0;
      limit.resetTime = Date.now() + 60000;
    }
    if (limit.count >= 20) {
      return res.status(429).json({ error: "Limit percakapan tercapai untuk saat ini. Silakan coba lagi nanti." });
    }
    limit.count++;

    const lastMessage = messages.length > 0 ? String(messages[messages.length - 1].content).toLowerCase() : "";
    
    let responseText = "Maaf, saya hanya merespons pertanyaan panduan aplikasi. Anda bisa bertanya mengenai fungsi menu, cara upload data, penjelasan metode, atau mendapatkan template file.";

    if (lastMessage.includes("analisis lengkap") || lastMessage.includes("jalankan analisis") || lastMessage.includes("proses analisis") || lastMessage.includes("cara analisis")) {
      responseText = "Cara menggunakan **Analisis Lengkap**:\n1. Pastikan Anda sudah mengisi data panelis di tabel.\n2. Lihat pada **toolbar** (barisan tombol di atas tabel), lalu klik tombol **▶️ Analisis Lengkap**.\n3. Sistem akan otomatis memproses data menggunakan ANOVA (untuk Hedonik) atau Friedman (untuk Deskriptif).\n4. Scroll ke bagian bawah halaman (area **Output**) untuk melihat hasil statistik, uji lanjut, dan grafik.\n\n<button onclick=\"runAnalysis()\" class=\"mt-2 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-md shadow-sm text-[10px] font-bold transition w-full\">▶️ JALANKAN ANALISIS SEKARANG</button>";
    } else if (lastMessage.includes("toolbar") || lastMessage.includes("navigasi")) {
      responseText = "Navigasi **Toolbar** WebSPSS (berada di atas tabel):\n- **▶️ Analisis Lengkap**: Menjalankan analisis statistik secara menyeluruh.\n- **⚙️ Atur Variabel / Sampel**: Membuka panel untuk mencentang variabel aktif dan menetapkan nilai target.\n- **➕ Panelis**: Menambah baris panelis baru.\n- **🗑️ Hapus Panelis**: Menghapus baris panelis terakhir.\n\n<div class=\"flex gap-2 mt-2\"><button onclick=\"toggleVariablesModal()\" class=\"flex-1 px-2 py-1.5 bg-slate-700 hover:bg-slate-600 text-white rounded shadow text-[10px] font-bold\">⚙️ BUKA VARIABEL</button><button onclick=\"addPanelist()\" class=\"flex-1 px-2 py-1.5 bg-teal-600 hover:bg-teal-500 text-white rounded shadow text-[10px] font-bold\">➕ TAMBAH PANELIS</button></div>";
    } else if (lastMessage.includes("variabel")) {
      responseText = "Cara mengatur Variabel:\n1. Buka panel **Atur Variabel / Sampel**.\n2. Centang checkbox pada variabel yang ingin diaktifkan.\n3. Anda bisa menggunakan tombol **Set Semua** untuk mengaktifkan seluruh variabel.\n4. Nama variabel yang diaktifkan akan otomatis menjadi kolom pada tabel data.\n\n<button onclick=\"toggleVariablesModal()\" class=\"mt-2 px-3 py-1.5 bg-slate-700 hover:bg-slate-600 text-white rounded-md shadow-sm text-[10px] font-bold transition w-full\">⚙️ BUKA PANEL VARIABEL SEKARANG</button>";
    } else if (lastMessage.includes("target")) {
      responseText = "Cara menggunakan Set Target:\n1. Pastikan aplikasi berada dalam mode **DESKRIPTIF**.\n2. Buka panel **Atur Variabel / Sampel** dan klik tombol **🎯 Set Target**.\n3. Masukkan nilai target (benchmark) yang diinginkan untuk tiap variabel.\n4. Nilai target akan divisualisasikan sebagai garis acuan pada grafik Spider Web.\n\n<button onclick=\"toggleVariablesModal()\" class=\"mt-2 px-3 py-1.5 bg-slate-700 hover:bg-slate-600 text-white rounded-md shadow-sm text-[10px] font-bold transition w-full\">⚙️ BUKA PANEL VARIABEL</button>";
    } else if (lastMessage.includes("mode")) {
      responseText = "Cara mengubah Mode:\n1. Klik tombol **🔄 Ubah Mode** di kanan atas layar.\n2. **Mode HEDONIK**: Digunakan untuk uji tingkat kesukaan (menggunakan statistik parametrik seperti ANOVA).\n3. **Mode DESKRIPTIF**: Digunakan untuk uji intensitas mutu (menggunakan statistik non-parametrik seperti Friedman).\n\n<button onclick=\"toggleTestMode()\" class=\"mt-2 px-3 py-1.5 bg-gradient-to-r from-blue-600 to-teal-600 hover:opacity-90 text-white rounded-md shadow-sm text-[10px] font-bold transition w-full\">🔄 UBAH MODE SEKARANG</button>";
    } else if (lastMessage.includes("menu") || lastMessage.includes("fitur") || lastMessage.includes("fungsi")) {
      responseText = "WebSPSS memiliki beberapa menu/fitur utama:\n1. **Input Data**: Memasukkan data panelis dan sampel melalui tabel interaktif.\n2. **Mode Uji**: Terdapat tombol Ubah Mode untuk memilih antara uji Hedonik atau Deskriptif.\n3. **Proses Statistik**: Tombol untuk memproses hasil analisis otomatis (ANOVA/Friedman).\n4. **Output/Visualisasi**: Area untuk menampilkan hasil tabel statistik dan grafik (seperti Spider Web).";
    } else if (lastMessage.includes("upload") || lastMessage.includes("data") || lastMessage.includes("load") || lastMessage.includes("save")) {
      responseText = "Untuk mengelola data:\n1. Klik 'Load Project' di bawah tabel data untuk memuat file .json.\n2. Klik 'Save Project' untuk menyimpan pekerjaan Anda sebagai file .json yang bisa dibuka kembali.";
    } else if (lastMessage.includes("metode") || lastMessage.includes("metodologi") || lastMessage.includes("statistik") || lastMessage.includes("anova") || lastMessage.includes("friedman")) {
      responseText = "Metode statistik yang ada meliputi:\n- ANOVA: Untuk data parametrik (uji Hedonik).\n- Uji Lanjut (Tukey/Duncan): Dijalankan jika ANOVA menunjukkan beda nyata.\n- Friedman: Untuk data non-parametrik (Mutu Sensori).\n- Spider Web: Grafik untuk membandingkan profil antar sampel secara visual.";
    } else if (lastMessage.includes("template") || lastMessage.includes("contoh") || lastMessage.includes("format")) {
      responseText = "Anda dapat melihat contoh template format data dengan menekan tombol 'Load Sample 1' sampai 'Load Sample 4' pada panel Atur Variabel/Sampel. Sistem akan mengisikan contoh yang benar ke dalam tabel.";
    } else if (lastMessage.includes("cara") || lastMessage.includes("penggunaan") || lastMessage.includes("pakai") || lastMessage.includes("langkah") || lastMessage.includes("tutorial")) {
      responseText = "Cara penggunaan WebSPSS:\n1. **Input Data**: Masukkan data ke dalam tabel (tiap baris untuk satu panelis, tiap kolom untuk satu variabel/sampel).\n2. **Pilih Analisis**: Tentukan jenis pengujian yang sesuai di panel.\n3. **Jalankan Analisa**: Tekan tombol proses untuk melihat output dan grafik.\n4. **Download Hasil**: Anda dapat mendownload hasil analisis di area Output.";
    } else if (lastMessage.includes("halo") || lastMessage.includes("hai") || lastMessage.includes("hi") || lastMessage.includes("bantuan")) {
      responseText = "Halo! Saya adalah chatbot panduan WebSPSS. Saya siap menjawab pertanyaan seputar penggunaan aplikasi, fungsi menu, atau metodologi yang ada di sini.";
    } else if (lastMessage.includes("terima kasih") || lastMessage.includes("makasih") || lastMessage.includes("thanks")) {
      responseText = "Sama-sama! Semoga sukses dengan analisis data sensori Anda.";
    }

    res.json({ text: responseText });
  } catch (error: any) {
    console.error("Chat error:", error);
    if (error?.status === 429 || error?.status === "RESOURCE_EXHAUSTED" || error?.message?.includes("429") || error?.message?.includes("quota")) {
      return res.status(429).json({ error: "Kuota Gemini API telah habis. Silakan periksa Google Cloud Console Anda atau coba lagi nanti." });
    }
    res.status(500).json({ error: "Gagal memproses permintaan Anda." });
  }
});

// API endpoint for complex analysis explanation
app.post('/api/explain', async (req, res) => {
  try {
    const { context, query, userId } = req.body;
    
    if (!userRateLimits.has(userId)) {
      userRateLimits.set(userId, { count: 0, resetTime: Date.now() + 60000 });
    }
    const limit = userRateLimits.get(userId);
    if (Date.now() > limit.resetTime) {
      limit.count = 0;
      limit.resetTime = Date.now() + 60000;
    }
    if (limit.count >= 20) {
      return res.status(429).json({ error: "Limit penjelasan tercapai untuk saat ini. Silakan coba lagi nanti." });
    }
    limit.count++;

    const systemInstruction = `Kamu adalah pakar analis data sensori dan statistik tingkat tinggi. Tugas utamamu adalah membantu pengguna (R&D, manajemen, atau mahasiswa) untuk memahami data yang dihasilkan oleh WebSPSS. Penjelasan harus tajam, terstruktur, dan berorientasi pada keputusan (business decision).`;

    const response = await ai.models.generateContent({
      model: "gemini-3.1-pro-preview",
      contents: `Konteks Data:\n${context}\n\nPertanyaan Pengguna: ${query}`,
      config: {
        systemInstruction: systemInstruction
      }
    });

    res.json({ text: response.text });
  } catch (error: any) {
    console.error("Explain error:", error);
    if (error?.status === 429 || error?.status === "RESOURCE_EXHAUSTED" || error?.message?.includes("429") || error?.message?.includes("quota")) {
      return res.status(429).json({ error: "Kuota Gemini API telah habis. Silakan periksa Google Cloud Console Anda atau coba lagi nanti." });
    }
    res.status(500).json({ error: "Gagal menghasilkan penjelasan yang mendalam." });
  }
});

app.get('*', (req, res) => {
  res.sendFile(path.join(process.cwd(), 'dist/index.html'));
});

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
