// =========================================================================
// MODUL MONEV: detail ulasan per tenant, grafik tren rating, rekapan survei,
// serta ekspor Excel (.xlsx).
// Dipakai bersama oleh dashboard Admin (Monev Ulasan) dan Penjual (Ulasan & Survei).
// Bergantung pada: DB, STATE, helper di app.js, SURVEY_QUESTIONS (survey-config.js),
// dan XlsxLite (xlsx-lite.js).
// =========================================================================

const MONTHS_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const MONEV_REVIEW_PREVIEW = 5;

// ---------- Helper angka ----------
function mvAvg(arr) {
  const nums = arr.filter(v => typeof v === 'number' && isFinite(v));
  return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null;
}
function mvRound(n, d = 2) {
  return n === null || n === undefined ? '' : Math.round(n * Math.pow(10, d)) / Math.pow(10, d);
}
function mvFmt(n, d = 1) {
  return n === null || n === undefined ? '-' : Number(n).toFixed(d);
}

// Skor rata-rata satu responden survei (pakai jawaban per pertanyaan bila ada).
function surveyOverall(s) {
  const vals = SURVEY_QUESTIONS.map(q => s.answers && s.answers[q.key]).filter(v => typeof v === 'number');
  if (vals.length) return mvAvg(vals);
  return mvAvg([s.penyajian, s.layanan, s.kebersihan, s.kecepatan]);
}

function tenantSurveys(tenantId) {
  return DB.surveys.filter(s => s.tenantId === Number(tenantId));
}

function tenantSurveyStats(tenantId) {
  const list = tenantSurveys(tenantId);
  return { count: list.length, avg: list.length ? mvAvg(list.map(surveyOverall)) : null };
}

// ---------- Data tren rating ----------
function monevTrendData(tenantId) {
  const revs = getTenantReviews(tenantId).filter(r => r.ts).slice().sort((a, b) => a.ts.localeCompare(b.ts));
  if (!revs.length) return null;
  const first = new Date(revs[0].ts.slice(0, 10));
  const last = new Date(revs[revs.length - 1].ts.slice(0, 10));
  const spanDays = (last - first) / 86400000;
  const mode = spanDays > 45 ? 'month' : 'day';

  const buckets = new Map();
  revs.forEach(r => {
    const k = mode === 'month' ? r.ts.slice(0, 7) : r.ts.slice(0, 10);
    if (!buckets.has(k)) buckets.set(k, []);
    buckets.get(k).push(r.rating);
  });

  let sum = 0, n = 0;
  const points = [...buckets.entries()].map(([k, arr]) => {
    sum += arr.reduce((a, b) => a + b, 0);
    n += arr.length;
    const [y, m, d] = k.split('-');
    const label = mode === 'month' ? `${MONTHS_ID[Number(m) - 1]} ${y.slice(2)}` : `${Number(d)} ${MONTHS_ID[Number(m) - 1]}`;
    return { key: k, label, avg: mvAvg(arr), count: arr.length, cum: sum / n };
  });
  return { mode, points };
}

