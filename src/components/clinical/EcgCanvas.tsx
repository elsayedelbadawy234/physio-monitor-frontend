import { useI18n } from "../../i18n";
import { useEffect, useRef } from "react";

interface EcgCanvasProps {
  running: boolean;
  bpm: number;
  className?: string;
  color?: string;
}

/** Synthetic PQRST waveform. phase is 0..1 within one beat. */
function ecg(phase: number): number {
  const g = (c: number, w: number, a: number) => a * Math.exp(-((phase - c) ** 2) / (2 * w * w));
  return g(0.16, 0.025, 0.12) + g(0.3, 0.008, -0.14) + g(0.325, 0.009, 1) + g(0.35, 0.01, -0.25) + g(0.55, 0.04, 0.22);
}

/**
 * Scrolling ECG-style trace drawn from a generated waveform.
 * Drawn from the heart rate of the current reading.
 */
export default function EcgCanvas({ running, bpm, className, color = "#00D9FF" }: EcgCanvasProps) {
  const { t } = useI18n();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const timeRef = useRef(0);
  const bpmRef = useRef(bpm);

  useEffect(() => {
    bpmRef.current = bpm;
  }, [bpm]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const SPEED = 140; // pixels per second
    let raf = 0;
    let last = performance.now();

    const draw = () => {
      const ratio = window.devicePixelRatio || 1;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
        canvas.width = Math.round(w * ratio);
        canvas.height = Math.round(h * ratio);
      }
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, w, h);

      ctx.strokeStyle = "rgba(0,217,255,0.08)";
      ctx.lineWidth = 1;
      for (let x = 0; x < w; x += 24) {
        ctx.beginPath();
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, h);
        ctx.stroke();
      }
      for (let y = 0; y < h; y += 24) {
        ctx.beginPath();
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(w, y + 0.5);
        ctx.stroke();
      }

      const beatSeconds = 60 / Math.max(30, bpmRef.current || 60);
      ctx.beginPath();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.lineJoin = "round";
      ctx.shadowColor = color;
      ctx.shadowBlur = 6;
      const base = h * 0.68;
      const amp = h * 0.52;
      for (let x = 0; x <= w; x += 2) {
        const t = timeRef.current - (w - x) / SPEED;
        const phase = (((t / beatSeconds) % 1) + 1) % 1;
        const y = base - ecg(phase) * amp;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;
    };

    const frame = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (running) timeRef.current += dt;
      draw();
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [running, color]);

  return <canvas ref={canvasRef} role="img" aria-label={t("ECG Lead II trace")} className={className ?? "h-full w-full"} />;
}
