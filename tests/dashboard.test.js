import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

import { PHASES_DATA, FOUR_CHAPTER_STEPS } from '../src/data/phases.js';
import { SERVICES_DATA } from '../src/data/services.js';
import { WORKFLOW_STEPS, FEEDBACK_LOOPS, SCENARIO_STAGES } from '../src/data/workflow.js';
import { QUADRUPLE_HELIX, ORG_UNITS, MOU_CLAUSES } from '../src/data/governance.js';
import { RISKS_DATA } from '../src/data/financeAndRisks.js';
import { GLOSSARY_ITEMS } from '../src/data/glossary.js';
import {
  escapeHtml,
  toPersianDigits,
  filterServices,
  sortServices,
  computeServiceStats,
  computeNonGrantMetrics,
  servicesToCsv,
} from '../src/utils/format.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('domain datasets preserve complete research integrity', () => {
  assert.equal(PHASES_DATA.length, 4);
  assert.equal(FOUR_CHAPTER_STEPS.length, 4);
  assert.equal(SERVICES_DATA.length, 19);
  assert.equal(WORKFLOW_STEPS.length, 8);
  assert.equal(WORKFLOW_STEPS.filter((s) => s.hasGateAfter).length, 4);
  assert.equal(FEEDBACK_LOOPS.length, 6);
  assert.equal(SCENARIO_STAGES.length, 5);
  assert.equal(QUADRUPLE_HELIX.length, 4);
  assert.equal(Object.keys(ORG_UNITS).length, 10);
  assert.equal(MOU_CLAUSES.length, 8);
  assert.equal(RISKS_DATA.length, 8);
  assert.ok(GLOSSARY_ITEMS.length >= 8);
});

test('all cross-tab service references resolve to valid entries in SERVICES_DATA', () => {
  const validCodes = new Set(SERVICES_DATA.map((s) => s.code));
  assert.equal(validCodes.size, SERVICES_DATA.length, 'Service codes must be unique');

  for (const phase of PHASES_DATA) {
    for (const svc of phase.addedServices) {
      assert.ok(validCodes.has(svc.code), `Phase ${phase.id} references unknown service code ${svc.code}`);
    }
  }
  for (const stage of SCENARIO_STAGES) {
    for (const code of stage.relatedCodes) {
      assert.ok(validCodes.has(code), `Scenario stage ${stage.step} references unknown service code ${code}`);
    }
  }
  for (const [unitId, unit] of Object.entries(ORG_UNITS)) {
    for (const code of unit.serviceCodes) {
      assert.ok(validCodes.has(code), `Org unit ${unitId} references unknown service code ${code}`);
    }
  }
});

test('escapeHtml and toPersianDigits handle unsafe inputs and numbers', () => {
  assert.equal(escapeHtml('<script>"test"&\'x\'</script>'), '&lt;script&gt;&quot;test&quot;&amp;&#39;x&#39;&lt;/script&gt;');
  assert.equal(toPersianDigits('19 از 6'), '۱۹ از ۶');
});

test('filterServices, sortServices, and computeServiceStats produce accurate results', () => {
  const stats = computeServiceStats(SERVICES_DATA);
  assert.equal(stats.total, 19);
  assert.equal(stats.byBranch['برنامه‌ریزی'], 8);
  assert.equal(stats.byBranch['طراحی'], 5);
  assert.equal(stats.byBranch['مشترک'], 6);

  const p1Services = filterServices(SERVICES_DATA, { phase: 'فاز ۱' });
  assert.ok(p1Services.some((s) => s.code === 'م۱'));
  assert.ok(p1Services.some((s) => s.code === 'GVI'));

  const sortedByReadiness = sortServices(SERVICES_DATA, 'readiness-desc');
  assert.equal(sortedByReadiness[0].readiness, 6);

  const searchRes = filterServices(SERVICES_DATA, { search: 'openfoam' });
  assert.equal(searchRes.length, 1);
  assert.equal(searchRes[0].code, 'م۲');
});

test('computeNonGrantMetrics validates 30% financial transition gate', () => {
  assert.deepEqual(computeNonGrantMetrics(20, 10, 70), {
    total: 100,
    nonGrantPct: 30,
    grantPct: 70,
    meetsGate: true,
  });
  assert.equal(computeNonGrantMetrics(15, 10, 75).meetsGate, false);
  assert.equal(computeNonGrantMetrics(0, 0, 0).meetsGate, false);
});

