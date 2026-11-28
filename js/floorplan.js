// =========================================================================
// DENAH KANTIN — tampilan publik + editor admin (CRUD tata letak)
// Bergantung pada global dari app.js (DB, STATE, render, showToast, dll.)
// yang hanya dipanggil saat runtime, setelah kedua file selesai dimuat.
// =========================================================================

const FP_CELL_H = 52;                       // tinggi 1 baris grid (px)
const FP_CAMPUS_LIST = ['Kampus A', 'Kampus B', 'Kampus C'];
const FP_TYPE_LABEL = { stall: 'Stan Kantin', tables: 'Meja & Kursi', door: 'Pintu Masuk/Keluar' };
const FP = { campus: 'Kampus A', selectedId: null };

// ---------- util ----------
function fpSettings(campus) {
  const s = (DB.floorplan && DB.floorplan.settings && DB.floorplan.settings[campus]) || { cols: 24, rows: 10 };
  return { cols: Number(s.cols) || 24, rows: Number(s.rows) || 10 };
}
function fpItems(campus) {
  return ((DB.floorplan && DB.floorplan.items) || []).filter(i => i.campus === campus);
}
function fpOverlap(a, b) {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}
function fpFindFreeSpot(campus, w, h) {
  const { cols, rows } = fpSettings(campus);
  const items = fpItems(campus);
  for (let y = 0; y + h <= rows; y++) {
    for (let x = 0; x + w <= cols; x++) {
      const cand = { x, y, w, h };
      if (!items.some(i => fpOverlap(cand, i))) return { x, y };
    }
  }
  return null;
}
function fpApi(action, payload) {
  return fetch('api/api.php?action=' + action, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  }).then(async res => {
    let data = {};
    try { data = await res.json(); } catch (e) { /* respons bukan JSON */ }
    if (data.status !== 'ok') throw new Error(data.message || 'Permintaan gagal (HTTP ' + res.status + ').');
    return data;
  });
}

// ---------- panah pintu ----------
const FP_ARROWS = {
  right: ['0 0 80 40', 'M3 14H46V3L77 20L46 37V26H3Z'],
  left:  ['0 0 80 40', 'M77 14H34V3L3 20L34 37V26H77Z'],
  down:  ['0 0 40 80', 'M14 3H26V46H37L20 77L3 46H14Z'],
  up:    ['0 0 40 80', 'M14 77H26V34H37L20 3L3 34H14Z']
};
function fpArrowSvg(dir) {
  const [vb, d] = FP_ARROWS[dir] || FP_ARROWS.right;
  return `<svg viewBox="${vb}" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/></svg>`;
}

// ---------- isi satu elemen ----------
function fpItemInner(item, mode) {
  const compact = item.h < 3 ? ' fp-compact' : '';

  if (item.type === 'stall') {
    const t = item.tenantId ? DB.tenants.find(x => x.id === item.tenantId) : null;
    if (!t) {
      return `<div class="fp-inner fp-stall fp-empty${compact}" title="Slot stan belum terisi tenant">
        <span class="stall-code" style="background:#94a3b8;">${escapeHtml(item.label || 'Slot')}</span>
        <div class="stall-name" style="color:var(--text-light); font-weight:600;">Belum ada tenant</div>
      </div>`;
    }
    const rt = getTenantRating(t.id);
    const click = mode === 'public' ? `onclick="navigate('tenant', { selectedTenantId: ${t.id} })"` : '';
    return `<div class="fp-inner fp-stall${mode === 'public' ? ' fp-link' : ''}${compact}" ${click} title="${escapeHtml(t.name)}">
      <span class="stall-code">${escapeHtml(t.code)}</span>
      <div class="stall-name">${escapeHtml(t.name)}</div>
      <div class="stall-meta"><span class="rating-star">★ ${rt.avg}</span><span>${getTenantMenus(t.id).length} menu</span></div>
    </div>`;
  }

  if (item.type === 'tables') {
    return `<div class="fp-inner fp-tables ${item.orient === 'h' ? 'h' : 'v'}">
      <div class="fp-bench"></div>
      <div class="fp-table">${escapeHtml(item.label || 'Meja, Kursi')}</div>
      <div class="fp-bench"></div>
    </div>`;
  }

  // pintu
  const dir = ['left', 'right', 'up', 'down'].includes(item.orient) ? item.orient : 'right';
  return `<div class="fp-inner fp-door ${dir}">
    <div class="fp-door-arrow">${fpArrowSvg(dir)}</div>
    <div class="fp-door-label">${escapeHtml(item.label || 'Pintu Masuk/Keluar')}</div>
  </div>`;
}

