// The words the site's own code writes, in every language the site serves.
//
// Page copy lives in content/*.json. Everything else a visitor reads comes
// from here: a tool's labels, buttons, placeholders, progress and result
// states, error messages and their fixes, aria-labels, the header's and the
// footer's own words. A component never writes a sentence inline.
//
// How a page uses it: the page (a server component) knows its language
// (the resolved locale's code, or siteConfig.language) and passes
// `uiStringsFor(language)` to its "use client" tool as a prop; the tool
// renders `t.someKey`. This module imports nothing, so a client component
// that does import it ships only these strings, never lib/site-config.json.
// A new language is then a data change: add its entry below and its pages
// under /{code}/, and no component changes.

/** Every string the site's own code uses, in the primary language. */
const primary = {
  // The rating tool: arrival state
  toolName: "PSL rating",
  dropLabel: "Add a front-facing photo",
  dropHint: "JPG or PNG, straight-on angle, even light.",
  dropChoose: "Choose a photo",
  dropTitle: "Drop a front-facing photo here",
  dropDragover: "Drop the photo here",
  privacyLine: "The photo is decoded and measured in the visitor's browser with the MediaPipe face landmarker task the page loads; the image is never uploaded, nothing is stored, and closing the tab erases it.",
  primaryNotReady: "Add a photo to rate",
  primaryReady: "Rate my face",
  primaryWorking: "Measuring…",
  changePhoto: "Change photo",
  removePhoto: "Remove photo",
  photoAlt: "The photo you chose, shown only in this tab",

  // Progress stages
  stageLoadModel: "Loading the face model",
  stageDetect: "Finding facial landmarks",
  stageMeasure: "Measuring proportions",
  stageScore: "Mapping to the 0–8 ladder",
  progressLabel: "Rating progress",

  // Result
  resultTitle: "Your PSL rating",
  scoreOf8: "/ 8",
  tierLabel: "Tier",
  percentileLabel: "Estimated percentile",
  ladderLabel: "The 0–8 PSL ladder, with your score marked",
  featuresTitle: "Feature breakdown",
  featureHow: "How this was measured",
  featureHowHide: "Hide how this was measured",
  scoreNote: "Scores use half-point steps. The same face under a different photo can land half a point away.",
  rateAgain: "Rate another photo",

  // Export: the result card can be copied as a share link
  copyLink: "Copy share link",
  copyLinkDone: "Share link copied",
  copyLinkFailed: "The link could not be copied — copy it from the address bar",
  shareLinkLabel: "Share link to this rating",
  exampleTitle: "Example result",
  exampleNote: "Produced by this tool from a real run — what you get looks like this.",
  exampleShow: "See an example result",
  exampleHide: "Hide the example",

  // No-face result: the photo answered, but there was no face to score
  photoCheckTitle: "Photo check",
  noFaceTitle: "No face found in this photo",
  noFaceBody:
    "Nothing in this frame could be measured as a face, so this photo has no score. Here is what the tool did read from the file, and what to change for the next one.",
  photoQualityTitle: "What the tool read from the file",
  qualitySize: "Resolution",
  qualitySizeOk: "{value} px — plenty for a face",
  qualitySizeSmall: "{value} px — small; a larger photo measures more reliably",
  qualityLight: "Light",
  qualityLightDark: "{value} average brightness — the face is in shadow",
  qualityLightEven: "{value} average brightness — evenly lit",
  qualityLightBright: "{value} average brightness — overexposed",
  qualityFocus: "Focus",
  qualityFocusOk: "{value} detail — sharp enough to measure",
  qualityFocusSoft: "{value} detail — soft; hold still and let the camera focus",

  // Errors
  errorNoFace: "No front-facing face found in this photo.",
  errorNoFaceFix: "Try a photo where the face fills most of the frame and looks straight at the camera.",
  errorTooLarge: "This file is over {limit}. Pick a smaller one.",
  errorNotImage: "That file is not an image. Choose a JPG or PNG photo.",
  errorModel: "The face model could not load.",
  errorModelFix: "Check your connection and try again — the model loads once, then everything runs on your device.",
  errorUnknown: "Something went wrong while measuring.",
  errorUnknownFix: "Try another photo, or the same photo again.",
  retry: "Try again",

  // Result wording and per-feature notes
  percentileTop: "top {value}%",
  percentileAbove: "above {value}% of the population",
  featureSymmetry: "Symmetry",
  featureThirds: "Facial thirds",
  featureJaw: "Jawline",
  featureCanthal: "Canthal tilt",
  featureHarmony: "Overall harmony",
  noteSymmetry: "The two halves deviate {value}% from the midline at this photo's angle.",
  noteThirds: "The three vertical bands run {value}% off equal thirds.",
  noteJaw: "Bigonial width is {value}% of bizygomatic width; the community ideal sits near 75%.",
  noteCanthal: "Your eye line tilts {value}° toward the outer corner; a slight positive tilt is considered good.",
  noteHarmony: "A weighted blend of the four measurements above, mapped onto the 0–8 ladder.",
  howMeasured: "The page finds 468 facial landmarks on your device, measures the proportions above as fractions of your face's own width and height, and maps each onto the 0–8 ladder. The mapping follows the community's conventions, not a clinical standard.",

  // Page chrome (home)
  faqTitle: "Questions about the PSL scale",
  closingTitle: "Rate a face now",
  closingLine: "The score lands in seconds, with a tier name and a percentile.",
  rateAgainLabel: "Rate my face now",

  // Aria
  dropZoneLabel: "Photo picker: choose or drop a front-facing photo",
  removePhotoLabel: "Remove the chosen photo",
} satisfies Record<string, string>;

export type UiStringKey = keyof typeof primary;
export type UiStrings = Record<UiStringKey, string>;

/** Each secondary language, keyed by its locale code ("es", "pt"). Written
 * for that market, not translated word for word: its examples, units and
 * genres are the ones its visitors know. A key left out shows the primary
 * text, which QA reports on that locale's pages. */
const translations: Record<string, Partial<UiStrings>> = {
};

/** The strings of one language, the primary text filling any key it lacks. */
export function uiStringsFor(language: string): UiStrings {
  const code = (language || "").trim().toLowerCase();
  const own = translations[code] ?? translations[code.split("-")[0]] ?? {};
  return { ...primary, ...own } as UiStrings;
}

/** Fill "{name}" slots: formatMessage(t.toolErrorTooLarge, { limit: "50 MB" }). */
export function formatMessage(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (slot, name: string) => (name in values ? String(values[name]) : slot));
}

/** A number as this language writes it (1,234.5 or 1.234,5). */
export function formatNumber(value: number, language: string, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(language || "en", options).format(value);
}

/** A price in its own currency, as this language writes it (R$ 29,90, 9,99 €). */
export function formatPrice(amount: number, currency: string, language: string): string {
  return new Intl.NumberFormat(language || "en", { style: "currency", currency }).format(amount);
}
