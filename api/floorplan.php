<?php
// =========================================================================
// DENAH KANTIN — skema tabel, data bawaan (seed), dan validasi
// Dipakai oleh api.php. Tabel dibuat otomatis jika belum ada, sehingga
// aplikasi langsung jalan walau file SQL migrasi belum diimpor.
// =========================================================================

const FP_CAMPUSES = ['Kampus A', 'Kampus B', 'Kampus C'];
const FP_TYPES    = ['stall', 'tables', 'door'];

function fp_load_seed(): array {
    $raw = @file_get_contents(__DIR__ . '/floorplan_seed.json');
    $seed = json_decode($raw ?: '', true);
    return is_array($seed) ? $seed : ['settings' => [], 'items' => []];
}

function fp_ensure_schema(PDO $pdo): void {
    static $done = false;
    if ($done) return;
    $done = true;

    $pdo->exec("CREATE TABLE IF NOT EXISTS `floorplan_settings` (
        `campus` varchar(20) NOT NULL,
        `grid_cols` int(11) NOT NULL DEFAULT 24,
        `grid_rows` int(11) NOT NULL DEFAULT 10,
        PRIMARY KEY (`campus`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci");

    $pdo->exec("CREATE TABLE IF NOT EXISTS `floorplan_items` (
        `id` int(11) NOT NULL AUTO_INCREMENT,
        `campus` varchar(20) NOT NULL,
        `item_type` varchar(10) NOT NULL COMMENT 'stall | tables | door',
        `tenant_id` int(11) DEFAULT NULL,
        `label` varchar(80) NOT NULL DEFAULT '',
        `pos_x` int(11) NOT NULL DEFAULT 0,
        `pos_y` int(11) NOT NULL DEFAULT 0,
        `width` int(11) NOT NULL DEFAULT 3,
        `height` int(11) NOT NULL DEFAULT 3,
        `orient` varchar(10) NOT NULL DEFAULT '',
        PRIMARY KEY (`id`),
        KEY `idx_fp_campus` (`campus`),
        KEY `idx_fp_tenant` (`tenant_id`),
        CONSTRAINT `fk_fp_tenant` FOREIGN KEY (`tenant_id`) REFERENCES `tenants` (`id`) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci");

    // Seed otomatis hanya untuk kampus yang belum punya pengaturan denah.
    $have = $pdo->query("SELECT campus FROM floorplan_settings")->fetchAll(PDO::FETCH_COLUMN);
    $seed = fp_load_seed();
    foreach (array_keys($seed['settings'] ?? []) as $campus) {
        if (!in_array($campus, $have, true)) fp_seed_campus($pdo, $campus);
    }
}

function fp_seed_campus(PDO $pdo, string $campus): void {
    $seed = fp_load_seed();
    $set  = $seed['settings'][$campus] ?? ['cols' => 24, 'rows' => 10];

    $pdo->prepare("DELETE FROM floorplan_items WHERE campus = ?")->execute([$campus]);
    $pdo->prepare("INSERT INTO floorplan_settings (campus, grid_cols, grid_rows) VALUES (?, ?, ?)
                   ON DUPLICATE KEY UPDATE grid_cols = VALUES(grid_cols), grid_rows = VALUES(grid_rows)")
        ->execute([$campus, (int)$set['cols'], (int)$set['rows']]);

    $findTenant = $pdo->prepare("SELECT id FROM tenants WHERE code = ? AND campus = ? LIMIT 1");
    $ins = $pdo->prepare("INSERT INTO floorplan_items (campus, item_type, tenant_id, label, pos_x, pos_y, width, height, orient)
                          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)");
    foreach ($seed['items'] ?? [] as $it) {
        if (($it['campus'] ?? '') !== $campus) continue;
        $tenantId = null;
        if (!empty($it['code'])) {
            $findTenant->execute([$it['code'], $campus]);
            $row = $findTenant->fetch();
            $tenantId = $row ? (int)$row['id'] : null;
        }
        $ins->execute([$campus, $it['type'], $tenantId, $it['label'] ?? '', $it['x'], $it['y'], $it['w'], $it['h'], $it['orient'] ?? '']);
    }
}

function fp_get_all(PDO $pdo): array {
    fp_ensure_schema($pdo);
    $settings = [];
    foreach ($pdo->query("SELECT * FROM floorplan_settings")->fetchAll() as $s) {
        $settings[$s['campus']] = ['cols' => (int)$s['grid_cols'], 'rows' => (int)$s['grid_rows']];
    }
    $items = [];
    foreach ($pdo->query("SELECT * FROM floorplan_items ORDER BY campus, pos_y, pos_x, id")->fetchAll() as $r) {
        $items[] = [
            'id'       => (int)$r['id'],
            'campus'   => $r['campus'],
            'type'     => $r['item_type'],
            'tenantId' => $r['tenant_id'] !== null ? (int)$r['tenant_id'] : null,
            'label'    => $r['label'],
            'x'        => (int)$r['pos_x'],
            'y'        => (int)$r['pos_y'],
            'w'        => (int)$r['width'],
            'h'        => (int)$r['height'],
            'orient'   => $r['orient'],
        ];
    }
    return ['settings' => $settings, 'items' => $items];
}

class FpError extends Exception {}

function fp_campus_settings(PDO $pdo, string $campus): array {
    $st = $pdo->prepare("SELECT grid_cols, grid_rows FROM floorplan_settings WHERE campus = ?");
    $st->execute([$campus]);
    $row = $st->fetch();
    if (!$row) throw new FpError('Pengaturan denah untuk ' . $campus . ' tidak ditemukan.');
    return ['cols' => (int)$row['grid_cols'], 'rows' => (int)$row['grid_rows']];
}

function fp_rects_overlap(array $a, array $b): bool {
    return $a['x'] < $b['x'] + $b['w'] && $b['x'] < $a['x'] + $a['w']
        && $a['y'] < $b['y'] + $b['h'] && $b['y'] < $a['y'] + $a['h'];
}

/** Validasi + normalisasi satu elemen denah. Melempar FpError bila tidak valid. */
function fp_validate_item(PDO $pdo, array $in, int $id): array {
    $campus = (string)($in['campus'] ?? '');
    if (!in_array($campus, FP_CAMPUSES, true)) throw new FpError('Kampus tidak valid.');
    $type = (string)($in['type'] ?? '');
    if (!in_array($type, FP_TYPES, true)) throw new FpError('Jenis elemen denah tidak valid.');

    $x = (int)($in['x'] ?? 0); $y = (int)($in['y'] ?? 0);
    $w = (int)($in['w'] ?? 1); $h = (int)($in['h'] ?? 1);
    if ($w < 1 || $h < 1 || $x < 0 || $y < 0) throw new FpError('Posisi dan ukuran elemen harus berupa angka positif.');

    $set = fp_campus_settings($pdo, $campus);
    if ($x + $w > $set['cols'] || $y + $h > $set['rows']) {
        throw new FpError('Elemen keluar dari area denah (' . $set['cols'] . ' kolom × ' . $set['rows'] . ' baris).');
    }

    $label  = trim((string)($in['label'] ?? ''));
    $label  = function_exists('mb_substr') ? mb_substr($label, 0, 80) : substr($label, 0, 80);
    $orient = (string)($in['orient'] ?? '');
    if ($type === 'door')   $orient = in_array($orient, ['left', 'right', 'up', 'down'], true) ? $orient : 'right';
    elseif ($type === 'tables') $orient = in_array($orient, ['v', 'h'], true) ? $orient : 'v';
    else $orient = '';

    $tenantId = null;
    if ($type === 'stall' && !empty($in['tenantId'])) {
        $tenantId = (int)$in['tenantId'];
        $st = $pdo->prepare("SELECT campus, name FROM tenants WHERE id = ?");
        $st->execute([$tenantId]);
        $t = $st->fetch();
        if (!$t) throw new FpError('Tenant yang dipilih tidak ditemukan.');
        if ($t['campus'] !== $campus) throw new FpError('Tenant "' . $t['name'] . '" terdaftar di ' . $t['campus'] . ', bukan ' . $campus . '.');
        $dup = $pdo->prepare("SELECT id FROM floorplan_items WHERE tenant_id = ? AND id <> ? LIMIT 1");
        $dup->execute([$tenantId, $id]);
        if ($dup->fetch()) throw new FpError('Tenant "' . $t['name'] . '" sudah ditempatkan di denah.');
    }

    // Tidak boleh bertumpuk dengan elemen lain pada denah yang sama.
    $others = $pdo->prepare("SELECT id, item_type, label, pos_x AS x, pos_y AS y, width AS w, height AS h FROM floorplan_items WHERE campus = ? AND id <> ?");
    $others->execute([$campus, $id]);
    $mine = ['x' => $x, 'y' => $y, 'w' => $w, 'h' => $h];
    foreach ($others->fetchAll() as $o) {
        $o = ['x' => (int)$o['x'], 'y' => (int)$o['y'], 'w' => (int)$o['w'], 'h' => (int)$o['h']];
        if (fp_rects_overlap($mine, $o)) throw new FpError('Posisi bertabrakan dengan elemen lain di denah.');
    }

    return compact('campus', 'type', 'tenantId', 'label', 'x', 'y', 'w', 'h', 'orient');
}
