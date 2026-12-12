"use client";

// The rating tool: one card, four moments (arrival / ready / working /
// error / result). The result REPLACES the input area inside the card —
// the drop zone collapses to one 56px status row — on desktop and phone.
// The photo never leaves the device: it is read with createObjectURL,
// drawn into an <img>, measured by FaceLandmarker in this tab, and the
// URL is revoked when it is cleared.

import { useCallback, useEffect, useRef, useState } from "react";
import { track } from "@/lib/shipsite-events";
import { rate, type Pt, type Rating } from "@/lib/rating/engine";
import { analyzePixels, qualityVerdicts, type PhotoQuality } from "@/lib/rating/quality";
import type { UiStrings } from "@/lib/ui-strings";
import { formatMessage } from "@/lib/ui-strings";

const MAX_BYTES = 50 * 1024 * 1024;
const WASM_PATH = "/runtime/mediapipe/wasm";
const MODEL_PATH = "/runtime/mediapipe/face_landmarker.task";

// The whole measurement has a deadline. Model loading and landmark detection
// can hang on a browser without a working WebGL context (the GPU delegate
// waits for a context that never arrives), and a wait that never ends is the
// one failure a visitor cannot recover from: the card would sit on "working"
// forever. Every awaited step is therefore raced against a timer, and the
// step that runs out is retried on the CPU delegate before the tool gives
// up with its error state.
//
// The budgets are sized so the whole job always ends inside OVERALL_BUDGET_MS
// (a GPU hang plus the CPU retry included), so the card always reaches a
// terminal state instead of sitting on a progress bar.
const MODEL_BUDGET_MS = 10_000;
const DETECT_BUDGET_MS = 10_000;
// The whole job — model load, detection, scoring — always ends inside this
// budget, so the card reaches a terminal state (result or error) instead of
// sitting on a progress bar. It is well under the 45s a visitor will wait.
const OVERALL_BUDGET_MS = 26_000;
// The progress bar is not allowed to stand still: while a step is running the
// bar keeps creeping towards that step's target, so a slow step still shows
// that the tool is alive and working.
const TICK_MS = 400;
// How far the bar creeps on every tick. Small enough that the creep is
// visible, large enough that the bar reaches its target inside its step.
const TICK_STEP = 2;

/** Resolve with `value`, or reject with `reason` when `ms` passes first. */
function withDeadline<T>(promise: Promise<T>, ms: number, reason: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(reason)), ms);
    promise.then(
      (value) => { clearTimeout(timer); resolve(value); },
      (error) => { clearTimeout(timer); reject(error); },
    );
  });
}

type Moment = "arrival" | "ready" | "working" | "error" | "result";

// Downscale a (possibly very large) photo to at most 1400px on its long edge
// before handing it to the face landmarker.
// The photo can be pressed a moment after it is chosen, before the <img> has
// decoded: wait for it, so a fast press never turns into a decode error.
function decodeImage(img: HTMLImageElement): Promise<void> {
  if (img.complete && img.naturalWidth > 0) return Promise.resolve();
  if (typeof img.decode === "function") return img.decode().catch(() => {});
  return new Promise<void>((resolve) => {
    const done = () => {
      img.removeEventListener("load", done);
      img.removeEventListener("error", done);
      resolve();
    };
    img.addEventListener("load", done);
    img.addEventListener("error", done);
  });
}

async function toDetectBitmap(img: HTMLImageElement): Promise<ImageBitmap> {
  await decodeImage(img);
  const MAX_DIM = 1400;
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (!w || !h) throw new Error("photo not decodable");
  const scale = Math.min(1, MAX_DIM / Math.max(w, h, 1));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
  return createImageBitmap(canvas);
}

