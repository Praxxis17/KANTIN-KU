// =========================================================================
// MODUL MONEV: detail ulasan per tenant, grafik tren rating, rekapan survei,
// serta ekspor Excel (.xlsx) / Google Sheets.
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

// ---------- Tabel rekap survei (dipakai tampilan, Excel, dan Google Sheets) ----------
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

function exportTenantExcel(tenantId) {
  const t = DB.tenants.find(x => x.id === Number(tenantId));
  if (!t) return;
  XlsxLite.download(XlsxLite.build(tenantWorkbookSheets(t.id)), `monev-${slugify(t.name)}-${todayStamp()}.xlsx`);
  showToast('✔ Rekapan tenant berhasil diunduh (Excel .xlsx).');
}

function monevScopeTenants() {
  return STATE.adminCampusFilter === 'Semua' ? DB.tenants : DB.tenants.filter(t => t.campus === STATE.adminCampusFilter);
}

function allTenantsSheets() {
  const list = monevScopeTenants();
  const ids = new Set(list.map(t => t.id));
  const sum = [['Kode Stan', 'Nama Tenant', 'Kampus', 'Jumlah Menu', 'Total Ulasan', 'Rating Agregat', 'Total Survei', 'Skor Survei', 'Evaluasi']];
  list.forEach(t => {
    const rt = getTenantRating(t.id);
    const ss = tenantSurveyStats(t.id);
    sum.push([t.code, t.name, t.campus, getTenantMenus(t.id, true).length, rt.count, rt.count ? rt.avg : '', ss.count, ss.avg === null ? '' : mvRound(ss.avg), rt.count && rt.avg < 4.6 ? 'Perlu Ditinjau' : (rt.count ? 'Baik' : 'Belum ada ulasan')]);
  });
  const st = buildSurveyTable(DB.surveys.filter(s => ids.has(s.tenantId)), true);
  const rv = buildReviewTable(DB.reviews.filter(r => ids.has(r.tenantId)), true);
  return [
    { name: 'Ringkasan Tenant', rows: sum, widths: [11, 34, 12, 12, 13, 14, 12, 12, 18] },
    { name: 'Rekap Survei', rows: [st.header, ...st.rows, ...(st.rows.length ? [st.footer] : [])], widths: [5, 18, 24, 30, 11, ...SURVEY_QUESTIONS.map(() => 22), 12, 12, 12, 12, 11, 44] },
    { name: 'Ulasan Pembeli', rows: [rv.header, ...rv.rows], widths: [5, 18, 24, 30, 11, 28, 8, 12, 12, 12, 12, 16, 50] }
  ];
}

function exportMonevExcel() {
  const scope = STATE.adminCampusFilter === 'Semua' ? 'semua-kampus' : slugify(STATE.adminCampusFilter);
  XlsxLite.download(XlsxLite.build(allTenantsSheets()), `monev-kantin-ku-${scope}-${todayStamp()}.xlsx`);
  showToast('✔ Rekapan seluruh tenant berhasil diunduh (Excel .xlsx).');
}

async function copyTextToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (e) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
    ta.remove();
    return ok;
  }
}

