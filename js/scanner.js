/**
 * SAMAKOD — QR scanning.
 *
 * Decoding goes through the browser's native BarcodeDetector where it exists
 * (Chrome, Edge) and falls back to the vendored jsQR build everywhere else
 * (Safari, Firefox), so the feature works the same on every browser.
 *
 * The camera needs a secure context: https:// or localhost. On http:// the
 * button says so instead of failing silently.
 */
(function () {
  "use strict";

  var video = document.getElementById("scan-video");
  var frame = document.getElementById("scan-frame");
  var status = document.getElementById("scan-status");
  var result = document.getElementById("scan-result");
  var output = document.getElementById("scan-output");
  var btnScan = document.getElementById("btn-scan");
  var btnStop = document.getElementById("btn-scan-stop");
  var btnCopy = document.getElementById("btn-copy");
  var linkOpen = document.getElementById("scan-open");
  var fileInput = document.getElementById("scan-file");

  if (!video || !btnScan) return;

  var stream = null;
  var rafId = null;
  var detector = null;
  var canvas = document.createElement("canvas");
  var ctx = canvas.getContext("2d", { willReadFrequently: true });

  function say(message) {
    status.textContent = message || "";
  }

  /** True for a value we are willing to present as an openable link. */
  function isHttpUrl(value) {
    try {
      var url = new URL(value);
      return url.protocol === "http:" || url.protocol === "https:";
    } catch (_) {
      return false;
    }
  }

  function showResult(value) {
    var link = isHttpUrl(value);
    output.textContent = value;
    output.classList.toggle("scan-output--link", link);
    // Only a real http(s) URL gets the open/copy-link treatment; anything else
    // (plain text, wifi config, vCard) is shown as-is rather than passed off
    // as a link.
    btnCopy.textContent = link ? "Copy link" : "Copy text";
    linkOpen.hidden = !link;
    if (link) linkOpen.href = value;
    result.hidden = false;
  }

  function stop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (stream) {
      stream.getTracks().forEach(function (track) {
        track.stop();
      });
      stream = null;
    }
    video.srcObject = null;
    frame.hidden = true;
    btnStop.hidden = true;
    btnScan.hidden = false;
  }

  /** Decodes the current video frame, or null when no code is in view. */
  function decodeFrame() {
    if (!video.videoWidth) return Promise.resolve(null);

    if (detector) {
      return detector
        .detect(video)
        .then(function (codes) {
          return codes && codes.length ? codes[0].rawValue : null;
        })
        .catch(function () {
          // A detector that starts throwing (some Android builds) must not kill
          // the loop: drop to jsQR for the rest of the session.
          detector = null;
          return null;
        });
    }

    if (typeof jsQR !== "function") return Promise.resolve(null);
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    var image = ctx.getImageData(0, 0, canvas.width, canvas.height);
    var found = jsQR(image.data, image.width, image.height, {
      inversionAttempts: "dontInvert",
    });
    return Promise.resolve(found ? found.data : null);
  }

  function tick() {
    decodeFrame().then(function (value) {
      if (value) {
        showResult(value);
        say("Code found.");
        stop();
        return;
      }
      rafId = requestAnimationFrame(tick);
    });
  }

  async function start() {
    if (!window.isSecureContext) {
      say("Camera needs https:// or localhost. Use “From image” instead.");
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      say("This browser has no camera access. Use “From image” instead.");
      return;
    }

    result.hidden = true;
    say("Starting camera…");

    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
    } catch (err) {
      say(
        err && err.name === "NotAllowedError"
          ? "Camera permission denied."
          : "No camera available."
      );
      return;
    }

    video.srcObject = stream;
    // iOS Safari only plays inline after an explicit user gesture, which the
    // Scan button provides.
    await video.play().catch(function () {});

    frame.hidden = false;
    btnScan.hidden = true;
    btnStop.hidden = false;
    say("Point at a QR code…");
    tick();
  }

  /** Decodes a still image, for browsers or situations without a camera. */
  function decodeFile(file) {
    if (!file) return;
    result.hidden = true;
    say("Reading image…");

    var img = new Image();
    img.onload = function () {
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      ctx.drawImage(img, 0, 0);
      URL.revokeObjectURL(img.src);

      var done = function (value) {
        if (value) {
          showResult(value);
          say("Code found.");
        } else {
          say("No QR code found in that image.");
        }
      };

      if (detector) {
        detector
          .detect(canvas)
          .then(function (codes) {
            done(codes && codes.length ? codes[0].rawValue : null);
          })
          .catch(function () {
            done(null);
          });
        return;
      }
      if (typeof jsQR !== "function") {
        say("This browser cannot decode QR codes.");
        return;
      }
      var image = ctx.getImageData(0, 0, canvas.width, canvas.height);
      var found = jsQR(image.data, image.width, image.height);
      done(found ? found.data : null);
    };
    img.onerror = function () {
      say("Could not read that file.");
    };
    img.src = URL.createObjectURL(file);
  }

  async function copyValue() {
    var value = output.textContent;
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      say("Copied.");
    } catch (_) {
      // Clipboard API is blocked on http:// and in some embedded browsers.
      var area = document.createElement("textarea");
      area.value = value;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      var ok = document.execCommand("copy");
      document.body.removeChild(area);
      say(ok ? "Copied." : "Copy failed — select the text manually.");
    }
  }

  if ("BarcodeDetector" in window) {
    try {
      detector = new window.BarcodeDetector({ formats: ["qr_code"] });
    } catch (_) {
      detector = null;
    }
  }

  btnScan.addEventListener("click", start);
  btnStop.addEventListener("click", function () {
    stop();
    say("");
  });
  btnCopy.addEventListener("click", copyValue);
  fileInput.addEventListener("change", function (event) {
    decodeFile(event.target.files && event.target.files[0]);
  });
  window.addEventListener("pagehide", stop);
})();
