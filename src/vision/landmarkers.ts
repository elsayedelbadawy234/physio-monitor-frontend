import { FaceLandmarker, FilesetResolver, PoseLandmarker } from "@mediapipe/tasks-vision";

export interface Landmarkers {
  pose: PoseLandmarker;
  face: FaceLandmarker;
  delegate: "GPU" | "CPU";
}

const LOCAL_WASM = "/mediapipe-wasm";
const CDN_WASM = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm";
const POSE_MODEL = "/models/pose_landmarker_lite.task";
const FACE_MODEL = "/models/face_landmarker.task";
const POSE_MODEL_CDN = "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/latest/pose_landmarker_lite.task";
const FACE_MODEL_CDN = "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/latest/face_landmarker.task";

async function reachable(url: string): Promise<boolean> {
  try {
    const r = await fetch(url, { method: "HEAD" });
    return r.ok;
  } catch {
    return false;
  }
}

async function build(delegate: "GPU" | "CPU", wasmBase: string, poseModel: string, faceModel: string): Promise<Landmarkers> {
  const fileset = await FilesetResolver.forVisionTasks(wasmBase);
  const pose = await PoseLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: poseModel, delegate },
    runningMode: "IMAGE",
    numPoses: 1,
  });
  const face = await FaceLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: faceModel, delegate },
    runningMode: "IMAGE",
    numFaces: 1,
  });
  return { pose, face, delegate };
}

let cached: Promise<Landmarkers> | null = null;

/** Loads both models once. Local files first, CDN as a fallback. GPU first, CPU as a fallback. */
export function loadLandmarkers(): Promise<Landmarkers> {
  if (!cached) {
    cached = (async () => {
      const localWasm = await reachable(`${LOCAL_WASM}/vision_wasm_internal.wasm`);
      const localModels = (await reachable(POSE_MODEL)) && (await reachable(FACE_MODEL));
      const wasm = localWasm ? LOCAL_WASM : CDN_WASM;
      const pm = localModels ? POSE_MODEL : POSE_MODEL_CDN;
      const fm = localModels ? FACE_MODEL : FACE_MODEL_CDN;
      try {
        return await build("GPU", wasm, pm, fm);
      } catch {
        return await build("CPU", wasm, pm, fm);
      }
    })().catch((e) => {
      cached = null;
      throw e;
    });
  }
  return cached;
}
