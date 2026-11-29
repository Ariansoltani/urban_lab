import { PHASES_DATA, FOUR_CHAPTER_STEPS } from './data/phases.js';
import { SERVICES_DATA } from './data/services.js';
import { WORKFLOW_STEPS, FEEDBACK_LOOPS, SCENARIO_STAGES } from './data/workflow.js';
import { QUADRUPLE_HELIX, ORG_UNITS, MOU_CLAUSES } from './data/governance.js';
import {
  FINANCIAL_LAYERS,
  FINANCIAL_GUARANTEES,
  DATA_TIERS,
  TECH_TIERS,
  RISKS_DATA,
} from './data/financeAndRisks.js';
import { GLOSSARY_ITEMS } from './data/glossary.js';
import {
  escapeHtml,
  toPersianDigits,
  filterServices,
  sortServices,
  computeServiceStats,
  computeNonGrantMetrics,
  servicesToCsv,
} from './utils/format.js';
import {
  initDashboardCharts,
  highlightPhaseInChart,
  resizeCharts,
  updateChartTheme,
} from './charts/dashboardCharts.js';

const STORAGE_KEYS = {
  theme: 'urbanLab_theme',
  fontScale: 'urbanLab_fontScale',
  viewMode: 'urbanLab_serviceView',
  mouChecks: 'urbanLab_mouChecklist',
};

const VALID_TABS = ['tab1', 'tab2', 'tab3', 'tab4', 'tab5'];

const state = {
  activeTab: 'tab1',
  activePhaseId: 'p1',
  activeBranch: 'all',
  serviceViewMode: 'grid',
  serviceSort: 'default',
  activeWorkflowIdx: 0,
  activeScenarioIdx: 0,
  activeOrgId: 'ethics',
  activeRiskCat: 'all',
  isDark: false,
  isLargeFont: false,
  mouChecked: {},
  simHost: 35,
  simPrivate: 20,
  simGrant: 45,
  lastFocusedBeforeModal: null,
};

const TONE_CLASSES = {
  teal: {
    card: 'border-slate-200 bg-white',
    inset: 'border-sky-200 bg-sky-50/50',
    borderRight: 'border-labTeal bg-slate-50/80',
    title: 'text-labTeal',
    badge: 'bg-sky-100 text-labTeal',
  },
  emerald: {
    card: 'border-slate-200 bg-white',
    inset: 'border-emerald-200 bg-emerald-50/50',
    borderRight: 'border-labEmerald bg-slate-50/80',
    title: 'text-labEmerald',
    badge: 'bg-emerald-100 text-labEmerald',
  },
  purple: {
    card: 'border-slate-200 bg-white',
    inset: 'border-purple-200 bg-purple-50/50',
    borderRight: 'border-labPurple bg-slate-50/80',
    title: 'text-labPurple',
    badge: 'bg-purple-100 text-labPurple',
  },
  amber: {
    card: 'border-slate-200 bg-white',
    inset: 'border-amber-200 bg-amber-50/50',
    borderRight: 'border-labAmber bg-slate-50/80',
    title: 'text-labAmber',
    badge: 'bg-amber-100 text-labAmber',
  },
  navy: {
    card: 'border-slate-200 bg-white',
    inset: 'border-navy/20 bg-navy/[0.03]',
    borderRight: 'border-navy bg-slate-50/80',
    title: 'text-navy',
    badge: 'bg-navy text-white',
  },
  rose: {
    card: 'border-slate-200 bg-white',
    inset: 'border-rose-200 bg-rose-50/50',
    borderRight: 'border-rose-600 bg-rose-50',
    title: 'text-rose-800',
    badge: 'bg-rose-100 text-rose-800',
  },
  sky: {
    card: 'border-sky-200 bg-sky-50/60',
    inset: 'border-sky-200 bg-sky-50/60',
    title: 'text-labTeal',
    badge: 'bg-sky-100 text-labTeal',
  },
  slate: {
    card: 'border-slate-200 bg-slate-50/80',
    inset: 'border-slate-200 bg-slate-50/80',
    title: 'text-navy',
    badge: 'bg-slate-200 text-slate-800',
  },
};

function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // Ignore storage quota or private mode errors.
  }
}

let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById('toastMessage');
  const txt = document.getElementById('toastText');
  if (!el || !txt) return;
  txt.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.classList.add('hidden');
  }, 3200);
}

function getBranchColors(branch) {
  if (branch === 'برنامه‌ریزی') {
    return { bg: 'bg-teal-50', text: 'text-teal-800', border: 'border-teal-200', bar: 'bg-labTeal' };
  }
  if (branch === 'طراحی') {
    return { bg: 'bg-indigo-50', text: 'text-indigo-800', border: 'border-indigo-200', bar: 'bg-labPurple' };
  }
  return { bg: 'bg-sky-50', text: 'text-sky-800', border: 'border-sky-200', bar: 'bg-sky-600' };
}

function getRiskBadgeStyle(risk) {
  if (risk === 'پایین') return 'bg-emerald-100 text-emerald-800';
  if (risk === 'متوسط') return 'bg-amber-100 text-amber-800';
  return 'bg-rose-100 text-rose-800';
}

function applyTheme(isDark) {
  state.isDark = Boolean(isDark);
  document.documentElement.classList.toggle('dark', state.isDark);
  writeStorage(STORAGE_KEYS.theme, state.isDark ? 'dark' : 'light');
  document.querySelectorAll('[data-theme-label]').forEach((el) => {
    el.textContent = state.isDark ? 'حالت روز' : 'حالت شب';
  });
  updateChartTheme(state.isDark);
}

function applyFontScale(isLarge) {
  state.isLargeFont = Boolean(isLarge);
  document.documentElement.classList.toggle('font-large', state.isLargeFont);
  writeStorage(STORAGE_KEYS.fontScale, state.isLargeFont ? 'large' : 'standard');
  document.querySelectorAll('[data-font-label]').forEach((el) => {
    el.textContent = state.isLargeFont ? 'اندازه‌ی متن: درشت' : 'اندازه‌ی متن: استاندارد';
  });
  setTimeout(() => resizeCharts(), 50);
}

function toggleFullscreen() {
  try {
    if (!document.fullscreenElement) {
      if (document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch(() => {
          showToast('مرورگر اجازه‌ی تمام‌صفحه نداد؛ از کلید F11 استفاده کنید.');
        });
      } else {
        showToast('برای نمای تمام‌صفحه، کلید F11 را فشار دهید.');
      }
    } else if (document.exitFullscreen) {
      document.exitFullscreen();
    }
  } catch {
    showToast('برای نمای تمام‌صفحه، کلید F11 را فشار دهید.');
  }
}

