import { useCallback, useEffect, useRef, useState } from "react";
import {
  Activity, AlertTriangle, Camera, CheckCircle2, Download, Eye, Frown, Loader2, Minus, Plus, RotateCcw, Save, Scan, Target, Upload, Video, VideoOff, X,
} from "lucide-react";
import { useI18n } from "../../i18n";
import Panel from "../../components/clinical/Panel";
import StatusPill from "../../components/clinical/StatusPill";
import Button from "../../components/common/Button";
import Alert from "../../components/common/Alert";
import InfoGrid from "../../components/clinical/InfoGrid";
import StatusBanner from "../../components/clinical/StatusBanner";
import { FormField, SelectInput, TextArea, TextInput } from "../../components/ui/FormControls";
import { useToast } from "../../context/ToastContext";
import { useClinical } from "../../context/ClinicalContext";
import { EXERCISES, getExercise } from "../../data/clinical";
import type { ExerciseId } from "../../data/clinical";
import { cn } from "../../utils/cn";
import { loadLandmarkers } from "../../vision/landmarkers";
import type { Landmarkers } from "../../vision/landmarkers";
import { drawOverlay, freshMetrics, updateMetrics } from "../../vision/analysis";
import type { Detection, Metrics } from "../../vision/analysis";
import { CameraError, listCameras, openCamera } from "../../vision/camera";
import type { CameraFailure } from "../../vision/camera";

type Mode = "capture" | "webcam" | "upload";
type CamState = "idle" | "requesting" | "live" | CameraFailure;
type ModelState = "idle" | "loading" | "ready" | "error";
type Side = "left" | "right" | "both";

const MAX_UPLOAD_MB = 8;
const MAX_SIDE = 1280;