// ---------- kanvas (dipakai publik & admin) ----------
function renderFloorplanCanvas(campus, mode) {
  const { cols, rows } = fpSettings(campus);
  const items = fpItems(campus);
  const admin = mode === 'admin';

  const nodes = items.map(it => {
    const style = `left:${(it.x * 100 / cols).toFixed(4)}%; top:${it.y * FP_CELL_H}px; width:${(it.w * 100 / cols).toFixed(4)}%; height:${it.h * FP_CELL_H}px;`;
    if (!admin) return `<div class="fp-item" style="${style}">${fpItemInner(it, 'public')}</div>`;
    return `<div class="fp-item editable ${FP.selectedId === it.id ? 'selected' : ''}" data-id="${it.id}" style="${style}"
                 onpointerdown="fpPointerDown(event, ${it.id}, 'move')">
      ${fpItemInner(it, 'admin')}
      <span class="fp-handle" onpointerdown="fpPointerDown(event, ${it.id}, 'resize')" title="Tarik untuk mengubah ukuran"></span>
    </div>`;
  }).join('');

  return `
    <div class="fp-scroll">
      <div class="fp-canvas ${admin ? 'fp-admin' : ''}" id="${admin ? 'fp-canvas-admin' : 'fp-canvas-public'}"
           style="--fp-cols:${cols}; --fp-cell:${FP_CELL_H}px; min-width:${cols * 34}px; height:${rows * FP_CELL_H}px;">
        ${nodes || `<div class="fp-nothing">Belum ada elemen pada denah ${escapeHtml(campus)}.</div>`}
      </div>
    </div>`;
}

// =========================================================================
// ADMIN: HALAMAN "KELOLA DENAH"
// =========================================================================
function renderAdminFloorplan() {
  return `
    <div class="section-head">
      <div>
        <span class="badge badge-green">PENGELOLAAN DATA • TERHUBUNG MYSQL</span>
        <h2>Kelola Denah Kantin</h2>
        <p>Atur tata letak stan, meja &amp; kursi, dan pintu untuk tiap kampus. Geser elemen untuk memindahkan, tarik sudut kanan-bawah untuk mengubah ukuran.</p>
      </div>
    </div>
    <div id="fp-admin-root">${fpAdminInner()}</div>
  `;
}

