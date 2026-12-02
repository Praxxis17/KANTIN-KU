// =========================================================================
// KANTIN-KU — FULL-STACK FRONTEND TERHUBUNG KE PHP + MYSQL (PHPMYADMIN)
// =========================================================================

const GOOGLE_CLIENT_ID = '530561269307-10b0meddhntfs1s89httmm99rnjhohv9.apps.googleusercontent.com';

let DB = {
  tenants: [],
  menus: [],
  reviews: [],
  surveys: [],
  floorplan: { settings: {}, items: [] }
};

function loadSavedSession() {
  try {
    const raw = sessionStorage.getItem('kanantin_session_v2');
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

const savedSess = loadSavedSession();

const STATE = {
  view: savedSess.view || 'landing',
  currentUser: savedSess.currentUser || null,
  selectedCampus: savedSess.selectedCampus || 'Kampus A',
  searchQuery: '',
  selectedCategory: 'Semua',
  menuCatFilter: 'Semua',
  selectedTenantId: savedSess.selectedTenantId || 1,
  selectedMenuId: savedSess.selectedMenuId || 1,
  reviewStarFilter: 0,
  navOpen: false,
  history: [],
  monevTenantId: savedSess.monevTenantId || 1,
  monevSubTab: savedSess.monevSubTab || 'reviews',
  monevShowAll: false,
  sellerEditMenuId: null,
  adminTab: savedSess.adminTab || 'tenants',
  adminCampusFilter: 'Semua',
  adminSelectedTenantId: savedSess.adminSelectedTenantId || 1,
  editingMenuId: null,
  sellerTab: savedSess.sellerTab || 'menus',
  pendingRedirect: null
};

function persistSession() {
  sessionStorage.setItem('kanantin_session_v2', JSON.stringify({
    view: STATE.view,
    currentUser: STATE.currentUser,
    selectedCampus: STATE.selectedCampus,
    selectedTenantId: STATE.selectedTenantId,
    selectedMenuId: STATE.selectedMenuId,
    adminTab: STATE.adminTab,
    adminSelectedTenantId: STATE.adminSelectedTenantId,
    sellerTab: STATE.sellerTab,
    monevTenantId: STATE.monevTenantId,
    monevSubTab: STATE.monevSubTab
  }));
}

// ===== SINKRONISASI DATA DARI MYSQL =====
async function syncFromMySQL(shouldRender = true) {
  try {
    const res = await fetch('api/api.php?action=get_all');
    const data = await res.json();
    if (data.status !== 'ok') {
      showToast('Gagal memuat data database: ' + (data.message || 'Unknown error'));
      return;
    }
    DB.tenants = (data.tenants || []).map(t => ({
      id: Number(t.id),
      code: t.code,
      campus: t.campus,
      name: t.name,
      category: t.category,
      owner: t.owner_name,
      hours: t.operating_hours || 'Senin-Jumat, 07.00-16.00 WIB',
      status: t.status,
      desc: t.description || '',
      images: Array.isArray(t.images) ? t.images : []
    }));
    DB.menus = (data.menus || []).map(m => ({
      id: Number(m.id),
      tenantId: Number(m.tenant_id),
      name: m.name,
      category: m.category,
      price: Number(m.price),
      status: m.status,
      verified: Number(m.is_verified) === 1,
      desc: m.description || ''
    }));
    DB.reviews = (data.reviews || []).map(r => ({
      id: Number(r.id),
      tenantId: Number(r.tenant_id),
      menuId: Number(r.menu_id),
      userName: r.user_name || 'Sivitas UNUSA',
      date: formatDateID(r.created_at),
      ts: r.created_at || '',
      rating: Number(r.rating),
      rasa: r.rasa_makanan,
      penyajian: r.penyajian_makanan,
      kebersihan: r.kebersihan_makanan,
      porsi: r.porsi_makanan,
      harga: r.kesesuaian_harga,
      comment: r.comment
    }));
    DB.surveys = (data.surveys || []).map(s => ({
      id: Number(s.id),
      tenantId: Number(s.tenant_id),
      userName: s.user_name || 'Sivitas UNUSA',
      date: formatDateID(s.created_at),
      ts: s.created_at || '',
      answers: parseSurveyAnswers(s.jawaban),
      penyajian: Number(s.skor_penyajian),
      layanan: Number(s.skor_layanan),
      kebersihan: Number(s.skor_kebersihan),
      kecepatan: Number(s.skor_kecepatan),
      saran: s.saran || '-'
    }));

    DB.floorplan = data.floorplan && data.floorplan.items
      ? { settings: data.floorplan.settings || {}, items: data.floorplan.items }
      : { settings: {}, items: [] };

    if (DB.tenants.length && !DB.tenants.some(t => t.id === STATE.selectedTenantId)) {
      STATE.selectedTenantId = DB.tenants[0].id;
    }
    if (DB.tenants.length && !DB.tenants.some(t => t.id === STATE.adminSelectedTenantId)) {
      STATE.adminSelectedTenantId = DB.tenants[0].id;
    }

    if (shouldRender) render();
  } catch (err) {
    console.error(err);
    showToast('Tidak dapat terhubung ke api/api.php. Pastikan Apache & MySQL XAMPP berjalan.');
  }
}

// ===== HELPERS =====
function parseSurveyAnswers(raw) {
  if (!raw) return {};
  try {
    const obj = typeof raw === 'string' ? JSON.parse(raw) : raw;
    const out = {};
    Object.keys(obj || {}).forEach(k => { const v = Number(obj[k]); if (v >= 1 && v <= 5) out[k] = v; });
    return out;
  } catch { return {}; }
}

function formatRp(num) {
  return 'Rp' + Number(num || 0).toLocaleString('id-ID');
}

function formatDateID(str) {
  if (!str) return 'Hari ini';
  const d = new Date(str.replace(' ', 'T'));
  if (isNaN(d.getTime())) return str;
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
}

function getInitials(name) {
  return (name || 'U').split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase();
}

function escapeHtml(str) {
  return String(str || '').replace(/[&<>"']/g, m => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[m]));
}

function showToast(msg) {
  const wrap = document.getElementById('toast-container');
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  wrap.appendChild(el);
  setTimeout(() => el.remove(), 3600);
}

function getTenantReviews(tenantId) {
  return DB.reviews.filter(r => r.tenantId === Number(tenantId));
}

function getMenuReviews(menuId) {
  return DB.reviews.filter(r => r.menuId === Number(menuId));
}

function getTenantRating(tenantId) {
  const revs = getTenantReviews(tenantId);
  if (!revs.length) return { avg: 4.8, count: 0 };
  const avg = revs.reduce((s, r) => s + r.rating, 0) / revs.length;
  return { avg: Number(avg.toFixed(1)), count: revs.length };
}

function getMenuRating(menuId) {
  const revs = getMenuReviews(menuId);
  if (!revs.length) return { avg: 4.8, count: 0 };
  const avg = revs.reduce((s, r) => s + r.rating, 0) / revs.length;
  return { avg: Number(avg.toFixed(1)), count: revs.length };
}

function getTenantMenus(tenantId, onlyVerified = true) {
  return DB.menus.filter(m => m.tenantId === Number(tenantId) && (!onlyVerified || m.verified));
}

// ===== NAVIGASI & RIWAYAT (untuk tombol Kembali) =====
function getViewZone(view) {
  if (view === 'admin') return 'admin';
  if (view === 'seller') return 'seller';
  return 'public';
}

function navSnapshot() {
  return {
    view: STATE.view,
    adminTab: STATE.adminTab,
    sellerTab: STATE.sellerTab,
    selectedTenantId: STATE.selectedTenantId,
    selectedMenuId: STATE.selectedMenuId,
    monevTenantId: STATE.monevTenantId,
    monevSubTab: STATE.monevSubTab,
    selectedCampus: STATE.selectedCampus
  };
}

function pushHistory(prev) {
  if (prev.view === 'landing') {
    STATE.history = [prev];
    return;
  }
  const last = STATE.history[STATE.history.length - 1];
  if (last && last.view === prev.view && last.adminTab === prev.adminTab && last.sellerTab === prev.sellerTab) return;
  STATE.history.push(prev);
  if (STATE.history.length > 20) STATE.history.shift();
}

function navigate(view, params = {}) {
  const prev = navSnapshot();
  const prevZone = getViewZone(prev.view);
  const nextZone = getViewZone(view);

  Object.assign(STATE, params);
  STATE.view = view;
  STATE.navOpen = false;

  if (view === 'landing' || prevZone !== nextZone) {
    STATE.history = [];
  } else if (JSON.stringify(prev) !== JSON.stringify(navSnapshot())) {
    pushHistory(prev);
  }

  persistSession();
  window.scrollTo({ top: 0, behavior: 'smooth' });
  render();
}

function setAdminTab(tab, params = {}) {
  const prev = navSnapshot();
  const prevZone = getViewZone(prev.view);

  Object.assign(STATE, params);
  STATE.adminTab = tab;
  STATE.view = 'admin';
  STATE.navOpen = false;

  if (prevZone !== 'admin' || ['tenants', 'denah', 'menus', 'verify', 'monev'].includes(tab)) {
    STATE.history = [];
  } else if (JSON.stringify(prev) !== JSON.stringify(navSnapshot())) {
    pushHistory(prev);
  }

  persistSession();
  window.scrollTo({ top: 0, behavior: 'smooth' });
  render();
}

function setSellerTab(tab, params = {}) {
  const prev = navSnapshot();
  const prevZone = getViewZone(prev.view);

  Object.assign(STATE, params);
  STATE.sellerTab = tab;
  STATE.view = 'seller';
  STATE.navOpen = false;

  if (prevZone !== 'seller' || (['menus', 'add', 'reviews'].includes(tab) && !params.sellerEditMenuId)) {
    STATE.history = [];
  } else if (JSON.stringify(prev) !== JSON.stringify(navSnapshot())) {
    pushHistory(prev);
  }

  persistSession();
  window.scrollTo({ top: 0, behavior: 'smooth' });
  render();
}

function goBack() {
  const currentZone = getViewZone(STATE.view);
  let target = null;

  while (STATE.history.length > 0) {
    const candidate = STATE.history.pop();
    if (getViewZone(candidate.view) === currentZone &&
        !(candidate.view === STATE.view && candidate.adminTab === STATE.adminTab && candidate.sellerTab === STATE.sellerTab)) {
      target = candidate;
      break;
    }
  }

  if (target) {
    Object.assign(STATE, target);
    if (STATE.view === 'landing') STATE.history = [];
  } else {
    if (STATE.view === 'admin') {
      STATE.adminTab = STATE.adminTab === 'survey-recap' ? 'monev-detail'
        : STATE.adminTab === 'monev-detail' ? 'monev'
        : 'tenants';
    } else if (STATE.view === 'seller') {
      STATE.sellerTab = STATE.sellerTab === 'survey-recap' ? 'reviews' : 'menus';
    } else if (STATE.view === 'review-form') {
      STATE.view = 'menu';
    } else if (STATE.view === 'menu' || STATE.view === 'survey-form') {
      STATE.view = 'tenant';
    } else {
      STATE.view = 'landing';
    }
    STATE.history = [];
  }

  STATE.navOpen = false;
  STATE.editingMenuId = null;
  STATE.sellerEditMenuId = null;
  persistSession();
  window.scrollTo({ top: 0, behavior: 'smooth' });
  render();
}

function canShowBack() {
  if (STATE.view === 'landing') return false;
  if (STATE.view === 'admin') return ['monev-detail', 'survey-recap'].includes(STATE.adminTab);
  if (STATE.view === 'seller') return STATE.sellerTab === 'survey-recap' || Boolean(STATE.sellerEditMenuId);
  return true;
}

function renderBackButton(extraClass = '') {
  if (!canShowBack()) return '';
  return `<button type="button" class="back-btn ${extraClass}" onclick="goBack()" aria-label="Kembali ke halaman sebelumnya"><span aria-hidden="true">←</span> Kembali</button>`;
}

function toggleNav() {
  STATE.navOpen = !STATE.navOpen;
  const panel = document.querySelector('.nav-panel');
  const burger = document.querySelector('.nav-burger');
  if (panel) panel.classList.toggle('open', STATE.navOpen);
  if (burger) burger.setAttribute('aria-expanded', String(STATE.navOpen));
}

function requireBuyerLogin(targetView, params = {}) {
  if (STATE.currentUser && STATE.currentUser.role === 'pembeli') {
    navigate(targetView, params);
    return;
  }
  STATE.pendingRedirect = { view: targetView, params };
  showToast('Silakan masuk sebagai Pembeli untuk melanjutkan.');
  navigate('login');
}

function logout() {
  STATE.currentUser = null;
  STATE.pendingRedirect = null;
  STATE.view = 'landing';
  STATE.history = [];
  STATE.navOpen = false;
  sessionStorage.removeItem('kanantin_session_v2');
  showToast('Anda telah keluar dari akun.');
  render();
}

// ===== NAVBAR & FOOTER =====
function renderNavbar() {
  const u = STATE.currentUser;
  return `
    <header class="navbar">
      <div class="container navbar-inner">
        <div class="brand" onclick="navigate('landing')">
          <div class="brand-logo"><img src="assets/logo-unusa.png" alt="Logo UNUSA" /></div>
          <div class="brand-text">
            <strong>KANTIN-KU</strong>
            <span>Katalog Tenant Kantin UNUSA</span>
          </div>
        </div>
        ${u ? '' : `<button type="button" class="btn btn-primary btn-sm nav-quick" onclick="navigate('login')">Masuk &rarr;</button>`}
        <button type="button" class="nav-burger" onclick="toggleNav()" aria-label="Buka menu navigasi" aria-expanded="${STATE.navOpen}">
          <span></span><span></span><span></span>
        </button>
        <div class="nav-panel ${STATE.navOpen ? 'open' : ''}">
          <nav class="nav-links">
            <span class="nav-link ${STATE.view === 'landing' ? 'active' : ''}" onclick="navigate('landing')">Beranda</span>
            <span class="nav-link" onclick="navigate('landing'); setTimeout(() => document.getElementById('denah-section')?.scrollIntoView({behavior:'smooth'}), 80)">Denah &amp; Tenant</span>
            <span class="nav-link" onclick="navigate('landing'); setTimeout(() => document.getElementById('faq-section')?.scrollIntoView({behavior:'smooth'}), 80)">Tentang Katalog</span>
            ${u && u.role === 'admin' ? `<span class="nav-link" onclick="navigate('admin')">Dashboard Admin</span>` : ''}
            ${u && u.role === 'penjual' ? `<span class="nav-link" onclick="navigate('seller')">Dashboard Penjual</span>` : ''}
          </nav>
          <div class="nav-actions">
            ${u ? `
              <div class="user-pill">
                <div class="avatar">${getInitials(u.fullName)}</div>
                <div style="font-size:12px; line-height:1.2; min-width:0;">
                  <strong style="display:block; color:var(--green-900); overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(u.fullName)}</strong>
                  <span style="color:var(--text-muted); text-transform:capitalize;">${u.role}</span>
                </div>
              </div>
              <button class="btn btn-outline btn-sm" onclick="logout()">Keluar</button>
            ` : `
              <button class="btn btn-outline btn-sm" onclick="navigate('register')">Daftar Akun</button>
              <button class="btn btn-primary btn-sm nav-login-desktop" onclick="navigate('login')">Masuk &rarr;</button>
            `}
          </div>
        </div>
      </div>
    </header>
    ${canShowBack() ? `<div class="container back-bar">${renderBackButton()}</div>` : ''}
  `;
}

function renderFooter() {
  return `
    <footer class="footer">
      <div class="container">
        <div class="footer-grid">
          <div>
            <h3 style="color:var(--white); margin-bottom:8px;">KANTIN-KU</h3>
            <p style="font-size:14px; color:#a7f3d0; max-width:360px;">
              Sistem Katalog Tenant Kantin Universitas Nahdlatul Ulama Surabaya. Terhubung langsung ke database MySQL (phpMyAdmin).
            </p>
          </div>
          <div>
            <strong style="color:var(--yellow-400); font-size:13px;">JELAJAHI KAMPUS</strong>
            <div style="margin-top:10px; display:flex; flex-direction:column; gap:6px; font-size:14px;">
              <a style="cursor:pointer" onclick="STATE.selectedCampus='Kampus A'; navigate('landing')">Kampus A</a>
              <a style="cursor:pointer" onclick="STATE.selectedCampus='Kampus B'; navigate('landing')">Kampus B</a>
              <a style="cursor:pointer" onclick="STATE.selectedCampus='Kampus C'; navigate('landing')">Kampus C</a>
            </div>
          </div>
          <div>
            <strong style="color:var(--yellow-400); font-size:13px;">AKSES PENGGUNA</strong>
            <div style="margin-top:10px; display:flex; flex-direction:column; gap:6px; font-size:14px;">
              <a style="cursor:pointer" onclick="navigate('login')">Masuk ke Akun</a>
              <a style="cursor:pointer" onclick="navigate('register')">Daftar Akun Baru</a>
            </div>
          </div>
        </div>
        <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:6px; margin-top:20px; font-size:12px; color:#a7f3d0;">
          <span>&copy; 2026 KANTIN-KU — Katalog Tenant Kantin UNUSA</span>
          <span>Full-Stack PHP &amp; MySQL (phpMyAdmin)</span>
        </div>
      </div>
    </footer>
  `;
}

// ===== VIEW 1: LANDING PAGE & BUYER DASHBOARD =====
function renderLanding() {
  const isBuyer = STATE.currentUser && STATE.currentUser.role === 'pembeli';
  const campusCounts = {
    'Kampus A': DB.tenants.filter(t => t.campus === 'Kampus A').length,
    'Kampus B': DB.tenants.filter(t => t.campus === 'Kampus B').length,
    'Kampus C': DB.tenants.filter(t => t.campus === 'Kampus C').length
  };

  const campusTenants = DB.tenants.filter(t => t.campus === STATE.selectedCampus);
  const categories = ['Semua', ...new Set(campusTenants.map(t => t.category))];

  const filteredTenants = campusTenants.filter(t => {
    const q = STATE.searchQuery.toLowerCase();
    const matchText = t.name.toLowerCase().includes(q) || t.code.toLowerCase().includes(q) || t.category.toLowerCase().includes(q);
    const matchCat = STATE.selectedCategory === 'Semua' || t.category === STATE.selectedCategory;
    return matchText && matchCat;
  });

  // Tenant sorotan di hero: pakai tenant pertama; bila belum punya foto, ambil tenant pertama yang punya foto.
  const featured = DB.tenants[0]
    ? (DB.tenants[0].images.length ? DB.tenants[0] : (DB.tenants.find(t => t.images.length) || DB.tenants[0]))
    : null;

  return `
    ${renderNavbar()}

    ${isBuyer ? `
      <section class="buyer-banner">
        <div class="container buyer-banner-inner">
          <div>
            <span class="badge badge-yellow" style="margin-bottom:10px;">DASHBOARD PEMBELI • SIAP MENULIS ULASAN &amp; SURVEI</span>
            <h1>Halo ${escapeHtml(STATE.currentUser.fullName)}</h1>
            <p>Mau jelajahi rasa apa hari ini? Pilih stan di denah kantin untuk melihat menu, mengisi survei kepuasan, atau menulis ulasan.</p>
          </div>
          <div style="text-align:right;">
            <div style="font-size:13px; color:#d1fae5;">Akun Aktif</div>
            <strong style="font-size:16px;">@${escapeHtml(STATE.currentUser.username)}</strong>
          </div>
        </div>
      </section>
    ` : `
      <section class="hero">
        <div class="container hero-grid">
          <div>
            <span class="hero-eyebrow">★ SISTEM KATALOG TENANT KANTIN UNUSA</span>
            <h1>Kenali tenantnya.<br><span>Temukan menu favoritmu.</span></h1>
            <p>Jelajahi cita rasa kantin Kampus A, B, dan C UNUSA dalam satu tempat. Lihat denah lokasi stan, daftar menu lengkap, survei kepuasan, dan ulasan jujur dari sivitas.</p>
            <div class="hero-cta">
              <button class="btn btn-primary btn-lg" onclick="document.getElementById('denah-section').scrollIntoView({behavior:'smooth'})">Jelajahi Denah Tenant &darr;</button>
              <button class="btn btn-yellow btn-lg" onclick="navigate('login')">Masuk &amp; Beri Ulasan</button>
            </div>
            <div class="stats-strip">
              <div class="stat-mini"><strong>3</strong><span>Kampus UNUSA</span></div>
              <div class="stat-mini"><strong>${DB.tenants.length}</strong><span>Tenant Aktif</span></div>
              <div class="stat-mini"><strong>${DB.menus.filter(m => m.verified).length}</strong><span>Menu Terverifikasi</span></div>
              <div class="stat-mini"><strong>${DB.reviews.length}</strong><span>Ulasan Sivitas</span></div>
            </div>
          </div>

          ${featured ? `
          <div class="hero-showcase">
            <span class="showcase-tag">★ Pilihan Komunitas ${featured.campus}</span>
            ${featured.images.length ? `
            <div class="showcase-photo" onclick="navigate('tenant', { selectedTenantId: ${featured.id} })" title="${escapeHtml(featured.name)}">
              <img class="showcase-photo-img" src="${escapeHtml(featured.images[0])}" alt="${escapeHtml(featured.name)}" onerror="this.parentElement.classList.add('no-photo'); this.remove();" />
              ${featured.images.length > 1 ? `<span class="tenant-cover-badge">+${featured.images.length - 1} foto lainnya</span>` : ''}
            </div>` : `
            <div class="showcase-visual">
              <div style="font-size:15px; font-weight:700; color:#ffffff;">Katalog Digital Kantin UNUSA</div>
              <div style="font-size:13px; color:#d1fae5; max-width:300px;">
                Denah interaktif, harga transparan, survei kepuasan kuisioner, dan ulasan detail dari sivitas UNUSA.
              </div>
            </div>`}
            <div class="showcase-card">
              <div>
                <small>FAVORIT DI ${featured.campus.toUpperCase()} • STAN ${featured.code}</small>
                <h3>${escapeHtml(featured.name)}</h3>
                <div style="font-size:13px; color:var(--text-muted);">
                  <span class="rating-star">★ ${getTenantRating(featured.id).avg}</span> &bull; ${getTenantMenus(featured.id).length} menu
                </div>
              </div>
              <button class="btn btn-primary btn-sm" onclick="navigate('tenant', { selectedTenantId: ${featured.id} })">Lihat Menu &rarr;</button>
            </div>
          </div>` : ''}
        </div>
      </section>
    `}

    <section class="section" id="denah-section">
      <div class="container">
        <div class="section-head">
          <div>
            <h2>Denah Tata Letak Tenant Kantin</h2>
            <p>Pilih kampus di bawah ini, lalu klik langsung kotak stan pada denah untuk melihat menu dan survei kepuasan.</p>
          </div>
          <span class="badge badge-green">Klik stan pada denah untuk masuk</span>
        </div>

        <div class="campus-tabs">
          ${['Kampus A', 'Kampus B', 'Kampus C'].map((c, idx) => `
            <div class="campus-tab ${STATE.selectedCampus === c ? 'active' : ''}" onclick="STATE.selectedCampus='${c}'; STATE.selectedCategory='Semua'; persistSession(); render();">
              <div>
                <strong style="font-size:17px; display:block;">${c}</strong>
                <span class="campus-sub" style="font-size:13px;">${campusCounts[c]} Tenant Kantin</span>
              </div>
              <div class="campus-badge-letter">${['A','B','C'][idx]}</div>
            </div>
          `).join('')}
        </div>

        <div class="floorplan-box">
          <div class="floorplan-header">
            <div>
              <strong style="font-size:16px; color:var(--green-900);">Denah Interaktif — ${STATE.selectedCampus} (${campusTenants.length} Stan)</strong>
              <div style="font-size:12px; color:var(--text-muted);">Lihat letak pintu masuk &amp; area meja • Klik salah satu stan untuk membuka menu</div>
            </div>
            <div class="floorplan-legend">
              <span><span class="legend-dot" style="background:var(--green-800);"></span>Stan Kantin</span>
              <span><span class="legend-dot" style="background:var(--yellow-400);"></span>Meja &amp; Kursi</span>
              <span><span class="legend-dot" style="background:transparent; border:2px solid var(--green-800);"></span>Pintu</span>
            </div>
          </div>
          <div class="floorplan-map">${renderFloorplanCanvas(STATE.selectedCampus, 'public')}</div>
        </div>

        <div class="filter-bar">
          <input class="input search-input" placeholder="Cari nama tenant, kode stan (A-01), atau kategori..." value="${escapeHtml(STATE.searchQuery)}" oninput="STATE.searchQuery=this.value; render();" />
          <select class="select" onchange="STATE.selectedCategory=this.value; render();">
            ${categories.map(cat => `<option value="${escapeHtml(cat)}" ${STATE.selectedCategory === cat ? 'selected' : ''}>Kategori: ${escapeHtml(cat)}</option>`).join('')}
          </select>
        </div>

        <div class="tenant-grid">
          ${filteredTenants.map(t => {
            const rt = getTenantRating(t.id);
            const mCount = getTenantMenus(t.id).length;
            const hasImg = t.images && t.images.length > 0;
            return `
              <div class="card tenant-card">
                ${hasImg ? `
                  <div class="tenant-cover-wrap" onclick="navigate('tenant', { selectedTenantId: ${t.id} })" style="cursor:pointer;">
                    <img class="tenant-cover-img" src="${escapeHtml(t.images[0])}" alt="${escapeHtml(t.name)}" />
                    ${t.images.length > 1 ? `<span class="tenant-cover-badge">+${t.images.length - 1} foto lainnya</span>` : ''}
                  </div>
                ` : ''}
                <div class="tenant-card-body">
                  <div class="tenant-card-top">
                    <span class="badge badge-green">${escapeHtml(t.campus)} &bull; ${escapeHtml(t.code)}</span>
                    <span class="badge badge-yellow">${escapeHtml(t.status)}</span>
                  </div>
                  <h3>${escapeHtml(t.name)}</h3>
                  <div style="font-size:13px; color:var(--text-muted); margin-bottom:8px;">${escapeHtml(t.category)} &bull; Pengelola: ${escapeHtml(t.owner)}</div>
                  <p style="font-size:13px; color:var(--text-light); min-height:40px; margin-bottom:10px;">${escapeHtml(t.desc)}</p>
                  <div class="tenant-card-footer">
                    <div style="font-size:13px;">
                      <span class="rating-star">★ ${rt.avg}</span>
                      <span style="color:var(--text-muted);">(${rt.count} ulasan) &bull; ${mCount} menu</span>
                    </div>
                    <button class="btn btn-primary btn-sm" onclick="navigate('tenant', { selectedTenantId: ${t.id} })">Lihat Tenant &rarr;</button>
                  </div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    </section>

    <section class="section" id="faq-section" style="background:var(--white); border-top:1px solid var(--border);">
      <div class="container">
        <div class="section-head">
          <div>
            <h2>Yang Sering Ditanyakan</h2>
            <p>Kenali cara mengakses katalog tenant dan berkontribusi dalam evaluasi kantin UNUSA.</p>
          </div>
        </div>
        <div class="faq-grid">
          <div class="card">
            <h4 style="color:var(--green-900); margin-bottom:8px;">Apakah perlu masuk untuk melihat menu?</h4>
            <p style="font-size:14px; color:var(--text-muted);">Tidak perlu. Pengunjung dapat langsung menjelajahi denah tenant, melihat daftar menu, harga, dan membaca ulasan secara publik.</p>
          </div>
          <div class="card">
            <h4 style="color:var(--green-900); margin-bottom:8px;">Siapa yang dapat menulis ulasan &amp; survei?</h4>
            <p style="font-size:14px; color:var(--text-muted);">Pembeli (Mahasiswa, Karyawan, dan Dosen) yang telah mendaftar dan login menggunakan username serta password akun.</p>
          </div>
          <div class="card">
            <h4 style="color:var(--green-900); margin-bottom:8px;">Apakah bisa memesan makanan lewat katalog?</h4>
            <p style="font-size:14px; color:var(--text-muted);">Sistem ini berfokus pada informasi denah tenant, katalog menu, survei kepuasan, rating, dan ulasan tanpa fitur transaksi pembayaran.</p>
          </div>
        </div>
      </div>
    </section>

    ${renderFooter()}
  `;
}

// ===== VIEW 2: DETAIL TENANT (GALERI FOTO TENANT DI ATAS NAMA + MENU TANPA GAMBAR/EMOT) =====
function renderTenantDetail() {
  const tenant = DB.tenants.find(t => t.id === Number(STATE.selectedTenantId)) || DB.tenants[0];
  if (!tenant) return `${renderNavbar()}<div class="container section">Tenant tidak ditemukan.</div>`;

  const menus = getTenantMenus(tenant.id, true);
  const rt = getTenantRating(tenant.id);
  const surveys = DB.surveys.filter(s => s.tenantId === tenant.id);

  const filterCat = STATE.menuCatFilter || 'Semua';
  const shownMenus = filterCat === 'Semua' ? menus : menus.filter(m => m.category === filterCat);

  return `
    ${renderNavbar()}
    <div class="container section">
      <div class="breadcrumb">
        <a onclick="navigate('landing')">Beranda</a> /
        <span>${escapeHtml(tenant.campus)}</span> /
        <strong>${escapeHtml(tenant.name)}</strong>
      </div>

      <div class="tenant-hero">
        ${tenant.images && tenant.images.length ? `
          <div class="tenant-gallery-strip">
            ${tenant.images.map(img => `<img class="tenant-gallery-img" src="${escapeHtml(img)}" alt="${escapeHtml(tenant.name)}" />`).join('')}
          </div>
        ` : ''}

        <div class="tenant-hero-grid">
          <div>
            <div style="display:flex; gap:8px; margin-bottom:10px; flex-wrap:wrap;">
              <span class="badge badge-green">${escapeHtml(tenant.status)}</span>
              <span class="badge badge-yellow">${escapeHtml(tenant.category)}</span>
              <span class="badge badge-gray">Stan ${escapeHtml(tenant.code)}</span>
            </div>
            <h1 style="font-size:32px; color:var(--green-900); margin-bottom:8px;">${escapeHtml(tenant.name)}</h1>
            <p style="color:var(--text-muted); margin-bottom:16px;">${escapeHtml(tenant.desc)}</p>
            <div style="display:flex; flex-wrap:wrap; gap:18px; font-size:13px; color:var(--text-muted);">
              <span>📍 ${escapeHtml(tenant.campus)} • Stan ${escapeHtml(tenant.code)}</span>
              <span>🕒 ${escapeHtml(tenant.hours)}</span>
              <span>👤 Pengelola: <strong>${escapeHtml(tenant.owner)}</strong></span>
            </div>
          </div>

          <div style="background:var(--green-50); border:1px solid var(--green-100); border-radius:16px; padding:20px; display:flex; flex-direction:column; justify-content:space-between;">
            <div>
              <div style="font-size:12px; font-weight:700; color:var(--green-800);">PENILAIAN &amp; SURVEI TENANT</div>
              <div style="display:flex; align-items:baseline; gap:10px; margin:8px 0;">
                <span style="font-size:36px; font-weight:800; color:var(--green-900);">${rt.avg}</span>
                <span class="rating-star" style="font-size:18px;">★★★★★</span>
                <span style="font-size:13px; color:var(--text-muted);">(${rt.count} ulasan • ${surveys.length} survei)</span>
              </div>
              <p style="font-size:13px; color:var(--text-muted); margin-bottom:16px;">Bantu tingkatkan kualitas penyajian, kebersihan, dan layanan tenant ini melalui survei kepuasan.</p>
            </div>
            <button class="btn btn-yellow" onclick="requireBuyerLogin('survey-form', { selectedTenantId: ${tenant.id} })">
              📋 Isi Survei Kepuasan Tenant
            </button>
          </div>
        </div>
      </div>

      <div class="section-head">
        <div>
          <h2>Daftar Menu ${escapeHtml(tenant.name)}</h2>
          <p>Klik salah satu menu untuk melihat detail, ringkasan rating, dan ulasan pembeli.</p>
        </div>
        <div class="chip-group">
          ${['Semua', 'Makanan', 'Minuman', 'Jajan'].map(c => `
            <button class="chip ${filterCat === c ? 'active' : ''}" onclick="STATE.menuCatFilter='${c}'; render();">${c}</button>
          `).join('')}
        </div>
      </div>

      <!-- MENU CARD BERSIH TANPA ELEMEN GAMBAR/EMOT -->
      <div class="menu-grid">
        ${shownMenus.length ? shownMenus.map(m => {
          const mr = getMenuRating(m.id);
          return `
            <div class="menu-card" onclick="navigate('menu', { selectedMenuId: ${m.id}, selectedTenantId: ${tenant.id}, reviewStarFilter: 0 })">
              <div>
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
                  <span class="badge badge-green">${escapeHtml(m.category)}</span>
                  <span style="font-size:13px;"><span class="rating-star">★ ${mr.avg}</span> (${mr.count})</span>
                </div>
                <h3 style="font-size:18px; color:var(--green-900); margin-bottom:6px;">${escapeHtml(m.name)}</h3>
                <p style="font-size:13.5px; color:var(--text-muted); margin-bottom:16px;">${escapeHtml(m.desc)}</p>
              </div>
              <div style="display:flex; justify-content:space-between; align-items:center; padding-top:12px; border-top:1px solid var(--border);">
                <span class="price">${formatRp(m.price)}</span>
                <span style="font-size:13px; font-weight:700; color:var(--green-700);">Lihat Ulasan &rarr;</span>
              </div>
            </div>
          `;
        }).join('') : `<div class="card" style="grid-column:1/-1; text-align:center; color:var(--text-muted);">Belum ada menu terverifikasi pada kategori ini.</div>`}
      </div>
    </div>
    ${renderFooter()}
  `;
}

// ===== VIEW 3: DETAIL MENU (TANPA GAMBAR/EMOT + LABEL "RINGKASAN RATING") =====
function renderMenuDetail() {
  const menu = DB.menus.find(m => m.id === Number(STATE.selectedMenuId)) || DB.menus[0];
  if (!menu) return `${renderNavbar()}<div class="container section">Menu tidak ditemukan.</div>`;
  const tenant = DB.tenants.find(t => t.id === menu.tenantId) || DB.tenants[0];
  const allReviews = getMenuReviews(menu.id);
  const mr = getMenuRating(menu.id);

  const dist = [5, 4, 3, 2, 1].map(star => ({
    star,
    count: allReviews.filter(r => r.rating === star).length
  }));

  const shownReviews = STATE.reviewStarFilter === 0
    ? allReviews
    : allReviews.filter(r => r.rating === STATE.reviewStarFilter);

  return `
    ${renderNavbar()}
    <div class="container section">
      <div class="breadcrumb">
        <a onclick="navigate('landing')">Beranda</a> /
        <a onclick="navigate('tenant', { selectedTenantId: ${tenant.id} })">${escapeHtml(tenant.name)}</a> /
        <strong>${escapeHtml(menu.name)}</strong>
      </div>

      <div class="card" style="padding:28px; margin-bottom:28px;">
        <div style="display:flex; gap:8px; margin-bottom:10px; flex-wrap:wrap;">
          <span class="badge badge-green">${escapeHtml(menu.category)}</span>
          <span class="badge badge-yellow">Tersedia</span>
          <span class="badge badge-gray">${escapeHtml(tenant.name)} • ${escapeHtml(tenant.code)}</span>
        </div>
        <h1 style="font-size:32px; color:var(--green-900); margin-bottom:6px;">${escapeHtml(menu.name)}</h1>
        <div class="price" style="font-size:24px; margin-bottom:12px;">${formatRp(menu.price)}</div>
        <p style="color:var(--text-muted); margin-bottom:22px; max-width:740px;">${escapeHtml(menu.desc)}</p>
        <div style="display:flex; gap:12px; flex-wrap:wrap;">
          <button class="btn btn-primary" onclick="requireBuyerLogin('review-form', { selectedMenuId: ${menu.id}, selectedTenantId: ${tenant.id} })">
            ✍️ Tulis Ulasan Menu Ini
          </button>
          <button class="btn btn-outline" onclick="requireBuyerLogin('survey-form', { selectedTenantId: ${tenant.id} })">
            📋 Survei Kepuasan Tenant
          </button>
        </div>
      </div>

      <div class="review-layout">
        <div class="gmaps-summary">
          <div style="font-size:12px; font-weight:700; color:var(--green-800); margin-bottom:10px;">RINGKASAN RATING</div>
          <div class="gmaps-score-row">
            <div class="gmaps-big-num">${mr.avg}</div>
            <div>
              <div class="rating-star" style="font-size:20px;">★★★★★</div>
              <div style="font-size:13px; color:var(--text-muted);">${allReviews.length} ulasan publik</div>
            </div>
          </div>

          ${dist.map(d => {
            const pct = allReviews.length ? Math.round((d.count / allReviews.length) * 100) : 0;
            return `
              <div class="bar-row">
                <span style="width:16px; font-weight:700;">${d.star}</span>
                <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
                <span style="width:26px; text-align:right; color:var(--text-muted);">${d.count}</span>
              </div>
            `;
          }).join('')}

          <div style="margin-top:18px; padding-top:16px; border-top:1px solid var(--border); font-size:13px; color:var(--text-muted);">
            <strong>Indikator Kualitas:</strong>
            <div style="display:flex; justify-content:space-between; margin-top:8px;"><span>Rasa makanan</span><strong style="color:var(--green-800);">4,8 / 5</strong></div>
            <div style="display:flex; justify-content:space-between; margin-top:4px;"><span>Penyajian makanan</span><strong style="color:var(--green-800);">4,7 / 5</strong></div>
            <div style="display:flex; justify-content:space-between; margin-top:4px;"><span>Kebersihan</span><strong style="color:var(--green-800);">4,9 / 5</strong></div>
          </div>
        </div>

        <div>
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px; flex-wrap:wrap; gap:10px;">
            <h3 style="color:var(--green-900);">Ulasan Pembeli (${shownReviews.length})</h3>
            <div class="chip-group">
              <button class="chip ${STATE.reviewStarFilter === 0 ? 'active' : ''}" onclick="STATE.reviewStarFilter=0; render();">Semua</button>
              ${[5,4,3,2,1].map(s => `
                <button class="chip ${STATE.reviewStarFilter === s ? 'active' : ''}" onclick="STATE.reviewStarFilter=${s}; render();">${s} ★</button>
              `).join('')}
            </div>
          </div>

          ${shownReviews.length ? shownReviews.map(r => `
            <div class="shopee-review-card">
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <div style="display:flex; align-items:center; gap:10px;">
                  <div class="avatar">${getInitials(r.userName)}</div>
                  <div>
                    <strong style="font-size:14px;">${escapeHtml(r.userName)}</strong>
                    <div style="font-size:12px; color:var(--text-muted);">Sivitas UNUSA &bull; ${escapeHtml(r.date)}</div>
                  </div>
                </div>
                <div class="rating-star">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</div>
              </div>

              <div class="shopee-tags">
                <span class="shopee-tag">Rasa makanan: <strong>${escapeHtml(r.rasa)}</strong></span> &bull;
                <span class="shopee-tag">Penyajian makanan: <strong>${escapeHtml(r.penyajian)}</strong></span> &bull;
                <span class="shopee-tag">Kebersihan: <strong>${escapeHtml(r.kebersihan)}</strong></span> &bull;
                <span class="shopee-tag">Porsi: <strong>${escapeHtml(r.porsi)}</strong></span> &bull;
                <span class="shopee-tag">Harga: <strong>${escapeHtml(r.harga)}</strong></span>
              </div>

              <p style="font-size:14px; color:var(--text-main);">${escapeHtml(r.comment)}</p>
            </div>
          `).join('') : `
            <div class="card" style="text-align:center; padding:36px; color:var(--text-muted);">
              Belum ada ulasan untuk filter ini. Jadilah yang pertama mengulas menu ini!
            </div>
          `}
        </div>
      </div>
    </div>
    ${renderFooter()}
  `;
}

// ===== VIEW 4: FORM TULIS ULASAN (PEMBELI) =====
function renderReviewForm() {
  const menu = DB.menus.find(m => m.id === Number(STATE.selectedMenuId)) || DB.menus[0];
  const tenant = DB.tenants.find(t => t.id === menu.tenantId) || DB.tenants[0];

  return `
    ${renderNavbar()}
    <div class="container section" style="max-width:820px;">
      <div class="card" style="padding:30px;">
        <span class="badge badge-green" style="margin-bottom:10px;">FORMULIR ULASAN MENU</span>
        <h2 style="color:var(--green-900); margin-bottom:4px;">Ceritakan Pengalamanmu</h2>
        <p style="color:var(--text-muted); font-size:14px; margin-bottom:22px;">
          Mengulas: <strong>${escapeHtml(menu.name)}</strong> — ${escapeHtml(tenant.name)} (${escapeHtml(tenant.campus)})
        </p>

        <form onsubmit="submitReview(event)">
          <div class="form-group">
            <label>Rating Keseluruhan *</label>
            <input type="hidden" id="rev-rating" value="5" />
            <div class="star-picker" id="star-picker">
              ${[1,2,3,4,5].map(n => `<span class="lit" onclick="setReviewStar(${n})">★</span>`).join('')}
            </div>
          </div>

          <div style="display:grid; grid-template-columns:1fr 1fr; gap:14px;">
            <div class="form-group">
              <label>Rasa Makanan</label>
              <select class="select" id="rev-rasa">
                <option value="Enak">Enak</option>
                <option value="Cukup">Cukup</option>
                <option value="Kurang enak">Kurang enak</option>
              </select>
            </div>
            <div class="form-group">
              <label>Penyajian Makanan</label>
              <select class="select" id="rev-penyajian">
                <option value="Rapi">Rapi</option>
                <option value="Cukup">Cukup</option>
                <option value="Kurang rapi">Kurang rapi</option>
              </select>
            </div>
            <div class="form-group">
              <label>Kebersihan Makanan</label>
              <select class="select" id="rev-kebersihan">
                <option value="Bersih">Bersih</option>
                <option value="Cukup">Cukup</option>
                <option value="Kurang bersih">Kurang bersih</option>
              </select>
            </div>
            <div class="form-group">
              <label>Porsi Makanan</label>
              <select class="select" id="rev-porsi">
                <option value="Pas">Pas</option>
                <option value="Banyak">Banyak</option>
                <option value="Kurang">Kurang</option>
              </select>
            </div>
          </div>

          <div class="form-group">
            <label>Kesesuaian Harga</label>
            <select class="select" id="rev-harga">
              <option value="Sesuai">Sesuai</option>
              <option value="Cukup">Cukup</option>
              <option value="Kurang sesuai">Kurang sesuai</option>
            </select>
          </div>

          <div class="form-group">
            <label>Komentar Ulasan * (Minimal 15 karakter)</label>
            <textarea class="textarea" id="rev-comment" rows="4" required minlength="15" placeholder="Ceritakan rasa, porsi, atau saran untuk menu ini..."></textarea>
          </div>

          <div style="display:flex; gap:12px; justify-content:flex-end;">
            <button type="button" class="btn btn-outline" onclick="navigate('menu', { selectedMenuId: ${menu.id} })">Batal</button>
            <button type="submit" class="btn btn-primary">✔ Kirim Ulasan</button>
          </div>
        </form>
      </div>
    </div>
    ${renderFooter()}
  `;
}

function setReviewStar(val) {
  document.getElementById('rev-rating').value = val;
  document.querySelectorAll('#star-picker span').forEach((el, idx) => el.classList.toggle('lit', idx < val));
}

async function submitReview(e) {
  e.preventDefault();
  const menu = DB.menus.find(m => m.id === Number(STATE.selectedMenuId));
  try {
    const res = await fetch('api/api.php?action=add_review', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tenantId: menu.tenantId,
        menuId: menu.id,
        userId: STATE.currentUser.id,
        userName: STATE.currentUser.fullName,
        rating: Number(document.getElementById('rev-rating').value),
        rasa: document.getElementById('rev-rasa').value,
        penyajian: document.getElementById('rev-penyajian').value,
        kebersihan: document.getElementById('rev-kebersihan').value,
        porsi: document.getElementById('rev-porsi').value,
        harga: document.getElementById('rev-harga').value,
        comment: document.getElementById('rev-comment').value.trim()
      })
    });
    const data = await res.json();
    if (data.status !== 'ok') throw new Error(data.message);
    await syncFromMySQL(false);
    showToast('✔ Terima kasih! Ulasan berhasil disimpan ke database.');
    navigate('menu', { selectedMenuId: menu.id, reviewStarFilter: 0 });
  } catch (err) {
    showToast('Gagal menyimpan ulasan: ' + err.message);
  }
}

// ===== VIEW 5: FORM SURVEI KEPUASAN (KUISIONER GAYA GOOGLE FORM LIKERT 1-5) =====
function renderSurveyForm() {
  const tenant = DB.tenants.find(t => t.id === Number(STATE.selectedTenantId)) || DB.tenants[0];

  return `
    ${renderNavbar()}
    <div class="container section">
      <div class="gform-wrap">
        <div class="gform-header-card">
          <span class="badge badge-yellow" style="margin-bottom:10px;">SURVEI KEPUASAN TENANT KANTIN</span>
          <h2 class="gform-title">Evaluasi Layanan — ${escapeHtml(tenant.name)}</h2>
          <p style="font-size:14px; color:var(--text-muted);">
            ${escapeHtml(tenant.campus)} • Stan ${escapeHtml(tenant.code)}. Penilaian kualitas makanan, harga, kebersihan, kecepatan, dan layanan tenant.
          </p>
          <div class="gform-legend">
            <strong>Keterangan Skala Penilaian:</strong><br>
            ${SURVEY_SCALE_LABELS.map((l, i) => `${i + 1} = ${l}`).join('<br>')}
          </div>
        </div>

        <form onsubmit="submitSurvey(event)" style="display:flex; flex-direction:column; gap:16px;">
          ${SURVEY_QUESTIONS.map(q => `
            <div class="gform-q-card">
              <div class="gform-q-title">${escapeHtml(q.text)}<span class="req">*</span></div>
              <div class="likert-scale">
                ${[1, 2, 3, 4, 5].map(val => `
                  <label class="likert-option">
                    <span>${val}</span>
                    <input type="radio" name="${q.key}" value="${val}" required />
                  </label>
                `).join('')}
              </div>
              <div class="likert-endpoints">
                <span>${SURVEY_SCALE_LABELS[0]}</span>
                <span>${SURVEY_SCALE_LABELS[4]}</span>
              </div>
            </div>
          `).join('')}

          <div class="gform-q-card">
            <div class="gform-q-title">Saran spesifik untuk ${escapeHtml(tenant.name)}</div>
            <textarea class="textarea" id="srv-saran" rows="4" style="width:100%;" placeholder="Tulis saran yang membangun untuk tenant ini, misalnya menu, rasa, kebersihan, atau pelayanan..."></textarea>
          </div>

          <div class="gform-actions">
            <button type="button" class="btn btn-outline" onclick="goBack()">Batal</button>
            <button type="submit" class="btn btn-primary btn-lg">✔ Kirim Survei Kepuasan</button>
          </div>
        </form>
      </div>
    </div>
    ${renderFooter()}
  `;
}

async function submitSurvey(e) {
  e.preventDefault();
  const answers = {};
  SURVEY_QUESTIONS.forEach(q => {
    const el = document.querySelector(`input[name="${q.key}"]:checked`);
    answers[q.key] = el ? Number(el.value) : 0;
  });
  // Skor kelompok (kompatibel dengan kolom lama di database) = rata-rata pertanyaan pada kelompok tsb.
  const groupScore = (g) => {
    const vals = SURVEY_QUESTIONS.filter(q => q.group === g).map(q => answers[q.key]).filter(v => v > 0);
    return vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : 3;
  };
  try {
    const res = await fetch('api/api.php?action=add_survey', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tenantId: Number(STATE.selectedTenantId),
        userId: STATE.currentUser.id,
        userName: STATE.currentUser.fullName,
        answers,
        penyajian: groupScore('penyajian'),
        layanan: groupScore('layanan'),
        kebersihan: groupScore('kebersihan'),
        kecepatan: groupScore('kecepatan'),
        saran: document.getElementById('srv-saran').value.trim() || '-'
      })
    });
    const data = await res.json();
    if (data.status !== 'ok') throw new Error(data.message);
    await syncFromMySQL(false);
    showToast('✔ Survei kepuasan berhasil dikirim & tercatat di Monev!');
    navigate('tenant', { selectedTenantId: Number(STATE.selectedTenantId) });
  } catch (err) {
    showToast('Gagal mengirim survei: ' + err.message);
  }
}

// ===== VIEW 6: LOGIN =====
function renderLogin() {
  return `
    <div class="auth-wrapper">
      <div class="auth-left">
        <div>
          <button class="btn btn-sm" style="background:rgba(255,255,255,0.14); color:white;" onclick="navigate('landing')">← Kembali ke Beranda</button>
          <div style="margin-top:36px; font-size:12px; letter-spacing:1.2px; color:var(--yellow-400); font-weight:700;">RUANG RASA SIVITAS UNUSA</div>
          <h1>Satu akun.<br>Banyak cerita<br>di meja kantin.</h1>
          <p class="auth-lead">Bagikan pengalaman, isi survei kepuasan, kelola menu tenant, dan bantu kantin kampus UNUSA terus berkembang.</p>
        </div>
        <div style="font-size:12px; color:#a7f3d0;">KANTIN-KU • Terhubung MySQL (phpMyAdmin).</div>
      </div>

      <div class="auth-right">
        <h2 style="font-size:28px; color:var(--green-900); margin-bottom:6px;">Selamat Datang Kembali</h2>
        <p style="font-size:14px; color:var(--text-muted); margin-bottom:20px;">Masuk dengan username atau email Anda. Peran akun dikenali otomatis oleh sistem.</p>

        <form onsubmit="handleLogin(event)">
          <div class="form-group">
            <label>Username atau Email *</label>
            <input class="input" id="login-user" required autocomplete="username" placeholder="Masukkan username atau email" />
          </div>
          <div class="form-group">
            <label>Password *</label>
            <input class="input" type="password" id="login-pass" required autocomplete="current-password" placeholder="Masukkan password" />
          </div>
          <button type="submit" class="btn btn-primary btn-lg" style="width:100%;">Masuk ke Katalog →</button>
        </form>

        ${STATE.loginRole === 'pembeli' ? `
          <div style="display:flex; align-items:center; gap:10px; margin:16px 0 12px; color:var(--text-muted); font-size:12px;">
            <div style="flex:1; height:1px; background:var(--border);"></div>
            <span>atau lanjutkan dengan</span>
            <div style="flex:1; height:1px; background:var(--border);"></div>
          </div>
          <div id="google-signin-wrapper" style="display:flex; justify-content:center; min-height:42px;"></div>
        ` : ''}

        <div style="text-align:center; margin-top:16px; font-size:14px; color:var(--text-muted);">
          Belum punya akun? <a style="color:var(--green-700); font-weight:700; cursor:pointer;" onclick="navigate('register')">Daftar Akun Sekarang</a>
        </div>
        <div id="google-signin-wrapper" style="display:flex; justify-content:center; min-height:42px;"></div>

        <div style="text-align:center; margin-top:16px; font-size:14px; color:var(--text-muted);">
          Belum punya akun? <a style="color:var(--green-700); font-weight:700; cursor:pointer;" onclick="navigate('register')">Daftar Akun Sekarang</a>
        </div>
      </div>
    </div>
  `;
}

function applyLoginSuccess(user) {
  STATE.currentUser = user;
  showToast(`Selamat datang, ${user.fullName}!`);
  if (user.role === 'admin') {
    navigate('admin');
  } else if (user.role === 'penjual') {
    navigate('seller');
  } else if (STATE.pendingRedirect) {
    const { view, params } = STATE.pendingRedirect;
    STATE.pendingRedirect = null;
    navigate(view, params);
  } else {
    navigate('landing');
  }
}

async function doLogin(identifier, password, role) {
  try {
    const res = await fetch('api/api.php?action=login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier, password })
    });
    const data = await res.json();
    if (data.status !== 'ok') {
      showToast(data.message || 'Login gagal.');
      return;
    }
    applyLoginSuccess(data.user);
  } catch (err) {
    showToast('Gagal menghubungi server login.');
  }
}

function initGoogleLoginButton(attempt = 0) {
  const wrapper = document.getElementById('google-signin-wrapper');
  if (!wrapper) return;

  if (typeof google === 'undefined' || !google.accounts || !google.accounts.id) {
    if (attempt < 15) {
      setTimeout(() => initGoogleLoginButton(attempt + 1), 200);
    }
    return;
  }

  google.accounts.id.initialize({
    client_id: GOOGLE_CLIENT_ID,
    callback: handleGoogleCredentialResponse
  });

  wrapper.innerHTML = '';
  google.accounts.id.renderButton(wrapper, {
    theme: 'outline',
    size: 'large',
    text: 'continue_with',
    shape: 'rectangular',
    width: 320
  });
}

async function handleGoogleCredentialResponse(response) {
  try {
    const res = await fetch('api/api.php?action=google_login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        credential: response.credential
      })
    });
    const data = await res.json();
    if (data.status !== 'ok') {
      showToast(data.message || 'Login dengan Google gagal.');
      return;
    }
    applyLoginSuccess(data.user);
  } catch (err) {
    console.error(err);
    showToast('Gagal menghubungi server untuk login Google.');
  }
}

function quickLogin(username, password, role) {
  STATE.loginRole = role;
  doLogin(username, password, role);
}

function handleLogin(e) {
  e.preventDefault();
  doLogin(
    document.getElementById('login-user').value.trim(),
    document.getElementById('login-pass').value
  );
}

// ===== VIEW 7: REGISTRASI AKUN =====
function renderRegister() {
  return `
    <div class="auth-wrapper">
      <div class="auth-left">
        <div>
          ${renderBackButton('back-btn-light')}
          <div class="auth-eyebrow">DAFTAR AKUN BARU</div>
          <h1>Bergabung dengan<br>komunitas rasa<br>UNUSA.</h1>
          <p class="auth-lead">Daftar sebagai Pembeli untuk memberi ulasan &amp; survei kepuasan, atau sebagai Penjual Kantin untuk mengelola menu stan Anda.</p>
        </div>
        <div class="auth-foot">Akun baru langsung tersimpan di tabel users (phpMyAdmin).</div>
      </div>

      <div class="auth-right">
        <h2 style="font-size:26px; color:var(--green-900); margin-bottom:4px;">Daftar Akun KANTIN-KU</h2>
        <p style="font-size:14px; color:var(--text-muted); margin-bottom:20px;">Lengkapi formulir berikut untuk membuat akun baru.</p>

        <form onsubmit="handleRegister(event)">
          <div class="form-group"><label>Nama Lengkap *</label><input class="input" id="reg-name" required placeholder="Contoh: Irsyad Prasista R." /></div>
          <div class="form-group"><label>Email / Gmail Pribadi *</label><input class="input" type="email" id="reg-email" required placeholder="nama@gmail.com" /></div>
          <div class="form-group"><label>Username *</label><input class="input" id="reg-username" required placeholder="Contoh: irsyad.unusa" /></div>
          <div class="form-row-2">
            <div class="form-group"><label>Password Baru *</label><input class="input" type="password" id="reg-pass" required minlength="6" placeholder="Min. 6 karakter" /></div>
            <div class="form-group"><label>Validasi Password *</label><input class="input" type="password" id="reg-pass2" required minlength="6" placeholder="Ulangi password" /></div>
          </div>
          <div class="form-group">
            <label>Pilih Peran (Role) *</label>
            <select class="select" id="reg-role" onchange="document.getElementById('reg-tenant-box').style.display = this.value === 'penjual' ? 'block' : 'none'">
              <option value="pembeli">Pembeli (Mahasiswa / Karyawan / Dosen)</option>
              <option value="penjual">Penjual Kantin</option>
            </select>
          </div>
          <div class="form-group" id="reg-tenant-box" style="display:none;">
            <label>Pilih Tenant yang Dikelola</label>
            <select class="select" id="reg-tenant">
              ${DB.tenants.map(t => `<option value="${t.id}">${escapeHtml(t.code)} — ${escapeHtml(t.name)} (${escapeHtml(t.campus)})</option>`).join('')}
            </select>
          </div>
          <button type="submit" class="btn btn-primary btn-lg" style="width:100%;">Daftar Akun &rarr;</button>
        </form>

        <div style="text-align:center; margin-top:16px; font-size:14px; color:var(--text-muted);">
          Sudah punya akun? <a style="color:var(--green-700); font-weight:700; cursor:pointer;" onclick="navigate('login')">Masuk di sini</a>
        </div>
      </div>
    </div>
  `;
}

async function handleRegister(e) {
  e.preventDefault();
  const pass = document.getElementById('reg-pass').value;
  const pass2 = document.getElementById('reg-pass2').value;
  if (pass !== pass2) {
    showToast('Validasi password tidak cocok!');
    return;
  }
  const role = document.getElementById('reg-role').value;
  try {
    const res = await fetch('api/api.php?action=register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: document.getElementById('reg-name').value.trim(),
        email: document.getElementById('reg-email').value.trim(),
        username: document.getElementById('reg-username').value.trim(),
        password: pass,
        role,
        tenantId: role === 'penjual' ? Number(document.getElementById('reg-tenant').value) : null
      })
    });
    const data = await res.json();
    if (data.status !== 'ok') throw new Error(data.message);
    showToast('✔ Registrasi berhasil! Silakan masuk dengan akun baru Anda.');
    navigate('login');
  } catch (err) {
    showToast(err.message || 'Gagal mendaftar.');
  }
}

// ===== VIEW 8: DASHBOARD PENJUAL KANTIN =====
function renderSellerDashboard() {
  const u = STATE.currentUser;
  if (!u || u.role !== 'penjual') { navigate('login'); return ''; }
  const tenant = DB.tenants.find(t => t.id === Number(u.tenantId || 1)) || DB.tenants[0];
  const myMenus = DB.menus.filter(m => m.tenantId === tenant.id);
  const myReviews = getTenantReviews(tenant.id);
  const mySurveys = DB.surveys.filter(s => s.tenantId === tenant.id);
  const editMenu = STATE.sellerEditMenuId ? myMenus.find(m => m.id === Number(STATE.sellerEditMenuId) && m.verified) || null : null;

  return `
    <div class="dashboard-shell">
      <aside class="sidebar">
        <div>
          <div class="brand" onclick="navigate('landing')">
            <div class="brand-logo"><img src="assets/logo-unusa.png" alt="Logo UNUSA" /></div>
            <div class="brand-text">
              <strong style="color:white;">KANTIN-KU</strong>
              <span style="color:#a7f3d0;">Ruang Penjual Kantin</span>
            </div>
          </div>
          <div class="sidebar-nav">
            <div class="sidebar-item ${STATE.sellerTab === 'menus' || (STATE.sellerTab === 'add' && editMenu) ? 'active' : ''}" onclick="setSellerTab('menus', { sellerEditMenuId: null })">🍽️ Menu Tenant Saya</div>
            <div class="sidebar-item ${STATE.sellerTab === 'add' && !editMenu ? 'active' : ''}" onclick="setSellerTab('add', { sellerEditMenuId: null })">➕ Ajukan Menu Baru</div>
            <div class="sidebar-item ${STATE.sellerTab === 'reviews' || STATE.sellerTab === 'survey-recap' ? 'active' : ''}" onclick="setSellerTab('reviews')">⭐ Ulasan &amp; Survei</div>
          </div>
        </div>
        <div>
          <button class="btn btn-sm" style="width:100%; background:rgba(255,255,255,0.1); color:white; margin-bottom:8px;" onclick="navigate('landing')">Lihat Katalog Publik</button>
          <button class="btn btn-sm btn-yellow" style="width:100%;" onclick="logout()">Keluar</button>
        </div>
      </aside>

      <main class="dash-main">
        ${renderBackButton('back-btn-dash')}
        <div style="margin-bottom:24px;">
          <span class="badge badge-green">${escapeHtml(tenant.campus)} • Stan ${escapeHtml(tenant.code)}</span>
          <h1 class="dash-title">${escapeHtml(tenant.name)}</h1>
          <p style="font-size:14px; color:var(--text-muted);">Pengelola: ${escapeHtml(u.fullName)} &bull; Menu baru yang diajukan langsung masuk ke database dan menunggu verifikasi Admin. Menu yang sudah terverifikasi dapat Anda edit kapan saja.</p>
        </div>

        <div class="kpi-grid">
          <div class="kpi-card"><small>Total Menu</small><h3>${myMenus.length}</h3></div>
          <div class="kpi-card"><small>Menunggu Verifikasi</small><h3 style="color:var(--yellow-600);">${myMenus.filter(m => !m.verified).length}</h3></div>
          <div class="kpi-card"><small>Total Ulasan</small><h3>${myReviews.length}</h3></div>
          <div class="kpi-card"><small>Rating Tenant</small><h3>★ ${getTenantRating(tenant.id).avg}</h3></div>
        </div>

        ${STATE.sellerTab === 'menus' ? `
          <div class="table-wrap scroll-x">
            <table>
              <thead><tr><th>Menu</th><th>Kategori</th><th>Harga</th><th>Status Verifikasi</th><th>Aksi</th></tr></thead>
              <tbody>
                ${myMenus.map(m => `
                  <tr>
                    <td><strong>${escapeHtml(m.name)}</strong><div style="font-size:12px; color:var(--text-muted);">${escapeHtml(m.desc)}</div></td>
                    <td>${escapeHtml(m.category)}</td>
                    <td><strong>${formatRp(m.price)}</strong></td>
                    <td><span class="badge ${m.verified ? 'badge-green' : 'badge-yellow'}">${m.verified ? 'Terverifikasi (Aktif)' : 'Menunggu Verifikasi Admin'}</span></td>
                    <td style="white-space:nowrap;">
                      ${m.verified
                        ? `<button type="button" class="btn btn-outline btn-sm" onclick="setSellerTab('add', { sellerEditMenuId: ${m.id} })">✎ Edit</button>`
                        : `<button type="button" class="btn btn-outline btn-sm" disabled title="Menu bisa diedit setelah diverifikasi Admin" style="opacity:.5; cursor:not-allowed;">✎ Edit</button>`}
                      <button type="button" class="btn btn-danger btn-sm" onclick="deleteMenu(${m.id})">Hapus</button>
                    </td>
                  </tr>
                `).join('') || `<tr><td colspan="5" style="text-align:center; color:var(--text-muted);">Belum ada menu.</td></tr>`}
              </tbody>
            </table>
          </div>
        ` : STATE.sellerTab === 'add' ? `
          <div class="card" style="max-width:640px;">
            <h3 style="color:var(--green-900); margin-bottom:6px;">${editMenu ? 'Edit Menu' : 'Formulir Pengajuan Menu Baru'}</h3>
            <p style="font-size:13px; color:var(--text-muted); margin-bottom:18px;">${editMenu
              ? 'Perubahan pada menu yang sudah terverifikasi langsung tersimpan ke database dan tampil di katalog.'
              : 'Menu baru akan disimpan ke tabel <code>menus</code> di phpMyAdmin dengan status <em>Menunggu Verifikasi</em>.'}</p>
            <form onsubmit="submitSellerMenu(event, ${tenant.id})">
              <div class="form-group"><label>Nama Menu *</label><input class="input" id="sm-name" required placeholder="Contoh: Nasi Bebek Sinjay" value="${editMenu ? escapeHtml(editMenu.name) : ''}" /></div>
              <div class="form-row-2">
                <div class="form-group">
                  <label>Kategori *</label>
                  <select class="select" id="sm-cat">${['Makanan', 'Minuman', 'Jajan'].map(c => `<option ${editMenu && editMenu.category === c ? 'selected' : ''}>${c}</option>`).join('')}</select>
                </div>
                <div class="form-group"><label>Harga (Rp) *</label><input class="input" type="number" min="0" id="sm-price" required placeholder="15000" value="${editMenu ? editMenu.price : ''}" /></div>
              </div>
              <div class="form-group"><label>Deskripsi Menu *</label><textarea class="textarea" id="sm-desc" rows="3" required placeholder="Jelaskan rasa, bahan utama, atau porsi...">${editMenu ? escapeHtml(editMenu.desc) : ''}</textarea></div>
              <div style="display:flex; gap:10px; flex-wrap:wrap;">
                <button type="submit" class="btn btn-primary">${editMenu ? '✔ Simpan Perubahan' : 'Kirim ke Admin untuk Verifikasi'}</button>
                ${editMenu ? `<button type="button" class="btn btn-outline" onclick="goBack()">Batal</button>` : ''}
              </div>
            </form>
          </div>
        ` : STATE.sellerTab === 'survey-recap' ? renderSurveyRecapPage(tenant.id, 'seller')
        : `
          ${renderTenantMonev(tenant.id, 'seller')}
        `}
      </main>
    </div>
  `;
}

async function submitSellerMenu(e, tenantId) {
  e.preventDefault();
  const editingId = STATE.sellerEditMenuId ? Number(STATE.sellerEditMenuId) : 0;
  try {
    const res = await fetch('api/api.php?action=save_menu', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: editingId,
        tenantId: Number(tenantId),
        name: document.getElementById('sm-name').value.trim(),
        category: document.getElementById('sm-cat').value,
        price: Number(document.getElementById('sm-price').value),
        desc: document.getElementById('sm-desc').value.trim(),
        verified: false
      })
    });
    const data = await res.json();
    if (data.status !== 'ok') throw new Error(data.message);
    STATE.sellerEditMenuId = null;
    STATE.sellerTab = 'menus';
    persistSession();
    await syncFromMySQL(true);
    showToast('✔ ' + data.message);
  } catch (err) {
    showToast((editingId ? 'Gagal menyimpan perubahan menu: ' : 'Gagal mengajukan menu: ') + err.message);
  }
}

// ===== VIEW 9: DASHBOARD ADMIN =====
function renderAdminDashboard() {
  if (!STATE.currentUser || STATE.currentUser.role !== 'admin') { navigate('login'); return ''; }
  const pendingMenus = DB.menus.filter(m => !m.verified);
  const allAvg = DB.reviews.length
    ? (DB.reviews.reduce((s, r) => s + r.rating, 0) / DB.reviews.length).toFixed(1)
    : '4.8';

  return `
    <div class="dashboard-shell">
      <aside class="sidebar">
        <div>
          <div class="brand" onclick="navigate('landing')">
            <div class="brand-logo"><img src="assets/logo-unusa.png" alt="Logo UNUSA" /></div>
            <div class="brand-text">
              <strong style="color:white;">KANTIN-KU</strong>
              <span style="color:#a7f3d0;">Ruang Admin Kantin</span>
            </div>
          </div>
          <div class="sidebar-nav">
            <div class="sidebar-item ${STATE.adminTab === 'tenants' ? 'active' : ''}" onclick="setAdminTab('tenants')">🏪 Kelola Tenant</div>
            <div class="sidebar-item ${STATE.adminTab === 'denah' ? 'active' : ''}" onclick="setAdminTab('denah')">🗺️ Kelola Denah</div>
            <div class="sidebar-item ${STATE.adminTab === 'menus' ? 'active' : ''}" onclick="setAdminTab('menus')">🍽️ Kelola Menu</div>
            <div class="sidebar-item ${STATE.adminTab === 'verify' ? 'active' : ''}" onclick="setAdminTab('verify')">
              <span>✅ Verifikasi Penjual</span>
              ${pendingMenus.length ? `<span class="badge badge-red">${pendingMenus.length}</span>` : ''}
            </div>
            <div class="sidebar-item ${['monev', 'monev-detail', 'survey-recap'].includes(STATE.adminTab) ? 'active' : ''}" onclick="setAdminTab('monev')">📊 Monev Ulasan</div>
          </div>
        </div>
        <div>
          <button class="btn btn-sm" style="width:100%; background:rgba(255,255,255,0.1); color:white; margin-bottom:8px;" onclick="navigate('landing')">Lihat Katalog Publik</button>
          <button class="btn btn-sm btn-yellow" style="width:100%;" onclick="logout()">Keluar</button>
        </div>
      </aside>

      <main class="dash-main">
        ${renderBackButton('back-btn-dash')}
        ${STATE.adminTab === 'tenants' ? renderAdminTenants(allAvg)
          : STATE.adminTab === 'denah' ? renderAdminFloorplan()
          : STATE.adminTab === 'menus' ? renderAdminMenus()
          : STATE.adminTab === 'verify' ? renderAdminVerify(pendingMenus)
          : STATE.adminTab === 'monev-detail' ? renderTenantMonev(STATE.monevTenantId, 'admin')
          : STATE.adminTab === 'survey-recap' ? renderSurveyRecapPage(STATE.monevTenantId, 'admin')
          : renderAdminMonev()}
      </main>
    </div>
  `;
}

function renderAdminTenants(allAvg) {
  const list = STATE.adminCampusFilter === 'Semua'
    ? DB.tenants
    : DB.tenants.filter(t => t.campus === STATE.adminCampusFilter);

  return `
    <div class="section-head">
      <div>
        <span class="badge badge-green">PENGELOLAAN DATA • TERHUBUNG MYSQL</span>
        <h2>Kelola Tenant Kantin</h2>
        <p>Tambah tenant lengkap dengan foto stan, kelola data, atau hapus tenant.</p>
      </div>
      <button type="button" class="btn btn-primary" onclick="openTenantModal()">+ Tambah Tenant</button>
    </div>

    <div class="kpi-grid">
      <div class="kpi-card"><small>Total Tenant</small><h3>${DB.tenants.length}</h3><small>A: ${DB.tenants.filter(t=>t.campus==='Kampus A').length} • B: ${DB.tenants.filter(t=>t.campus==='Kampus B').length} • C: ${DB.tenants.filter(t=>t.campus==='Kampus C').length}</small></div>
      <div class="kpi-card"><small>Menu Terdaftar</small><h3>${DB.menus.length}</h3><small>Sinkron phpMyAdmin</small></div>
      <div class="kpi-card"><small>Ulasan Terkumpul</small><h3>${DB.reviews.length}</h3><small>Dari seluruh kampus</small></div>
      <div class="kpi-card"><small>Rating Keseluruhan</small><h3>${allAvg}/5</h3><small>Rata-rata seluruh ulasan</small></div>
    </div>

    <div class="filter-bar">
      <select class="select" onchange="STATE.adminCampusFilter=this.value; render();">
        <option value="Semua" ${STATE.adminCampusFilter==='Semua'?'selected':''}>Semua Kampus</option>
        <option value="Kampus A" ${STATE.adminCampusFilter==='Kampus A'?'selected':''}>Kampus A</option>
        <option value="Kampus B" ${STATE.adminCampusFilter==='Kampus B'?'selected':''}>Kampus B</option>
        <option value="Kampus C" ${STATE.adminCampusFilter==='Kampus C'?'selected':''}>Kampus C</option>
      </select>
    </div>

    <div class="table-wrap">
      <table>
        <thead>
          <tr><th>Tenant / Stan</th><th>Foto</th><th>Pengelola</th><th>Kampus</th><th>Menu</th><th>Rating</th><th>Aksi</th></tr>
        </thead>
        <tbody>
          ${list.map(t => `
            <tr>
              <td><strong>${escapeHtml(t.name)}</strong><div style="font-size:12px; color:var(--text-muted);">Stan ${escapeHtml(t.code)} • ${escapeHtml(t.category)}</div></td>
              <td>${t.images.length ? `<span class="badge badge-green">${t.images.length} foto</span>` : `<span class="badge badge-gray">Belum ada</span>`}</td>
              <td>${escapeHtml(t.owner)}</td>
              <td>${escapeHtml(t.campus)}</td>
              <td>${getTenantMenus(t.id, false).length} menu</td>
              <td><span class="rating-star">★ ${getTenantRating(t.id).avg}</span></td>
              <td style="white-space:nowrap;">
                <button type="button" class="btn btn-outline btn-sm" onclick="openTenantModal(${t.id})">Edit / Foto</button>
                <button type="button" class="btn btn-outline btn-sm" onclick="setAdminTab('menus', { adminSelectedTenantId: ${t.id} })">Menu</button>
                <button type="button" class="btn btn-danger btn-sm" onclick="deleteTenant(${t.id})">Hapus</button>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function renderAdminMenus() {
  const tenant = DB.tenants.find(t => t.id === Number(STATE.adminSelectedTenantId)) || DB.tenants[0];
  if (!tenant) return `<div class="card">Belum ada tenant di database.</div>`;
  const menus = DB.menus.filter(m => m.tenantId === tenant.id);
  const editObj = menus.find(m => m.id === Number(STATE.editingMenuId)) || null;

  return `
    <div class="section-head">
      <div>
        <span class="badge badge-green">PENGELOLAAN DATA • TERHUBUNG MYSQL</span>
        <h2>Kelola Menu Tenant</h2>
        <p>Tambah, perbarui, dan hapus menu pada setiap tenant (tersimpan langsung ke phpMyAdmin).</p>
      </div>
      <select class="select" onchange="STATE.adminSelectedTenantId=Number(this.value); STATE.editingMenuId=null; persistSession(); render();">
        ${DB.tenants.map(t => `<option value="${t.id}" ${t.id===tenant.id?'selected':''}>${escapeHtml(t.code)} — ${escapeHtml(t.name)} (${escapeHtml(t.campus)})</option>`).join('')}
      </select>
    </div>

    <div class="two-col-admin">
      <div class="table-wrap">
        <table>
          <thead><tr><th>Nama Menu</th><th>Kategori</th><th>Harga</th><th>Status</th><th>Aksi</th></tr></thead>
          <tbody>
            ${menus.map(m => `
              <tr>
                <td><strong>${escapeHtml(m.name)}</strong></td>
                <td>${escapeHtml(m.category)}</td>
                <td>${formatRp(m.price)}</td>
                <td><span class="badge ${m.verified ? 'badge-green' : 'badge-yellow'}">${escapeHtml(m.status)}</span></td>
                <td style="white-space:nowrap;">
                  <button type="button" class="btn btn-outline btn-sm" onclick="STATE.editingMenuId=${m.id}; render();">Edit</button>
                  <button type="button" class="btn btn-danger btn-sm" onclick="deleteMenu(${m.id})">Hapus</button>
                </td>
              </tr>
            `).join('') || `<tr><td colspan="5" style="text-align:center; color:var(--text-muted);">Belum ada menu untuk tenant ini.</td></tr>`}
          </tbody>
        </table>
      </div>

      <div class="card">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
          <h3 style="color:var(--green-900);">${editObj ? 'Edit Menu' : 'Tambah Menu Baru'}</h3>
          ${editObj ? `<button type="button" class="btn btn-ghost btn-sm" onclick="STATE.editingMenuId=null; render();">+ Baru</button>` : ''}
        </div>
        <form onsubmit="saveAdminMenu(event, ${tenant.id})">
          <div class="form-group"><label>Nama Menu *</label><input class="input" id="am-name" required value="${editObj ? escapeHtml(editObj.name) : ''}" /></div>
          <div class="form-group">
            <label>Kategori *</label>
            <select class="select" id="am-cat">
              ${['Makanan','Minuman','Jajan'].map(c => `<option ${editObj && editObj.category===c ? 'selected':''}>${c}</option>`).join('')}
            </select>
          </div>
          <div class="form-group"><label>Harga (Rp) *</label><input class="input" type="number" id="am-price" required value="${editObj ? editObj.price : ''}" /></div>
          <div class="form-group"><label>Deskripsi *</label><textarea class="textarea" id="am-desc" rows="3" required>${editObj ? escapeHtml(editObj.desc) : ''}</textarea></div>
          <button type="submit" class="btn btn-primary" style="width:100%;">✔ Simpan Perubahan</button>
        </form>
      </div>
    </div>
  `;
}

function renderAdminVerify(pendingMenus) {
  return `
    <div class="section-head">
      <div>
        <span class="badge badge-yellow">VERIFIKASI PENJUAL KANTIN</span>
        <h2>Antrean Verifikasi Menu Baru</h2>
        <p>Setujui atau tolak menu baru dari Penjual Kantin. Perubahan langsung diperbarui di tabel <code>menus</code> phpMyAdmin.</p>
      </div>
    </div>

    <div class="table-wrap">
      <table>
        <thead><tr><th>Tenant</th><th>Nama Menu</th><th>Kategori</th><th>Harga</th><th>Deskripsi</th><th>Aksi</th></tr></thead>
        <tbody>
          ${pendingMenus.length ? pendingMenus.map(m => {
            const t = DB.tenants.find(x => x.id === m.tenantId);
            return `
              <tr>
                <td><strong>${t ? escapeHtml(t.name) : '-'}</strong><div style="font-size:12px; color:var(--text-muted);">${t ? escapeHtml(t.campus) : ''}</div></td>
                <td><strong>${escapeHtml(m.name)}</strong></td>
                <td>${escapeHtml(m.category)}</td>
                <td>${formatRp(m.price)}</td>
                <td style="font-size:13px; color:var(--text-muted);">${escapeHtml(m.desc)}</td>
                <td style="white-space:nowrap;">
                  <button type="button" class="btn btn-primary btn-sm" onclick="verifyMenu(${m.id}, true)">✔ Setujui</button>
                  <button type="button" class="btn btn-danger btn-sm" onclick="verifyMenu(${m.id}, false)">Tolak</button>
                </td>
              </tr>
            `;
          }).join('') : `<tr><td colspan="6" style="text-align:center; padding:32px; color:var(--text-muted);">Semua pengajuan menu dari penjual telah diverifikasi.</td></tr>`}
        </tbody>
      </table>
    </div>
  `;
}

function renderAdminMonev() {
  const list = STATE.adminCampusFilter === 'Semua'
    ? DB.tenants
    : DB.tenants.filter(t => t.campus === STATE.adminCampusFilter);

  const tenantRows = list.map(t => {
    const rt = getTenantRating(t.id);
    const srvs = DB.surveys.filter(s => s.tenantId === t.id);
    const srvAvg = srvs.length ? mvFmt(tenantSurveyStats(t.id).avg) : '-';
    const needReview = rt.avg < 4.6;
    return { t, rt, srvCount: srvs.length, srvAvg, needReview };
  });

  const priority = tenantRows.filter(x => x.needReview);

  return `
    <div class="section-head">
      <div>
        <span class="badge badge-green">MONITORING &amp; EVALUASI</span>
        <h2>Dengarkan Suara Sivitas</h2>
        <p>Ringkasan ulasan dan hasil kuisioner survei kepuasan per tenant dari database.</p>
      </div>
      <div class="mv-actions">
        <select class="select" onchange="STATE.adminCampusFilter=this.value; render();">
          <option value="Semua" ${STATE.adminCampusFilter==='Semua'?'selected':''}>Semua Kampus</option>
          <option value="Kampus A" ${STATE.adminCampusFilter==='Kampus A'?'selected':''}>Kampus A</option>
          <option value="Kampus B" ${STATE.adminCampusFilter==='Kampus B'?'selected':''}>Kampus B</option>
          <option value="Kampus C" ${STATE.adminCampusFilter==='Kampus C'?'selected':''}>Kampus C</option>
        </select>
        <button type="button" class="btn btn-primary" onclick="exportMonevPDF()">📄 Unduh PDF (Rapor)</button>
        <button type="button" class="btn btn-yellow" onclick="exportMonevExcel()">⬇ Unduh Excel</button>
      </div>
    </div>

    ${priority.length ? `
      <div class="card" style="background:var(--yellow-50); border-color:var(--yellow-400); margin-bottom:20px;">
        <strong style="color:#92400e; font-size:12px;">⚠ PRIORITAS EVALUASI (RATING &lt; 4,6)</strong>
        <div style="margin-top:6px; font-size:14px;">
          ${priority.map(p => `<strong>${escapeHtml(p.t.name)} (${escapeHtml(p.t.code)})</strong>: rating <strong>${p.rt.avg}/5</strong> (${p.rt.count} ulasan)`).join(' &bull; ')}
        </div>
      </div>
    ` : ''}

    <p class="mv-note" style="margin:-6px 0 12px;">Klik salah satu tenant untuk melihat detail ulasan, grafik tren rating, dan rekapan survei kepuasan.</p>

    <div class="table-wrap scroll-x">
      <table class="table-clickable">
        <thead>
          <tr><th>Tenant</th><th>Menu</th><th>Total Ulasan</th><th>Rating Agregat</th><th>Skor Survei</th><th>Evaluasi</th><th></th></tr>
        </thead>
        <tbody>
          ${tenantRows.map(x => `
            <tr onclick="setAdminTab('monev-detail', { monevTenantId: ${x.t.id}, monevShowAll: false })" tabindex="0" onkeydown="if(event.key==='Enter') this.click()">
              <td><strong>${escapeHtml(x.t.name)}</strong><div style="font-size:12px; color:var(--text-muted);">${escapeHtml(x.t.campus)} • Stan ${escapeHtml(x.t.code)}</div></td>
              <td>${getTenantMenus(x.t.id, true).length} menu</td>
              <td>${x.rt.count} ulasan</td>
              <td><strong>★ ${x.rt.avg}/5</strong></td>
              <td>${x.srvAvg === '-' ? '-' : `${x.srvAvg}/5 (${x.srvCount} survei)`}</td>
              <td><span class="badge ${x.needReview ? 'badge-red' : 'badge-green'}">${x.needReview ? 'Perlu Ditinjau' : 'Baik'}</span></td>
              <td class="row-go">Detail &rsaquo;</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

// ===== MODAL TAMBAH / EDIT TENANT + MULTI UPLOAD GAMBAR =====
function openTenantModal(editId = null) {
  const t = editId ? DB.tenants.find(x => x.id === Number(editId)) : null;
  document.getElementById('modal-root').innerHTML = `
    <div class="modal-backdrop" onclick="if(event.target===this) closeModal()">
      <div class="modal-card">
        <h3 style="color:var(--green-900); margin-bottom:16px;">${t ? 'Edit Tenant & Upload Foto' : 'Tambah Tenant Kantin Baru'}</h3>
        <form onsubmit="saveTenantForm(event, ${t ? t.id : 'null'})">
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">
            <div class="form-group"><label>Kode Stan *</label><input class="input" id="nt-code" required value="${t ? escapeHtml(t.code) : ''}" placeholder="Contoh: A-10" /></div>
            <div class="form-group">
              <label>Kampus *</label>
              <select class="select" id="nt-campus">
                ${['Kampus A','Kampus B','Kampus C'].map(c => `<option ${t && t.campus===c?'selected':''}>${c}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="form-group"><label>Nama Tenant *</label><input class="input" id="nt-name" required value="${t ? escapeHtml(t.name) : ''}" placeholder="Contoh: Warung Soto Madura" /></div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">
            <div class="form-group"><label>Kategori *</label><input class="input" id="nt-cat" required value="${t ? escapeHtml(t.category) : ''}" placeholder="Ayam & Nasi" /></div>
            <div class="form-group"><label>Nama Pengelola *</label><input class="input" id="nt-owner" required value="${t ? escapeHtml(t.owner) : ''}" placeholder="Nama Pemilik" /></div>
          </div>
          <div class="form-group"><label>Jam Operasional</label><input class="input" id="nt-hours" value="${t ? escapeHtml(t.hours) : 'Senin-Jumat, 07.30-16.00 WIB'}" /></div>
          <div class="form-group"><label>Deskripsi *</label><textarea class="textarea" id="nt-desc" rows="2" required>${t ? escapeHtml(t.desc) : ''}</textarea></div>

          <div class="form-group">
            <label>Upload Foto Tenant (Bisa pilih lebih dari 1 gambar — tampil di atas nama tenant)</label>
            <input class="input" type="file" id="nt-images" accept="image/*" multiple onchange="previewTenantUploads(this)" />
            <div id="nt-preview" class="upload-preview-grid">
              ${t && t.images.length ? t.images.map(img => `<img class="upload-preview-item" src="${escapeHtml(img)}" />`).join('') : ''}
            </div>
          </div>

          <div style="display:flex; gap:10px; justify-content:flex-end; margin-top:10px;">
            <button type="button" class="btn btn-outline" onclick="closeModal()">Batal</button>
            <button type="submit" class="btn btn-primary">✔ Simpan Tenant</button>
          </div>
        </form>
      </div>
    </div>
  `;
}

function previewTenantUploads(input) {
  const wrap = document.getElementById('nt-preview');
  wrap.innerHTML = '';
  Array.from(input.files || []).forEach(file => {
    const img = document.createElement('img');
    img.className = 'upload-preview-item';
    img.src = URL.createObjectURL(file);
    wrap.appendChild(img);
  });
}

function closeModal() {
  document.getElementById('modal-root').innerHTML = '';
}

async function saveTenantForm(e, editId) {
  e.preventDefault();
  const fd = new FormData();
  if (editId) fd.append('id', editId);
  fd.append('code', document.getElementById('nt-code').value.trim());
  fd.append('campus', document.getElementById('nt-campus').value);
  fd.append('name', document.getElementById('nt-name').value.trim());
  fd.append('category', document.getElementById('nt-cat').value.trim());
  fd.append('owner', document.getElementById('nt-owner').value.trim());
  fd.append('hours', document.getElementById('nt-hours').value.trim());
  fd.append('desc', document.getElementById('nt-desc').value.trim());

  const fileInput = document.getElementById('nt-images');
  Array.from(fileInput.files || []).forEach(f => fd.append('images[]', f));

  try {
    const action = editId ? 'update_tenant' : 'add_tenant';
    const res = await fetch(`api/api.php?action=${action}`, { method: 'POST', body: fd });
    const data = await res.json();
    if (data.status !== 'ok') throw new Error(data.message);
    closeModal();
    await syncFromMySQL(true);
    showToast('✔ ' + data.message);
  } catch (err) {
    showToast('Gagal menyimpan tenant: ' + err.message);
  }
}

async function deleteTenant(id) {
  if (!confirm('Hapus tenant ini beserta seluruh menunya dari database?')) return;
  try {
    const res = await fetch('api/api.php?action=delete_tenant', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: Number(id) })
    });
    const data = await res.json();
    if (data.status !== 'ok') throw new Error(data.message);
    await syncFromMySQL(true);
    showToast('✔ ' + data.message);
  } catch (err) {
    showToast('Gagal menghapus tenant: ' + err.message);
  }
}

// ===== ADMIN SIMPAN MENU (TETAP DI HALAMAN + POPUP TOAST) =====
async function saveAdminMenu(e, tenantId) {
  e.preventDefault();
  try {
    const res = await fetch('api/api.php?action=save_menu', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: STATE.editingMenuId ? Number(STATE.editingMenuId) : 0,
        tenantId: Number(tenantId),
        name: document.getElementById('am-name').value.trim(),
        category: document.getElementById('am-cat').value,
        price: Number(document.getElementById('am-price').value),
        desc: document.getElementById('am-desc').value.trim(),
        verified: true
      })
    });
    const data = await res.json();
    if (data.status !== 'ok') throw new Error(data.message);

    STATE.editingMenuId = null;
    STATE.view = 'admin';
    STATE.adminTab = 'menus';
    persistSession();

    await syncFromMySQL(true);
    showToast('✔ ' + data.message);
  } catch (err) {
    showToast('Gagal menyimpan menu: ' + err.message);
  }
}

async function deleteMenu(id) {
  if (!confirm('Hapus menu ini dari database?')) return;
  try {
    const res = await fetch('api/api.php?action=delete_menu', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: Number(id) })
    });
    const data = await res.json();
    if (data.status !== 'ok') throw new Error(data.message);
    await syncFromMySQL(true);
    showToast('✔ ' + data.message);
  } catch (err) {
    showToast('Gagal menghapus menu: ' + err.message);
  }
}

async function verifyMenu(id, approved) {
  try {
    const res = await fetch('api/api.php?action=verify_menu', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: Number(id), approved: Boolean(approved) })
    });
    const data = await res.json();
    if (data.status !== 'ok') throw new Error(data.message);
    await syncFromMySQL(true);
    showToast('✔ ' + data.message);
  } catch (err) {
    showToast('Gagal memverifikasi menu: ' + err.message);
  }
}

// ===== MAIN RENDER =====
function render() {
  const app = document.getElementById('app');
  switch (STATE.view) {
    case 'login':
      app.innerHTML = renderLogin();
      initGoogleLoginButton();
      break;
    case 'register': app.innerHTML = renderRegister(); break;
    case 'tenant': app.innerHTML = renderTenantDetail(); break;
    case 'menu': app.innerHTML = renderMenuDetail(); break;
    case 'review-form': app.innerHTML = renderReviewForm(); break;
    case 'survey-form': app.innerHTML = renderSurveyForm(); break;
    case 'admin': app.innerHTML = renderAdminDashboard(); break;
    case 'seller': app.innerHTML = renderSellerDashboard(); break;
    default: app.innerHTML = renderLanding();
  }
}

// Muat data dari MySQL saat halaman dibuka
syncFromMySQL(true);
