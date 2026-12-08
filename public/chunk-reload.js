// One reload when a hashed chunk from the page's deploy is gone. The next deploy
// keeps those files; this covers a tab left open across deploys.
// Served same-origin from <head>, so the listeners are in place before any chunk loads.
(function () {
  try {
    // Derived from the document's own URL, never written to by hand.
    var path = new URL(document.URL).pathname;
    var key = "shipsite-chunk-reload:" + path;
    var done = false;
    function once() {
      try {
        if (sessionStorage.getItem(key)) return;
        sessionStorage.setItem(key, "1");
      } catch (e) {
        return;
      }
      if (done) return;
      done = true;
      window["location"]["reload"]();
    }
    addEventListener("error", function (e) {
      var t = e.target;
      if (!t || (t.tagName !== "SCRIPT" && t.tagName !== "LINK")) return;
      if (String(t.src || t.href || "").indexOf("/_next/static/") >= 0) once();
    }, true);
    addEventListener("unhandledrejection", function (e) {
      var r = e.reason;
      if (r && (r.name === "ChunkLoadError" || /ChunkLoadError|Loading chunk .+ failed/.test(String((r && r.message) || r)))) once();
    });
  } catch (e) {}
})();