function fpAdminInner() {
  const campus = FP.campus;
  const { cols, rows } = fpSettings(campus);
  const placedIds = new Set(((DB.floorplan && DB.floorplan.items) || []).filter(i => i.tenantId).map(i => i.tenantId));
  const unplaced = DB.tenants.filter(t => t.campus === campus && !placedIds.has(t.id));
  const counts = { stall: 0, tables: 0, door: 0 };
  fpItems(campus).forEach(i => { counts[i.type] = (counts[i.type] || 0) + 1; });

  return `
    <div class="campus-tabs" style="margin-bottom:18px;">
      ${FP_CAMPUS_LIST.map((c, idx) => `
        <div class="campus-tab ${campus === c ? 'active' : ''}" onclick="fpSetCampus('${c}')">
          <div>
            <strong style="font-size:16px; display:block;">${c}</strong>
            <span class="campus-sub" style="font-size:13px;">${fpItems(c).length} elemen denah</span>
          </div>
          <div class="campus-badge-letter">${['A', 'B', 'C'][idx]}</div>
        </div>`).join('')}
    </div>

    <div class="fp-toolbar">
      <div class="fp-toolbar-group">
        <strong style="font-size:13px;">Tambah elemen:</strong>
        <button type="button" class="btn btn-primary btn-sm" onclick="fpAddItem('stall')">+ Stan Kantin</button>
        <button type="button" class="btn btn-yellow btn-sm" onclick="fpAddItem('tables')">+ Meja &amp; Kursi</button>
        <button type="button" class="btn btn-outline btn-sm" onclick="fpAddItem('door')">+ Pintu</button>
      </div>
      <div class="fp-toolbar-group">
        <label style="font-size:13px; font-weight:700;">Ukuran area:</label>
        <input class="input" id="fp-cols" type="number" min="8" max="40" value="${cols}" style="width:70px; padding:7px 8px;" />
        <span style="font-size:13px;">kolom ×</span>
        <input class="input" id="fp-rows" type="number" min="4" max="30" value="${rows}" style="width:70px; padding:7px 8px;" />
        <span style="font-size:13px;">baris</span>
        <button type="button" class="btn btn-outline btn-sm" onclick="fpSaveSettings()">Simpan ukuran</button>
        <button type="button" class="btn btn-danger btn-sm" onclick="fpReset()">Kembalikan ke bawaan</button>
      </div>
    </div>

    <div class="fp-editor">
      <div class="floorplan-box" style="margin-bottom:0;">
        <div class="floorplan-header">
          <div>
            <strong style="font-size:16px; color:var(--green-900);">Editor Denah — ${escapeHtml(campus)}</strong>
            <div style="font-size:12px; color:var(--text-muted);">${counts.stall} stan • ${counts.tables} meja &amp; kursi • ${counts.door} pintu • grid ${cols}×${rows}</div>
          </div>
        </div>
        <div class="floorplan-map" id="fp-map-admin">${renderFloorplanCanvas(campus, 'admin')}</div>
      </div>

      <div class="fp-side">
        <div class="card" id="fp-panel" style="padding:18px;">${fpPanelInner()}</div>
        <div class="card" style="padding:18px; margin-top:14px;">
          <strong style="font-size:14px; color:var(--green-900);">Tenant belum ada di denah (${unplaced.length})</strong>
          <div style="font-size:12px; color:var(--text-muted); margin:4px 0 10px;">Klik untuk menempatkan otomatis di ruang kosong.</div>
          ${unplaced.length
            ? `<div class="fp-chips">${unplaced.map(t => `<button type="button" class="fp-chip" onclick="fpPlaceTenant(${t.id})">+ ${escapeHtml(t.code)} ${escapeHtml(t.name)}</button>`).join('')}</div>`
            : `<span class="badge badge-green">Semua tenant ${escapeHtml(campus)} sudah ada di denah</span>`}
        </div>
      </div>
    </div>
  `;
}

function fpRerender() {
  const root = document.getElementById('fp-admin-root');
  if (root) root.innerHTML = fpAdminInner();
}