// Google Spreadsheet: data disalin (format tabel), lalu spreadsheet baru dibuka di tab baru.
// Pengguna tinggal menekan Ctrl+V di sel A1. Tanpa login/API tambahan.
async function openInGoogleSheets(scope, tenantId) {
  const win = window.open('https://docs.google.com/spreadsheets/create', '_blank');
  let sheet;
  if (scope === 'all') {
    sheet = allTenantsSheets()[0];
  } else {
    const st = buildSurveyTable(tenantSurveys(tenantId));
    sheet = { rows: [st.header, ...st.rows, ...(st.rows.length ? [st.footer] : [])] };
  }
  const ok = await copyTextToClipboard(XlsxLite.toTSV(sheet.rows));
  showToast(ok
    ? '✔ Data disalin. Di Google Sheets, klik sel A1 lalu tekan Ctrl+V (Cmd+V di Mac).'
    : 'Gagal menyalin otomatis. Gunakan tombol Unduh Excel, lalu impor file ke Google Sheets.');
  if (!win) showToast('Pop-up diblokir browser. Izinkan pop-up atau buka sheets.new secara manual.');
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
  const recapTab = mode === 'admin' ? `setAdminTab('survey-recap', { monevTenantId: ${Number(tenantId)} })` : `setSellerTab('survey-recap')`;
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
        <button type="button" class="btn btn-primary btn-sm" onclick="${recapTab}">📄 Buka Rekapan (Excel / Sheets)</button>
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
function renderTenantMonev(tenantId, mode) {
  const t = DB.tenants.find(x => x.id === Number(tenantId));
  if (!t) return `<div class="card">Tenant tidak ditemukan.</div>`;
  const rt = getTenantRating(t.id);
  const ss = tenantSurveyStats(t.id);
  const need = rt.count > 0 && rt.avg < 4.6;

  return `
    ${mode === 'admin' ? `
      <div class="section-head">
        <div>
          <span class="badge badge-green">${escapeHtml(t.campus)} • Stan ${escapeHtml(t.code)}</span>
          <h2>${escapeHtml(t.name)}</h2>
          <p>Detail ulasan pembeli, tren rating, dan rekapan survei kepuasan tenant.</p>
        </div>
        <button type="button" class="btn btn-yellow" onclick="exportTenantExcel(${t.id})">⬇ Unduh Rekapan (Excel)</button>
      </div>` : `
      <div class="mv-toolbar">
        <button type="button" class="btn btn-yellow btn-sm" onclick="exportTenantExcel(${t.id})">⬇ Unduh Rekapan (Excel)</button>
      </div>`}

    <div class="kpi-grid">
      <div class="kpi-card"><small>Rating Ulasan</small><h3>★ ${rt.count ? rt.avg : '-'}</h3><span class="badge ${need ? 'badge-red' : 'badge-green'}">${rt.count ? (need ? 'Perlu Ditinjau' : 'Baik') : 'Belum ada ulasan'}</span></div>
      <div class="kpi-card"><small>Total Ulasan</small><h3>${rt.count}</h3></div>
      <div class="kpi-card"><small>Total Survei</small><h3>${ss.count}</h3></div>
      <div class="kpi-card"><small>Skor Survei</small><h3>${mvFmt(ss.avg)}</h3></div>
    </div>

    <div class="card" style="margin-bottom:20px;">
      <h3 class="mv-h3">Tren Rating dari Waktu ke Waktu</h3>
      ${renderTrendChart(t.id)}
    </div>

    <div class="mv-two-col">
      <div class="card">
        <h3 class="mv-h3">Detail Rating &amp; Ulasan Pembeli</h3>
        ${renderReviewDetailList(t.id)}
      </div>
      <div style="display:flex; flex-direction:column; gap:20px;">
        <div class="card">
          <h3 class="mv-h3">Distribusi Rating</h3>
          ${renderRatingDistribution(t.id)}
        </div>
        ${renderSurveySummary(t.id, mode)}
      </div>
    </div>`;
}

// Halaman baru: rekapan survei dalam bentuk lembar kerja (Excel / Google Sheets).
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
        <button type="button" class="btn btn-yellow" onclick="exportTenantExcel(${t.id})">⬇ Unduh Excel (.xlsx)</button>
        <button type="button" class="btn btn-outline" onclick="openInGoogleSheets('tenant', ${t.id})">📋 Buka di Google Sheets</button>
      </div>
    </div>
    <p class="mv-note" style="margin:-8px 0 14px;">Tombol Google Sheets menyalin data lalu membuka spreadsheet baru — klik sel A1 dan tekan Ctrl+V.</p>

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
