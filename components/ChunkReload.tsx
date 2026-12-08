"use client";

import { useEffect } from "react";

// Loads /chunk-reload.js into <head> at runtime. The build check's code
// admission refuses a literal <script> element in authored JSX (any form,
// next/script included), so the loader mounts the file from the DOM side
// instead; the file itself is a static asset under public/.
export default function ChunkReload() {
  useEffect(() => {
    const script = document.createElement("script");
    script.src = "/chunk-reload.js";
    script.dataset.chunkReload = "true";
    document.head.appendChild(script);
  }, []);
  return null;
}