function fpPanelInner() {
  const it = fpItems(FP.campus).find(i => i.id === FP.selectedId);
  if (!it) {
    return `<strong style="font-size:14px; color:var(--green-900);">Pengaturan Elemen</strong>
      <p style="font-size:13px; color:var(--text-muted); margin-top:8px;">Klik salah satu elemen pada denah untuk mengubah isi, posisi, ukuran, atau menghapusnya.</p>`;
  }

  let extra = '';
  if (it.type === 'stall') {
    const usedByOthers = new Set(DB.floorplan.items.filter(i => i.tenantId && i.id !== it.id).map(i => i.tenantId));
    const options = DB.tenants.filter(t => t.campus === FP.campus && (!usedByOthers.has(t.id) || t.id === it.tenantId));
    extra = `
      <div class="form-group">
        <label>Tenant di stan ini</label>
        <select class="select" id="fp-f-tenant">
          <option value="">— Slot kosong —</option>
          ${options.map(t => `<option value="${t.id}" ${t.id === it.tenantId ? 'selected' : ''}>${escapeHtml(t.code)} — ${escapeHtml(t.name)}</option>`).join('')}
        </select>
      </div>`;
  } else if (it.type === 'door') {
    extra = `
      <div class="form-group">
        <label>Arah panah</label>
        <select class="select" id="fp-f-orient">
          ${[['left', '← Kiri'], ['right', '→ Kanan'], ['up', '↑ Atas'], ['down', '↓ Bawah']].map(([v, l]) => `<option value="${v}" ${it.orient === v ? 'selected' : ''}>${l}</option>`).join('')}
        </select>
      </div>`;
  } else {
    extra = `
      <div class="form-group">
        <label>Posisi bangku</label>
        <select class="select" id="fp-f-orient">
          <option value="v" ${it.orient !== 'h' ? 'selected' : ''}>Bangku atas &amp; bawah</option>
          <option value="h" ${it.orient === 'h' ? 'selected' : ''}>Bangku kiri &amp; kanan</option>
        </select>
      </div>`;
  }

  const labelName = it.type === 'stall' ? 'Nama slot (jika kosong)' : 'Teks label';
  return `
    <strong style="font-size:14px; color:var(--green-900);">${FP_TYPE_LABEL[it.type]}</strong>
    <div style="margin-top:12px;">
      ${extra}
      <div class="form-group">
        <label>${labelName}</label>
        <input class="input" id="fp-f-label" maxlength="80" value="${escapeHtml(it.label || '')}" />
      </div>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
        <div class="form-group"><label>Kolom (X)</label><input class="input" id="fp-f-x" type="number" min="0" value="${it.x}" /></div>
        <div class="form-group"><label>Baris (Y)</label><input class="input" id="fp-f-y" type="number" min="0" value="${it.y}" /></div>
        <div class="form-group"><label>Lebar</label><input class="input" id="fp-f-w" type="number" min="1" value="${it.w}" /></div>
        <div class="form-group"><label>Tinggi</label><input class="input" id="fp-f-h" type="number" min="1" value="${it.h}" /></div>
      </div>
      <div style="display:flex; gap:8px;">
        <button type="button" class="btn btn-primary btn-sm" style="flex:1;" onclick="fpSaveFromPanel()">✔ Simpan</button>
        <button type="button" class="btn btn-danger btn-sm" onclick="fpDeleteItem(${it.id})">Hapus</button>
      </div>
    </div>`;
}

// ---------- aksi admin ----------
function fpSetCampus(c) {
  FP.campus = c;
  FP.selectedId = null;
  fpRerender();
}

function fpSelect(id) {
  FP.selectedId = id;
  document.querySelectorAll('#fp-canvas-admin .fp-item').forEach(n => {
    n.classList.toggle('selected', Number(n.dataset.id) === id);
  });
  const panel = document.getElementById('fp-panel');
  if (panel) panel.innerHTML = fpPanelInner();
}

function fpUpsertLocal(item) {
  const list = DB.floorplan.items;
  const idx = list.findIndex(i => i.id === item.id);
  if (idx >= 0) list[idx] = item; else list.push(item);
}

async function fpPersist(item) {
  const data = await fpApi('save_floorplan_item', item);
  const saved = { ...item, id: data.id };
  fpUpsertLocal(saved);
  return { saved, message: data.message };
}

// Cari ruang kosong; bila tidak ada, perluas area denah ke bawah (maks. 30 baris).
async function fpEnsureSpot(w, h) {
  const spot = fpFindFreeSpot(FP.campus, w, h);
  if (spot) return spot;
  const { cols, rows } = fpSettings(FP.campus);
  if (w > cols || rows + h > 30) return null;
  await fpApi('save_floorplan_settings', { campus: FP.campus, cols, rows: rows + h });
  DB.floorplan.settings[FP.campus] = { cols, rows: rows + h };
  showToast('Area denah diperluas ke bawah agar elemen baru muat.');
  return fpFindFreeSpot(FP.campus, w, h);
}