function renderTrendChart(tenantId) {
  const data = monevTrendData(tenantId);
  if (!data) {
    return `<div class="mv-empty">Belum ada ulasan, jadi grafik tren belum bisa ditampilkan.</div>`;
  }
  const small = window.innerWidth < 600;
  const W = small ? 360 : 640, H = small ? 250 : 300;
  const ml = 34, mr = small ? 30 : 34, mt = 26, mb = 46;
  const pts = data.points;
  const n = pts.length;
  const x = i => n === 1 ? (ml + (W - mr)) / 2 : ml + (i * (W - ml - mr)) / (n - 1);
  const y = v => mt + ((5 - v) / 4) * (H - mt - mb);
  const step = Math.max(1, Math.ceil(n / (small ? 5 : 9)));

  const grid = [1, 2, 3, 4, 5].map(v => `
    <line x1="${ml}" x2="${W - mr}" y1="${y(v)}" y2="${y(v)}" stroke="#e2e8e4" stroke-width="1" />
    <text x="${ml - 8}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="#7c8a83">${v}</text>`).join('');

  const avgLine = pts.map((p, i) => `${x(i)},${y(p.avg)}`).join(' ');
  const cumLine = pts.map((p, i) => `${x(i)},${y(p.cum)}`).join(' ');

  const dots = pts.map((p, i) => `
    <circle cx="${x(i)}" cy="${y(p.avg)}" r="5" fill="#198754" stroke="#fff" stroke-width="2">
      <title>${escapeHtml(p.label)}: rata-rata ${mvFmt(p.avg)} (${p.count} ulasan)</title>
    </circle>
    ${n <= 12 ? `<text x="${x(i)}" y="${y(p.avg) - 10}" text-anchor="middle" font-size="11" font-weight="700" fill="#0b3d24">${mvFmt(p.avg)}</text>` : ''}`).join('');

  const xl = pts.map((p, i) => (i % step === 0 || i === n - 1)
    ? `<text x="${x(i)}" y="${H - mb + 20}" text-anchor="middle" font-size="11" fill="#526059">${escapeHtml(p.label)}</text>` : '').join('');

  return `
    <div class="mv-legend">
      <span><i style="background:#198754"></i> Rata-rata rating per ${data.mode === 'month' ? 'bulan' : 'hari'}</span>
      <span><i style="background:#f59e0b"></i> Rata-rata kumulatif</span>
    </div>
    <svg viewBox="0 0 ${W} ${H}" class="mv-chart" role="img" aria-label="Grafik tren rating dari waktu ke waktu">
      ${grid}
      ${n > 1 ? `<polyline points="${cumLine}" fill="none" stroke="#f59e0b" stroke-width="2" stroke-dasharray="6 5" />` : ''}
      ${n > 1 ? `<polyline points="${avgLine}" fill="none" stroke="#198754" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" />` : ''}
      ${dots}
      ${xl}
    </svg>
    ${n === 1 ? `<p class="mv-note">Baru ada ulasan pada satu periode. Garis tren akan terbentuk saat ada ulasan di waktu yang berbeda.</p>` : ''}`;
}

// ---------- Tabel rekap survei (dipakai tampilan dan ekspor Excel) ----------
function buildSurveyTable(surveys, withTenant = false) {
  const header = ['No', 'Tanggal', 'Responden'];
  if (withTenant) header.push('Tenant', 'Kampus');
  SURVEY_QUESTIONS.forEach((q, i) => header.push(`${i + 1}. ${q.text}`));
  header.push('Skor Penyajian', 'Skor Layanan', 'Skor Kebersihan', 'Skor Kecepatan', 'Rata-rata', 'Saran Spesifik untuk Tenant');

  const rows = surveys.map((s, idx) => {
    const t = withTenant ? DB.tenants.find(x => x.id === s.tenantId) : null;
    const row = [idx + 1, s.date, s.userName];
    if (withTenant) row.push(t ? t.name : '-', t ? t.campus : '-');
    SURVEY_QUESTIONS.forEach(q => row.push(s.answers && typeof s.answers[q.key] === 'number' ? s.answers[q.key] : ''));
    row.push(s.penyajian, s.layanan, s.kebersihan, s.kecepatan, mvRound(surveyOverall(s)), s.saran && s.saran !== '-' ? s.saran : '');
    return row;
  });

  const lead = withTenant ? 5 : 3;
  const footer = new Array(lead).fill('');
  footer[1] = 'Rata-rata';
  SURVEY_QUESTIONS.forEach(q => footer.push(mvRound(mvAvg(surveys.map(s => s.answers && s.answers[q.key])))));
  ['penyajian', 'layanan', 'kebersihan', 'kecepatan'].forEach(g => footer.push(mvRound(mvAvg(surveys.map(s => s[g])))));
  footer.push(mvRound(mvAvg(surveys.map(surveyOverall))), '');

  return { header, rows, footer };
}

function buildReviewTable(reviews, withTenant = false) {
  const header = ['No', 'Tanggal', 'Pembeli'];
  if (withTenant) header.push('Tenant', 'Kampus');
  header.push('Menu', 'Rating', 'Rasa', 'Penyajian', 'Kebersihan', 'Porsi', 'Kesesuaian Harga', 'Komentar');
  const rows = reviews.map((r, i) => {
    const t = withTenant ? DB.tenants.find(x => x.id === r.tenantId) : null;
    const m = DB.menus.find(x => x.id === r.menuId);
    const row = [i + 1, r.date, r.userName];
    if (withTenant) row.push(t ? t.name : '-', t ? t.campus : '-');
    row.push(m ? m.name : '-', r.rating, r.rasa || '', r.penyajian || '', r.kebersihan || '', r.porsi || '', r.harga || '', r.comment || '');
    return row;
  });
  return { header, rows };
}

function slugify(s) {
  return String(s || 'tenant').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'tenant';
}
function todayStamp() {
  const d = new Date();
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}`;
}

