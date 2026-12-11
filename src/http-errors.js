const pages = {
  400: ['Permintaan tidak valid', 'Data yang dikirim tidak dapat diproses. Kembali ke halaman sebelumnya, lalu coba lagi.'],
  403: ['Akses ditolak', 'Akun Anda tidak memiliki izin untuk membuka halaman atau menjalankan tindakan ini.'],
  404: ['Halaman tidak ditemukan', 'Alamat ini tidak tersedia. Periksa kembali tautan yang Anda buka.'],
  413: ['Data terlalu besar', 'Isian formulir melebihi batas yang diizinkan. Persingkat isian, lalu coba lagi.'],
  503: ['Layanan belum tersedia', 'Fitur ini sedang tidak dapat digunakan. Coba lagi beberapa saat lagi.'],
  500: ['Terjadi kesalahan', 'Permintaan Anda belum berhasil diproses. Coba lagi beberapa saat lagi.'],
};

const byCode = {
  // Same wording for missing and out-of-scope tickets, so the page does not reveal which one it is.
  not_found: ['Laporan tidak ditemukan', 'Laporan ini tidak ada atau berada di luar akses akun Anda.'],
  invalid_csrf_token: ['Sesi formulir kedaluwarsa', 'Muat ulang halaman, lalu kirim ulang formulir Anda.'],
};

export function sendError(req, res, status, { json, code, user } = {}) {
  // Browsers ask for HTML first; fetch and API clients keep the JSON body.
  if (req.accepts(['json', 'html']) !== 'html') return res.status(status).json(json);
  const [title, message] = byCode[code] ?? pages[status] ?? pages[500];
  res.status(status).render('shared/error', { status, title, message, user }, (error, html) => {
    if (error) return res.type('text').send(title);
    res.send(html);
  });
}