async function fpAddItem(type) {
  const def = {
    stall:  { w: 3, h: 3, orient: '' },
    tables: { w: 4, h: 5, orient: 'v' },
    door:   { w: 4, h: 2, orient: 'right' }
  }[type];
  let spot;
  try { spot = await fpEnsureSpot(def.w, def.h); } catch (err) { showToast('Gagal memperluas denah: ' + err.message); return; }
  if (!spot) { showToast('Tidak ada ruang kosong dan area denah sudah mencapai batas maksimum.'); return; }
  const n = fpItems(FP.campus).filter(i => i.type === type).length + 1;
  const label = type === 'stall' ? 'Kantin ' + n : type === 'tables' ? 'Meja, Kursi' : 'Pintu Masuk/Keluar';
  try {
    const { saved, message } = await fpPersist({ id: 0, campus: FP.campus, type, tenantId: null, label, x: spot.x, y: spot.y, w: def.w, h: def.h, orient: def.orient });
    FP.selectedId = saved.id;
    fpRerender();
    showToast('✔ ' + message);
  } catch (err) { showToast('Gagal menambah elemen: ' + err.message); }
}

async function fpPlaceTenant(tenantId) {
  let spot;
  try { spot = await fpEnsureSpot(3, 3); } catch (err) { showToast('Gagal memperluas denah: ' + err.message); return; }
  if (!spot) { showToast('Tidak ada ruang kosong dan area denah sudah mencapai batas maksimum.'); return; }
  const t = DB.tenants.find(x => x.id === tenantId);
  try {
    const { saved, message } = await fpPersist({ id: 0, campus: FP.campus, type: 'stall', tenantId, label: t ? t.code : 'Stan', x: spot.x, y: spot.y, w: 3, h: 3, orient: '' });
    FP.selectedId = saved.id;
    fpRerender();
    showToast('✔ ' + message);
  } catch (err) { showToast('Gagal menempatkan tenant: ' + err.message); }
}

async function fpSaveFromPanel() {
  const it = fpItems(FP.campus).find(i => i.id === FP.selectedId);
  if (!it) return;
  const num = id => parseInt(document.getElementById(id).value, 10);
  const tenantEl = document.getElementById('fp-f-tenant');
  const orientEl = document.getElementById('fp-f-orient');
  const next = {
    ...it,
    tenantId: tenantEl ? (tenantEl.value ? Number(tenantEl.value) : null) : null,
    label: document.getElementById('fp-f-label').value.trim(),
    orient: orientEl ? orientEl.value : it.orient,
    x: num('fp-f-x'), y: num('fp-f-y'), w: num('fp-f-w'), h: num('fp-f-h')
  };
  if ([next.x, next.y, next.w, next.h].some(v => Number.isNaN(v))) { showToast('Isi posisi dan ukuran dengan angka.'); return; }
  try {
    const { message } = await fpPersist(next);
    fpRerender();
    showToast('✔ ' + message);
  } catch (err) { showToast('Gagal menyimpan: ' + err.message); }
}

async function fpDeleteItem(id) {
  if (!confirm('Hapus elemen ini dari denah? (Data tenant tidak ikut terhapus.)')) return;
  try {
    const data = await fpApi('delete_floorplan_item', { id });
    DB.floorplan.items = DB.floorplan.items.filter(i => i.id !== id);
    if (FP.selectedId === id) FP.selectedId = null;
    fpRerender();
    showToast('✔ ' + data.message);
  } catch (err) { showToast('Gagal menghapus: ' + err.message); }
}

async function fpSaveSettings() {
  const cols = parseInt(document.getElementById('fp-cols').value, 10);
  const rows = parseInt(document.getElementById('fp-rows').value, 10);
  try {
    const data = await fpApi('save_floorplan_settings', { campus: FP.campus, cols, rows });
    DB.floorplan.settings[FP.campus] = { cols, rows };
    fpRerender();
    showToast('✔ ' + data.message);
  } catch (err) { showToast('Gagal menyimpan ukuran: ' + err.message); }
}

