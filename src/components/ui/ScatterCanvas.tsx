import { useEffect, useRef } from "react";
import { useI18n } from "../../i18n";

interface ScatterCanvasProps {
  xs: Float32Array;
  ys: Float32Array;
  /** Class index per point, used to pick the dot colour. */
  cls: Uint8Array;
  colors: string[];
  xLabel: string;
  yLabel: string;
  xUnit?: string;
  yUnit?: string;
  height?: number;
}

function niceStep(span: number, target: number): number {
  const rough = span / target;
  const power = Math.pow(10, Math.floor(Math.log10(rough)));
  const scaled = rough / power;
  const factor = scaled >= 5 ? 5 : scaled >= 2 ? 2 : 1;
  return factor * power;
}

/**
 * Canvas scatter plot. Draws every point it is given, so a full 60,000 row
 * sheet stays responsive where a DOM chart would stall.
 */
export default function ScatterCanvas({ xs, ys, cls, colors, xLabel, yLabel, xUnit = "", yUnit = "", height = 280 }: ScatterCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { theme } = useI18n();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const parent = canvas.parentElement;
    if (!parent) return;

    const draw = () => {
      const width = parent.clientWidth || 480;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      canvas.style.width = "100%";
      canvas.style.height = `${height}px`;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const styles = getComputedStyle(document.documentElement);
      const gridColor = styles.getPropertyValue("--chart-grid").trim() || "rgba(255,255,255,0.07)";
      const textColor = styles.getPropertyValue("--color-muted").trim() || "#a8b8ce";

      const padLeft = 46;
      const padRight = 12;
      const padTop = 10;
      const padBottom = 34;
      const plotW = width - padLeft - padRight;
      const plotH = height - padTop - padBottom;

      let xMin = Infinity;
      let xMax = -Infinity;
      let yMin = Infinity;
      let yMax = -Infinity;
      for (let i = 0; i < xs.length; i += 1) {
        if (xs[i] < xMin) xMin = xs[i];
        if (xs[i] > xMax) xMax = xs[i];
        if (ys[i] < yMin) yMin = ys[i];
        if (ys[i] > yMax) yMax = ys[i];
      }
      if (!Number.isFinite(xMin)) return;
      if (xMax === xMin) xMax = xMin + 1;
      if (yMax === yMin) yMax = yMin + 1;
      const xPad = (xMax - xMin) * 0.02;
      const yPad = (yMax - yMin) * 0.04;
      xMin -= xPad;
      xMax += xPad;
      yMin -= yPad;
      yMax += yPad;

      const px = (value: number) => padLeft + ((value - xMin) / (xMax - xMin)) * plotW;
      const py = (value: number) => padTop + plotH - ((value - yMin) / (yMax - yMin)) * plotH;

      ctx.strokeStyle = gridColor;
      ctx.lineWidth = 1;
      ctx.font = "11px ui-sans-serif, system-ui, sans-serif";
      ctx.fillStyle = textColor;

      const xStep = niceStep(xMax - xMin, 6);
      for (let value = Math.ceil(xMin / xStep) * xStep; value <= xMax; value += xStep) {
        const x = px(value);
        ctx.beginPath();
        ctx.moveTo(x, padTop);
        ctx.lineTo(x, padTop + plotH);
        ctx.stroke();
        ctx.textAlign = "center";
        ctx.fillText(String(Math.round(value)), x, height - padBottom + 14);
      }
      const yStep = niceStep(yMax - yMin, 5);
      for (let value = Math.ceil(yMin / yStep) * yStep; value <= yMax; value += yStep) {
        const y = py(value);
        ctx.beginPath();
        ctx.moveTo(padLeft, y);
        ctx.lineTo(padLeft + plotW, y);
        ctx.stroke();
        ctx.textAlign = "right";
        ctx.fillText(String(Math.round(value)), padLeft - 8, y + 4);
      }

      ctx.save();
      ctx.beginPath();
      ctx.rect(padLeft, padTop, plotW, plotH);
      ctx.clip();
      for (let i = 0; i < xs.length; i += 1) {
        ctx.fillStyle = colors[cls[i]] ?? colors[0];
        ctx.globalAlpha = 0.55;
        ctx.fillRect(px(xs[i]) - 0.9, py(ys[i]) - 0.9, 1.8, 1.8);
      }
      ctx.restore();
      ctx.globalAlpha = 1;

      ctx.strokeStyle = gridColor;
      ctx.strokeRect(padLeft, padTop, plotW, plotH);

      ctx.fillStyle = textColor;
      ctx.textAlign = "center";
      ctx.fillText(`${xLabel}${xUnit ? ` (${xUnit})` : ""}`, padLeft + plotW / 2, height - 4);
      ctx.save();
      ctx.translate(12, padTop + plotH / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.fillText(`${yLabel}${yUnit ? ` (${yUnit})` : ""}`, 0, 0);
      ctx.restore();
    };

    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(parent);
    return () => observer.disconnect();
  }, [xs, ys, cls, colors, xLabel, yLabel, xUnit, yUnit, height, theme]);

  return <canvas ref={canvasRef} role="img" aria-label={`${yLabel} against ${xLabel}`} className="block w-full" />;
}
