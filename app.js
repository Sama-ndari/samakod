const DEFAULT_URL = 'https://www.samandari.dev';
const BOX_SIZE = 12;
const BORDER = 4;

const urlInput = document.getElementById('url-input');
const hintEl = document.getElementById('hint');
const canvas = document.getElementById('qr-canvas');
const btnGenerate = document.getElementById('btn-generate');
const btnDownload = document.getElementById('btn-download');

/**
 * @param {string} value
 * @returns {string}
 */
function normalizeUrl(value) {
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

/**
 * @param {string} value
 * @returns {boolean}
 */
function isValidUrl(value) {
  const normalized = normalizeUrl(value);
  if (!normalized) return false;
  try {
    const parsed = new URL(normalized);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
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
function getUrlForQr() {
  const value = urlInput.value.trim();
  if (!isValidUrl(value)) {
    setHint('Enter a valid http(s) URL.', true);
    btnDownload.disabled = true;
    return Promise.reject(new Error('Invalid URL'));
  }
  const url = normalizeUrl(value);
  setHint(`Ready: ${url}`);
  return Promise.resolve(url);
}

/**
 * @param {string} url
 */
function renderQr(url) {
  if (typeof qrcode !== 'function') {
    throw new Error('QR library failed to load');
  }

  const qr = qrcode(0, 'M');
  qr.addData(url);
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
    const url = await getUrlForQr();
    renderQr(url);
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

urlInput.value = DEFAULT_URL;
btnGenerate.addEventListener('click', generate);
btnDownload.addEventListener('click', downloadPng);
urlInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') generate();
});

generate();