export default function AiVisionPage() {
  const { t } = useI18n();
  const { patient, addSession, pushNotification } = useClinical();
  const toast = useToast();

  const [mode, setMode] = useState<Mode>("webcam");
  const [exerciseId, setExerciseId] = useState<ExerciseId>("shoulder-abd");
  const [side, setSide] = useState<Side>("left");
  const [target, setTarget] = useState(10);
  const [targetText, setTargetText] = useState("10");
  const [skeleton, setSkeleton] = useState(true);
  const [faceDots, setFaceDots] = useState(true);
  const [tracking, setTracking] = useState(true);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const [camState, setCamState] = useState<CamState>("idle");
  const [cameras, setCameras] = useState<{ id: string; label: string }[]>([]);
  const [deviceId, setDeviceId] = useState("");
  const [modelState, setModelState] = useState<ModelState>("idle");
  const [delegate, setDelegate] = useState("");
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [view, setView] = useState<Metrics>(freshMetrics());
  const [otherView, setOtherView] = useState<Metrics>(freshMetrics());
  const [hasFrame, setHasFrame] = useState(false);
  const [everDetected, setEverDetected] = useState(false);
  const [camDetail, setCamDetail] = useState("");
  const [permState, setPermState] = useState("unknown");
  const [framesStalled, setFramesStalled] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const lmRef = useRef<Landmarkers | null>(null);
  const metricsRef = useRef<Metrics>(freshMetrics());
  const otherRef = useRef<Metrics>(freshMetrics());
  const photoBaseRef = useRef<Metrics>(freshMetrics());
  const photoRef = useRef<{ img: HTMLImageElement; det: Detection } | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const opts = useRef({ skeleton, faceDots, exerciseId, side, target, tracking, mode });
  opts.current = { skeleton, faceDots, exerciseId, side, target, tracking, mode };

  const exercise = getExercise(exerciseId);
  const exerciseLabel = t(exercise.name);

  /* ---------- models ---------- */
  const ensureModels = useCallback(async (): Promise<Landmarkers | null> => {
    if (lmRef.current) return lmRef.current;
    setModelState("loading");
    try {
      const lm = await loadLandmarkers();
      lmRef.current = lm;
      setDelegate(lm.delegate);
      setModelState("ready");
      return lm;
    } catch {
      setModelState("error");
      return null;
    }
  }, []);

  /* ---------- camera ---------- */
  const stopStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  const startCamera = useCallback(async (id?: string) => {
    stopStream();
    setCamState("requesting");
    try {
      const stream = await openCamera(id || undefined);
      streamRef.current = stream;
      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        await video.play().catch(() => undefined);
      }
      const list = await listCameras();
      setCameras(list);
      const active = stream.getVideoTracks()[0]?.getSettings().deviceId;
      if (active) setDeviceId(active);
      setCamDetail("");
      setCamState("live");
    } catch (err) {
      stopStream();
      const kind: CameraFailure = err instanceof CameraError ? err.kind : "error";
      setCamDetail(err instanceof Error ? `${err.name}: ${err.message}` : String(err));
      setCamState(kind);
    }
  }, [stopStream]);

  useEffect(() => () => {
    stopStream();
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
  }, [stopStream]);

  // Start loading the models as soon as the page opens.
  useEffect(() => {
    void ensureModels();
  }, [ensureModels]);

  // Browser-level camera permission, re-read after every attempt.
  useEffect(() => {
    let alive = true;
    if (!navigator.permissions?.query) return;
    navigator.permissions
      .query({ name: "camera" as PermissionName })
      .then((status) => { if (alive) setPermState(status.state); })
      .catch(() => undefined);
    return () => { alive = false; };
  }, [camState]);

  // A camera can open and still deliver no frames (another app holding it, or a driver problem).
  useEffect(() => {
    if (camState !== "live" || hasFrame) { setFramesStalled(false); return; }
    const id = window.setTimeout(() => setFramesStalled(true), 6000);
    return () => window.clearTimeout(id);
  }, [camState, hasFrame]);

  /* ---------- live loop ---------- */
  useEffect(() => {
    if (camState !== "live") return;
    let raf = 0;
    let stopped = false;
    let lastView = 0;
    let lastTs = 0;
    const flip = document.createElement("canvas");
    const loop = () => {
      if (stopped) return;
      raf = requestAnimationFrame(loop);
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas || video.readyState < 2 || !video.videoWidth) return;
      const scale = Math.min(1, MAX_SIDE / Math.max(video.videoWidth, video.videoHeight));
      const w = Math.round(video.videoWidth * scale);
      const h = Math.round(video.videoHeight * scale);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const o = opts.current;
      const mirrored = o.mode === "webcam";
      ctx.save();
      if (mirrored) { ctx.translate(w, 0); ctx.scale(-1, 1); }
      ctx.drawImage(video, 0, 0, w, h);
      ctx.restore();
      setHasFrame(true);
      const lm = lmRef.current;
      if (!(o.mode === "webcam" && o.tracking && lm)) return;
      // The original app flips the frame first, then detects. The canvas already holds the flipped frame.
      flip.width = w; flip.height = h;
      flip.getContext("2d")?.drawImage(canvas, 0, 0);
      const ts = Math.max(performance.now(), lastTs + 1);
      lastTs = ts;
      let det: Detection;
      try {
        det = { pose: lm.pose.detectForVideo(flip, ts), face: lm.face.detectForVideo(flip, ts) };
      } catch {
        return;
      }
      const both = o.side === "both";
      const m = updateMetrics(metricsRef.current, det, o.exerciseId, o.side !== "right", w, h);
      metricsRef.current = m;
      const m2 = both ? updateMetrics(otherRef.current, det, o.exerciseId, false, w, h) : null;
      if (m2) otherRef.current = m2;
      drawOverlay(ctx, det, m, { body: o.skeleton, face: o.faceDots, exercise: o.exerciseId, left: o.side !== "right", exerciseLabel: getExercise(o.exerciseId).name, target: o.target });
      if (m.poseFound || m.faceFound) setEverDetected(true);
      if (ts - lastView > 150) { lastView = ts; setView(m); if (m2) setOtherView(m2); }
    };
    if (opts.current.mode === "webcam" && lmRef.current) {
      lmRef.current.pose.setOptions({ runningMode: "VIDEO" });
      lmRef.current.face.setOptions({ runningMode: "VIDEO" });
    }
    raf = requestAnimationFrame(loop);
    return () => { stopped = true; cancelAnimationFrame(raf); };
  }, [camState, modelState, mode]);

  /* ---------- photo analysis (capture and upload) ---------- */
  const drawPhoto = useCallback(() => {
    const p = photoRef.current;
    const canvas = canvasRef.current;
    if (!p || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(p.img, 0, 0, canvas.width, canvas.height);
    const o = opts.current;
    drawOverlay(ctx, p.det, metricsRef.current, { body: o.skeleton, face: o.faceDots, exercise: o.exerciseId, left: o.side !== "right", exerciseLabel: getExercise(o.exerciseId).name, target: o.target });
  }, []);

  useEffect(() => {
    if (!photoUrl) { photoRef.current = null; return; }
    let cancelled = false;
    (async () => {
      const lm = await ensureModels();
      const img = new Image();
      img.src = photoUrl;
      try { await img.decode(); } catch {
        if (!cancelled) setUploadError(t("That image could not be read. Try another file."));
        return;
      }
      if (cancelled) return;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
      canvas.width = Math.round(img.naturalWidth * scale);
      canvas.height = Math.round(img.naturalHeight * scale);
      canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height);
      setHasFrame(true);
      let det: Detection = { pose: null, face: null };
      if (lm) {
        try {
          await lm.pose.setOptions({ runningMode: "IMAGE" });
          await lm.face.setOptions({ runningMode: "IMAGE" });
          det = { pose: lm.pose.detect(canvas), face: lm.face.detect(canvas) };
        } catch {
          toast.error(t("Detection failed"), t("The models could not analyse this image. Try another one."));
        }
      }
      photoBaseRef.current = metricsRef.current;
      photoRef.current = { img, det };
      const m = updateMetrics(photoBaseRef.current, det, opts.current.exerciseId, opts.current.side !== "right", canvas.width, canvas.height);
      metricsRef.current = m;
      setView(m);
      if (opts.current.side === "both") {
        const m2 = updateMetrics(otherRef.current, det, opts.current.exerciseId, false, canvas.width, canvas.height);
        otherRef.current = m2;
        setOtherView(m2);
      }
      setEverDetected((v) => v || m.poseFound || m.faceFound);
      drawPhoto();
      if (!m.poseFound) toast.warning(t("No body detected"), t("Make sure the whole upper body is visible, with good light."));
      else if (!m.faceFound) toast.info(t("No face detected"), t("The skeleton was found, but no face. The face tension estimate needs a clear face."));
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [photoUrl]);

  // Exercise or side changed on a loaded photo: recompute from the same detection.
  useEffect(() => {
    const p = photoRef.current;
    const canvas = canvasRef.current;
    if (!p || !canvas || !photoUrl) return;
    const m = updateMetrics(photoBaseRef.current, p.det, exerciseId, side !== "right", canvas.width, canvas.height);
    metricsRef.current = m;
    setView(m);
    if (side === "both") {
      const m2 = updateMetrics(otherRef.current, p.det, exerciseId, false, canvas.width, canvas.height);
      otherRef.current = m2;
      setOtherView(m2);
    }
    drawPhoto();
  }, [exerciseId, side, skeleton, faceDots, target, photoUrl, drawPhoto]);

  /* ---------- actions ---------- */
  const clearCanvas = () => {
    const c = canvasRef.current;
    c?.getContext("2d")?.clearRect(0, 0, c.width, c.height);
    setHasFrame(false);
  };

  const clearPhoto = () => {
    if (objectUrlRef.current) { URL.revokeObjectURL(objectUrlRef.current); objectUrlRef.current = null; }
    photoRef.current = null;
    setPhotoUrl(null);
    setUploadError(null);
    clearCanvas();
  };

  const changeMode = (next: Mode) => {
    stopStream();
    setCamState("idle");
    clearPhoto();
    setMode(next);
    if (next !== "upload") void startCamera(deviceId || undefined);
  };

  const capture = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) {
      toast.error(t("Camera not ready"), t("Wait a moment and try again."));
      return;
    }
    const c = document.createElement("canvas");
    c.width = video.videoWidth;
    c.height = video.videoHeight;
    c.getContext("2d")?.drawImage(video, 0, 0);
    stopStream();
    setCamState("idle");
    setPhotoUrl(c.toDataURL("image/jpeg", 0.92));
    toast.success(t("Photo captured"), t("Kept in this browser tab. It is not uploaded anywhere."));
  };

  const onUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setUploadError(t("That file is not an image. Choose a JPG, PNG or WebP file."));
      toast.error(t("Image upload rejected"), t("That file is not an image."));
      return;
    }
    if (file.size > MAX_UPLOAD_MB * 1024 * 1024) {
      setUploadError(t("That image is larger than {MAX_UPLOAD_MB} MB. Choose a smaller one.", { MAX_UPLOAD_MB }));
      toast.error(t("Image upload rejected"), t("The image is larger than {MAX_UPLOAD_MB} MB.", { MAX_UPLOAD_MB }));
      return;
    }
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    const url = URL.createObjectURL(file);
    objectUrlRef.current = url;
    setUploadError(null);
    setPhotoUrl(url);
    toast.success(t("Image loaded"), t("It stays in this browser tab and is not uploaded."));
  };

  const resetCounter = (clearImage: boolean) => {
    metricsRef.current = freshMetrics();
    photoBaseRef.current = freshMetrics();
    setView(freshMetrics());
    setEverDetected(false);
    if (clearImage) { clearPhoto(); if (mode !== "upload" && camState !== "live") void startCamera(deviceId || undefined); }
    else if (photoRef.current && canvasRef.current) {
      const p = photoRef.current;
      const m = updateMetrics(freshMetrics(), p.det, exerciseId, side === "left", canvasRef.current.width, canvasRef.current.height);
      metricsRef.current = m;
      setView(m);
      drawPhoto();
    }
    toast.info(clearImage ? t("Rep counter and photo snapshot reset") : t("Rep counter reset"));
  };

  const applyTarget = (text: string) => {
    setTargetText(text);
    const n = Number(text);
    if (text.trim() !== "" && Number.isInteger(n) && n >= 1 && n <= 50) setTarget(n);
  };
  const targetError = targetText.trim() === "" || !Number.isInteger(Number(targetText)) || Number(targetText) < 1 || Number(targetText) > 50 ? t("Enter a whole number from 1 to 50.") : undefined;
  const stepTarget = (delta: number) => {
    const next = Math.max(1, Math.min(50, target + delta));
    setTarget(next);
    setTargetText(String(next));
  };

  const downloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas || !hasFrame) {
      toast.error(t("Nothing to export"), t("Open the camera or load an image first."));
      return;
    }
    canvas.toBlob((blob) => {
      if (!blob) { toast.error(t("Snapshot export failed"), t("Unknown error. Try again.")); return; }
      const href = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = href;
      a.download = `${patient?.id ?? "session"}_Vision_Analysis.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(href), 2000);
      toast.success(t("Snapshot exported"), t("The PNG contains the frame with the detected landmarks."));
    }, "image/png");
  };

  const saveSession = () => {
    if (!everDetected) {
      toast.error(t("Nothing to save"), t("Run the camera or analyse an image first."));
      return;
    }
    if (!patient) {
      toast.error(t("No patient selected"), t("Add a patient in Patient Records, then save the session."));
      return;
    }
    const m = metricsRef.current;
    const angle = side === "both" ? Math.round(((m.angle + otherView.angle) / 2) * 10) / 10 : Math.round(m.angle * 10) / 10;
    const label = `${exercise.name} (${side === "both" ? "both sides" : side === "left" ? "Left side" : "Right side"})`;
    // The camera estimates a facial pain index (0-100 %). That is not a clinical pain
    // score, so it goes into the session notes instead of the pain_score field.
    const cameraNote = `Camera estimate: ${m.reps} reps of ${target}, joint angle ${angle} deg, face tension estimate ${Math.round(m.pain)}% from landmark geometry (not a pain score).`;
    const sessionNotes = [notes.trim(), cameraNote].filter(Boolean).join(" ");
    setSaving(true);
    addSession({ exercise: label, reps: m.reps, painScore: null, notes: sessionNotes })
      .then(() => {
        toast.success(t("Rehab session saved"), t("It is now in Patient Records for {patient}.", { patient: patient.name }));
        pushNotification({ title: t("Rehab session saved"), detail: t("Stored for {patient}.", { patient: patient.name }), tone: "normal" });
      })
      .catch((error: unknown) => {
        toast.error(t("The session could not be saved"), error instanceof Error ? error.message : t("Unknown error. Try again."));
      })
      .finally(() => setSaving(false));
  };

  /* ---------- derived ---------- */
  const m = view;
  const hasData = everDetected && (m.poseFound || m.faceFound || m.reps > 0 || m.angle !== 165);
  const poseNow = m.poseFound;
  const repsDone = Math.min(target, m.reps);
  const done = m.reps >= target;
  const alignmentGood = m.tilt <= 8;
  const moderate = m.pain >= 35 && m.pain < 65;
  const high = m.pain >= 65;
  const asymmetry = m.tilt > 8;
  const optimal = alignmentGood && m.pain < 35;
  const insights: Array<{ key: string; label: string; active: boolean; tone: "good" | "warn" | "bad"; detail: string }> = [
    { key: "align", label: t("Good Alignment"), active: hasData && alignmentGood, tone: "good", detail: t("Shoulder tilt {tilt}° (limit 8°)", { tilt: m.tilt.toFixed(1) }) },
    { key: "rom", label: t("Repetition counted"), active: hasData && m.reps > 0, tone: "good", detail: t("Angle {angle}°, {reps} counted by the angle thresholds", { angle: m.angle.toFixed(1), reps: m.reps }) },
    { key: "asym", label: t("Asymmetry"), active: hasData && asymmetry, tone: "warn", detail: t("Tilt above 8° between shoulders") },
    { key: "opt", label: t("Optimal Form"), active: hasData && optimal, tone: "good", detail: t("Alignment and comfort within the limits") },
    { key: "mod", label: t("Face tension estimate: moderate"), active: hasData && moderate, tone: "warn", detail: t("Face tension estimate 35% to 64%, from landmark geometry by a fixed formula; not a measurement") },
    { key: "high", label: t("Face tension estimate: high"), active: hasData && high, tone: "bad", detail: t("Face tension estimate 65% or higher, from landmark geometry by a fixed formula; not a measurement") },
  ];
  const banner = !hasData
    ? { tone: "neutral" as const, text: t("Waiting for a camera frame or an image") }
    : high
      ? { tone: "warning" as const, text: t("The face tension estimate is high in this frame. It is derived from face landmark geometry by a fixed formula, not measured and not a pain score.") }
      : moderate || asymmetry
        ? { tone: "warning" as const, text: t("The face tension estimate is moderate, or the shoulder tilt is above 8 degrees") }
        : { tone: "success" as const, text: t("Optimal form and comfortable exercise level") };
  const stageText = !hasData ? "--" : m.stage === "UP" ? t("Up position") : t("Down position");
  const showCamControls = mode !== "upload";

  const camHelp: Partial<Record<CamState, { title: string; body: string }>> = {
    denied: { title: t("Camera permission denied"), body: t("Click the camera icon at the right of the address bar, choose Allow, then press Try again. Or open chrome://settings/content/camera and remove localhost from the Blocked list.") },
    notfound: { title: t("No camera found"), body: t("No camera was detected. Connect one, or check it is enabled in Device Manager, then press Try again. You can also use Upload Image.") },
    inuse: { title: t("Camera is busy or blocked"), body: t("Another app (Teams, Zoom, Meet, another browser tab) may be using the camera, or Windows is blocking it. Close those apps and check Settings > Privacy & security > Camera (allow desktop apps), then press Try again.") },
    unsupported: { title: t("Camera not supported"), body: t("This page must be opened as http://localhost:5173 or over https. Opening the file directly or using a network address will not allow camera access.") },
    error: { title: t("The camera could not be opened"), body: t("Try another camera from the list, reload the page, or use Upload Image.") },
  };
  const help = camHelp[camState];

  return (
    <div className="space-y-4">
      <Alert variant="info" title={t("Pose and face detection in your browser")}>
        {t("Pose and face landmarks are computed inside this tab. Video and photos never leave the device. The face tension estimate comes from face geometry, not a clinical measurement.")}
      </Alert>

      {/* Controls */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="surface-card rounded-card-sm p-4">
          <label htmlFor="mode" className="type-label mb-2 flex items-center gap-2"><Camera aria-hidden="true" className="h-4 w-4 text-cyan-bright" />{t("Vision Input Mode")}</label>
          <SelectInput id="mode" className="h-11" value={mode} onChange={(e) => changeMode(e.target.value as Mode)}>
            <option value="webcam">{t("Live Webcam")}</option>
            <option value="capture">{t("Capture Photo")}</option>
            <option value="upload">{t("Upload Image")}</option>
          </SelectInput>
        </div>
        <div className="surface-card rounded-card-sm p-4">
          <label htmlFor="exercise" className="type-label mb-2 flex items-center gap-2"><Activity aria-hidden="true" className="h-4 w-4 text-cyan-bright" />{t("Select Rehabilitation Exercise")}</label>
          <SelectInput id="exercise" className="h-11" value={exerciseId} onChange={(e) => setExerciseId(e.target.value as ExerciseId)}>
            {EXERCISES.map((e) => <option key={e.id} value={e.id}>{t(e.name)}</option>)}
          </SelectInput>
        </div>
        <div className="surface-card rounded-card-sm p-4">
          <label htmlFor="side" className="type-label mb-2 flex items-center gap-2"><Scan aria-hidden="true" className="h-4 w-4 text-cyan-bright" />{t("Tracking Side")}</label>
          <SelectInput id="side" className="h-11" value={side} onChange={(e) => setSide(e.target.value as Side)}>
            <option value="left">{t("Left Side")}</option>
            <option value="right">{t("Right Side")}</option>
            <option value="both">{t("Both Sides")}</option>
          </SelectInput>
        </div>
        <div className="surface-card rounded-card-sm p-4">
          <label htmlFor="target" className="type-label mb-2 flex items-center gap-2"><Target aria-hidden="true" className="h-4 w-4 text-cyan-bright" />{t("Target Reps")}</label>
          <div className="flex gap-2">
            <button type="button" onClick={() => stepTarget(-1)} aria-label={t("Decrease target repetitions")} className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-white/10 text-ink hover:border-cyan-bright/40"><Minus aria-hidden="true" className="h-4 w-4" /></button>
            <TextInput id="target" inputMode="numeric" value={targetText} onChange={(e) => applyTarget(e.target.value)} invalid={!!targetError} className="h-11 text-center" />
            <button type="button" onClick={() => stepTarget(1)} aria-label={t("Increase target repetitions")} className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-white/10 text-ink hover:border-cyan-bright/40"><Plus aria-hidden="true" className="h-4 w-4" /></button>
          </div>
          {targetError && <p id="target-err" role="alert" className="mt-1.5 text-[11px] text-danger">{targetError}</p>}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <label className="flex cursor-pointer items-center gap-2 text-[13px] text-ink"><input type="checkbox" checked={skeleton} onChange={(e) => setSkeleton(e.target.checked)} className="h-4 w-4 accent-cyan-400" />{t("Draw Full Body Skeleton & 33 Dots")}</label>
        <label className="flex cursor-pointer items-center gap-2 text-[13px] text-ink"><input type="checkbox" checked={faceDots} onChange={(e) => setFaceDots(e.target.checked)} className="h-4 w-4 accent-cyan-400" />{t("Draw face-landmark dots")}</label>
        <Button variant="secondary" size="sm" onClick={() => resetCounter(true)} iconLeft={<RotateCcw aria-hidden="true" className="h-4 w-4" />} className="sm:ms-auto">{t("Reset Rep Counter & Snapshot")}</Button>
      </div>

      <div className="grid gap-4 xl:grid-cols-12">
        {/* Preview */}
        <Panel
          title={t("Analysis Preview")}
          icon={Eye}
          className="xl:col-span-7"
          action={
            <div className="flex flex-wrap gap-2">
              <StatusPill tone={modelState === "ready" ? "normal" : modelState === "error" ? "critical" : "warning"} dot={modelState === "loading"}>
                {modelState === "ready" ? t("Models ready ({delegate})", { delegate }) : modelState === "error" ? t("Models failed to load") : t("Loading models")}
              </StatusPill>
              <StatusPill tone={camState === "live" && mode === "webcam" && tracking ? "normal" : "neutral"} dot={camState === "live" && mode === "webcam" && tracking}>
                {camState === "live" && mode === "webcam" ? (tracking ? (poseNow ? t("Tracking live") : t("Searching for a body")) : t("Paused")) : done ? t("Target reached") : t("Idle")}
              </StatusPill>
            </div>
          }
        >
          <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl border border-cyan-bright/20 bg-navy-950">
            <div className="grid-backdrop absolute inset-0 opacity-60" aria-hidden="true" />
            <canvas ref={canvasRef} className={cn("absolute inset-0 h-full w-full object-contain", !hasFrame && "invisible")} aria-label={t("Analysis preview with detected landmarks")} role="img" />
            <video ref={videoRef} muted playsInline autoPlay className="pointer-events-none absolute h-px w-px opacity-0" aria-hidden="true" />
            {!hasFrame && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-6 text-center text-[13px] text-muted">
                {camState === "requesting" ? <Loader2 aria-hidden="true" className="h-6 w-6 animate-spin text-cyan-bright" /> : <Video aria-hidden="true" className="h-6 w-6 text-cyan-bright" />}
                <p>{mode === "upload" ? t("Choose an image to analyse it.") : camState === "requesting" ? t("Waiting for camera permission. Press Allow in the browser prompt.") : t("Press Open camera to start.")}</p>
              </div>
            )}
            {hasFrame && camState === "live" && mode === "webcam" && modelState === "loading" && (
              <p className="absolute start-3 top-12 rounded-md bg-navy-950/80 px-2 py-1 text-[11px] text-muted">{t("Loading detection models, the camera is already running.")}</p>
            )}
            {!!photoUrl && (
              <button type="button" onClick={clearPhoto} className="absolute bottom-2 end-2 inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-navy-950/85 px-2.5 py-1.5 text-[12px] text-ink hover:border-cyan-bright/50"><X aria-hidden="true" className="h-3.5 w-3.5" />{t("Clear Photo")}</button>
            )}
          </div>

          {/* Input-specific controls */}
          <div className="mt-3 space-y-2">
            {showCamControls && camState !== "live" && (
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3.5">
                <p className="text-[13px] font-semibold text-ink">{mode === "webcam" ? t("Live webcam needs your camera") : t("Capturing a photo needs your camera")}</p>
                <p className="mt-1 text-[12px] leading-relaxed text-muted">{t("Your browser will ask for permission. Video stays in this tab and is never uploaded. You can use Upload Image instead.")}</p>
                <Button size="sm" className="mt-3" onClick={() => void startCamera(deviceId || undefined)} loading={camState === "requesting"} iconLeft={<Video aria-hidden="true" className="h-4 w-4" />}>
                  {camState === "requesting" ? t("Waiting for permission") : help ? t("Try again") : t("Open camera")}
                </Button>
              </div>
            )}
            {help && showCamControls && (
              <Alert variant="error" title={help.title}>
                {t(help.body)}
                {camDetail ? <span className="mt-1.5 block font-mono text-[11px] text-muted">{t("Error detail: {detail}", { detail: camDetail })}</span> : null}
              </Alert>
            )}
            {framesStalled && camState === "live" && (
              <Alert variant="warning" title={t("The camera opened but no video frames arrived")}>
                {t("Another app may be holding the camera, or the browser blocked the video. Close other apps that use the camera, then press Try again.")}
              </Alert>
            )}
            {showCamControls && camState !== "live" && (
              <p className="px-1 text-[11.5px] text-muted">
                {t("Camera check: secure page {secure} · permission {perm} · {count} camera(s) · models {models}", {
                  secure: window.isSecureContext ? t("yes") : t("no"),
                  perm: t(permState),
                  count: cameras.length,
                  models: t(modelState),
                })}
              </p>
            )}
            {modelState === "error" && (
              <Alert variant="warning" title={t("Detection models could not be loaded")}>
                {t("The camera still works, but landmarks cannot be drawn. Check that public/models contains the two .task files, or connect to the internet so they can load from the CDN, then reload the page.")}
              </Alert>
            )}
            {camState === "live" && (
              <div className="flex flex-wrap items-center gap-2">
                {mode === "capture" && <Button size="sm" onClick={capture} iconLeft={<Camera aria-hidden="true" className="h-4 w-4" />}>{t("Capture")}</Button>}
                {mode === "webcam" && <Button size="sm" onClick={() => setTracking((v) => !v)} iconLeft={<Activity aria-hidden="true" className="h-4 w-4" />}>{tracking ? t("Pause tracking") : t("Start tracking")}</Button>}
                <Button size="sm" variant="secondary" onClick={() => { stopStream(); setCamState("idle"); clearCanvas(); }} iconLeft={<VideoOff aria-hidden="true" className="h-4 w-4" />}>{t("Stop camera")}</Button>
                {cameras.length > 1 && (
                  <SelectInput aria-label={t("Camera")} className="!h-9 !w-auto max-w-[220px]" value={deviceId} onChange={(e) => { setDeviceId(e.target.value); void startCamera(e.target.value); }}>
                    {cameras.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                  </SelectInput>
                )}
              </div>
            )}
            {mode === "upload" && (
              <div className="rounded-xl border border-dashed border-cyan-bright/30 bg-white/[0.02] p-3.5">
                <label htmlFor="upload" className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-cyan-bright/45 px-4 py-2 text-[13px] font-medium text-cyan-bright hover:bg-cyan-bright/10 focus-within:ring-2 focus-within:ring-cyan-bright/60">
                  <Upload aria-hidden="true" className="h-4 w-4" />{t("Upload Image")}
                </label>
                <input id="upload" type="file" accept="image/*" onChange={onUpload} className="sr-only" />
                <p className="mt-2 text-[12px] text-muted">{t("JPG, PNG or WebP up to {MAX_UPLOAD_MB} MB. The file stays in your browser.", { MAX_UPLOAD_MB })}</p>
                {uploadError && <p role="alert" className="mt-2 flex items-center gap-1.5 text-[12px] text-danger"><AlertTriangle aria-hidden="true" className="h-3.5 w-3.5" />{uploadError}</p>}
              </div>
            )}
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => resetCounter(false)} iconLeft={<RotateCcw aria-hidden="true" className="h-4 w-4" />}>{t("Reset Counter")}</Button>
            <Button size="sm" variant="outline" onClick={downloadPng} iconLeft={<Download aria-hidden="true" className="h-4 w-4" />}>{t("Download Annotated Snapshot (PNG)")}</Button>
          </div>
          <p className="mt-2 text-[11.5px] text-muted">{t("Overlay: 33 body landmarks, face landmarks (478 detected, key points drawn), joint connections and the active joint ({joint}) in amber.", { joint: t(exercise.joint) })}</p>
        </Panel>

        <div className="space-y-4 xl:col-span-5">
          <Panel title={t("Analysis Metrics")} icon={Activity} action={<StatusPill tone="info">{t("Measured")}</StatusPill>}>
            <InfoGrid
              variant="metric"
              className="grid grid-cols-2 gap-2.5"
              items={[
                { label: side === "both" ? t("Left Side Angle") : t("Active Joint Angle"), value: hasData ? `${m.angle.toFixed(1)}°` : "--", tone: "text-cyan-bright" },
                ...(side === "both"
                  ? [
                      { label: t("Right Side Angle"), value: hasData ? `${otherView.angle.toFixed(1)}°` : "--", tone: "text-cyan-bright" },
                      { label: t("Left-Right Difference"), value: hasData ? `${Math.abs(m.angle - otherView.angle).toFixed(1)}°` : "--", tone: "text-ink" },
                      { label: t("Right Side Repetitions"), value: `${Math.min(target, otherView.reps)} / ${target}`, tone: "text-ink" },
                    ]
                  : []),
                { label: t("Shoulder Tilt Asymmetry"), value: hasData ? `${m.tilt.toFixed(1)}°` : "--", tone: asymmetry && hasData ? "text-warning" : "text-ink" },
                { label: t("Face Tension Estimate"), value: hasData ? `${m.pain.toFixed(1)}%` : "--", tone: high ? "text-warning" : moderate ? "text-warning" : "text-ink" },
                { label: t("Completed Repetitions"), value: `${repsDone} / ${target}`, tone: "text-ink", span: side === "both" },
                { label: t("Current Exercise Stage"), value: stageText, tone: "text-ink", span: true },
              ]}
            />
            <StatusBanner className="mt-3" tone={banner.tone === "warning" ? "warning" : banner.tone === "success" ? "success" : "neutral"} icon={banner.tone === "success" ? CheckCircle2 : Frown}>
              {banner.text}
            </StatusBanner>
          </Panel>

        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-12">
        <Panel title={t("Exercise Tracking")} icon={Target} className="xl:col-span-5">
          <p className="text-[13px] text-muted">{side === "both" ? t("{name}, both sides", { name: exerciseLabel }) : t("{name}, {side} side", { name: exerciseLabel, side: t(side === "left" ? "Left" : "Right") })}</p>
          <div className="mt-2 h-3 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-label={t("Repetition progress")} aria-valuemin={0} aria-valuemax={target} aria-valuenow={repsDone}>
            <div className="h-full rounded-full bg-gradient-to-r from-teal-glow to-cyan-bright transition-all" style={{ width: `${(repsDone / target) * 100}%` }} />
          </div>
          <p className="mt-2 text-[13px] text-ink">{t("{done} of {target} repetitions", { done: repsDone, target })}</p>
          <div className="mt-3 flex flex-wrap gap-1.5" aria-hidden="true">
            {Array.from({ length: Math.min(target, 25) }, (_, i) => <span key={i} className={cn("h-3 w-3 rounded-full border", i < repsDone ? "border-teal-glow bg-teal-glow" : "border-white/20")} />)}
          </div>
        </Panel>

        <Panel title={t("Clinical Insights")} icon={CheckCircle2} className="xl:col-span-7" action={<StatusPill tone="info">{t("From detected landmarks")}</StatusPill>}>
          <ul className="grid gap-2 sm:grid-cols-2">
            {insights.map((i) => (
              <li key={i.key} className={cn("flex items-start gap-2.5 rounded-xl border px-3 py-2.5", i.active ? (i.tone === "good" ? "border-success/40 bg-success/10" : i.tone === "warn" ? "border-warning/40 bg-warning/10" : "border-danger/45 bg-danger/10") : "border-white/10 bg-white/[0.02] opacity-60")}>
                <span className={cn("mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full", i.active ? (i.tone === "good" ? "bg-success text-on-accent" : i.tone === "warn" ? "bg-warning text-on-accent" : "bg-danger text-[#fff]") : "border border-white/25 text-transparent")}>
                  <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5" />
                </span>
                <span>
                  <span className="block text-[13px] font-semibold text-ink">{i.label}<span className="sr-only">{i.active ? t(" (active)") : t(" (not active)")}</span></span>
                  <span className="block text-[11.5px] text-muted">{hasData ? i.detail : "--"}</span>
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <Panel title={t("Session Notes")} icon={Save}>
        <div className="grid gap-4 lg:grid-cols-[1fr_auto]">
          <FormField id="rehab-notes" label={t("Clinical Notes")} hint={`${notes.length}/400`}>
            <TextArea id="rehab-notes" rows={3} maxLength={400} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={t("Add a note for this rehab session")} />
          </FormField>
          <div className="flex flex-col justify-end gap-2 lg:w-64">
            <Button onClick={() => void saveSession()} loading={saving} iconLeft={<Save aria-hidden="true" className="h-4 w-4" />}>{t("Save Rehab Session")}</Button>
            <p className="text-[11.5px] text-muted">{patient ? t("Saved to Patient Records for {patient}.", { patient: patient.name }) : t("Select a patient to save this session.")}</p>
          </div>
        </div>
      </Panel>
    </div>
  );
}