// ---------- Ekspor ----------
function tenantWorkbookSheets(tenantId) {
  const t = DB.tenants.find(x => x.id === Number(tenantId));
  const rt = getTenantRating(t.id);
  const ss = tenantSurveyStats(t.id);
  const st = buildSurveyTable(tenantSurveys(t.id));
  const rv = buildReviewTable(getTenantReviews(t.id));
  return [
    {
      name: 'Ringkasan',
      widths: [28, 40],
      rows: [
        ['Keterangan', 'Nilai'],
        ['Nama Tenant', t.name],
        ['Kampus / Stan', `${t.campus} • Stan ${t.code}`],
        ['Pengelola', t.owner || '-'],
        ['Jumlah Menu Aktif', getTenantMenus(t.id, true).length],
        ['Total Ulasan', rt.count],
        ['Rating Rata-rata Ulasan', rt.count ? rt.avg : ''],
        ['Total Survei', ss.count],
        ['Skor Rata-rata Survei', ss.avg === null ? '' : mvRound(ss.avg)]
      ]
    },
    { name: 'Rekap Survei', rows: [st.header, ...st.rows, ...(st.rows.length ? [st.footer] : [])], widths: [5, 18, 24, ...SURVEY_QUESTIONS.map(() => 22), 12, 12, 12, 12, 11, 44] },
    { name: 'Ulasan Pembeli', rows: [rv.header, ...rv.rows], widths: [5, 18, 24, 28, 8, 12, 12, 12, 12, 16, 50] }
  ];
}

// ===== EKSPOR EXCEL (MENGGUNAKAN XlsxLite: DATA SURVEI + DATA RATING & ULASAN) =====
function exportTenantExcel(tenantId) {
  const t = DB.tenants.find(x => x.id === Number(tenantId));
  if (!t) return;

  if (typeof XlsxLite === 'undefined') {
    showToast('Library Excel (xlsx-lite.js) belum termuat.');
    return;
  }

  const surveys = tenantSurveys(t.id);
  const reviews = getTenantReviews(t.id);
  const srvTbl = buildSurveyTable(surveys);

  // Sheet 1: Data Survei Kepuasan (Baris 1 = Header hijau)
  const srvRows = [
    srvTbl.header,
    ...(srvTbl.rows.length ? [...srvTbl.rows, srvTbl.footer] : [['-', '-', 'Belum ada responden survei']])
  ];
  const srvWidths = [6, 18, 26, ...SURVEY_QUESTIONS.map(() => 14), 14, 36];

  // Sheet 2: Data Rating & Ulasan (Baris 1 = Header hijau)
  const revHeader = ['No', 'Tanggal', 'Menu', 'Pengulas', 'Rating (1-5)', 'Rasa', 'Penyajian', 'Kebersihan', 'Porsi', 'Harga', 'Komentar Ulasan'];
  const revRows = reviews.map((r, i) => {
    const m = DB.menus.find(x => x.id === r.menuId);
    return [
      i + 1,
      r.date,
      m ? m.name : '-',
      r.userName,
      r.rating,
      r.rasa,
      r.penyajian,
      r.kebersihan,
      r.porsi,
      r.harga,
      r.comment
    ];
  });

  const blob = XlsxLite.build([
    {
      name: 'Data Survei',
      rows: srvRows,
      widths: srvWidths
    },
    {
      name: 'Rating & Ulasan',
      rows: [revHeader, ...(revRows.length ? revRows : [['-', '-', 'Belum ada ulasan', '-', '-', '-', '-', '-', '-', '-', '-']])],
      widths: [6, 18, 28, 24, 14, 14, 16, 16, 12, 14, 42]
    }
  ]);

  XlsxLite.download(blob, `Rekap_${t.code}_${t.name.replace(/[^a-zA-Z0-9]/g, '_')}.xlsx`);
  showToast('✔ File Excel (Data Survei + Rating & Ulasan) berhasil diunduh!');
}

function exportMonevExcel() {
  if (typeof XlsxLite === 'undefined') {
    showToast('Library Excel (xlsx-lite.js) belum termuat.');
    return;
  }

  const list = STATE.adminCampusFilter === 'Semua'
    ? DB.tenants
    : DB.tenants.filter(t => t.campus === STATE.adminCampusFilter);

  // Sheet 1: Semua Data Survei
  const srvHeader = ['No', 'Kampus', 'Kode Stan', 'Nama Tenant', 'Tanggal', 'Responden', ...SURVEY_QUESTIONS.map((q, i) => `P${i + 1}: ${q.text}`), 'Rata-rata', 'Saran'];
  const srvRows = [];
  list.forEach(t => {
    tenantSurveys(t.id).forEach(s => {
      const vals = SURVEY_QUESTIONS.map(q => s.answers[q.key] || '');
      const validNums = vals.filter(v => typeof v === 'number');
      const rowAvg = validNums.length ? Number((validNums.reduce((a, b) => a + b, 0) / validNums.length).toFixed(2)) : '';
      srvRows.push([srvRows.length + 1, t.campus, t.code, t.name, s.date, s.userName, ...vals, rowAvg, s.saran]);
    });
  });

  // Sheet 2: Semua Data Rating & Ulasan
  const revHeader = ['No', 'Kampus', 'Kode Stan', 'Nama Tenant', 'Menu', 'Tanggal', 'Pengulas', 'Rating', 'Rasa', 'Penyajian', 'Kebersihan', 'Porsi', 'Harga', 'Komentar'];
  const revRows = [];
  list.forEach(t => {
    getTenantReviews(t.id).forEach(r => {
      const m = DB.menus.find(x => x.id === r.menuId);
      revRows.push([revRows.length + 1, t.campus, t.code, t.name, m ? m.name : '-', r.date, r.userName, r.rating, r.rasa, r.penyajian, r.kebersihan, r.porsi, r.harga, r.comment]);
    });
  });

  const blob = XlsxLite.build([
    {
      name: 'Data Survei',
      rows: [srvHeader, ...(srvRows.length ? srvRows : [['-', '-', '-', 'Belum ada data survei']])],
      widths: [6, 12, 12, 26, 18, 24, ...SURVEY_QUESTIONS.map(() => 18), 14, 36]
    },
    {
      name: 'Rating & Ulasan',
      rows: [revHeader, ...(revRows.length ? revRows : [['-', '-', '-', 'Belum ada data ulasan']])],
      widths: [6, 12, 12, 26, 26, 18, 24, 10, 14, 16, 16, 12, 14, 42]
    }
  ]);

  XlsxLite.download(blob, `Rekap_Monev_Kantin_UNUSA_${STATE.adminCampusFilter.replace(/\s+/g, '_')}.xlsx`);
  showToast('✔ File Excel Monev (Survei + Rating & Ulasan) berhasil diunduh!');
}

