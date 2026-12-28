import type { PortalData, RoleName } from '../types/portal';

const MANAGEMENT_ROLES = new Set<RoleName>([
  'SUPER_ADMIN',
  'MANAGER_OPS',
  'KEPALA_SUPIR',
  'VIEWER',
]);

export function isManagementScopeRole(role: RoleName): boolean {
  return MANAGEMENT_ROLES.has(role);
}

function norm(value?: string | null): string {
  return (value || '').trim().toLowerCase();
}

interface LogOwner {
  email: string;
  name: string;
}

function buildLogOwnerIndex(data: PortalData): Map<string, LogOwner> {
  const index = new Map<string, LogOwner>();
  for (const log of data.userLog) {
    const key = norm(log.idData);
    if (!key || index.has(key)) continue;
    index.set(key, {
      email: norm(log.emailUser),
      name: norm(log.namaUser),
    });
  }
  return index;
}

function matchesOwner(
  targetEmail: string,
  targetName: string,
  candidates: {
    email?: string;
    name?: string;
    logOwner?: LogOwner;
    fallbackNames?: (string | undefined)[];
  }
): boolean {
  const candEmail = norm(candidates.email);
  if (candEmail) {
    return candEmail === targetEmail;
  }

  const logEmail = candidates.logOwner?.email || '';
  if (logEmail) {
    return logEmail === targetEmail;
  }

  if (targetName) {
    if (norm(candidates.name) === targetName) return true;
    if (candidates.logOwner?.name && candidates.logOwner.name === targetName) return true;
    if (candidates.fallbackNames) {
      for (const fn of candidates.fallbackNames) {
        if (norm(fn) === targetName) return true;
      }
    }
  }

  return false;
}

export interface ScopePortalOptions {
  activeRole: RoleName;
  actorEmail: string;
  actorName: string;
  filterAccountEmail?: string | null;
}

/**
 * Applies hybrid role-based data visibility:
 * - Master Armada & Master Supir stay shared so all teams operate on the same fleet.
 * - Management roles (Super Admin, Manager Ops, Kepala Supir, Viewer) see the unified company
 *   dataset by default, and may filter down to any single account.
 * - Field staff roles (Mekanik, Petugas Inspeksi, Supir) always see only their own logged
 *   transactions & dashboard stats, while their submissions automatically flow into the central
 *   management dashboard.
 */
export function scopePortalDataForAccount(
  data: PortalData,
  options: ScopePortalOptions
): PortalData {
  const isMgmt = isManagementScopeRole(options.activeRole);
  const requestedFilter =
    options.filterAccountEmail && options.filterAccountEmail !== 'ALL'
      ? norm(options.filterAccountEmail)
      : null;

  // Management viewing all accounts -> return full unified dataset
  if (isMgmt && !requestedFilter) {
    return data;
  }

  // Determine exact target account (field roles are strictly locked to self)
  const targetEmail = isMgmt && requestedFilter ? requestedFilter : norm(options.actorEmail);
  const matchedAccount = data.hakAkses.find((u) => norm(u.email) === targetEmail);
  const targetName = norm(
    matchedAccount?.nama || (!isMgmt || targetEmail === norm(options.actorEmail) ? options.actorName : '')
  );
  const targetRole: RoleName = matchedAccount?.role || options.activeRole;

  const logIndex = buildLogOwnerIndex(data);

  const perbaikan = data.perbaikan.filter((r) =>
    matchesOwner(targetEmail, targetName, {
      email: r.createdByEmail,
      name: r.createdByName,
      logOwner: logIndex.get(norm(r.idPerbaikan)),
    })
  );

  const inspeksiMobil = data.inspeksiMobil.filter((ins) =>
    matchesOwner(targetEmail, targetName, {
      email: ins.createdByEmail,
      name: ins.createdByName,
      logOwner: logIndex.get(norm(ins.idInspeksi)),
      fallbackNames: [ins.petugas],
    })
  );

  const inspeksiPengemudi = data.inspeksiPengemudi.filter((ins) =>
    matchesOwner(targetEmail, targetName, {
      email: ins.createdByEmail,
      name: ins.createdByName,
      logOwner: logIndex.get(norm(ins.idInspeksi)),
      fallbackNames: targetRole === 'SUPIR' ? [ins.petugas, ins.namaSupir] : [ins.petugas],
    })
  );

  const evaluasiPengemudi = data.evaluasiPengemudi.filter((ev) =>
    matchesOwner(targetEmail, targetName, {
      email: ev.createdByEmail,
      name: ev.createdByName,
      logOwner: logIndex.get(norm(ev.idEvaluasi)),
      fallbackNames: targetRole === 'SUPIR' ? [ev.evaluator, ev.namaSupir] : [ev.evaluator],
    })
  );

  const kecelakaan = data.kecelakaan.filter((acc) =>
    matchesOwner(targetEmail, targetName, {
      email: acc.createdByEmail,
      name: acc.createdByName,
      logOwner: logIndex.get(norm(acc.idKecelakaan)),
      fallbackNames: targetRole === 'SUPIR' ? [acc.namaSupir] : undefined,
    })
  );
  const scopedAccidentIds = new Set(kecelakaan.map((k) => norm(k.idKecelakaan)));

  const investigasi = data.investigasi.filter(
    (inv) =>
      scopedAccidentIds.has(norm(inv.idKecelakaan)) ||
      matchesOwner(targetEmail, targetName, {
        email: inv.createdByEmail,
        name: inv.createdByName,
        logOwner: logIndex.get(norm(inv.idInvestigasi)),
        fallbackNames: [inv.petugasInvestigasi],
      })
  );

  const tanggungJawab = data.tanggungJawab.filter(
    (tj) =>
      scopedAccidentIds.has(norm(tj.idKecelakaan)) ||
      matchesOwner(targetEmail, targetName, {
        email: tj.createdByEmail,
        name: tj.createdByName,
        logOwner: logIndex.get(norm(tj.idTanggungJawab)),
      })
  );
  const scopedTjIds = new Set(tanggungJawab.map((t) => norm(t.idTanggungJawab)));

  const pembayaran = data.pembayaran.filter(
    (pay) =>
      scopedTjIds.has(norm(pay.idTanggungJawab)) ||
      matchesOwner(targetEmail, targetName, {
        email: pay.createdByEmail,
        name: pay.createdByName,
        logOwner: logIndex.get(norm(pay.idPembayaran)),
      })
  );

  const userLog = data.userLog.filter((l) => norm(l.emailUser) === targetEmail);

  return {
    ...data,
    perbaikan,
    inspeksiMobil,
    inspeksiPengemudi,
    evaluasiPengemudi,
    kecelakaan,
    investigasi,
    tanggungJawab,
    pembayaran,
    userLog,
  };
}

export function getAccountContributionCounts(data: PortalData): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const acc of data.hakAkses) {
    const email = norm(acc.email);
    if (!email) continue;
    const scoped = scopePortalDataForAccount(data, {
      activeRole: 'SUPER_ADMIN',
      actorEmail: email,
      actorName: acc.nama,
      filterAccountEmail: email,
    });
    counts[email] =
      scoped.perbaikan.length +
      scoped.inspeksiMobil.length +
      scoped.inspeksiPengemudi.length +
      scoped.evaluasiPengemudi.length +
      scoped.kecelakaan.length;
  }
  return counts;
}
