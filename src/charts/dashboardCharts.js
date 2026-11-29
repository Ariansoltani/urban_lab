import { computeServiceStats, toPersianDigits } from '../utils/format.js';

let scalingChartInstance = null;
let methodChartInstance = null;
let readinessChartInstance = null;

function getThemeColors(isDark) {
  return {
    text: isDark ? '#cbd5e1' : '#334155',
    grid: isDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(148, 163, 184, 0.2)',
    borderCard: isDark ? '#111827' : '#ffffff',
    lineStroke: isDark ? '#2dd4bf' : '#102a43',
  };
}

/**
 * Initialize or re-initialize dashboard charts cleanly with cohesive executive palette.
 * @param {{ phases: any[], services: any[], activePhaseId: string, isDark: boolean }} params
 */
export function initDashboardCharts({ phases, services, activePhaseId, isDark }) {
  if (typeof globalThis.Chart === 'undefined') return;
  const Chart = globalThis.Chart;
  const theme = getThemeColors(isDark);

  Chart.defaults.font.family = "'Vazirmatn', 'Segoe UI', Tahoma, system-ui, sans-serif";
  Chart.defaults.font.size = 12.5;
  Chart.defaults.color = theme.text;

  const scalingCanvas = document.getElementById('scalingChart');
  const methodCanvas = document.getElementById('methodChart');
  const readinessCanvas = document.getElementById('readinessChart');

  if (scalingCanvas && !scalingChartInstance) {
    const activeIdx = Math.max(0, phases.findIndex((p) => p.id === activePhaseId));
    scalingChartInstance = new Chart(scalingCanvas.getContext('2d'), {
      type: 'bar',
      data: {
        labels: phases.map((p) => p.shortTitle.split(':')[0].trim()),
        datasets: [
          {
            label: 'تعداد خدمات فعال',
            data: phases.map((p) => p.serviceCount),
            backgroundColor: phases.map((_, i) =>
              i === activeIdx ? 'rgba(15, 118, 110, 0.9)' : 'rgba(15, 118, 110, 0.28)',
            ),
            borderColor: '#0F766E',
            borderWidth: 1.5,
            borderRadius: 10,
            order: 2,
            yAxisID: 'y',
          },
          {
            label: 'نیروی انسانی (معادل تمام‌وقت FTE)',
            data: phases.map((p) => p.fteCount),
            type: 'line',
            borderColor: theme.lineStroke,
            backgroundColor: theme.lineStroke,
            borderWidth: 3,
            pointRadius: 5,
            pointHoverRadius: 7,
            tension: 0.3,
            order: 1,
            yAxisID: 'y',
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            position: 'bottom',
            rtl: true,
            labels: { usePointStyle: true, padding: 18, font: { size: 12.5, weight: '600' } },
          },
          tooltip: {
            rtl: true,
            textDirection: 'rtl',
            backgroundColor: '#102A43',
            padding: 12,
            cornerRadius: 10,
            titleFont: { size: 13, weight: '700' },
            bodyFont: { size: 12.5 },
          },
        },
        scales: {
          y: {
            beginAtZero: true,
            max: 26,
            grid: { color: theme.grid },
            ticks: {
              stepSize: 5,
              font: { size: 12 },
              callback: (v) => toPersianDigits(v),
            },
          },
          x: {
            grid: { display: false },
            ticks: { font: { size: 12 } },
          },
        },
      },
    });
  }

  const stats = computeServiceStats(services);

  if (methodCanvas && !methodChartInstance) {
    const methodOrder = ['یادگیری ماشین', 'تحلیل کلاسیک', 'ترکیبی', 'پلتفرمی'];
    methodChartInstance = new Chart(methodCanvas.getContext('2d'), {
      type: 'doughnut',
      data: {
        labels: methodOrder.map((m) => `${m} (${toPersianDigits(stats.byMethod[m] || 0)} خدمت)`),
        datasets: [
          {
            data: methodOrder.map((m) => stats.byMethod[m] || 0),
            backgroundColor: ['#4338CA', '#0F766E', '#059669', '#D97706'],
            borderColor: theme.borderCard,
            borderWidth: 3,
            hoverOffset: 6,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '64%',
        plugins: {
          legend: {
            position: 'bottom',
            rtl: true,
            labels: { usePointStyle: true, boxWidth: 10, padding: 14, font: { size: 12, weight: '600' } },
          },
          tooltip: {
            rtl: true,
            textDirection: 'rtl',
            backgroundColor: '#102A43',
            padding: 12,
            cornerRadius: 10,
            bodyFont: { size: 12.5 },
          },
        },
      },
    });
  }

  if (readinessCanvas && !readinessChartInstance) {
    const branches = ['برنامه‌ریزی', 'طراحی', 'مشترک'];
    readinessChartInstance = new Chart(readinessCanvas.getContext('2d'), {
      type: 'bar',
      data: {
        labels: ['برنامه‌ریزی (۸)', 'طراحی (۵)', 'مشترک (۶)'],
        datasets: [
          {
            label: 'میانگین شاخص آمادگی (از ۶)',
            data: branches.map((b) => stats.avgReadinessByBranch[b] || 0),
            backgroundColor: ['rgba(15, 118, 110, 0.88)', 'rgba(67, 56, 202, 0.85)', 'rgba(2, 132, 199, 0.85)'],
            borderRadius: 8,
            barThickness: 24,
          },
        ],
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            rtl: true,
            textDirection: 'rtl',
            backgroundColor: '#102A43',
            padding: 12,
            cornerRadius: 10,
          },
        },
        scales: {
          x: {
            beginAtZero: true,
            max: 6,
            grid: { color: theme.grid },
            ticks: {
              stepSize: 1,
              font: { size: 12 },
              callback: (v) => toPersianDigits(v),
            },
          },
          y: {
            grid: { display: false },
            ticks: { font: { size: 12.5, weight: '600' } },
          },
        },
      },
    });
  }
}

