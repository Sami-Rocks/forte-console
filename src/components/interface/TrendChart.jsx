import { useEffect, useRef } from 'react';
import { Chart, LineController, LineElement, PointElement, LinearScale, CategoryScale, Filler, Tooltip } from 'chart.js';
import { useOutletContext } from 'react-router-dom';
import { dateLabel } from '@/data/format';

Chart.register(LineController, LineElement, PointElement, LinearScale, CategoryScale, Filler, Tooltip);

export function TrendChart({ trend, metric, label, color, format }) {
  const ref = useRef(null);
  const { theme } = useOutletContext();

  useEffect(() => {
    const canvas = ref.current;
    const styles = getComputedStyle(canvas);
    const readColor = (name) => styles.getPropertyValue(name).trim();
    const metricColor = readColor(color);
    const font = { family: styles.fontFamily, size: 11 };
    const chart = new Chart(canvas, {
      type: 'line',
      data: {
        labels: trend.map(({ date }) => dateLabel(date)),
        datasets: [{
          label, data: trend.map((entry) => entry[metric]), borderColor: metricColor, borderWidth: 2,
          backgroundColor: ({ chart: instance }) => {
            const { chartArea, ctx } = instance;
            if (!chartArea) return 'transparent';
            const gradient = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
            gradient.addColorStop(0, `${metricColor}39`);
            gradient.addColorStop(1, `${metricColor}02`);
            return gradient;
          },
          fill: true, tension: 0.34, pointRadius: 0, pointHitRadius: 14, pointHoverRadius: 4,
        }],
      },
      options: {
        responsive: true, maintainAspectRatio: false, animation: false,
        interaction: { intersect: false, mode: 'index' },
        scales: {
          x: { grid: { display: false }, border: { display: false }, ticks: { color: readColor('--muted'), font, maxTicksLimit: 7, maxRotation: 0, padding: 8 } },
          y: { beginAtZero: true, grid: { color: readColor('--line') }, border: { display: false }, ticks: { color: readColor('--muted'), font, maxTicksLimit: 5, callback: format, padding: 8 } },
        },
        plugins: { tooltip: { displayColors: false, titleFont: font, bodyFont: font, backgroundColor: readColor('--panel-raised'), titleColor: readColor('--ink'), bodyColor: readColor('--ink'), borderColor: readColor('--line'), borderWidth: 1, callbacks: { label: ({ parsed }) => `${label} · ${format(parsed.y)}` } } },
      },
    });
    return () => chart.destroy();
  }, [trend, metric, label, color, format, theme]);

  return <div className="chart-area"><canvas ref={ref} role="img" aria-label={`${label} by day for the selected period`} /></div>;
}