// ===== EKSPOR PDF RAPOR (RINGKASAN & GRAFIK SAJA, TANPA LIST MENTAH) =====
function openPrintReportWindow(title, bodyHtml) {
  const win = window.open('', '_blank', 'width=960,height=780');
  if (!win) {
    showToast('Pop-up diblokir browser. Izinkan pop-up untuk mengunduh PDF.');
    return;
  }
  win.document.write(`
    <!DOCTYPE html>
    <html lang="id">
    <head>
      <meta charset="UTF-8" />
      <title>${escapeHtml(title)}</title>
      <style>
        * { box-sizing: border-box; margin: 0; padding: 0; font-family: 'Segoe UI', Arial, sans-serif; }
        body { color: #1e293b; background: #fff; padding: 28px 34px; font-size: 13px; line-height: 1.5; }
        .kop { display: flex; justify-content: space-between; align-items: center; border-bottom: 3px solid #065f46; padding-bottom: 14px; margin-bottom: 20px; }
        .kop h1 { font-size: 20px; color: #064e3b; margin-bottom: 2px; }
        .kop p { font-size: 12px; color: #475569; }
        .badge { display: inline-block; padding: 3px 10px; border-radius: 99px; font-size: 11px; font-weight: 700; }
        .badge-ok { background: #d1fae5; color: #065f46; }
        .badge-warn { background: #fee2e2; color: #991b1b; }
        .kpi-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 20px; }
        .kpi { border: 1px solid #cbd5e1; border-radius: 10px; padding: 12px 14px; background: #f8fafc; }
        .kpi small { display: block; font-size: 11px; color: #64748b; text-transform: uppercase; font-weight: 700; }
        .kpi strong { font-size: 22px; color: #064e3b; display: block; margin-top: 2px; }
        .box { border: 1px solid #cbd5e1; border-radius: 10px; padding: 16px; margin-bottom: 16px; page-break-inside: avoid; }
        .box h3 { font-size: 14px; color: #064e3b; margin-bottom: 12px; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px; }
        .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
        .bar-item { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; font-size: 12px; }
        .bar-lbl { width: 140px; font-weight: 600; color: #334155; }
        .bar-bg { flex: 1; height: 10px; background: #e2e8f0; border-radius: 99px; overflow: hidden; }
        .bar-val { height: 100%; background: #f59e0b; border-radius: 99px; }
        .bar-val.green { background: #059669; }
        .bar-num { width: 42px; text-align: right; font-weight: 700; color: #0f172a; }
        table { width: 100%; border-collapse: collapse; font-size: 12px; }
        th { background: #064e3b; color: #fff; text-align: left; padding: 8px 10px; }
        td { border-bottom: 1px solid #e2e8f0; padding: 8px 10px; }
        .foot-note { margin-top: 22px; font-size: 11px; color: #64748b; display: flex; justify-content: space-between; border-top: 1px solid #e2e8f0; padding-top: 10px; }
        @media print {
          body { padding: 12px 16px; }
          @page { size: A4 portrait; margin: 12mm; }
        }
      </style>
    </head>
    <body>
      ${bodyHtml}
      <script>
        window.onload = function() {
          setTimeout(function() { window.print(); }, 250);
        };
      <\/script>
    </body>
    </html>
  `);
  win.document.close();
}