test('servicesToCsv emits UTF-8 BOM and valid row count', () => {
  const csv = servicesToCsv(SERVICES_DATA.slice(0, 2));
  assert.ok(csv.startsWith('\uFEFF'));
  const lines = csv.trim().split('\r\n');
  assert.equal(lines.length, 3);
});

test('built index.html and code_artifact.html are synced, clean, and free of inline onclick', () => {
  const indexPath = path.join(ROOT, 'index.html');
  const artifactPath = path.join(ROOT, 'code_artifact.html');
  assert.ok(fs.existsSync(indexPath), 'index.html must exist');
  assert.ok(fs.existsSync(artifactPath), 'code_artifact.html must exist');

  const html = fs.readFileSync(indexPath, 'utf8');
  assert.equal(html, fs.readFileSync(artifactPath, 'utf8'));
  assert.ok(!html.includes('INLINE_CSS_PLACEHOLDER'));
  assert.ok(!html.includes('INLINE_JS_PLACEHOLDER'));
  assert.ok(!/\bonclick\s*=/i.test(html), 'Must not contain inline onclick handlers');

  const templateHtml = fs.readFileSync(path.join(ROOT, 'src', 'template.html'), 'utf8');
  const appJs = fs.readFileSync(path.join(ROOT, 'src', 'app.js'), 'utf8');
  const chartsJs = fs.readFileSync(path.join(ROOT, 'src', 'charts', 'dashboardCharts.js'), 'utf8');
  const templateIds = new Set([...templateHtml.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
  for (const m of `${appJs}\n${chartsJs}`.matchAll(/getElementById\(['"]([^'"]+)['"]\)/g)) {
    assert.ok(templateIds.has(m[1]), `Template is missing element #${m[1]}`);
  }
});

test('bundled script executes DOMContentLoaded and interactive state transitions cleanly', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  const bundleCode = scripts[scripts.length - 1][1];

  const elementsById = new Map();
  const makeClassList = () => {
    const set = new Set();
    return {
      add: (...cls) => cls.forEach((c) => set.add(c)),
      remove: (...cls) => cls.forEach((c) => set.delete(c)),
      toggle: (c, force) => {
        if (force === undefined) {
          if (set.has(c)) set.delete(c);
          else set.add(c);
        } else if (force) set.add(c);
        else set.delete(c);
      },
      contains: (c) => set.has(c),
    };
  };
  const makeEl = (id = '') => ({
    id,
    innerHTML: '',
    textContent: '',
    value: 'all',
    dataset: {},
    style: {},
    className: '',
    classList: makeClassList(),
    listeners: {},
    setAttribute() {},
    focus() {},
    addEventListener(ev, fn) {
      this.listeners[ev] = this.listeners[ev] || [];
      this.listeners[ev].push(fn);
    },
    getContext() {
      return {};
    },
  });

  for (const m of html.matchAll(/\bid="([^"]+)"/g)) {
    elementsById.set(m[1], makeEl(m[1]));
  }
  elementsById.get('filterSort').value = 'default';
  elementsById.get('filterSearch').value = '';

  const docListeners = {};
  const winListeners = {};
  const storage = new Map();
  const sandbox = {
    window: {
      location: { hash: '' },
      scrollTo() {},
      addEventListener(ev, fn) {
        winListeners[ev] = winListeners[ev] || [];
        winListeners[ev].push(fn);
      },
    },
    document: {
      documentElement: { classList: makeClassList() },
      fullscreenElement: null,
      activeElement: null,
      getElementById: (id) => elementsById.get(id) || null,
      querySelectorAll: () => [],
      addEventListener(ev, fn) {
        docListeners[ev] = docListeners[ev] || [];
        docListeners[ev].push(fn);
      },
      createElement: () => makeEl(),
    },
    history: { replaceState() {} },
    localStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
    },
    setTimeout,
    clearTimeout,
    console,
  };
  sandbox.globalThis = sandbox;

  vm.runInNewContext(bundleCode, sandbox, { filename: 'urban-lab-bundle.js' });
  assert.ok(winListeners.DOMContentLoaded?.length, 'DOMContentLoaded handler must register');
  for (const fn of winListeners.DOMContentLoaded) fn();

  assert.equal(elementsById.get('kpiServicesNum').textContent, '۵');
  assert.ok(elementsById.get('servicesGrid').innerHTML.includes('م۱'));
  assert.ok(elementsById.get('mouClausesGrid').innerHTML.includes('۱. محدوده‌ی پایلوت'));
  assert.ok(elementsById.get('riskMatrixGrid').innerHTML.includes('جدا افتادن از شهرداری'));
  assert.ok(elementsById.get('glossaryList').innerHTML.includes('FTE'));
});
