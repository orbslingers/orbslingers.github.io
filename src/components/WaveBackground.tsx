import { useEffect, useRef } from 'react';
import { useSettings } from '../settings';

/**
 * Animated wave background — 3 parallax sine layers + drifting orbs.
 * Lightweight canvas, respects prefers-reduced-motion and admin settings.
 */
export function WaveBackground() {
  const s = useSettings();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !s.waveEnabled) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // Weak devices: skip animation entirely on low-memory/touch-only devices.
    const weakDevice = (navigator.hardwareConcurrency ?? 8) <= 2
      || (navigator as { deviceMemory?: number }).deviceMemory !== undefined
        && ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 2;
    const animate = !reduced && !weakDevice;
    const speed = Math.max(0.1, Math.min(3, s.waveSpeed ?? 1));
    const colors = (s.waveColors?.length ? s.waveColors : ['#35d07f', '#4aa8ff', '#f5c542']).slice(0, 3);

    let raf = 0;
    let t = 0;
    let w = 0;
    let h = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2); // cap DPR for perf
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    // Drifting orbs (deterministic pseudo-random positions).
    const orbs = Array.from({ length: 14 }, (_, i) => ({
      x: ((i * 97.3) % 100) / 100,
      y: ((i * 57.7) % 100) / 100,
      r: 1.5 + ((i * 13) % 10) / 4,
      vx: 0.008 + ((i * 7) % 10) / 900,
      vy: -0.004 - ((i * 11) % 10) / 1200,
      c: colors[i % colors.length],
    }));

    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      const baseY = h * 0.72;

      // Wave layers (back → front)
      for (let layer = 0; layer < 3; layer++) {
        const amp = 26 + layer * 22;
        const freq = 0.0016 + layer * 0.0009;
        const alpha = 0.05 + layer * 0.035;
        const color = colors[layer % colors.length];
        const phase = t * (0.35 + layer * 0.18) * speed;

        ctx.beginPath();
        ctx.moveTo(0, h);
        for (let x = 0; x <= w; x += 8) {
          const y = baseY - layer * 46
            + Math.sin(x * freq + phase) * amp
            + Math.sin(x * freq * 2.7 + phase * 1.6) * amp * 0.35;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        const grad = ctx.createLinearGradient(0, baseY - 140, 0, h);
        grad.addColorStop(0, color + '00');
        grad.addColorStop(0.55, color + Math.round(alpha * 255).toString(16).padStart(2, '0'));
        grad.addColorStop(1, color + Math.round(alpha * 1.8 * 255).toString(16).padStart(2, '0'));
        ctx.fillStyle = grad;
        ctx.fill();
      }

      // Floating orbs
      for (const o of orbs) {
        o.x += o.vx * speed * 0.016;
        o.y += o.vy * speed * 0.016;
        if (o.x > 1.05) o.x = -0.05;
        if (o.y < -0.05) o.y = 1.05;
        ctx.beginPath();
        ctx.arc(o.x * w, o.y * h, o.r, 0, Math.PI * 2);
        ctx.fillStyle = o.c + '2e';
        ctx.fill();
      }

      if (animate && !document.hidden) {
        t += 0.016;
        raf = requestAnimationFrame(draw);
      } else {
        raf = 0;
      }
    };

    // Pause when tab hidden / resume on visible (visibilitychange).
    const onVis = () => {
      if (document.hidden) { cancelAnimationFrame(raf); raf = 0; }
      else if (!raf) { raf = requestAnimationFrame(draw); }
    };
    document.addEventListener('visibilitychange', onVis);

    draw();
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [s.waveEnabled, s.waveSpeed, s.waveColors]);

  if (!s.waveEnabled) return null;
  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{ position: 'fixed', inset: 0, zIndex: -1, pointerEvents: 'none', opacity: .55 }}
    />
  );
}