async function fpReset() {
  if (!confirm('Kembalikan denah ' + FP.campus + ' ke tata letak bawaan? Semua perubahan pada denah kampus ini akan hilang.')) return;
  try {
    const data = await fpApi('reset_floorplan', { campus: FP.campus });
    await syncFromMySQL(false);
    FP.selectedId = null;
    fpRerender();
    showToast('✔ ' + data.message);
  } catch (err) { showToast('Gagal mereset denah: ' + err.message); }
}

// ---------- geser & ubah ukuran dengan pointer ----------
let fpDrag = null;

function fpPointerDown(e, id, kind) {
  if (e.button !== undefined && e.button !== 0) return;
  e.preventDefault();
  e.stopPropagation();
  const it = fpItems(FP.campus).find(i => i.id === id);
  const canvas = document.getElementById('fp-canvas-admin');
  if (!it || !canvas) return;
  if (FP.selectedId !== id) fpSelect(id);
  if (!canvas.clientWidth) return;                          // kanvas tersembunyi/belum terukur

  const { cols, rows } = fpSettings(FP.campus);
  fpDrag = {
    id, kind, it, canvas, cols, rows,
    node: canvas.querySelector(`.fp-item[data-id="${id}"]`),
    cellW: canvas.clientWidth / cols,
    sx: e.clientX, sy: e.clientY,
    cur: { x: it.x, y: it.y, w: it.w, h: it.h },
    moved: false
  };
  document.addEventListener('pointermove', fpPointerMove);
  document.addEventListener('pointerup', fpPointerUp);
  document.addEventListener('pointercancel', fpPointerUp);
}

function fpPointerMove(e) {
  const d = fpDrag; if (!d) return;
  const dx = Math.round((e.clientX - d.sx) / d.cellW);
  const dy = Math.round((e.clientY - d.sy) / FP_CELL_H);
  let { x, y, w, h } = d.it;
  if (d.kind === 'move') {
    x = Math.min(Math.max(0, d.it.x + dx), d.cols - w);
    y = Math.min(Math.max(0, d.it.y + dy), d.rows - h);
  } else {
    w = Math.min(Math.max(1, d.it.w + dx), d.cols - x);
    h = Math.min(Math.max(1, d.it.h + dy), d.rows - y);
  }
  d.cur = { x, y, w, h };
  d.moved = d.moved || x !== d.it.x || y !== d.it.y || w !== d.it.w || h !== d.it.h;

  const n = d.node;
  n.style.left = (x * 100 / d.cols) + '%';
  n.style.top = (y * FP_CELL_H) + 'px';
  n.style.width = (w * 100 / d.cols) + '%';
  n.style.height = (h * FP_CELL_H) + 'px';
  n.classList.add('dragging');
  const clash = fpItems(FP.campus).some(o => o.id !== d.id && fpOverlap(d.cur, o));
  n.classList.toggle('conflict', clash);
}

async function fpPointerUp() {
  const d = fpDrag; if (!d) return;
  fpDrag = null;
  document.removeEventListener('pointermove', fpPointerMove);
  document.removeEventListener('pointerup', fpPointerUp);
  document.removeEventListener('pointercancel', fpPointerUp);
  d.node.classList.remove('dragging', 'conflict');

  if (!d.moved) return;                                   // hanya klik → pilih elemen
  const clash = fpItems(FP.campus).some(o => o.id !== d.id && fpOverlap(d.cur, o));
  if (clash) {
    showToast('Posisi bertabrakan dengan elemen lain, dikembalikan.');
    fpRerender();
    return;
  }
  try {
    await fpPersist({ ...d.it, ...d.cur });
    fpRerender();
  } catch (err) {
    showToast('Gagal menyimpan posisi: ' + err.message);
    fpRerender();
  }
}