/**
 * Highlight the selected phase bar on the scaling chart.
 * @param {any[]} phases
 * @param {string} activePhaseId
 */
export function highlightPhaseInChart(phases, activePhaseId) {
  if (!scalingChartInstance) return;
  const activeIdx = Math.max(0, phases.findIndex((p) => p.id === activePhaseId));
  scalingChartInstance.data.datasets[0].backgroundColor = phases.map((_, i) =>
    i === activeIdx ? 'rgba(15, 118, 110, 0.9)' : 'rgba(15, 118, 110, 0.28)',
  );
  scalingChartInstance.update('none');
}

/**
 * Resize charts when returning to tab1.
 */
export function resizeCharts() {
  if (scalingChartInstance) scalingChartInstance.resize();
  if (methodChartInstance) methodChartInstance.resize();
  if (readinessChartInstance) readinessChartInstance.resize();
}

/**
 * Synchronize Chart.js colors after toggling dark/light theme.
 * @param {boolean} isDark
 */
export function updateChartTheme(isDark) {
  if (typeof globalThis.Chart === 'undefined') return;
  const theme = getThemeColors(isDark);
  globalThis.Chart.defaults.color = theme.text;

  if (scalingChartInstance) {
    scalingChartInstance.data.datasets[1].borderColor = theme.lineStroke;
    scalingChartInstance.data.datasets[1].backgroundColor = theme.lineStroke;
    scalingChartInstance.options.scales.y.grid.color = theme.grid;
    scalingChartInstance.update('none');
  }
  if (methodChartInstance) {
    methodChartInstance.data.datasets[0].borderColor = theme.borderCard;
    methodChartInstance.update('none');
  }
  if (readinessChartInstance) {
    readinessChartInstance.options.scales.x.grid.color = theme.grid;
    readinessChartInstance.update('none');
  }
}