function switchTab(tabId, updateHash = true) {
  if (!VALID_TABS.includes(tabId)) return;
  state.activeTab = tabId;

  document.querySelectorAll('.tab-panel').forEach((panel) => {
    panel.classList.toggle('hidden', panel.id !== tabId);
  });

  document.querySelectorAll('[data-nav-tab]').forEach((btn) => {
    const isTarget = btn.dataset.navTab === tabId;
    btn.setAttribute('aria-selected', isTarget ? 'true' : 'false');
    if (btn.dataset.navSurface === 'rail') {
      btn.classList.toggle('nav-item-active', isTarget);
      btn.classList.toggle('text-slate-300', !isTarget);
    } else {
      btn.classList.toggle('tab-btn-active', isTarget);
      btn.classList.toggle('text-slate-600', !isTarget);
    }
  });

  if (updateHash && window.location.hash !== `#${tabId}`) {
    history.replaceState(null, '', `#${tabId}`);
  }

  if (tabId === 'tab1') {
    setTimeout(() => resizeCharts(), 60);
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderPhaseSelector() {
  const container = document.getElementById('phaseSelectorGrid');
  if (!container) return;

  container.innerHTML = PHASES_DATA.map((p) => {
    const isActive = p.id === state.activePhaseId;
    return `
      <button type="button" data-phase-id="${escapeHtml(p.id)}"
        class="text-right rounded-2xl p-4 border transition-all ${
          isActive
            ? 'border-labTeal hero-gradient text-white shadow-md'
            : 'border-slate-200 bg-slate-50/80 text-slate-700 hover:border-labTeal/50 hover:bg-white'
        }">
        <div class="flex items-center justify-between gap-2">
          <span class="text-sm font-extrabold">${escapeHtml(p.shortTitle)}</span>
          <span class="text-xs font-bold px-2.5 py-0.5 rounded-lg ${isActive ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'}">${escapeHtml(p.horizon)}</span>
        </div>
        <div class="text-xs mt-2 ${isActive ? 'text-sky-100' : 'text-slate-500'}">${escapeHtml(p.services)} • ${escapeHtml(p.fte)}</div>
      </button>
    `;
  }).join('');

  const p = PHASES_DATA.find((x) => x.id === state.activePhaseId) || PHASES_DATA[0];
  document.getElementById('phaseHorizonBadge').textContent = `افق پیشنهادی: ${p.horizon}`;
  document.getElementById('kpiServicesNum').textContent = toPersianDigits(p.serviceCount);
  document.getElementById('kpiServices').textContent = p.services;
  document.getElementById('kpiServicesSub').textContent = p.servicesSub;
  document.getElementById('kpiFTE').textContent = p.fte;
  document.getElementById('kpiFTESub').textContent = p.fteSub;
  document.getElementById('kpiAgreements').textContent = p.agreements;
  document.getElementById('kpiAgreementsSub').textContent = p.agreementsSub;
  document.getElementById('kpiHardware').textContent = p.hardware;
  document.getElementById('kpiHardwareSub').textContent = p.hardwareSub;

  document.getElementById('phaseAddedServices').innerHTML = p.addedServices
    .map(
      (s) => `
      <button type="button" data-open-service-code="${escapeHtml(s.code)}"
        title="مشاهده‌ی شناسنامه‌ی ${escapeHtml(s.code)}"
        class="inline-flex items-center gap-2 rounded-xl bg-white border border-slate-200 hover:border-labEmerald hover:bg-emerald-50/70 px-3.5 py-2 text-xs sm:text-sm font-bold text-slate-800 shadow-sm transition">
        <span>${escapeHtml(s.label)}</span>
        <svg class="w-4 h-4 text-labEmerald shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25"/></svg>
      </button>
    `,
    )
    .join('');

  document.getElementById('phaseCoreQuestion').textContent = p.coreQuestion;
  document.getElementById('gateTitle').textContent = p.gateTitle;
  document.getElementById('phaseGateList').innerHTML = p.gates
    .map(
      (g, idx) => `
      <li class="flex items-start gap-2.5">
        <span class="w-5 h-5 rounded-full bg-amber-100 text-labAmber flex items-center justify-center text-xs font-extrabold shrink-0 mt-1">${toPersianDigits(idx + 1)}</span>
        <span>${escapeHtml(g)}</span>
      </li>
    `,
    )
    .join('');

  highlightPhaseInChart(PHASES_DATA, state.activePhaseId);
}

function renderFourSteps() {
  const container = document.getElementById('fourStepsGrid');
  if (!container) return;
  container.innerHTML = FOUR_CHAPTER_STEPS.map((item) => {
    const tone = TONE_CLASSES[item.tone] || TONE_CLASSES.teal;
    return `
      <div class="rounded-xl border border-slate-200/80 border-r-4 ${tone.borderRight} p-4">
        <div class="text-sm font-extrabold ${tone.title} mb-1.5">${escapeHtml(item.step)}</div>
        <p class="text-xs sm:text-sm text-slate-600 leading-relaxed">${escapeHtml(item.desc)}</p>
      </div>
    `;
  }).join('');
}

function getCurrentServiceFilters() {
  return {
    branch: state.activeBranch,
    phase: document.getElementById('filterPhase')?.value || 'all',
    method: document.getElementById('filterMethod')?.value || 'all',
    risk: document.getElementById('filterRisk')?.value || 'all',
    search: document.getElementById('filterSearch')?.value || '',
  };
}

function renderBranchButtons() {
  const stats = computeServiceStats(SERVICES_DATA);
  const labels = {
    all: `همه (${toPersianDigits(stats.total)})`,
    برنامه‌ریزی: `برنامه‌ریزی شهری - کلان (${toPersianDigits(stats.byBranch['برنامه‌ریزی'] || 0)})`,
    طراحی: `طراحی شهری - خرد (${toPersianDigits(stats.byBranch['طراحی'] || 0)})`,
    مشترک: `زیرساختی و مشترک (${toPersianDigits(stats.byBranch['مشترک'] || 0)})`,
  };
  document.querySelectorAll('.branch-pill').forEach((btn) => {
    const branch = btn.dataset.branch;
    if (labels[branch]) btn.textContent = labels[branch];
    const isActive = branch === state.activeBranch;
    btn.className = isActive
      ? 'branch-pill hero-gradient text-white rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition shadow-sm'
      : 'branch-pill bg-slate-100 text-slate-700 hover:bg-slate-200 rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition';
  });
}

function updateServiceViewModeButtons() {
  const gridBtn = document.getElementById('viewModeGridBtn');
  const tableBtn = document.getElementById('viewModeTableBtn');
  if (!gridBtn || !tableBtn) return;
  gridBtn.className =
    state.serviceViewMode === 'grid'
      ? 'rounded-lg hero-gradient text-white px-3 py-1 text-xs font-bold transition'
      : 'rounded-lg text-slate-600 hover:bg-slate-200 px-3 py-1 text-xs font-bold transition';
  tableBtn.className =
    state.serviceViewMode === 'table'
      ? 'rounded-lg hero-gradient text-white px-3 py-1 text-xs font-bold transition'
      : 'rounded-lg text-slate-600 hover:bg-slate-200 px-3 py-1 text-xs font-bold transition';
}

function renderServices() {
  renderBranchButtons();
  updateServiceViewModeButtons();

  const filtered = sortServices(filterServices(SERVICES_DATA, getCurrentServiceFilters()), state.serviceSort);
  const badge = document.getElementById('serviceCountBadge');
  if (badge) {
    badge.textContent = `نمایش ${toPersianDigits(filtered.length)} از ${toPersianDigits(SERVICES_DATA.length)} خدمت`;
  }

  const grid = document.getElementById('servicesGrid');
  if (!grid) return;

  if (filtered.length === 0) {
    grid.className = 'grid grid-cols-1';
    grid.innerHTML = `
      <div class="bg-white card-elevated rounded-2xl border border-slate-200 p-10 text-center">
        <p class="text-base font-bold text-slate-700">هیچ خدمتی با این ترکیب فیلتر یافت نشد.</p>
        <button type="button" data-action="reset-filters" class="mt-4 rounded-xl bg-navy text-white px-5 py-2.5 text-sm font-bold">
          نمایش همه‌ی ${toPersianDigits(SERVICES_DATA.length)} خدمت
        </button>
      </div>
    `;
    return;
  }

  if (state.serviceViewMode === 'table') {
    grid.className = 'bg-white card-elevated rounded-2xl border border-slate-200/90 overflow-hidden';
    grid.innerHTML = `
      <div class="overflow-x-auto">
        <table class="w-full text-right text-sm">
          <thead class="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold text-xs">
            <tr>
              <th class="px-5 py-3.5">کد و عنوان خدمت</th>
              <th class="px-3.5 py-3.5">شاخه</th>
              <th class="px-3.5 py-3.5">فاز</th>
              <th class="px-3.5 py-3.5">آمادگی</th>
              <th class="px-3.5 py-3.5">روش</th>
              <th class="px-3.5 py-3.5">ریسک</th>
              <th class="px-3.5 py-3.5">مالک RACI</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-200/70">
            ${filtered
              .map((s) => {
                const idx = SERVICES_DATA.indexOf(s);
                const bc = getBranchColors(s.branch);
                return `
                  <tr data-open-service-idx="${idx}" class="cursor-pointer hover:bg-slate-50/90 transition">
                    <td class="px-5 py-3.5">
                      <div class="font-extrabold text-slate-900">${escapeHtml(s.code)} — ${escapeHtml(s.title)}</div>
                      <div class="text-xs text-slate-500 mt-1 line-clamp-1">${escapeHtml(s.problem)}</div>
                    </td>
                    <td class="px-3.5 py-3.5 whitespace-nowrap">
                      <span class="rounded-lg ${bc.bg} ${bc.text} border ${bc.border} px-2.5 py-1 text-xs font-bold">${escapeHtml(s.branch)}</span>
                    </td>
                    <td class="px-3.5 py-3.5 whitespace-nowrap font-semibold text-slate-700 text-xs">${escapeHtml(s.phase)}</td>
                    <td class="px-3.5 py-3.5 whitespace-nowrap font-extrabold text-navy">${toPersianDigits(s.readiness)} / ۶</td>
                    <td class="px-3.5 py-3.5 whitespace-nowrap"><span class="rounded-md bg-purple-50 text-labPurple px-2.5 py-1 text-xs font-bold">${escapeHtml(s.method)}</span></td>
                    <td class="px-3.5 py-3.5 whitespace-nowrap"><span class="rounded-md ${getRiskBadgeStyle(s.risk)} px-2.5 py-1 text-xs font-bold">${escapeHtml(s.risk)}</span></td>
                    <td class="px-3.5 py-3.5 text-slate-700 text-xs">${escapeHtml(s.owner)}</td>
                  </tr>
                `;
              })
              .join('')}
          </tbody>
        </table>
      </div>
    `;
    return;
  }

  grid.className = 'grid grid-cols-1 md:grid-cols-2 gap-5';
  grid.innerHTML = filtered
    .map((s) => {
      const idx = SERVICES_DATA.indexOf(s);
      const bc = getBranchColors(s.branch);
      const pct = Math.round((s.readiness / 6) * 100);
      return `
        <article tabindex="0" role="button" data-open-service-idx="${idx}"
          class="cursor-pointer group bg-white card-elevated card-interactive rounded-2xl border border-slate-200/80 hover:border-labTeal transition-all p-5 sm:p-6 flex flex-col justify-between gap-4 text-right">
          <div>
            <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
              <span class="rounded-lg ${bc.bg} ${bc.text} border ${bc.border} px-3 py-1 text-xs font-bold">
                ${escapeHtml(s.code)} • ${escapeHtml(s.branch)}
              </span>
              <span class="rounded-lg bg-slate-100 text-slate-700 px-3 py-1 text-xs font-bold">
                ${escapeHtml(s.phase)}
              </span>
            </div>

            <h3 class="text-base font-extrabold text-slate-900 group-hover:text-navy transition leading-snug">
              ${escapeHtml(s.title)}
            </h3>
            <p class="text-sm text-slate-600 mt-2 leading-7">${escapeHtml(s.problem)}</p>
          </div>

          <div class="pt-4 border-t border-slate-100 space-y-3">
            <div>
              <div class="flex items-center justify-between text-xs mb-1.5">
                <span class="text-slate-500 font-medium">شاخص آمادگی و مالک: <strong class="text-slate-700">${escapeHtml(s.owner)}</strong></span>
                <span class="font-extrabold text-navy">${toPersianDigits(s.readiness)} از ۶</span>
              </div>
              <div class="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                <div class="h-full rounded-full ${bc.bar}" style="width: ${pct}%"></div>
              </div>
            </div>

            <div class="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              <div class="flex items-center gap-2">
                <span class="rounded-lg bg-purple-50 text-labPurple px-2.5 py-1 text-xs font-bold">${escapeHtml(s.method)}</span>
                <span class="rounded-lg ${getRiskBadgeStyle(s.risk)} px-2.5 py-1 text-xs font-bold">ریسک: ${escapeHtml(s.risk)}</span>
              </div>
              <span class="text-xs font-bold text-navy group-hover:translate-x-[-2px] transition">شناسنامه‌ی کامل ←</span>
            </div>
          </div>
        </article>
      `;
    })
    .join('');
}

function openServiceModal(idx) {
  const s = SERVICES_DATA[idx];
  if (!s) return;
  state.lastFocusedBeforeModal = document.activeElement;

  document.getElementById('modalTitle').textContent = `${s.code} — ${s.title}`;
  document.getElementById('modalBranchBadge').textContent = `شاخه: ${s.branch}`;
  document.getElementById('modalPhaseBadge').textContent = s.phaseLabel;

  const rb = document.getElementById('modalRiskBadge');
  rb.textContent = `ریسک اخلاقی: ${s.riskCode}`;
  rb.className = `rounded-lg px-2.5 py-0.5 text-xs font-bold ${getRiskBadgeStyle(s.risk)}`;

  document.getElementById('modalProblem').textContent = s.problem;
  document.getElementById('modalDimReadiness').textContent = `${s.dim} | شاخص آمادگی: ${toPersianDigits(s.readiness)} از ۶`;
  document.getElementById('modalLocStatus').textContent = s.loc;
  document.getElementById('modalOwner').textContent = s.owner;
  document.getElementById('modalMethod').textContent = s.method;
  document.getElementById('modalData').textContent = s.data;
  document.getElementById('modalTools').textContent = s.tools;
  document.getElementById('modalNote').textContent = s.note;

  const modal = document.getElementById('serviceModal');
  modal.classList.remove('hidden');
  modal.classList.add('flex');
  document.getElementById('btnCloseModalTop')?.focus();
}

function openServiceByCode(code) {
  const idx = SERVICES_DATA.findIndex((s) => s.code === code);
  if (idx >= 0) openServiceModal(idx);
}

function closeServiceModal() {
  const modal = document.getElementById('serviceModal');
  if (!modal || modal.classList.contains('hidden')) return;
  modal.classList.add('hidden');
  modal.classList.remove('flex');
  if (state.lastFocusedBeforeModal && typeof state.lastFocusedBeforeModal.focus === 'function') {
    state.lastFocusedBeforeModal.focus();
  }
}

function renderGlossary() {
  const list = document.getElementById('glossaryList');
  if (!list) return;
  list.innerHTML = GLOSSARY_ITEMS.map(
    (item) => `
    <div class="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-2">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span class="text-sm font-bold text-navy">${escapeHtml(item.term)}</span>
        <span class="rounded-lg bg-sky-100 text-labTeal px-2.5 py-0.5 text-xs font-bold">${escapeHtml(item.category)}</span>
      </div>
      <p class="text-sm text-slate-700 leading-relaxed">${escapeHtml(item.meaning)}</p>
    </div>
  `,
  ).join('');
}

function openGlossaryModal() {
  state.lastFocusedBeforeModal = document.activeElement;
  const modal = document.getElementById('glossaryModal');
  if (!modal) return;
  modal.classList.remove('hidden');
  modal.classList.add('flex');
  document.getElementById('btnCloseGlossaryTop')?.focus();
}

function closeGlossaryModal() {
  const modal = document.getElementById('glossaryModal');
  if (!modal || modal.classList.contains('hidden')) return;
  modal.classList.add('hidden');
  modal.classList.remove('flex');
  if (state.lastFocusedBeforeModal && typeof state.lastFocusedBeforeModal.focus === 'function') {
    state.lastFocusedBeforeModal.focus();
  }
}

function renderWorkflow() {
  const container = document.getElementById('workflowStepsContainer');
  if (container) {
    container.innerHTML = WORKFLOW_STEPS.map((st, idx) => {
      const isActive = idx === state.activeWorkflowIdx;
      return `
        <div class="flex flex-col">
          <button type="button" data-workflow-idx="${idx}"
            class="text-right rounded-2xl border p-4 transition-all h-full flex flex-col justify-between gap-2 ${
              isActive
                ? 'border-labTeal hero-gradient text-white shadow-md'
                : 'border-slate-200 bg-white text-slate-800 hover:border-labTeal/50'
            }">
            <div class="flex items-center justify-between gap-2">
              <span class="w-8 h-8 rounded-xl flex items-center justify-center text-sm font-extrabold ${isActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-navy'}">
                ${escapeHtml(st.num)}
              </span>
              ${st.hasGateAfter ? `<span class="text-xs font-bold px-2.5 py-0.5 rounded-md ${isActive ? 'bg-amber-400 text-slate-900' : 'bg-amber-100 text-labAmber'}">ایستگاه کنترل</span>` : ''}
            </div>
            <div class="text-sm font-extrabold leading-snug">${escapeHtml(st.title)}</div>
            ${st.hasGateAfter ? `<div class="pt-2 border-t ${isActive ? 'border-white/15 text-amber-200' : 'border-slate-100 text-labAmber'} text-xs font-semibold">↳ ${escapeHtml(st.gateLabel)}</div>` : ''}
          </button>
        </div>
      `;
    }).join('');
  }

  const st = WORKFLOW_STEPS[state.activeWorkflowIdx];
  const detail = document.getElementById('workflowDetailPanel');
  if (detail && st) {
    detail.innerHTML = `
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-4 mb-4 border-b border-slate-200">
        <h3 class="text-base sm:text-lg font-extrabold text-navy">مرحله‌ی ${escapeHtml(st.num)}: ${escapeHtml(st.title)}</h3>
        <span class="rounded-xl bg-navy/10 text-navy px-3.5 py-1.5 text-xs sm:text-sm font-bold self-start">سرپرست: ${escapeHtml(st.lead)}</span>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
        <div class="rounded-xl bg-white border border-slate-200 p-4">
          <div class="text-xs font-bold text-slate-500 mb-1.5">ورودی مرحله</div>
          <p class="text-slate-800 leading-relaxed">${escapeHtml(st.input)}</p>
        </div>
        <div class="rounded-xl bg-white border border-slate-200 p-4">
          <div class="text-xs font-bold text-labTeal mb-1.5">خروجی ثبت‌شده در «پرونده‌ی اجرا»</div>
          <p class="text-slate-800 leading-relaxed">${escapeHtml(st.output)}</p>
        </div>
        <div class="rounded-xl bg-amber-50/70 border border-amber-200 p-4">
          <div class="text-xs font-bold text-labAmber mb-1.5">معیار عبور دروازه / کنترل</div>
          <p class="text-slate-800 leading-relaxed">${escapeHtml(st.gate)}</p>
        </div>
        <div class="rounded-xl bg-emerald-50/70 border border-emerald-200 p-4">
          <div class="text-xs font-bold text-labEmerald mb-1.5">نقش شهرداری در این مرحله</div>
          <p class="text-slate-800 leading-relaxed">${escapeHtml(st.municipalityRole)}</p>
        </div>
      </div>
      <div class="mt-4 text-sm text-slate-700 bg-white rounded-xl border border-slate-200/80 px-4 py-3 leading-relaxed">
        <strong class="text-navy">توضیح تکمیلی:</strong> ${escapeHtml(st.extra)}
      </div>
    `;
  }

  const loops = document.getElementById('feedbackLoopsGrid');
  if (loops) {
    loops.innerHTML = FEEDBACK_LOOPS.map((lp) => {
      const tone = TONE_CLASSES[lp.tone] || TONE_CLASSES.sky;
      return `
        <div class="rounded-xl border ${tone.inset} p-3.5">
          <div class="text-xs sm:text-sm font-extrabold ${tone.title}">${escapeHtml(lp.code)}</div>
          <div class="text-xs sm:text-sm text-slate-600 mt-1">${escapeHtml(lp.desc)}</div>
        </div>
      `;
    }).join('');
  }
}

function renderScenario() {
  const bar = document.getElementById('scenarioStepperBar');
  if (bar) {
    bar.innerHTML = SCENARIO_STAGES.map((sc, i) => {
      const active = i === state.activeScenarioIdx;
      return `
        <button type="button" data-scenario-idx="${i}"
          class="text-right rounded-xl border p-3.5 transition-all ${
            active
              ? 'border-labTeal hero-gradient text-white shadow-sm'
              : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-labTeal/50'
          }">
          <div class="text-xs font-bold ${active ? 'text-sky-200' : 'text-slate-500'}">${escapeHtml(sc.step)}</div>
          <div class="text-xs sm:text-sm font-extrabold mt-1 leading-snug">${escapeHtml(sc.title)}</div>
        </button>
      `;
    }).join('');
  }

  const progress = document.getElementById('scenarioProgressBar');
  if (progress) {
    progress.style.width = `${((state.activeScenarioIdx + 1) / SCENARIO_STAGES.length) * 100}%`;
  }

  const sc = SCENARIO_STAGES[state.activeScenarioIdx];
  const card = document.getElementById('scenarioStageCard');
  if (card && sc) {
    const relatedButtons = (sc.relatedCodes || [])
      .map(
        (c) => `
        <button type="button" data-open-service-code="${escapeHtml(c)}"
          class="rounded-xl bg-white border border-sky-200 hover:border-navy px-3 py-1.5 text-xs font-bold text-navy transition">
          مشاهده‌ی شناسنامه‌ی ${escapeHtml(c)}
        </button>
      `,
      )
      .join('');

    card.innerHTML = `
      <div class="flex flex-col md:flex-row md:items-center md:justify-between gap-2 mb-3">
        <div>
          <span class="inline-block rounded-lg bg-navy/10 text-navy px-3 py-1 text-xs font-extrabold">${escapeHtml(sc.step)} — ${escapeHtml(sc.tag)}</span>
          <h3 class="text-base sm:text-lg font-extrabold text-slate-900 mt-2.5">${escapeHtml(sc.title)}</h3>
        </div>
        <span class="rounded-xl bg-sky-50 border border-sky-200 text-labTeal px-3.5 py-1.5 text-xs sm:text-sm font-bold self-start">
          خدمات درگیر: ${escapeHtml(sc.service)}
        </span>
      </div>
      <p class="text-sm sm:text-[15px] text-slate-700 leading-8">${escapeHtml(sc.desc)}</p>
      <div class="mt-4 flex flex-wrap gap-2">${relatedButtons}</div>
      <div class="mt-5 pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div class="text-xs sm:text-sm font-bold text-labEmerald flex items-center gap-2">
          <span class="w-2.5 h-2.5 rounded-full bg-labEmerald shrink-0"></span>
          ${escapeHtml(sc.flow)}
        </div>
        <span class="text-xs font-semibold text-slate-500">مرحله‌ی ${toPersianDigits(state.activeScenarioIdx + 1)} از ${toPersianDigits(SCENARIO_STAGES.length)}</span>
      </div>
    `;
  }
}

function renderGovernance() {
  const helixGrid = document.getElementById('quadrupleHelixGrid');
  if (helixGrid) {
    helixGrid.innerHTML = QUADRUPLE_HELIX.map((q) => {
      const tone = TONE_CLASSES[q.tone] || TONE_CLASSES.teal;
      return `
        <div class="rounded-2xl border border-slate-200/90 bg-slate-50/50 p-5 space-y-2.5">
          <div class="flex items-center justify-between gap-2 pb-2 border-b border-slate-200/80">
            <h3 class="text-base font-extrabold ${tone.title}">${escapeHtml(q.title)}</h3>
            <span class="rounded-lg ${tone.badge} px-2.5 py-1 text-xs font-bold">${escapeHtml(q.badge)}</span>
          </div>
          <p class="text-sm text-slate-700"><strong>نقش:</strong> ${escapeHtml(q.role)}</p>
          <p class="text-sm text-slate-700"><strong>آورده:</strong> ${escapeHtml(q.contribution)}</p>
          <p class="text-sm text-slate-700"><strong>انتظار:</strong> ${escapeHtml(q.expectation)}</p>
          <p class="text-xs sm:text-sm text-rose-700 bg-rose-50/80 border border-rose-200/70 rounded-xl p-3"><strong>پیامد غیبت:</strong> ${escapeHtml(q.absenceImpact)}</p>
        </div>
      `;
    }).join('');
  }

  selectOrgUnit(state.activeOrgId);
  renderMouChecklist();
}

function selectOrgUnit(unitId) {
  if (!ORG_UNITS[unitId]) return;
  state.activeOrgId = unitId;

  document.querySelectorAll('.org-btn').forEach((btn) => {
    const isTarget = btn.dataset.org === unitId;
    btn.classList.toggle('ring-2', isTarget);
    btn.classList.toggle('ring-navy', isTarget);
    btn.classList.toggle('ring-offset-2', isTarget);
  });

  const u = ORG_UNITS[unitId];
  const inspector = document.getElementById('orgUnitInspector');
  if (!inspector) return;

  const serviceLinks = (u.serviceCodes || [])
    .map(
      (code) => `
      <button type="button" data-open-service-code="${escapeHtml(code)}"
        class="rounded-lg bg-white border border-emerald-200 hover:border-navy px-3 py-1 text-xs font-bold text-navy transition">
        ${escapeHtml(code)}
      </button>
    `,
    )
    .join('');

  inspector.innerHTML = `
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-4 mb-4 border-b border-slate-200">
      <h3 class="text-base sm:text-lg font-extrabold text-navy">${escapeHtml(u.name)}</h3>
      <span class="rounded-xl bg-white border border-slate-300 px-3.5 py-1.5 text-xs sm:text-sm font-bold text-slate-700 self-start">خط گزارش‌دهی: ${escapeHtml(u.reportTo)}</span>
    </div>
    <div class="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
      <div class="rounded-xl bg-white border border-slate-200 p-4">
        <div class="text-xs font-bold text-slate-500 mb-1.5">رسالت و وظایف اصلی</div>
        <p class="text-slate-800 leading-relaxed">${escapeHtml(u.mission)}</p>
      </div>
      <div class="rounded-xl bg-white border border-slate-200 p-4">
        <div class="text-xs font-bold text-slate-500 mb-1.5">نقش‌های کلیدی و تخصص‌ها</div>
        <p class="text-slate-800 leading-relaxed">${escapeHtml(u.roles)}</p>
      </div>
      <div class="rounded-xl bg-emerald-50/70 border border-emerald-200 p-4">
        <div class="text-xs font-bold text-labEmerald mb-1.5">مالکیت خدمات در ماتریس RACI</div>
        <p class="text-slate-800 leading-relaxed">${escapeHtml(u.owned)}</p>
        ${serviceLinks ? `<div class="mt-3 flex flex-wrap gap-2">${serviceLinks}</div>` : ''}
      </div>
      <div class="rounded-xl bg-sky-50/70 border border-sky-200 p-4">
        <div class="text-xs font-bold text-labTeal mb-1.5">رشد ظرفیت در فاز ۱ تا ۳</div>
        <p class="text-slate-800 leading-relaxed">${escapeHtml(u.staffing)}</p>
      </div>
    </div>
  `;
}

function renderMouChecklist() {
  const grid = document.getElementById('mouClausesGrid');
  if (!grid) return;

  let checkedCount = 0;
  grid.innerHTML = MOU_CLAUSES.map((c) => {
    const checked = Boolean(state.mouChecked[c.id]);
    if (checked) checkedCount += 1;

    let wrapperStyle = 'border-slate-200 bg-slate-50/70';
    let titleStyle = 'text-navy';
    if (c.highlight === 'emerald') {
      wrapperStyle = 'border-emerald-300 bg-emerald-50/60';
      titleStyle = 'text-labEmerald';
    } else if (c.highlight === 'rose') {
      wrapperStyle = 'border-rose-200 bg-rose-50/50';
      titleStyle = 'text-rose-800';
    }

    return `
      <label class="cursor-pointer rounded-2xl border ${wrapperStyle} p-4 sm:p-5 flex flex-col justify-between gap-3 transition hover:border-navy/50">
        <div>
          <div class="flex items-center justify-between gap-2 mb-2">
            <span class="text-sm font-extrabold ${titleStyle}">${escapeHtml(c.title)}</span>
            <input type="checkbox" data-mou-id="${escapeHtml(c.id)}" ${checked ? 'checked' : ''}
              class="w-4 h-4 accent-[#15803D] rounded cursor-pointer shrink-0" />
          </div>
          <p class="text-sm text-slate-700 leading-relaxed">${escapeHtml(c.desc)}</p>
        </div>
        <span class="text-xs font-bold ${checked ? 'text-labEmerald' : 'text-slate-400'}">
          ${checked ? '✓ تایید آمادگی برای پایلوت' : 'در انتظار تایید / تنظیم'}
        </span>
      </label>
    `;
  }).join('');

  const pct = Math.round((checkedCount / MOU_CLAUSES.length) * 100);
  const txt = document.getElementById('mouProgressText');
  const bar = document.getElementById('mouProgressBar');
  if (txt) {
    txt.textContent = `آمادگی تفاهم‌نامه: ${toPersianDigits(checkedCount)} از ${toPersianDigits(MOU_CLAUSES.length)} بند (${toPersianDigits(pct)}٪)`;
  }
  if (bar) bar.style.width = `${pct}%`;
}

function renderFinanceAndGovernance() {
  const layersGrid = document.getElementById('financialLayersGrid');
  if (layersGrid) {
    layersGrid.innerHTML = FINANCIAL_LAYERS.map((l) => {
      const tone = TONE_CLASSES[l.tone] || TONE_CLASSES.navy;
      return `
        <div class="rounded-2xl border border-slate-200 bg-slate-50/50 p-5 flex flex-col justify-between gap-4">
          <div>
            <span class="inline-block rounded-lg ${tone.badge} px-3 py-1 text-xs font-bold mb-2.5">${escapeHtml(l.badge)}</span>
            <h3 class="text-base font-extrabold ${tone.title}">${escapeHtml(l.title)}</h3>
            <p class="text-sm text-slate-600 mt-2 leading-relaxed">${escapeHtml(l.desc)}</p>
          </div>
          <div class="pt-3 border-t border-slate-200/80 text-xs sm:text-sm font-semibold text-slate-800">
            ${escapeHtml(l.source)}
          </div>
        </div>
      `;
    }).join('');
  }

  const gGrid = document.getElementById('financialGuaranteesGrid');
  if (gGrid) {
    gGrid.innerHTML = FINANCIAL_GUARANTEES.map((g) => {
      const badgeColor =
        g.tone === 'amber'
          ? 'bg-labAmber text-white'
          : g.tone === 'teal'
            ? 'bg-labTeal text-white'
            : 'bg-rose-700 text-white';
      const boxColor =
        g.tone === 'amber'
          ? 'bg-amber-50/70 border-amber-200'
          : g.tone === 'teal'
            ? 'bg-sky-50/70 border-sky-200'
            : 'bg-rose-50/70 border-rose-200';
      const titleColor =
        g.tone === 'amber' ? 'text-labAmber' : g.tone === 'teal' ? 'text-labTeal' : 'text-rose-800';
      return `
        <div class="rounded-2xl border ${boxColor} p-4 flex items-start gap-3">
          <span class="w-8 h-8 rounded-xl ${badgeColor} flex items-center justify-center text-xs font-extrabold shrink-0 mt-0.5">${escapeHtml(g.badge)}</span>
          <div class="text-sm text-slate-700 leading-relaxed">
            <strong class="${titleColor} block mb-0.5">${escapeHtml(g.title)}</strong>
            ${escapeHtml(g.desc)}
          </div>
        </div>
      `;
    }).join('');
  }

  const dGrid = document.getElementById('dataTiersGrid');
  if (dGrid) {
    dGrid.innerHTML = DATA_TIERS.map((d) => {
      const tone = TONE_CLASSES[d.tone] || TONE_CLASSES.emerald;
      return `
        <div class="rounded-xl border ${tone.inset} p-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <strong class="text-sm font-extrabold ${tone.title}">${escapeHtml(d.title)}</strong>
            <span class="text-xs ${tone.title} font-semibold">${escapeHtml(d.badge)}</span>
          </div>
          <p class="text-xs sm:text-sm text-slate-600 mt-1.5 leading-relaxed">${escapeHtml(d.desc)}</p>
        </div>
      `;
    }).join('');
  }

  const tGrid = document.getElementById('techTiersGrid');
  if (tGrid) {
    tGrid.innerHTML = TECH_TIERS.map((t) => {
      const tone = TONE_CLASSES[t.tone] || TONE_CLASSES.emerald;
      return `
        <div class="rounded-xl border border-slate-200 bg-white p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div>
            <div class="text-sm font-extrabold ${tone.title}">${escapeHtml(t.title)}</div>
            <p class="text-xs sm:text-sm text-slate-600 mt-1">${escapeHtml(t.desc)}</p>
          </div>
          <span class="shrink-0 self-start rounded-lg ${tone.badge} px-3 py-1 text-xs font-bold">${escapeHtml(t.badge)}</span>
        </div>
      `;
    }).join('');
  }

  updateFinancialSimulator();
  filterRisks(state.activeRiskCat);
}

function updateFinancialSimulator() {
  const metrics = computeNonGrantMetrics(state.simHost, state.simPrivate, state.simGrant);
  const hostVal = document.getElementById('simHostVal');
  const privVal = document.getElementById('simPrivateVal');
  const grantVal = document.getElementById('simGrantVal');
  const badge = document.getElementById('simResultBadge');
  const bar = document.getElementById('simResultBar');
  const txt = document.getElementById('simResultText');

  if (hostVal) hostVal.textContent = `${toPersianDigits(state.simHost)} واحد`;
  if (privVal) privVal.textContent = `${toPersianDigits(state.simPrivate)} واحد`;
  if (grantVal) grantVal.textContent = `${toPersianDigits(state.simGrant)} واحد`;

  if (bar) {
    bar.style.width = `${metrics.nonGrantPct}%`;
    bar.className = `h-full rounded-full transition-all ${metrics.meetsGate ? 'bg-labEmerald' : 'bg-rose-600'}`;
  }
  if (badge) {
    badge.textContent = `سهم غیرگرنتی: ${toPersianDigits(metrics.nonGrantPct)}٪`;
    badge.className = `rounded-xl px-3.5 py-1.5 text-xs sm:text-sm font-extrabold ${
      metrics.meetsGate ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
    }`;
  }
  if (txt) {
    txt.textContent = metrics.meetsGate
      ? `شرط گذار به فاز ۳ برقرار است (${toPersianDigits(metrics.nonGrantPct)}٪ ≥ ۳۰٪ منابع پایدار غیرگرنتی).`
      : `هشدار وابستگی مالی: سهم غیرگرنتی (${toPersianDigits(metrics.nonGrantPct)}٪) کمتر از آستانه‌ی الزامی ۳۰٪ است.`;
  }
}

function filterRisks(cat) {
  state.activeRiskCat = cat;
  document.querySelectorAll('.risk-cat-btn').forEach((btn) => {
    const isTarget = btn.dataset.riskcat === cat;
    btn.className = isTarget
      ? 'risk-cat-btn hero-gradient text-white rounded-xl px-3.5 py-2 text-xs font-bold transition'
      : 'risk-cat-btn bg-slate-100 text-slate-700 hover:bg-slate-200 rounded-xl px-3.5 py-2 text-xs font-bold transition';
  });

  const list = cat === 'all' ? RISKS_DATA : RISKS_DATA.filter((r) => r.category === cat);
  const grid = document.getElementById('riskMatrixGrid');
  if (!grid) return;

  grid.innerHTML = list
    .map(
      (r) => `
      <div class="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 flex flex-col justify-between gap-3.5">
        <div>
          <div class="flex items-center justify-between gap-2 mb-2">
            <span class="rounded-lg bg-white border border-slate-200 px-2.5 py-1 text-xs font-bold text-navy">${escapeHtml(r.category)}</span>
            <span class="rounded-lg ${r.severity === 'بالا' ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800'} px-2.5 py-1 text-xs font-bold">
              اثر: ${escapeHtml(r.severity)}
            </span>
          </div>
          <h3 class="text-base font-extrabold text-slate-900">${escapeHtml(r.title)}</h3>
          <p class="text-xs sm:text-sm text-slate-500 mt-1">منشأ: ${escapeHtml(r.origin)}</p>
        </div>
        <div class="rounded-xl bg-white border border-emerald-200 p-3.5 text-sm text-slate-700 leading-relaxed">
          <strong class="text-labEmerald">کنترل تعبیه‌شده در الگو:</strong> ${escapeHtml(r.control)}
        </div>
      </div>
    `,
    )
    .join('');
}

function exportFilteredServicesCsv() {
  const filtered = sortServices(filterServices(SERVICES_DATA, getCurrentServiceFilters()), state.serviceSort);
  const csv = servicesToCsv(filtered);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'urban-lab-services.csv';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast(`فایل CSV شامل ${toPersianDigits(filtered.length)} خدمت ذخیره شد.`);
}

function bindEvents() {
  document.addEventListener('click', (e) => {
    const navBtn = e.target.closest('[data-nav-tab]');
    if (navBtn) {
      switchTab(navBtn.dataset.navTab);
      return;
    }

    const phaseBtn = e.target.closest('[data-phase-id]');
    if (phaseBtn) {
      state.activePhaseId = phaseBtn.dataset.phaseId;
      renderPhaseSelector();
      return;
    }

    const codeBtn = e.target.closest('[data-open-service-code]');
    if (codeBtn) {
      openServiceByCode(codeBtn.dataset.openServiceCode);
      return;
    }

    const idxCard = e.target.closest('[data-open-service-idx]');
    if (idxCard) {
      openServiceModal(Number(idxCard.dataset.openServiceIdx));
      return;
    }

    const branchBtn = e.target.closest('[data-branch]');
    if (branchBtn) {
      state.activeBranch = branchBtn.dataset.branch;
      renderServices();
      return;
    }

    const wfBtn = e.target.closest('[data-workflow-idx]');
    if (wfBtn) {
      state.activeWorkflowIdx = Number(wfBtn.dataset.workflowIdx);
      renderWorkflow();
      return;
    }

    const scBtn = e.target.closest('[data-scenario-idx]');
    if (scBtn) {
      state.activeScenarioIdx = Number(scBtn.dataset.scenarioIdx);
      renderScenario();
      return;
    }

    const orgBtn = e.target.closest('[data-org]');
    if (orgBtn) {
      selectOrgUnit(orgBtn.dataset.org);
      return;
    }

    const riskBtn = e.target.closest('[data-riskcat]');
    if (riskBtn) {
      filterRisks(riskBtn.dataset.riskcat);
      return;
    }

    const actionEl = e.target.closest('[data-action]');
    if (actionEl) {
      const act = actionEl.dataset.action;
      if (act === 'reset-filters') {
        state.activeBranch = 'all';
        state.serviceSort = 'default';
        document.getElementById('filterPhase').value = 'all';
        document.getElementById('filterMethod').value = 'all';
        document.getElementById('filterRisk').value = 'all';
        document.getElementById('filterSort').value = 'default';
        document.getElementById('filterSearch').value = '';
        renderServices();
      } else if (act === 'export-csv') {
        exportFilteredServicesCsv();
      } else if (act === 'view-grid') {
        state.serviceViewMode = 'grid';
        writeStorage(STORAGE_KEYS.viewMode, 'grid');
        renderServices();
      } else if (act === 'view-table') {
        state.serviceViewMode = 'table';
        writeStorage(STORAGE_KEYS.viewMode, 'table');
        renderServices();
      } else if (act === 'scenario-prev') {
        state.activeScenarioIdx = (state.activeScenarioIdx - 1 + SCENARIO_STAGES.length) % SCENARIO_STAGES.length;
        renderScenario();
      } else if (act === 'scenario-next') {
        state.activeScenarioIdx = (state.activeScenarioIdx + 1) % SCENARIO_STAGES.length;
        renderScenario();
      } else if (act === 'toggle-theme') {
        applyTheme(!state.isDark);
      } else if (act === 'toggle-font-scale') {
        applyFontScale(!state.isLargeFont);
        showToast(state.isLargeFont ? 'اندازه‌ی متن به حالت درشت تغییر یافت.' : 'اندازه‌ی متن به حالت استاندارد برگشت.');
      } else if (act === 'toggle-fullscreen') {
        toggleFullscreen();
      } else if (act === 'print-report') {
        window.print();
      } else if (act === 'close-modal') {
        closeServiceModal();
      } else if (act === 'open-glossary') {
        openGlossaryModal();
      } else if (act === 'close-glossary') {
        closeGlossaryModal();
      } else if (act === 'reset-mou') {
        state.mouChecked = {};
        writeStorage(STORAGE_KEYS.mouChecks, {});
        renderMouChecklist();
        showToast('چک‌لیست آمادگی تفاهم‌نامه بازنشانی شد.');
      }
      return;
    }

    if (e.target.id === 'serviceModal') {
      closeServiceModal();
    } else if (e.target.id === 'glossaryModal') {
      closeGlossaryModal();
    }
  });

  ['filterPhase', 'filterMethod', 'filterRisk'].forEach((id) => {
    document.getElementById(id)?.addEventListener('change', () => renderServices());
  });
  document.getElementById('filterSort')?.addEventListener('change', (e) => {
    state.serviceSort = e.target.value;
    renderServices();
  });
  document.getElementById('filterSearch')?.addEventListener('input', () => renderServices());

  document.getElementById('mouClausesGrid')?.addEventListener('change', (e) => {
    const cb = e.target.closest('[data-mou-id]');
    if (!cb) return;
    state.mouChecked[cb.dataset.mouId] = cb.checked;
    writeStorage(STORAGE_KEYS.mouChecks, state.mouChecked);
    renderMouChecklist();
  });

  [
    ['simHostPct', 'simHost'],
    ['simPrivatePct', 'simPrivate'],
    ['simGrantPct', 'simGrant'],
  ].forEach(([elId, key]) => {
    document.getElementById(elId)?.addEventListener('input', (e) => {
      state[key] = Number(e.target.value);
      updateFinancialSimulator();
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeServiceModal();
      closeGlossaryModal();
      return;
    }
    if (e.key === 'Enter' || e.key === ' ') {
      const card = document.activeElement?.closest?.('[data-open-service-idx]');
      if (card) {
        e.preventDefault();
        openServiceModal(Number(card.dataset.openServiceIdx));
      }
    }
    if (state.activeTab === 'tab3' && !e.target.closest('input, select, textarea')) {
      if (e.key === 'ArrowLeft') {
        state.activeScenarioIdx = (state.activeScenarioIdx + 1) % SCENARIO_STAGES.length;
        renderScenario();
      } else if (e.key === 'ArrowRight') {
        state.activeScenarioIdx = (state.activeScenarioIdx - 1 + SCENARIO_STAGES.length) % SCENARIO_STAGES.length;
        renderScenario();
      }
    }
  });

  document.addEventListener('fullscreenchange', () => {
    document.querySelectorAll('[data-fs-label]').forEach((el) => {
      el.textContent = document.fullscreenElement ? 'خروج از تمام‌صفحه' : 'نمای تمام‌صفحه';
    });
  });
}

function bootstrap() {
  const savedTheme = readStorage(STORAGE_KEYS.theme, 'light');
  const savedFont = readStorage(STORAGE_KEYS.fontScale, 'standard');
  const savedView = readStorage(STORAGE_KEYS.viewMode, 'grid');
  const savedMou = readStorage(STORAGE_KEYS.mouChecks, {});

  state.isDark = savedTheme === 'dark';
  state.isLargeFont = savedFont === 'large';
  state.serviceViewMode = savedView === 'table' ? 'table' : 'grid';
  state.mouChecked = savedMou && typeof savedMou === 'object' ? savedMou : {};

  applyTheme(state.isDark);
  applyFontScale(state.isLargeFont);
  renderPhaseSelector();
  renderFourSteps();
  initDashboardCharts({
    phases: PHASES_DATA,
    services: SERVICES_DATA,
    activePhaseId: state.activePhaseId,
    isDark: state.isDark,
  });
  renderServices();
  renderWorkflow();
  renderScenario();
  renderGovernance();
  renderFinanceAndGovernance();
  renderGlossary();
  bindEvents();

  const initialHash = window.location.hash.replace('#', '');
  if (VALID_TABS.includes(initialHash)) {
    switchTab(initialHash, false);
  } else {
    switchTab('tab1', false);
  }
}

window.addEventListener('DOMContentLoaded', bootstrap);