function exportTenantPDF(tenantId) {
  const t = DB.tenants.find(x => x.id === Number(tenantId));
  if (!t) return;

  const rt = getTenantRating(t.id);
  const ss = tenantSurveyStats(t.id);
  const reviews = getTenantReviews(t.id);
  const surveys = tenantSurveys(t.id);
  const menus = getTenantMenus(t.id, true);
  const need = rt.count > 0 && rt.avg < 4.6;
  const dateNow = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

  // Grafik Distribusi Bintang
  const starBars = [5, 4, 3, 2, 1].map(star => {
    const cnt = reviews.filter(r => r.rating === star).length;
    const pct = reviews.length ? Math.round((cnt / reviews.length) * 100) : 0;
    return `
      <div class="bar-item">
        <span class="bar-lbl" style="width:55px;">${star} Bintang</span>
        <div class="bar-bg"><div class="bar-val" style="width:${pct}%"></div></div>
        <span class="bar-num">${cnt} (${pct}%)</span>
      </div>`;
  }).join('');

  // Grafik 4 Aspek Survei
  const aspectBars = ['penyajian', 'layanan', 'kebersihan', 'kecepatan'].map(g => {
    const v = mvAvg(surveys.map(s => s[g])) || 0;
    const pct = Math.min(100, (v / 5) * 100);
    return `
      <div class="bar-item">
        <span class="bar-lbl">${SURVEY_GROUP_LABELS[g]}</span>
        <div class="bar-bg"><div class="bar-val green" style="width:${pct}%"></div></div>
        <span class="bar-num">${v ? v.toFixed(1) : '0.0'}/5</span>
      </div>`;
  }).join('');

  // Grafik SVG Tren Rating
  const trendSvg = renderTrendChart(t.id);

  // Ringkasan Per Menu
  const menuSummaryRows = menus.map((m, idx) => {
    const mr = getMenuRating(m.id);
    return `<tr>
      <td>${idx + 1}</td>
      <td><strong>${escapeHtml(m.name)}</strong></td>
      <td>${escapeHtml(m.category)}</td>
      <td>${formatRp(m.price)}</td>
      <td>${mr.count} ulasan</td>
      <td><strong>★ ${mr.count ? mr.avg : '-'} / 5</strong></td>
    </tr>`;
  }).join('');

  const html = `
    <div class="kop">
      <div>
        <h1>RAPOR EVALUASI TENANT KANTIN UNUSA</h1>
        <p><strong>${escapeHtml(t.name)}</strong> • ${escapeHtml(t.campus)} (Stan ${escapeHtml(t.code)}) • Pengelola: ${escapeHtml(t.owner)}</p>
      </div>
      <div style="text-align:right;">
        <span class="badge ${need ? 'badge-warn' : 'badge-ok'}">${rt.count ? (need ? 'Status: Perlu Ditinjau' : 'Status: Baik') : 'Belum Ada Ulasan'}</span>
        <p style="margin-top:4px;">Tanggal Cetak: ${dateNow}</p>
      </div>
    </div>

    <div class="kpi-row">
      <div class="kpi"><small>Rating Keseluruhan</small><strong>★ ${rt.count ? rt.avg : '-'} / 5</strong></div>
      <div class="kpi"><small>Total Ulasan Menu</small><strong>${rt.count}</strong></div>
      <div class="kpi"><small>Skor Survei Kepuasan</small><strong>${mvFmt(ss.avg)} / 5</strong></div>
      <div class="kpi"><small>Total Responden Survei</small><strong>${ss.count}</strong></div>
    </div>

    <div class="box">
      <h3>Grafik Tren Perkembangan Rating</h3>
      ${trendSvg}
    </div>

    <div class="grid-2">
      <div class="box">
        <h3>Grafik Distribusi Rating Ulasan</h3>
        ${starBars}
      </div>
      <div class="box">
        <h3>Grafik Skor Aspek Survei Kepuasan</h3>
        ${aspectBars}
      </div>
    </div>

    <div class="box">
      <h3>Ringkasan Performa Menu Terdaftar</h3>
      <table>
        <thead><tr><th>No</th><th>Nama Menu</th><th>Kategori</th><th>Harga</th><th>Jumlah Ulasan</th><th>Rata-rata Rating</th></tr></thead>
        <tbody>${menuSummaryRows || '<tr><td colspan="6">Belum ada menu aktif.</td></tr>'}</tbody>
      </table>
    </div>

    <div class="foot-note">
      <span>Dokumen Rapor Ringkasan KANTIN-KU UNUSA (Tanpa rincian data mentah responden)</span>
      <span>Dicetak otomatis melalui Sistem Monev KANTIN-KU</span>
    </div>
  `;

  openPrintReportWindow(`Rapor_Monev_${t.code}_${t.name}`, html);
}

