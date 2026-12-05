import type { FaceLandmarkerResult, NormalizedLandmark, PoseLandmarkerResult } from "@mediapipe/tasks-vision";
import type { ExerciseId } from "../data/clinical";

/** Ported from vision_engine.py of the original Streamlit app. */
export const POSE_CONNECTIONS: Array<[number, number]> = [
  [11, 12], [11, 23], [12, 24], [23, 24], [11, 13], [13, 15], [15, 17], [15, 19], [15, 21],
  [12, 14], [14, 16], [16, 18], [16, 20], [16, 22], [23, 25], [25, 27], [27, 29], [27, 31], [29, 31],
  [24, 26], [26, 28], [28, 30], [28, 32], [30, 32],
  [0, 1], [1, 2], [2, 3], [3, 7], [0, 4], [4, 5], [5, 6], [6, 8], [9, 10],
];
const FACE_OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109];
const FACE_BROW = [70, 63, 105, 66, 107, 55, 65, 52, 53, 46, 336, 296, 334, 293, 300, 285, 295, 282, 283, 276];
const FACE_EYE = [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246, 362, 382, 381, 380, 374, 373, 390, 249, 263, 466, 388, 387, 386, 385, 384, 398];
const FACE_MOUTH_NOSE = [1, 2, 98, 327, 168, 6, 197, 195, 5, 4, 61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146, 78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308, 324, 318, 402, 317, 14, 87, 178, 88, 95];

export type Stage = "DOWN" | "UP";
export interface Metrics {
  reps: number;
  stage: Stage;
  angle: number;
  tilt: number;
  pain: number;
  /** True once a body was detected in the latest frame. */
  poseFound: boolean;
  faceFound: boolean;
}

export const freshMetrics = (): Metrics => ({ reps: 0, stage: "DOWN", angle: 165, tilt: 0, pain: 0, poseFound: false, faceFound: false });

type Tri = [number, number, number];
interface ExerciseConfig { tri: Tri; up: number; down: number; mode: "flex_down_to_up" | "raise_low_to_high" | "posture_only" }

export function exerciseConfig(id: ExerciseId, left: boolean): ExerciseConfig {
  switch (id) {
    case "elbow": return { tri: left ? [11, 13, 15] : [12, 14, 16], up: 50, down: 145, mode: "flex_down_to_up" };
    case "shoulder-abd": return { tri: left ? [23, 11, 13] : [24, 12, 14], up: 135, down: 35, mode: "raise_low_to_high" };
    case "shoulder-flex": return { tri: left ? [23, 11, 15] : [24, 12, 16], up: 140, down: 35, mode: "raise_low_to_high" };
    case "knee": return { tri: left ? [23, 25, 27] : [24, 26, 28], up: 160, down: 95, mode: "raise_low_to_high" };
    case "squat": return { tri: left ? [23, 25, 27] : [24, 26, 28], up: 100, down: 160, mode: "flex_down_to_up" };
    default: return { tri: [11, 0, 12], up: 85, down: 95, mode: "posture_only" };
  }
}

export function computeAngle(a: [number, number], b: [number, number], c: [number, number]): number {
  const rad = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(a[1] - b[1], a[0] - b[0]);
  const angle = Math.abs((rad * 180) / Math.PI);
  return angle > 180 ? 360 - angle : angle;
}

const clip = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const round1 = (v: number) => Math.round(v * 10) / 10;

export interface Detection { pose: PoseLandmarkerResult | null; face: FaceLandmarkerResult | null }

/** Same angle, tilt, repetition and pain formulas as analyze_clinical_frame in vision_engine.py. */
export function updateMetrics(prev: Metrics, det: Detection, id: ExerciseId, left: boolean, w: number, h: number): Metrics {
  const m: Metrics = { ...prev, poseFound: false, faceFound: false };
  const cfg = exerciseConfig(id, left);
  const pose = det.pose?.landmarks?.[0];
  if (pose) {
    m.poseFound = true;
    const [ai, bi, ci] = cfg.tri;
    const P = (i: number): [number, number] => [pose[i].x * w, pose[i].y * h];
    const angle = computeAngle(P(ai), P(bi), P(ci));
    const p11 = P(11);
    const p12 = P(12);
    const tilt = Math.abs((Math.atan2(p12[1] - p11[1], Math.max(1, Math.abs(p12[0] - p11[0]))) * 180) / Math.PI);
    m.angle = round1(angle);
    m.tilt = round1(tilt);
    if (cfg.mode === "flex_down_to_up") {
      if (angle > cfg.down) m.stage = "DOWN";
      else if (angle < cfg.up && m.stage === "DOWN") { m.stage = "UP"; m.reps += 1; }
    } else if (cfg.mode === "raise_low_to_high") {
      if (angle < cfg.down) m.stage = "DOWN";
      else if (angle > cfg.up && m.stage === "DOWN") { m.stage = "UP"; m.reps += 1; }
    }
  }
  const face = det.face?.faceLandmarks?.[0];
  if (face) {
    m.faceFound = true;
    const d = (a: number, b: number) => Math.hypot(face[a].x - face[b].x, face[a].y - face[b].y);
    const eyeSpan = Math.max(1e-4, d(33, 263));
    const brow = d(107, 336) / eyeSpan;
    const eyeOpen = d(159, 145) / eyeSpan;
    const mouth = d(61, 291) / eyeSpan;
    const browStrain = clip((0.36 - brow) / 0.12, 0, 1);
    const squint = clip((0.11 - eyeOpen) / 0.06, 0, 1);
    const tension = clip((mouth - 0.52) / 0.18, 0, 1);
    m.pain = round1((0.45 * browStrain + 0.3 * squint + 0.25 * tension) * 100);
  }
  return m;
}

