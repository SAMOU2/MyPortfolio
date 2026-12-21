import React, { useEffect, useRef, useState } from 'react';
import { useLang } from '../os/i18n.js';

export function Sparkline({ seed = 1, color = '#3ddc84', height = 62 }) {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const draw = () => {
      const dpr = window.devicePixelRatio || 1;
      const w = canvas.clientWidth || 240;
      const h = height;
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.round(h * dpr);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const count = 30;
      const vals = [];
      let s = seed * 9301 + 49297;
      const rnd = () => {
        s = (s * 9301 + 49297) % 233280;
        return s / 233280;
      };
      for (let i = 0; i < count; i += 1) {
        vals.push(0.22 + 0.58 * Math.abs(Math.sin(i / 3.1 + seed * 1.7)) * (0.65 + 0.7 * rnd()));
      }
      const max = Math.max(...vals);
      const min = Math.min(...vals);
      const x = (i) => (i / (count - 1)) * (w - 2) + 1;
      const y = (v) => h - 5 - ((v - min) / (max - min || 1)) * (h - 12);

      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, color + '55');
      grad.addColorStop(1, color + '00');
      ctx.beginPath();
      ctx.moveTo(x(0), h);
      vals.forEach((v, i) => ctx.lineTo(x(i), y(v)));
      ctx.lineTo(x(count - 1), h);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.beginPath();
      vals.forEach((v, i) => (i ? ctx.lineTo(x(i), y(v)) : ctx.moveTo(x(i), y(v))));
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.6;
      ctx.lineJoin = 'round';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(x(count - 1), y(vals[count - 1]), 2.4, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    };
    draw();
    let observer;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(draw);
      observer.observe(canvas);
    }
    return () => observer && observer.disconnect();
  }, [seed, color, height]);

  return <canvas ref={ref} className="spark" style={{ height }} aria-hidden="true" />;
}

export function Donut({ data, size = 220, thickness = 26 }) {
  const { t } = useLang();
  const ref = useRef(null);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let raf;
    const start = performance.now();
    const tick = (t) => {
      const p = Math.min(1, (t - start) / 950);
      setProgress(p);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    const total = data.reduce((s, d) => s + d.value, 0) || 1;
    const cx = size / 2;
    const cy = size / 2;
    const r = size / 2 - thickness / 2 - 4;
    let angle = -Math.PI / 2;

    ctx.lineWidth = thickness;
    ctx.lineCap = 'butt';

    data.forEach((d) => {
      const slice = (d.value / total) * Math.PI * 2 * progress;
      ctx.beginPath();
      ctx.arc(cx, cy, r, angle, angle + slice - 0.015);
      ctx.strokeStyle = d.color;
      ctx.stroke();
      angle += (d.value / total) * Math.PI * 2 * progress;
    });

    ctx.fillStyle = '#e8f3f6';
    ctx.textAlign = 'center';
    ctx.font = "600 26px Ubuntu, system-ui, sans-serif";
    ctx.fillText('100 %', cx, cy + 4);
    ctx.font = "400 12px Ubuntu, system-ui, sans-serif";
    ctx.fillStyle = '#8fa6b0';
    ctx.fillText('répartition', cx, cy + 24);
  }, [data, size, thickness, progress]);

  return <canvas ref={ref} style={{ width: size, height: size }} className="donut" aria-label={t('Répartition des technologies')} />;
}
