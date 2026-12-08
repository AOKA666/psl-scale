"use client";

// The rating tool: one card, four moments (arrival / ready / working /
// error / result). The result REPLACES the input area inside the card —
// the drop zone collapses to one 56px status row — on desktop and phone.
// The photo never leaves the device: it is read with createObjectURL,
// drawn into an <img>, measured by FaceLandmarker in this tab, and the
// URL is revoked when it is cleared.

import { useCallback, useEffect, useRef, useState } from "react";
import { rate, type Pt, type Rating } from "@/lib/rating/engine";
import type { UiStrings } from "@/lib/ui-strings";
import { formatMessage } from "@/lib/ui-strings";

const MAX_BYTES = 50 * 1024 * 1024;
const WASM_PATH = "/runtime/mediapipe/wasm";
const MODEL_PATH = "/runtime/mediapipe/face_landmarker.task";

type Moment = "arrival" | "ready" | "working" | "error" | "result";

export default function RatingTool({ t }: { t: UiStrings }) {
  const [moment, setMoment] = useState<Moment>("arrival");
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [fileLabel, setFileLabel] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [stage, setStage] = useState(0); // 0..3 while working
  const [progress, setProgress] = useState(0);
  const [errorKind, setErrorKind] = useState<"noFace" | "model" | "unknown" | null>(null);
  const [rating, setRating] = useState<Rating | null>(null);
  const [showHow, setShowHow] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const landmarkerRef = useRef<any>(null);
  const urlRef = useRef<string | null>(null);

  const setPhoto = useCallback((file: File) => {
    setErrorKind(null);
    setRating(null);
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
    setErrorKind(null);
    setShowHow(false);
    setMoment("arrival");
  }, []);

  useEffect(() => () => { if (urlRef.current) URL.revokeObjectURL(urlRef.current); }, []);

  const fail = useCallback((kind: "noFace" | "model" | "unknown") => {
    setErrorKind(kind);
    setMoment("error");
  }, []);

  const measure = useCallback(async () => {
    const img = imgRef.current;
    if (!img || !photoUrl) return;
    setMoment("working");
    setStage(0);
    setProgress(4);
    try {
      const vision = await import("@mediapipe/tasks-vision");
      setProgress(14);
      if (!landmarkerRef.current) {
        const fileset = await vision.FilesetResolver.forVisionTasks(WASM_PATH);
        setProgress(30);
        try {
          landmarkerRef.current = await vision.FaceLandmarker.createFromOptions(fileset, {
            baseOptions: { modelAssetPath: MODEL_PATH, delegate: "GPU" },
            runningMode: "IMAGE",
            numFaces: 1,
          });
        } catch {
          landmarkerRef.current = await vision.FaceLandmarker.createFromOptions(fileset, {
            baseOptions: { modelAssetPath: MODEL_PATH, delegate: "CPU" },
            runningMode: "IMAGE",
            numFaces: 1,
          });
        }
        setProgress(58);
      }
      setStage(1);
      setProgress(68);
      const result = landmarkerRef.current.detect(img);
      const faces: Pt[][] = result?.faceLandmarks ?? [];
      setStage(2);
      setProgress(82);
      if (!faces.length) {
        fail("noFace");
        return;
      }
      const r = rate(faces[0]);
      setStage(3);
      setProgress(100);
      setRating(r);
      setMoment("result");
    } catch {
      fail("model");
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
  const primaryLabel =
    moment === "arrival" ? t.primaryNotReady
    : waiting ? t.primaryWorking
    : t.primaryReady;

  return (
    <div className="tool-card rating-tool" id="rate" data-tool-input data-state={moment}>
      {/* The input area: the drop zone in arrival/ready, a 56px status row in result. */}
      {moment === "result" ? (
        <div className="photo-row">
          <img src={photoUrl ?? ""} alt={t.photoAlt} className="photo-thumb" />
          <span className="photo-row-name">{fileLabel}</span>
          <button type="button" className="link" onClick={clearPhoto}>{t.rateAgain}</button>
        </div>
      ) : (
        <div
          className={`drop${dragOver ? " is-over" : ""}`}
          role="button"
          tabIndex={0}
          aria-label={t.dropZoneLabel}
          onClick={() => fileInputRef.current?.click()}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") fileInputRef.current?.click(); }}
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
              <svg className="up" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 16V4"/><path d="M7 9l5-5 5 5"/><path d="M4 17v2a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-2"/></svg>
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
        className="sr-only"
        aria-label={t.dropZoneLabel}
        onChange={(e) => { const f = e.target.files?.[0]; if (f) setPhoto(f); }}
      />

      {moment !== "result" && (
        <button
          type="button"
          className="btn-primary"
          data-tool-primary
          aria-disabled={moment === "arrival" || waiting}
          aria-busy={waiting}
          onClick={() => {
            if (moment === "arrival") fileInputRef.current?.click();
            else if (moment === "ready") measure();
          }}
        >
          {primaryLabel}
        </button>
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
              <button type="button" className="btn-secondary" onClick={clearPhoto}>{t.rateAgain}</button>
            </div>
            <button type="button" className="link" aria-expanded={showHow} onClick={() => setShowHow((v) => !v)}>
              {showHow ? t.exampleHide.replace(/example/i, "").trim() || t.featureHow : t.featureHow}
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
