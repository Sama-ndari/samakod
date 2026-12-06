const DEFAULT_CONTENT = 'https://www.samandari.dev';
const BOX_SIZE = 12;
const BORDER = 4;
const THEME_KEY = 'samakod-theme';

const DOMAIN_PATTERN =
  /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z][a-z0-9-]*)+(\/[\w\-./?#%&+=]*)?$/i;
const OTHER_SCHEME_PATTERN = /^[a-z][a-z0-9+.-]*:\/\//i;

const btnTheme = document.getElementById('btn-theme');
const contentInput = document.getElementById('content-input');
const hintEl = document.getElementById('hint');
const canvas = document.getElementById('qr-canvas');
const btnGenerate = document.getElementById('btn-generate');
const btnDownload = document.getElementById('btn-download');

/**
 * @returns {string|null}
 */
function readStoredTheme() {
  try {
    return localStorage.getItem(THEME_KEY);
  } catch {
    return null;
  }
}

/**
 * @param {string} theme
 */
function storeTheme(theme) {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Storage unavailable (e.g. private mode); theme still applies for this session.
  }
}

/**
 * @param {string} theme
 */
function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
}

/** Applies the stored theme, falling back to the system preference. */
function initTheme() {
  const stored = readStoredTheme();
  if (stored === 'light' || stored === 'dark') {
    applyTheme(stored);
    return;
  }
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  applyTheme(prefersDark ? 'dark' : 'light');
}

/**
 * Switches between light and dark and remembers the choice.
 *
 * The swap is wrapped in a View Transition and revealed as a circle growing
 * out of the toggle button — the same treatment as Sama Apps. Browsers without
 * `startViewTransition`, and anyone who asked for reduced motion, get the
 * instant swap instead.
 */
function toggleTheme() {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  const apply = () => {
    applyTheme(next);
    storeTheme(next);
  };

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!document.startViewTransition || reduceMotion || !btnTheme) {
    apply();
    return;
  }

  const rect = btnTheme.getBoundingClientRect();
  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height / 2;
  // Radius out to the farthest corner, so the circle covers the whole page.
  const radius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y),
  );

  document
    .startViewTransition(apply)
    .ready.then(() => {
      document.documentElement.animate(
        {
          clipPath: [
            `circle(0px at ${x}px ${y}px)`,
            `circle(${radius}px at ${x}px ${y}px)`,
          ],
        },
        {
          duration: 550,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          pseudoElement: '::view-transition-new(root)',
        },
      );
    })
    .catch(() => {
      // A transition can be skipped (another one started, tab hidden); the
      // theme itself has already been applied by then.
    });
}

/**
 * @param {string} value
 * @returns {boolean}
 */
function looksLikeDomain(value) {
  if (/\s/.test(value) || !value.includes('.')) return false;
  return DOMAIN_PATTERN.test(value);
}

/**
 * @param {string} value
 * @returns {boolean}
 */
function isValidHttpUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Normalizes user input: validates http(s) URLs, auto-prefixes bare domains,
 * passes through plain text, numbers, and other schemes (tel:, mailto:, etc.).
 * @param {string} value
 * @returns {string|null}
 */
function prepareContent(value) {
  const trimmed = value.trim();
  if (!trimmed) return null;

  if (/^https?:\/\//i.test(trimmed)) {
    return isValidHttpUrl(trimmed) ? trimmed : null;
  }

  if (OTHER_SCHEME_PATTERN.test(trimmed)) {
    return trimmed;
  }

  if (looksLikeDomain(trimmed)) {
    const withScheme = `https://${trimmed}`;
    return isValidHttpUrl(withScheme) ? withScheme : trimmed;
  }

  return trimmed;
}

/**
 * @param {string} message
 * @param {boolean} isError
 */
function setHint(message, isError = false) {
  hintEl.textContent = message;
  hintEl.classList.toggle('is-error', isError);
}

/**
 * @returns {Promise<string>}
 */
function getContentForQr() {
  const content = prepareContent(contentInput.value);
  if (!content) {
    setHint('Enter text or a valid URL.', true);
    btnDownload.disabled = true;
    return Promise.reject(new Error('Invalid content'));
  }
  setHint(`Ready: ${content}`);
  return Promise.resolve(content);
}

/**
 * @param {string} content
 */
function renderQr(content) {
  if (typeof qrcode !== 'function') {
    throw new Error('QR library failed to load');
  }

  const qr = qrcode(0, 'M');
  qr.addData(content);
  qr.make();

  const moduleCount = qr.getModuleCount();
  const pixelSize = (moduleCount + BORDER * 2) * BOX_SIZE;
  canvas.width = pixelSize;
  canvas.height = pixelSize;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas is not supported');
  }

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, pixelSize, pixelSize);
  ctx.fillStyle = '#000000';

  for (let row = 0; row < moduleCount; row += 1) {
    for (let col = 0; col < moduleCount; col += 1) {
      if (!qr.isDark(row, col)) continue;
      ctx.fillRect(
        (col + BORDER) * BOX_SIZE,
        (row + BORDER) * BOX_SIZE,
        BOX_SIZE,
        BOX_SIZE
      );
    }
  }

  btnDownload.disabled = false;
}

async function generate() {
  try {
    const content = await getContentForQr();
    renderQr(content);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not generate QR code.';
    setHint(message, true);
    btnDownload.disabled = true;
  }
}

function downloadPng() {
  canvas.toBlob((blob) => {
    if (!blob) return;
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'samakod-qrcode.png';
    link.click();
    URL.revokeObjectURL(link.href);
  }, 'image/png');
}

contentInput.value = DEFAULT_CONTENT;
btnTheme.addEventListener('click', toggleTheme);
btnGenerate.addEventListener('click', generate);
btnDownload.addEventListener('click', downloadPng);
contentInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') generate();
});

initTheme();
generate();
