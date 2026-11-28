const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

/**
 * Escape HTML special characters before interpolating strings into DOM markup.
 * @param {unknown} value
 * @returns {string}
 */
export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Convert ASCII digits in a value to Persian digits.
 * @param {string|number} num
 * @returns {string}
 */
export function toPersianDigits(num) {
  return String(num ?? '').replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)]);
}

/**
 * Filter services by branch, phase, method, risk, and free-text query.
 * @param {Array<Record<string, any>>} services
 * @param {{ branch?: string, phase?: string, method?: string, risk?: string, search?: string }} filters
 */
export function filterServices(services, filters = {}) {
  const {
    branch = 'all',
    phase = 'all',
    method = 'all',
    risk = 'all',
    search = '',
  } = filters;
  const query = String(search || '').trim().toLowerCase();

  return services.filter((s) => {
    if (branch !== 'all' && s.branch !== branch) return false;
    if (phase !== 'all' && s.phase !== phase && !String(s.phaseLabel || '').includes(phase)) return false;
    if (method !== 'all' && s.method !== method) return false;
    if (risk !== 'all' && s.risk !== risk) return false;
    if (query) {
      const hay = `${s.code} ${s.title} ${s.tools} ${s.data} ${s.dim} ${s.problem} ${s.owner} ${s.note}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });
}

/**
 * Sort services by chosen field without mutating the source array.
 * @param {Array<Record<string, any>>} services
 * @param {'default'|'readiness-desc'|'readiness-asc'|'phase'|'risk'} sortBy
 */
export function sortServices(services, sortBy = 'default') {
  if (sortBy === 'default') return [...services];
  const phaseOrder = { 'فاز ۱': 1, 'فاز ۲-الف': 2, 'فاز ۲-ب': 3, 'فاز ۳': 4 };
  const riskOrder = { پایین: 1, متوسط: 2, بالا: 3 };

  return [...services].sort((a, b) => {
    if (sortBy === 'readiness-desc') return b.readiness - a.readiness;
    if (sortBy === 'readiness-asc') return a.readiness - b.readiness;
    if (sortBy === 'phase') return (phaseOrder[a.phase] || 99) - (phaseOrder[b.phase] || 99);
    if (sortBy === 'risk') return (riskOrder[a.risk] || 99) - (riskOrder[b.risk] || 99);
    return 0;
  });
}

/**
 * Compute aggregate statistics across the 19-service portfolio.
 * @param {Array<Record<string, any>>} services
 */
export function computeServiceStats(services) {
  const byBranch = {};
  const byMethod = {};
  const byPhase = {};
  const readinessSums = {};

  for (const s of services) {
    byBranch[s.branch] = (byBranch[s.branch] || 0) + 1;
    byMethod[s.method] = (byMethod[s.method] || 0) + 1;
    byPhase[s.phase] = (byPhase[s.phase] || 0) + 1;
    readinessSums[s.branch] = (readinessSums[s.branch] || 0) + Number(s.readiness || 0);
  }

  const avgReadinessByBranch = {};
  for (const [branch, count] of Object.entries(byBranch)) {
    avgReadinessByBranch[branch] = Number((readinessSums[branch] / count).toFixed(2));
  }

  return {
    total: services.length,
    byBranch,
    byMethod,
    byPhase,
    avgReadinessByBranch,
  };
}

/**
 * Calculate whether the non-grant share meets the 30% Phase-2 financial transition gate.
 * @param {number} hostMunicipalShare
 * @param {number} contractPrivateShare
 * @param {number} grantShare
 */
export function computeNonGrantMetrics(hostMunicipalShare, contractPrivateShare, grantShare) {
  const host = Math.max(0, Number(hostMunicipalShare) || 0);
  const priv = Math.max(0, Number(contractPrivateShare) || 0);
  const grant = Math.max(0, Number(grantShare) || 0);
  const total = host + priv + grant;
  if (total <= 0) {
    return { total: 0, nonGrantPct: 0, grantPct: 0, meetsGate: false };
  }
  const nonGrantPct = Math.round(((host + priv) / total) * 100);
  return {
    total,
    nonGrantPct,
    grantPct: 100 - nonGrantPct,
    meetsGate: nonGrantPct >= 30,
  };
}

/**
 * Serialize services to UTF-8 BOM CSV so Persian text opens cleanly in Excel.
 * @param {Array<Record<string, any>>} services
 * @returns {string}
 */
export function servicesToCsv(services) {
  const headers = ['کد', 'عنوان', 'شاخه', 'بُعد', 'آمادگی', 'فاز', 'روش', 'ریسک', 'مالک RACI', 'داده‌ها', 'ابزارها'];
  const csvEscape = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = services.map((s) =>
    [s.code, s.title, s.branch, s.dim, s.readiness, s.phaseLabel, s.method, s.riskCode, s.owner, s.data, s.tools]
      .map(csvEscape)
      .join(','),
  );
  return `\uFEFF${headers.map(csvEscape).join(',')}\r\n${rows.join('\r\n')}`;
}