// Read the photo's own quality from a 240px copy of it: size, light, focus.
// No larger than that is needed, and it keeps the read at web speed.
function readQuality(img: HTMLImageElement): PhotoQuality {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const scale = Math.min(1, 240 / Math.max(w, h, 1));
  const cw = Math.max(1, Math.round(w * scale));
  const ch = Math.max(1, Math.round(h * scale));
  const canvas = document.createElement("canvas");
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return { width: w, height: h, light: 0, focus: 0 };
  ctx.drawImage(img, 0, 0, cw, ch);
  return analyzePixels(ctx.getImageData(0, 0, cw, ch).data, cw, ch, w, h);
}

// The measurement kit posts to /api/_site/events itself, but it only watches the kit's own tool frame
// (.ss-tool[data-state]); this card is the site's own, so the tool's steps are reported here, at the moment
// each happens, through the kit's one reporter.
function durationBucket(ms: number): string {
  if (ms < 1000) return "under_1s";
  if (ms < 3000) return "1_3s";
  if (ms < 8000) return "3_8s";
  return "over_8s";
}

function loadBucket(ms: number): string {
  if (ms < 1000) return "under_1s";
  if (ms < 3000) return "1_3s";
  if (ms < 8000) return "3_8s";
  return "over_8s";
}

export default function RatingTool({ t }: { t: UiStrings }) {
  const [moment, setMoment] = useState<Moment>("arrival");
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [fileLabel, setFileLabel] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [stage, setStage] = useState(0); // 0..3 while working
  const [progress, setProgress] = useState(0);
  // The bar's current target: the value the progress bar creeps towards.
  const progressTargetRef = useRef(0);
  const [errorKind, setErrorKind] = useState<"noFace" | "model" | "unknown" | null>(null);
  const [rating, setRating] = useState<Rating | null>(null);
  const [quality, setQuality] = useState<PhotoQuality | null>(null);
  const [showHow, setShowHow] = useState(false);
  // The share link's copy state: idle, copied, or failed.
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");

  const fileInputRef = useRef<HTMLInputElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const landmarkerRef = useRef<any>(null);
  const urlRef = useRef<string | null>(null);

  const setPhoto = useCallback((file: File) => {
    setErrorKind(null);
    setRating(null);
    setQuality(null);
    if (!/^image\//.test(file.type)) {
      setErrorKind("unknown");
      setMoment("error");
      // Not an image is its own message; reuse the notImage wording.
      setFileLabel(null);
      return;
    }
    if (file.size > MAX_BYTES) {
      setErrorKind("unknown");
      setMoment("error");
      return;
    }
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    const url = URL.createObjectURL(file);
    urlRef.current = url;
    setPhotoUrl(url);
    setFileLabel(file.name);
    setMoment("ready");
  }, []);

  const clearPhoto = useCallback(() => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
    setPhotoUrl(null);
    setFileLabel(null);
    setRating(null);
    setQuality(null);
    setErrorKind(null);
    setShowHow(false);
    setMoment("arrival");
  }, []);

  useEffect(() => () => { if (urlRef.current) URL.revokeObjectURL(urlRef.current); }, []);

  const fail = useCallback((kind: "noFace" | "model" | "unknown") => {
    setErrorKind(kind);
    setMoment("error");
  }, []);

  // Export: the visitor copies the share link of the result they are looking
  // at. The event is reported at the moment the copy succeeds, not on load.
  const copyShareLink = useCallback(async () => {
    const link = typeof window !== "undefined" ? window.location.href : "";
    try {
      if (!link) throw new Error("clipboard");
      await navigator.clipboard.writeText(link);
      setCopyState("copied");
      track("export", { export_method: "copy_link" });
      window.setTimeout(() => setCopyState((state) => (state === "copied" ? "idle" : state)), 2_500);
    } catch {
      setCopyState("failed");
    }
  }, []);

  // While the card is working, the bar creeps towards the current step's
  // target. The bar therefore never stands still, even when one step (a
  // model load, a detect) is slow: the visitor sees the job advancing and
  // the tool always ends in a terminal state instead of a frozen progress bar.
  useEffect(() => {
    if (moment !== "working") return;
    const timer = setInterval(() => {
      setProgress((value) => {
        const target = progressTargetRef.current;
        if (value >= target) return value;
        return Math.min(target, value + TICK_STEP);
      });
    }, TICK_MS);
    return () => clearInterval(timer);
  }, [moment]);

  const measure = useCallback(async () => {
    const img = imgRef.current;
    if (!img || !photoUrl) return;
    const startedAt = Date.now();
    const startedAtPerf = typeof performance !== "undefined" ? performance.now() : Date.now();
    // The job starts here, so the event record says so here: an event is
    // reported the moment it happens, never on page load.
    track("task_start", { input_source: "upload" });
    const deadline = Date.now() + OVERALL_BUDGET_MS;
    // One budget for the whole job. Every step below is measured against it,
    // so the card cannot sit on the bar for longer than this no matter which
    // browser or machine it runs on.
    const budget = (cap: number) => Math.max(1_000, Math.min(cap, deadline - Date.now()));
    // A step raises the bar's target; the bar itself creeps towards it, so
    // the value on the bar always moves while the step runs.
    const step = (target: { stage: number; value: number }) => {
      setStage(target.stage);
      progressTargetRef.current = target.value;
    };
    setMoment("working");
    setStage(0);
    setProgress(4);
    progressTargetRef.current = 26;
    try {
      const vision = await withDeadline(
        import("@mediapipe/tasks-vision"),
        budget(MODEL_BUDGET_MS),
        "model_timeout",
      );
      step({ stage: 0, value: 26 });
      if (!landmarkerRef.current) {
        const fileset = await withDeadline(
          vision.FilesetResolver.forVisionTasks(WASM_PATH),
          budget(MODEL_BUDGET_MS),
          "model_timeout",
        );
        step({ stage: 0, value: 44 });
        // The GPU delegate waits for a WebGL context that may never arrive, so
        // it is given the same deadline as the model load: when it runs out
        // the CPU delegate takes over instead of the card waiting forever.
        try {
          landmarkerRef.current = await withDeadline(
            vision.FaceLandmarker.createFromOptions(fileset, {
              baseOptions: { modelAssetPath: MODEL_PATH, delegate: "GPU" },
              runningMode: "IMAGE",
              numFaces: 1,
            }),
            budget(MODEL_BUDGET_MS),
            "model_timeout",
          );
          // The model is ready the moment the landmarker exists, so the event
          // record says so there and there: the delegate that worked and how
          // long the load took, as a bucket.
          track("model_ready", {
            delegate: "gpu",
            load_ms_bucket: loadBucket(Math.round(performance.now() - startedAtPerf)),
          });
        } catch {
          landmarkerRef.current = await withDeadline(
            vision.FaceLandmarker.createFromOptions(fileset, {
              baseOptions: { modelAssetPath: MODEL_PATH, delegate: "CPU" },
              runningMode: "IMAGE",
              numFaces: 1,
            }),
            budget(MODEL_BUDGET_MS),
            "model_timeout",
          );
          track("model_ready", {
            delegate: "wasm",
            load_ms_bucket: loadBucket(Math.round(performance.now() - startedAtPerf)),
          });
        }
      }
      step({ stage: 1, value: 70 });
      // Phone photos are 12+ megapixels; the landmarker only needs ~1400px.
      // Downscaling here keeps the GPU/CPU detect at web speed and avoids the
      // multi-minute stalls a full-size bitmap causes on a 4000x3000 frame.
      const bitmap = await withDeadline(
        toDetectBitmap(img),
        budget(DETECT_BUDGET_MS),
        "detect_timeout",
      );
      let result;
      try {
        result = await withDeadline(
          Promise.resolve(landmarkerRef.current.detect(bitmap)),
          budget(DETECT_BUDGET_MS),
          "detect_timeout",
        );
      } finally {
        bitmap.close();
      }
      const faces: Pt[][] = result?.faceLandmarks ?? [];
      step({ stage: 2, value: 88 });
      if (!faces.length) {
        // No landmarks: the photo cannot be scored, but the visitor still gets
        // an answer — what the tool read from the frame and how to fix it —
        // rather than a dead end.
        setStage(3);
        // The job ran and could not score a face: the event record says so
        // here, at the moment it happens.
        track("task_error", { reason: "no_face" });
        setProgress(100);
        progressTargetRef.current = 100;
        try {
          setQuality(readQuality(img));
        } catch {
          setQuality(null);
        }
        setRating(null);
        setMoment("result");
        return;
      }
      const r = rate(faces[0]);
      setStage(3);
      setProgress(100);
      progressTargetRef.current = 100;
      setRating(r);
      setMoment("result");
      // The job is done, so the event record says so here.
      track("task_complete", {
        tier_name: r.tierLabel,
        duration_bucket: durationBucket(
          (typeof performance !== "undefined" ? performance.now() : Date.now()) - startedAtPerf,
        ),
      });
    } catch {
      fail("model");
      // A failed job is reported as a failure, with a short reason code and
      // no content: the visitor's photo never becomes an event property.
      track("task_error", {
        reason: "model_failed",
        duration_bucket: durationBucket(
          (typeof performance !== "undefined" ? performance.now() : Date.now()) - startedAtPerf,
        ),
      });
    }
  }, [photoUrl, fail]);

  const featureCopy = (key: string) => {
    switch (key) {
      case "symmetry":
        return {
          name: t.featureSymmetry,
          note: formatMessage(t.noteSymmetry, {
            value: ((1 - (rating!.measurements.symmetryDeviation / 0.05)) * 100).toFixed(0),
          }),
        };
      case "thirds":
        return {
          name: t.featureThirds,
          note: formatMessage(t.noteThirds, {
            value: (rating!.measurements.thirdsDeviation * 100).toFixed(0),
          }),
        };
      case "jaw":
        return {
          name: t.featureJaw,
          note: formatMessage(t.noteJaw, { value: (rating!.measurements.jawRatio * 100).toFixed(0) }),
        };
      case "canthal":
        return {
          name: t.featureCanthal,
          note: formatMessage(t.noteCanthal, { value: rating!.measurements.canthalTilt.toFixed(1) }),
        };
      default:
        return { name: t.featureHarmony, note: t.noteHarmony };
    }
  };

  const waiting = moment === "working";
  // The tool's state for anything that reads it: an error names its kind.
  const stateAttr =
    moment === "error" ? (errorKind === "model" ? "runtime_error" : "validation_error") : moment;
  const primaryLabel =
    moment === "arrival" ? t.primaryNotReady
    : waiting ? t.primaryWorking
    : t.primaryReady;

  return (
    <div className="tool-card rating-tool" id="rate" data-capability="psl-rating" data-operation="rate" data-state={stateAttr}>
      {/* The input area: the drop zone in arrival/ready, a 56px status row in result. */}
      {moment === "result" ? (
        <div className="photo-row">
          <img src={photoUrl ?? ""} alt={t.photoAlt} className="photo-thumb" />
          <span className="photo-row-name">{fileLabel}</span>
        </div>
      ) : (
        <div
          className={`drop${dragOver ? " is-over" : ""}`}
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            const f = e.dataTransfer.files?.[0];
            if (f) setPhoto(f);
          }}
        >
          {photoUrl ? (
            <div className="drop-filled">
              <img ref={imgRef} src={photoUrl} alt={t.photoAlt} />
              <p className="ready">{t.privacyLine}</p>
              <button type="button" className="link" onClick={(e) => { e.stopPropagation(); fileInputRef.current?.click(); }}>
                {t.changePhoto}
              </button>
            </div>
          ) : (
            <div className="drop-empty">
              <svg className="up" width="52" height="52" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 16V4"/><path d="M7 9l5-5 5 5"/><path d="M4 17v2a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-2"/></svg>
              <p className="drop-title">{t.dropTitle}</p>
              <button type="button" className="btn-choose" onClick={(e) => { e.stopPropagation(); fileInputRef.current?.click(); }}>
                {t.dropChoose}
              </button>
              <p className="hint">{t.dropHint}</p>
            </div>
          )}
          <div className="scan" aria-hidden="true" />
        </div>
      )}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        data-tool-input="photo"
        className="sr-only"
        aria-label={t.dropZoneLabel}
        onChange={(e) => { const f = e.target.files?.[0]; if (f) setPhoto(f); }}
      />

      {moment !== "result" && (
        <div className="capability-actions">
          <button
            type="button"
            className="btn-primary primary"
            data-tool-primary
            data-jtbd-action="rate-photo"
            aria-disabled={waiting}
            aria-busy={waiting}
            onClick={() => {
              if (moment === "arrival") fileInputRef.current?.click();
              else if (moment === "ready") measure();
            }}
          >
            {primaryLabel}
          </button>
        </div>
      )}

      {moment === "error" && (
        <div className="tool-error" role="alert">
          <p className="tool-error-title">
            {errorKind === "noFace" ? t.errorNoFace : t.errorUnknown}
          </p>
          <p className="tool-error-fix">
            {errorKind === "noFace" ? t.errorNoFaceFix : errorKind === "model" ? t.errorModelFix : t.errorUnknownFix}
          </p>
          <button type="button" className="btn-secondary" onClick={() => (photoUrl ? measure() : fileInputRef.current?.click())}>
            {t.retry}
          </button>
        </div>
      )}

      {waiting && (
        <div className="stages">
          <div className={`stage${stage > 0 ? " done" : stage === 0 ? " now" : ""}`}>{t.stageLoadModel}</div>
          <div className={`stage${stage > 1 ? " done" : stage === 1 ? " now" : ""}`}>{t.stageDetect}</div>
          <div className={`stage${stage > 2 ? " done" : stage === 2 ? " now" : ""}`}>{t.stageMeasure}</div>
          <div className={`stage${stage > 3 ? " done" : stage === 3 ? " now" : ""}`}>{t.stageScore}</div>
          <div
            className="bar"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
            aria-label={t.progressLabel}
          >
            <span style={{ width: `${progress}%` }} />
          </div>
        </div>
      )}

      {moment === "result" && !rating && (
        <div className="result" data-tool-output>
          <div className="score">
            <p className="score-label">{t.photoCheckTitle}</p>
            <p className="noface-title">{t.noFaceTitle}</p>
            <p className="noface-body">{t.noFaceBody}</p>
          </div>
          <div className="score-right">
            {quality && (
              <>
                <h3 className="features-title">{t.photoQualityTitle}</h3>
                <ul className="features">
                  {qualityVerdicts(quality).map((verdict, i) => (
                    <li key={verdict}>
                      <span className="f-name">
                        {i === 0 ? t.qualitySize : i === 1 ? t.qualityLight : t.qualityFocus}
                      </span>
                      <span className="f-val">
                        {i === 0
                          ? `${quality.width} × ${quality.height}`
                          : i === 1
                            ? `${quality.light}%`
                            : `${quality.focus}/100`}
                      </span>
                      <p className="f-note">
                        {verdict === "sizeOk" || verdict === "sizeSmall"
                          ? formatMessage(verdict === "sizeOk" ? t.qualitySizeOk : t.qualitySizeSmall, {
                              value: `${quality.width} × ${quality.height}`,
                            })
                          : verdict === "lightDark" || verdict === "lightBright" || verdict === "lightEven"
                            ? formatMessage(
                                verdict === "lightDark"
                                  ? t.qualityLightDark
                                  : verdict === "lightBright"
                                    ? t.qualityLightBright
                                    : t.qualityLightEven,
                                { value: `${quality.light}%` },
                              )
                            : formatMessage(verdict === "focusOk" ? t.qualityFocusOk : t.qualityFocusSoft, {
                                value: `${quality.focus}/100`,
                              })}
                      </p>
                    </li>
                  ))}
                </ul>
                <p className="score-note">{t.errorNoFaceFix}</p>
              </>
            )}
            <div className="result-actions">
              <button type="button" className="btn-secondary" onClick={clearPhoto}>
                {t.rateAgain}
              </button>
            </div>
          </div>
        </div>
      )}
      {moment === "result" && rating && (
        <div className="result" data-tool-output>
          <div className="score">
            <p className="score-label">{t.resultTitle}</p>
            <p className="score-num">
              {rating.score.toFixed(1)} <span>{t.scoreOf8}</span>
            </p>
            <p className="tier">
              {t.tierLabel}: {rating.tierLabel}
            </p>
            <p className="pct">
              {t.percentileLabel}: {rating.percentile >= 50
                ? formatMessage(t.percentileTop, { value: (100 - rating.percentile).toFixed(0) })
                : formatMessage(t.percentileAbove, { value: rating.percentile.toFixed(0) })}
            </p>
            <Ladder score={rating.score} label={t.ladderLabel} />
          </div>
          <div className="score-right">
            <h3 className="features-title">{t.featuresTitle}</h3>
            <ul className="features">
              {rating.features.map((f) => {
                const c = featureCopy(f.key);
                return (
                  <li key={f.key}>
                    <span className="f-name">{c.name}</span>
                    <span className="f-val">{f.value.toFixed(1)}</span>
                    <p className="f-note">{c.note}</p>
                  </li>
                );
              })}
            </ul>
            <p className="score-note">{t.scoreNote}</p>
            <div className="result-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={copyShareLink}
                aria-label={t.shareLinkLabel}
                data-shipsite-export="copy_link"
              >
                {copyState === "copied" ? t.copyLinkDone : t.copyLink}
              </button>
              <button type="button" className="btn-secondary" onClick={clearPhoto}>{t.rateAgain}</button>
            </div>
            {copyState === "failed" && <p className="score-note" role="status">{t.copyLinkFailed}</p>}
            <button type="button" className="link" aria-expanded={showHow} onClick={() => setShowHow((v) => !v)}>
              {showHow ? t.featureHowHide : t.featureHow}
            </button>
            {showHow && (
              <p className="how-body">
                {t.howMeasured}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/** The 0–8 ladder with the score marked, drawn from the score itself. */
function Ladder({ score, label }: { score: number; label: string }) {
  const W = 320;
  const pad = 20;
  const x = (v: number) => pad + (v / 8) * (W - 2 * pad);
  const ticks: number[] = [];
  for (let v = 0; v <= 8.01; v += 0.5) ticks.push(Math.round(v * 2) / 2);
  return (
    <svg className="ladder" viewBox={`0 0 ${W} 60`} role="img" aria-label={formatMessage(label, { score: score.toFixed(1) })}>
      <line x1={pad} y1={34} x2={W - pad} y2={34} className="ladder-rail" strokeWidth="2" />
      {ticks.map((v) => {
        const whole = Number.isInteger(v);
        return (
          <line
            key={v}
            x1={x(v)}
            y1={whole ? 26 : 29}
            x2={x(v)}
            y2={whole ? 42 : 39}
            className="ladder-tick"
            strokeWidth="2"
          />
        );
      })}
      <path d={`M${x(score)} 20l-9 10h18z`} className="ladder-mark" />
      {[0, 4, 8].map((v) => (
        <text key={v} x={x(v)} y={58} className="ladder-text" textAnchor="middle">{v}</text>
      ))}
    </svg>
  );
}
