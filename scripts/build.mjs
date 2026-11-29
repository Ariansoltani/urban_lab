import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const MODULE_ORDER = [
  'src/data/phases.js',
  'src/data/services.js',
  'src/data/workflow.js',
  'src/data/governance.js',
  'src/data/financeAndRisks.js',
  'src/data/glossary.js',
  'src/utils/format.js',
  'src/charts/dashboardCharts.js',
  'src/app.js',
];

/**
 * Strip ES module import/export declarations cleanly while preserving code structure.
 * @param {string} source
 * @returns {string}
 */
function stripModuleSyntax(source) {
  // Remove single-line and multi-line import statements.
  let cleaned = source.replace(/^\s*import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '');
  // Remove leading `export ` keywords on declarations.
  cleaned = cleaned.replace(/^(\s*)export\s+(?=(const|let|var|function|async\s+function|class)\b)/gm, '$1');
  return cleaned.trim();
}

function build() {
  const templatePath = path.join(ROOT, 'src', 'template.html');
  const cssPath = path.join(ROOT, 'src', 'styles', 'dashboard.css');

  const template = fs.readFileSync(templatePath, 'utf8');
  const css = fs.readFileSync(cssPath, 'utf8');

  const parts = MODULE_ORDER.map((relPath) => {
    const absPath = path.join(ROOT, relPath);
    const raw = fs.readFileSync(absPath, 'utf8');
    return `// --- ${relPath} ---\n${stripModuleSyntax(raw)}`;
  });

  const bundledJs = `(function () {\n'use strict';\n\n${parts.join('\n\n')}\n})();`;

  // Compile-check bundled JS before writing artifacts.
  new vm.Script(bundledJs, { filename: 'urban-lab-bundle.js' });

  const html = template
    .replace('/* INLINE_CSS_PLACEHOLDER */', css)
    .replace('/* INLINE_JS_PLACEHOLDER */', bundledJs);

  fs.writeFileSync(path.join(ROOT, 'index.html'), html, 'utf8');
  fs.writeFileSync(path.join(ROOT, 'code_artifact.html'), html, 'utf8');

  console.log(`Built index.html and code_artifact.html (${Buffer.byteLength(html, 'utf8')} bytes)`);
}

build();