function exportMonevPDF() {
  const list = STATE.adminCampusFilter === 'Semua'
    ? DB.tenants
    : DB.tenants.filter(t => t.campus === STATE.adminCampusFilter);
  const dateNow = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

  const totalRev = list.reduce((s, t) => s + getTenantRating(t.id).count, 0);
  const totalSrv = list.reduce((s, t) => s + tenantSurveys(t.id).length, 0);
  const ratedTenants = list.filter(t => getTenantRating(t.id).count > 0);
  const avgAll = ratedTenants.length
    ? (ratedTenants.reduce((s, t) => s + getTenantRating(t.id).avg, 0) / ratedTenants.length).toFixed(2)
    : '-';

  const barsHtml = list.map(t => {
    const rt = getTenantRating(t.id);
    const val = rt.count ? rt.avg : 0;
    const pct = (val / 5) * 100;
    return `
      <div class="bar-item">
        <span class="bar-lbl" style="width:210px;">${escapeHtml(t.code)} — ${escapeHtml(t.name)}</span>
        <div class="bar-bg"><div class="bar-val ${val >= 4.6 ? 'green' : ''}" style="width:${pct}%"></div></div>
        <span class="bar-num">${rt.count ? val.toFixed(1) : '-'}</span>
      </div>`;
  }).join('');

  const rowsHtml = list.map((t, idx) => {
    const rt = getTenantRating(t.id);
    const ss = tenantSurveyStats(t.id);
    const need = rt.count > 0 && rt.avg < 4.6;
    return `<tr>
      <td>${idx + 1}</td>
      <td>${escapeHtml(t.campus)}</td>
      <td><strong>${escapeHtml(t.code)}</strong></td>
      <td>${escapeHtml(t.name)}</td>
      <td>${rt.count}</td>
      <td><strong>${rt.count ? rt.avg + '/5' : '-'}</strong></td>
      <td>${ss.count}</td>
      <td><strong>${mvFmt(ss.avg)}/5</strong></td>
      <td><span class="badge ${need ? 'badge-warn' : 'badge-ok'}">${rt.count ? (need ? 'Perlu Ditinjau' : 'Baik') : 'Belum Dinilai'}</span></td>
    </tr>`;
  }).join('');

  const html = `
    <div class="kop">
      <div>
        <h1>LAPORAN RINGKASAN MONEV KANTIN UNUSA</h1>
        <p>Filter Wilayah: <strong>${escapeHtml(STATE.adminCampusFilter)}</strong> • Total ${list.length} Tenant Terdaftar</p>
      </div>
      <div style="text-align:right;">
        <p>Tanggal Cetak: ${dateNow}</p>
      </div>
    </div>

    <div class="kpi-row">
      <div class="kpi"><small>Total Tenant</small><strong>${list.length}</strong></div>
      <div class="kpi"><small>Rata-rata Rating</small><strong>★ ${avgAll} / 5</strong></div>
      <div class="kpi"><small>Total Ulasan</small><strong>${totalRev}</strong></div>
      <div class="kpi"><small>Total Survei</small><strong>${totalSrv}</strong></div>
    </div>

    <div class="box">
      <h3>Grafik Perbandingan Rating Agregat Antar Tenant</h3>
      ${barsHtml}
    </div>

    <div class="box">
      <h3>Rekapitulasi Rapor Performa Tenant</h3>
      <table>
        <thead><tr><th>No</th><th>Kampus</th><th>Stan</th><th>Nama Tenant</th><th>Ulasan</th><th>Rating</th><th>Survei</th><th>Skor Survei</th><th>Evaluasi</th></tr></thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    </div>

    <div class="foot-note">
      <span>Laporan Ringkasan Eksekutif KANTIN-KU UNUSA</span>
      <span>Dicetak otomatis melalui Sistem Monev KANTIN-KU</span>
    </div>
  `;

  openPrintReportWindow(`Laporan_Monev_Kantin_UNUSA_${STATE.adminCampusFilter}`, html);
}

// ---------- Tampilan ----------
function renderStars(n) {
  const full = Math.round(n);
  return '★'.repeat(full) + '☆'.repeat(5 - full);
}

function renderReviewDetailList(tenantId) {
  const all = getTenantReviews(tenantId);
  if (!all.length) return `<div class="mv-empty">Belum ada ulasan dari pembeli.</div>`;
  const shown = STATE.monevShowAll ? all : all.slice(0, MONEV_REVIEW_PREVIEW);
  return `
    <div class="mv-review-list">
      ${shown.map(r => {
        const m = DB.menus.find(x => x.id === r.menuId);
        return `
          <div class="mv-review">
            <div class="mv-review-top">
              <strong>${escapeHtml(r.userName)}</strong>
              <span class="rating-star" title="Rating ${r.rating} dari 5">${renderStars(r.rating)} ${r.rating}</span>
            </div>
            <div class="mv-review-meta">${m ? escapeHtml(m.name) + ' • ' : ''}${escapeHtml(r.date)}</div>
            <div class="mv-review-tags">Rasa: ${escapeHtml(r.rasa || '-')} • Penyajian: ${escapeHtml(r.penyajian || '-')} • Kebersihan: ${escapeHtml(r.kebersihan || '-')}${r.porsi ? ' • Porsi: ' + escapeHtml(r.porsi) : ''}${r.harga ? ' • Harga: ' + escapeHtml(r.harga) : ''}</div>
            ${r.comment ? `<p>${escapeHtml(r.comment)}</p>` : ''}
          </div>`;
      }).join('')}
    </div>
    ${all.length > MONEV_REVIEW_PREVIEW ? `
      <button type="button" class="btn btn-outline btn-sm" style="margin-top:10px;" onclick="STATE.monevShowAll=!STATE.monevShowAll; render();">
        ${STATE.monevShowAll ? 'Tampilkan lebih sedikit' : `Tampilkan semua ${all.length} ulasan`}
      </button>` : ''}`;
}