export interface DrawOptions { body: boolean; face: boolean; exercise: ExerciseId; left: boolean; exerciseLabel: string; target: number }

const dot = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string, stroke?: string) => {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
};

/** Draws landmarks on a canvas that already holds the frame. Colours follow vision_engine.py. */
export function drawOverlay(ctx: CanvasRenderingContext2D, det: Detection, m: Metrics, o: DrawOptions) {
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  const k = Math.max(0.6, W / 960);
  const pose: NormalizedLandmark[] | undefined = det.pose?.landmarks?.[0];
  const face: NormalizedLandmark[] | undefined = det.face?.faceLandmarks?.[0];
  ctx.lineCap = "round";

  if (o.body && pose) {
    const pts = pose.map((p) => [p.x * W, p.y * H] as const);
    ctx.strokeStyle = "rgb(0,200,255)";
    ctx.lineWidth = 2.5 * k;
    for (const [a, b] of POSE_CONNECTIONS) {
      ctx.beginPath();
      ctx.moveTo(pts[a][0], pts[a][1]);
      ctx.lineTo(pts[b][0], pts[b][1]);
      ctx.stroke();
    }
    for (const p of pts) dot(ctx, p[0], p[1], 5 * k, "rgb(16,185,129)", "#fff");
    const [a, b, c] = exerciseConfig(o.exercise, o.left).tri;
    ctx.strokeStyle = "rgb(246,196,83)";
    ctx.lineWidth = 5 * k;
    ctx.beginPath();
    ctx.moveTo(pts[a][0], pts[a][1]);
    ctx.lineTo(pts[b][0], pts[b][1]);
    ctx.lineTo(pts[c][0], pts[c][1]);
    ctx.stroke();
    for (const i of [a, b, c]) dot(ctx, pts[i][0], pts[i][1], 8 * k, "rgb(255,230,0)");
    const label = `${m.angle.toFixed(1)}\u00B0`;
    ctx.font = `700 ${22 * k}px Inter, Arial, sans-serif`;
    const tw = ctx.measureText(label).width;
    const lx = Math.min(W - tw - 14 * k, pts[b][0] + 12 * k);
    const ly = Math.max(70 * k, pts[b][1] - 14 * k);
    ctx.fillStyle = "rgba(5,13,28,0.82)";
    ctx.fillRect(lx - 6 * k, ly - 24 * k, tw + 12 * k, 32 * k);
    ctx.fillStyle = "#00ffc8";
    ctx.fillText(label, lx, ly);
  }

  if (o.face && face) {
    const col = m.pain >= 65 ? "rgb(239,68,68)" : m.pain >= 35 ? "rgb(245,158,11)" : "rgb(16,185,129)";
    const fp = (i: number) => [face[i].x * W, face[i].y * H] as const;
    for (const i of FACE_OVAL) dot(ctx, fp(i)[0], fp(i)[1], 2 * k, "rgb(255,220,200)");
    for (const i of FACE_BROW) dot(ctx, fp(i)[0], fp(i)[1], 3 * k, col);
    for (const i of FACE_EYE) dot(ctx, fp(i)[0], fp(i)[1], 2 * k, "rgb(255,255,0)");
    for (const i of FACE_MOUTH_NOSE) dot(ctx, fp(i)[0], fp(i)[1], 2 * k, col);
  }

  // HUD strip, like the original app.
  ctx.fillStyle = "rgb(15,23,35)";
  ctx.fillRect(0, 0, W, 44 * k);
  ctx.fillStyle = "rgb(16,185,129)";
  ctx.font = `600 ${15 * k}px Inter, Arial, sans-serif`;
  ctx.textAlign = "left";
  ctx.fillText(`${o.exerciseLabel} (${o.left ? "Left" : "Right"}) | Reps: ${m.reps}/${o.target} | Angle: ${m.angle.toFixed(1)} | Pain: ${m.pain.toFixed(0)}%`, 12 * k, 29 * k);
}
