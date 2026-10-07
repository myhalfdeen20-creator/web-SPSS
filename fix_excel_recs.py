with open('index.html', 'r') as f:
    text = f.read()

# Replace Excel headers and keys
reps = {
    "writeSectionHeader('🎯 Saran Keputusan Bisnis (Rekomendasi)');": "writeSectionHeader('🎯 Rekomendasi Strategis dan Implikasi Manajerial');",
    "writeItem(`🏆 Keputusan Produksi`,": "writeItem(`🏆 Prioritas Produksi Utama`,",
    "writeItem(`🥈 Alternatif Cadangan`,": "writeItem(`🥈 Alternatif Formulasi Cadangan`,",
    "writeItem(`📢 Senjata Promosi (Marketing)`,": "writeItem(`📢 Strategi Komunikasi Pemasaran`,",
    "writeItem(`🔍 Fokus Quality Control (QC)`,": "writeItem(`🔍 Fokus Kendali Mutu (Quality Control)`,",
    "writeItem(`🛠️ Tugas Reformulasi (Opsional)`,": "writeItem(`🛠️ Peluang Optimasi Lanjutan (Reformulasi)`,",
    "writeItem(`📈 Validasi Pasar (Consumer Test)`,": "writeItem(`📈 Rekomendasi Validasi Eksternal`,",
    
    # Text replacements for excel
    "Sampel ini bisa disimpan sebagai backup plan jika sampel pemenang ternyata terlalu mahal atau sulit diproduksi massal.": "Alternatif ini dapat dipertimbangkan jika sampel utama menghadapi kendala teknis produksi atau tantangan efisiensi biaya.",
    "Gunakan kekuatan di atribut ${mostVariedAttr.label} sebagai Unique Selling Point (USP) di kemasan atau materi iklan. Ini adalah keunggulan sampel Anda yang paling mencolok dan terbukti nyata diakui oleh panelis.": "Atribut ${mostVariedAttr.label} merupakan pembeda terkuat. Karakteristik ini dapat difokuskan sebagai Nilai Jual Unik (Unique Selling Proposition / USP) pada kampanye pemasaran, mengingat keunggulan ini telah divalidasi secara empiris oleh persepsi panelis.",
    "Pengawasan mutu harus diperketat pada atribut ${mostVariedAttr.label}. Karena ini adalah daya tarik utama produk, sedikit saja melenceng dari standar akan langsung disadari konsumen.": "Standarisasi dan pengawasan mutu harus diprioritaskan pada atribut ${mostVariedAttr.label}. Mengingat signifikansinya bagi penerimaan produk, fluktuasi kualitas pada parameter ini dapat secara langsung memengaruhi ekspektasi konsumen.",
    'Jika di masa depan perusahaan ingin merilis "versi upgrade", tim R&D harus berfokus mencari cara untuk meningkatkan kualitas ${nonSigAttrs.join(\', \')}, karena saat ini atribut-atribut tersebut masih terasa standar (setara) dan belum memberikan efek "wow" yang membedakannya dari produk lain.': 'Untuk inisiatif pengembangan produk generasi berikutnya, tim Riset dan Pengembangan (R&D) dapat memusatkan inovasi pada peningkatan ${nonSigAttrs.join(\', \')}. Saat ini, dimensi atribut tersebut belum menunjukkan diferensiasi yang substansial antar formulasi.',
    "Lakukan uji coba skala lebih besar ke target konsumen aktual di lapangan (n > 30) untuk memvalidasi apakah selera panelis internal ini sejalan dengan kondisi pasar di luar.": "Diperlukan uji konsumen (consumer test) dengan skala sampel yang lebih representatif (n > 30) pada segmen target pasar yang sesungguhnya. Validasi ini penting untuk mengkonfirmasi bahwa preferensi panelis berskala terbatas ini dapat digeneralisasi pada ekosistem pasar yang lebih luas."
}

for k, v in reps.items():
    text = text.replace(k, v)

with open('index.html', 'w') as f:
    f.write(text)