function renderRatingDistribution(tenantId) {
  const revs = getTenantReviews(tenantId);
  if (!revs.length) return `<div class="mv-empty">Belum ada data.</div>`;
  return [5, 4, 3, 2, 1].map(star => {
    const c = revs.filter(r => r.rating === star).length;
    const pct = Math.round((c / revs.length) * 100);
    return `<div class="bar-row"><span style="width:26px;">${star}★</span><div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div><span style="width:28px; text-align:right;">${c}</span></div>`;
  }).join('');
}

function renderSurveySummary(tenantId, mode) {
  const list = tenantSurveys(tenantId);
  const ss = tenantSurveyStats(tenantId);
  const grp = ['penyajian', 'layanan', 'kebersihan', 'kecepatan'].map(g => {
    const v = mvAvg(list.map(s => s[g]));
    return `<div class="bar-row"><span style="width:84px;">${SURVEY_GROUP_LABELS[g]}</span><div class="bar-track"><div class="bar-fill" style="width:${v ? (v / 5) * 100 : 0}%"></div></div><span style="width:34px; text-align:right;">${mvFmt(v)}</span></div>`;
  }).join('');
  const sarans = list.filter(s => s.saran && s.saran !== '-').slice(0, 3);

  return `
    <div class="card">
      <div class="mv-card-head">
        <div>
          <h3>Rekapan Survei Kepuasan</h3>
          <p class="mv-sub">${ss.count} responden • skor rata-rata ${mvFmt(ss.avg)}/5</p>
        </div>
      </div>
      ${list.length ? `
        <div style="margin-top:14px;">${grp}</div>
        ${sarans.length ? `
          <div class="mv-saran">
            <strong>Saran terbaru untuk tenant</strong>
            ${sarans.map(s => `<p>“${escapeHtml(s.saran)}” <span>— ${escapeHtml(s.userName)}</span></p>`).join('')}
          </div>` : ''}
      ` : `<div class="mv-empty">Belum ada pengisi survei kepuasan untuk tenant ini.</div>`}
    </div>`;
}

