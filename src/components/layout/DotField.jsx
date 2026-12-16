import { useEffect, useRef } from 'react';

const spacing = 23;
const duration = 1500;
const waveWidth = 76;

export function DotField({ theme }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas.getContext('2d');
    if (!context) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const dotColor = theme === 'light' ? '#74645c' : '#ede2ce';
    const accent = theme === 'light' ? '#c24429' : '#ff785b';
    let bounds;
    let frame = 0;
    let ripples = [];

    function paint(now) {
      ripples = ripples.filter(({ start }) => now - start < duration);
      const distance = Math.hypot(bounds.width, bounds.height) * 0.85;
      const waves = ripples.map(({ x, y, start }) => {
        const progress = Math.max(0, (now - start) / duration);
        return { x, y, radius: progress * distance, opacity: (1 - progress) ** 1.1 };
      });

      context.clearRect(0, 0, bounds.width, bounds.height);
      for (let y = spacing / 2; y < bounds.height; y += spacing) {
        for (let x = spacing / 2; x < bounds.width; x += spacing) {
          let strength = 0;
          let dx = 0;
          let dy = 0;
          for (const wave of waves) {
            const fromX = x - wave.x;
            const fromY = y - wave.y;
            const radius = Math.hypot(fromX, fromY);
            const offset = (radius - wave.radius) / waveWidth;
            if (Math.abs(offset) >= 1) continue;

            const pulse = (1 + Math.cos(Math.PI * offset)) / 2 * wave.opacity;
            const displacement = Math.sin(Math.PI * offset) * 8 * pulse / Math.max(radius, 1);
            strength += pulse;
            dx += fromX * displacement;
            dy += fromY * displacement;
          }

          const highlight = Math.min(strength, 1);
          context.fillStyle = highlight > 0.2 ? accent : dotColor;
          context.globalAlpha = 0.22 + highlight * 0.64;
          context.beginPath();
          context.arc(x + dx, y + dy, 0.85 + highlight * 0.89, 0, 2 * Math.PI);
          context.fill();
        }
      }

      frame = waves.length ? window.requestAnimationFrame(paint) : 0;
    }

    function resize() {
      bounds = canvas.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(bounds.width * ratio);
      canvas.height = Math.round(bounds.height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      window.cancelAnimationFrame(frame);
      paint(performance.now());
    }

    function click(event) {
      if (reducedMotion.matches || event.detail === 0 || event.target.closest('.theme-toggle')) return;
      const x = event.clientX - bounds.left;
      const y = event.clientY - bounds.top;
      if (x < 0 || y < 0 || x > bounds.width || y > bounds.height) return;
      ripples = [...ripples.slice(-3), { x, y, start: performance.now() }];
      if (!frame) frame = window.requestAnimationFrame(paint);
    }

    function syncMotion() {
      if (!reducedMotion.matches) return;
      ripples = [];
      window.cancelAnimationFrame(frame);
      paint(performance.now());
    }

    const observer = new ResizeObserver(resize);
    resize();
    observer.observe(canvas);
    window.addEventListener('click', click, { passive: true });
    reducedMotion.addEventListener('change', syncMotion);

    return () => {
      observer.disconnect();
      window.removeEventListener('click', click);
      reducedMotion.removeEventListener('change', syncMotion);
      window.cancelAnimationFrame(frame);
    };
  }, [theme]);

  return <canvas ref={canvasRef} className="dot-field" aria-hidden="true" />;
}
