export type CameraFailure = "unsupported" | "denied" | "notfound" | "inuse" | "error";

export class CameraError extends Error {
  kind: CameraFailure;
  constructor(kind: CameraFailure, detail: string) {
    super(detail);
    this.kind = kind;
  }
}

/** Maps a getUserMedia failure to a state the page can explain to the user. */
export function classifyCameraError(err: unknown): CameraFailure {
  const name = err instanceof DOMException || err instanceof Error ? err.name : "";
  if (name === "NotAllowedError" || name === "SecurityError" || name === "PermissionDeniedError") return "denied";
  if (name === "NotFoundError" || name === "DevicesNotFoundError") return "notfound";
  if (name === "NotReadableError" || name === "TrackStartError" || name === "AbortError") return "inuse";
  return "error";
}

/**
 * Opens the camera. Tries a 720p front camera first, then relaxes the request,
 * because strict constraints are a common reason a camera "does not open".
 */
export async function openCamera(deviceId?: string): Promise<MediaStream> {
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
    throw new CameraError("unsupported", "getUserMedia unavailable (needs https or localhost)");
  }
  const attempts: MediaStreamConstraints[] = [];
  if (deviceId) attempts.push({ video: { deviceId: { exact: deviceId }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
  attempts.push({ video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
  attempts.push({ video: { width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
  attempts.push({ video: true, audio: false });
  let last: unknown = null;
  for (const c of attempts) {
    try {
      return await navigator.mediaDevices.getUserMedia(c);
    } catch (e) {
      last = e;
      const kind = classifyCameraError(e);
      // Permission and hardware problems will not be fixed by other constraints.
      if (kind === "denied" || kind === "notfound" || kind === "inuse") break;
    }
  }
  throw new CameraError(classifyCameraError(last), last instanceof Error ? last.message : "unknown");
}

export async function listCameras(): Promise<{ id: string; label: string }[]> {
  try {
    const all = await navigator.mediaDevices.enumerateDevices();
    return all.filter((d) => d.kind === "videoinput").map((d, i) => ({ id: d.deviceId, label: d.label || `Camera ${i + 1}` }));
  } catch {
    return [];
  }
}