// Detail Monev satu tenant (dipakai Admin dan Penjual).
// Detail Monev satu tenant (dipakai Admin dan Penjual).
function renderTenantMonev(tenantId, mode) {
  const t = DB.tenants.find(x => x.id === Number(tenantId));
  if (!t) return `<div class="card">Tenant tidak ditemukan.</div>`;
  const rt = getTenantRating(t.id);
  const ss = tenantSurveyStats(t.id);
  const need = rt.count > 0 && rt.avg < 4.6;
  const activeTab = STATE.monevSubTab || 'reviews';
  const recapAction = mode === 'admin'
    ? `setAdminTab('survey-recap', { monevTenantId: ${t.id} })`
    : `setSellerTab('survey-recap')`;

  const subNavButtons = `
    <div style="display:flex; gap:10px; flex-wrap:wrap; margin-top:14px;">
      <button type="button" class="btn btn-sm ${activeTab === 'reviews' ? 'btn-primary' : 'btn-outline'}" onclick="STATE.monevSubTab='reviews'; persistSession(); render();">
        ⭐ Rating & Ulasan
      </button>
      <button type="button" class="btn btn-sm ${activeTab === 'survey' ? 'btn-primary' : 'btn-outline'}" onclick="STATE.monevSubTab='survey'; persistSession(); render();">
        📋 Survei Kepuasan Pelanggan
      </button>
    </div>
  `;

  return `
    ${mode === 'admin' ? `
      <div class="section-head">
        <div>
          <span class="badge badge-green">${escapeHtml(t.campus)} • Stan ${escapeHtml(t.code)}</span>
          <h2>${escapeHtml(t.name)}</h2>
          <p>Detail ulasan pembeli, tren rating, dan rekapan survei kepuasan tenant.</p>
          ${subNavButtons}
        </div>
        <div class="mv-actions">
          <button type="button" class="btn btn-primary" onclick="exportTenantPDF(${t.id})">📄 Unduh PDF (Rapor)</button>
          <button type="button" class="btn btn-yellow" onclick="exportTenantExcel(${t.id})">⬇ Unduh Excel</button>
        </div>
      </div>` : `
      <div class="mv-toolbar" style="justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
        ${subNavButtons}
        <div class="mv-actions">
          <button type="button" class="btn btn-primary btn-sm" onclick="exportTenantPDF(${t.id})">📄 Unduh PDF (Rapor)</button>
          <button type="button" class="btn btn-yellow btn-sm" onclick="exportTenantExcel(${t.id})">⬇ Unduh Excel</button>
        </div>
      </div>`}

    <div class="kpi-grid">
      <div class="kpi-card"><small>Rating Ulasan</small><h3>★ ${rt.count ? rt.avg : '-'}</h3><span class="badge ${need ? 'badge-red' : 'badge-green'}">${rt.count ? (need ? 'Perlu Ditinjau' : 'Baik') : 'Belum ada ulasan'}</span></div>
      <div class="kpi-card"><small>Total Ulasan</small><h3>${rt.count}</h3></div>
      <div class="kpi-card"><small>Total Survei</small><h3>${ss.count}</h3></div>
      <div class="kpi-card"><small>Skor Survei</small><h3>${mvFmt(ss.avg)}</h3></div>
    </div>

    ${activeTab === 'survey' ? `
      <div style="display:flex; flex-direction:column; gap:20px;">
        ${renderSurveySummary(t.id, mode)}
        <div class="card" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
          <div>
            <h3 class="mv-h3" style="margin-bottom:4px;">Tabel Jawaban Lengkap Kuisioner</h3>
            <p class="mv-sub">Lihat jawaban setiap responden per pertanyaan survei kepuasan pelanggan.</p>
          </div>
          <button type="button" class="btn btn-primary" onclick="${recapAction}">📄 Lihat Tabel Lengkap Survei</button>
        </div>
      </div>
    ` : `
      <div class="card" style="margin-bottom:20px;">
        <h3 class="mv-h3">Tren Rating dari Waktu ke Waktu</h3>
        ${renderTrendChart(t.id)}
      </div>

      <div class="mv-two-col" style="align-items:start;">
        <div class="card">
          <h3 class="mv-h3">Detail Rating & Ulasan Pembeli</h3>
          ${renderReviewDetailList(t.id)}
        </div>
        <div class="card">
          <h3 class="mv-h3">Distribusi Rating</h3>
          ${renderRatingDistribution(t.id)}
        </div>
      </div>
    `}`;
}

// Halaman rekapan survei dalam bentuk lembar kerja (Excel).
function renderSurveyRecapPage(tenantId, mode) {
  const t = DB.tenants.find(x => x.id === Number(tenantId));
  if (!t) return `<div class="card">Tenant tidak ditemukan.</div>`;
  const list = tenantSurveys(t.id);
  const tbl = buildSurveyTable(list);
  const ss = tenantSurveyStats(t.id);
  const show = v => (v === '' || v === null || v === undefined) ? '–' : escapeHtml(v);

  return `
    <div class="section-head">
      <div>
        <span class="badge badge-yellow">REKAPAN SURVEI KEPUASAN</span>
        <h2>${escapeHtml(t.name)}</h2>
        <p>${escapeHtml(t.campus)} • Stan ${escapeHtml(t.code)} • ${ss.count} responden • skor rata-rata ${mvFmt(ss.avg)}/5</p>
      </div>
      <div class="mv-actions">
        <button type="button" class="btn btn-primary" onclick="exportTenantPDF(${t.id})">📄 Unduh PDF (Rapor)</button>
        <button type="button" class="btn btn-yellow" onclick="exportTenantExcel(${t.id})">⬇ Unduh Excel (.xlsx)</button>
      </div>
    </div>

    ${list.length ? `
      <div class="sheet-wrap">
        <table class="sheet-table">
          <thead><tr>${tbl.header.map((h, i) => `<th class="${i === 0 ? 'c-no' : ''}">${escapeHtml(h)}</th>`).join('')}</tr></thead>
          <tbody>
            ${tbl.rows.map(r => `<tr>${r.map((v, i) => `<td class="${typeof v === 'number' && i > 0 ? 'c-num' : ''} ${i === r.length - 1 ? 'c-saran' : ''}">${show(v)}</td>`).join('')}</tr>`).join('')}
            <tr class="sheet-foot">${tbl.footer.map(v => `<td class="${typeof v === 'number' ? 'c-num' : ''}">${v === '' ? '' : escapeHtml(v)}</td>`).join('')}</tr>
          </tbody>
        </table>
      </div>
      <p class="mv-note">Tanda “–” berarti responden mengisi survei versi lama (hanya 4 skor kelompok), sehingga tidak ada jawaban per pertanyaan.</p>
    ` : `<div class="card"><div class="mv-empty">Belum ada pengisi survei kepuasan untuk tenant ini.</div></div>`}`;
}