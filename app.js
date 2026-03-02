import { removeBackground } from 'https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.7.0/dist/index.mjs';

// ===== Elements =====
const screenWelcome = document.getElementById('screen-welcome');
const screenCamera = document.getElementById('screen-camera');
const screenReview = document.getElementById('screen-review');

const btnStart = document.getElementById('btn-start');
const btnBack = document.getElementById('btn-back');
const btnFlip = document.getElementById('btn-flip');
const btnCapture = document.getElementById('btn-capture');
const btnRetake = document.getElementById('btn-retake');
const btnRetake2 = document.getElementById('btn-retake2');
const btnDownload = document.getElementById('btn-download');

const video = document.getElementById('video');
const overlay = document.getElementById('overlay');
const canvasCapture = document.getElementById('canvas-capture');
const canvasFinal = document.getElementById('canvas-final');
const processingOverlay = document.getElementById('processing-overlay');
const processingText = document.querySelector('#processing-overlay p');

// ===== State =====
let stream = null;
let facingMode = 'user'; // front camera by default
let animFrameId = null;
let cameFromUpload = false;

// Output: 600x600px = 2" x 2" at 300 DPI
const OUTPUT_SIZE = 600;

// ===== Screen Navigation =====
function showScreen(screen) {
  [screenWelcome, screenCamera, screenReview].forEach(s => s.classList.remove('active'));
  screen.classList.add('active');
}

// ===== Camera =====
async function startCamera() {
  // Stop any existing stream
  stopCamera();

  const constraints = {
    video: {
      facingMode: facingMode,
      width: { ideal: 1280 },
      height: { ideal: 1280 },
    },
    audio: false,
  };

  try {
    stream = await navigator.mediaDevices.getUserMedia(constraints);
    video.srcObject = stream;
    await video.play();
    startOverlay();
    showScreen(screenCamera);
  } catch (err) {
    console.error('Camera error:', err);
    alert(
      'Unable to access camera. Please ensure you have granted camera permissions and are using HTTPS or localhost.'
    );
  }
}

function stopCamera() {
  if (stream) {
    stream.getTracks().forEach(t => t.stop());
    stream = null;
  }
  if (animFrameId) {
    cancelAnimationFrame(animFrameId);
    animFrameId = null;
  }
}

// ===== Guide Overlay =====
function startOverlay() {
  const ctx = overlay.getContext('2d');

  function draw() {
    const w = overlay.clientWidth;
    const h = overlay.clientHeight;

    // Skip drawing if element has no size yet (prevents negative radii)
    if (w <= 0 || h <= 0) {
      animFrameId = requestAnimationFrame(draw);
      return;
    }

    // Match canvas resolution to display size
    if (overlay.width !== w * 2 || overlay.height !== h * 2) {
      overlay.width = w * 2;
      overlay.height = h * 2;
    }
    ctx.setTransform(2, 0, 0, 2, 0, 0); // scale for retina

    ctx.clearRect(0, 0, w, h);

    // Determine the guide square (centered, as large as fits)
    const padding = 24;
    const squareSize = Math.max(0, Math.min(w, h) - padding * 2);
    const sx = (w - squareSize) / 2;
    const sy = (h - squareSize) / 2;

    // White mask outside the square (simulates white passport photo background)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    // Top
    ctx.fillRect(0, 0, w, sy);
    // Bottom
    ctx.fillRect(0, sy + squareSize, w, h - sy - squareSize);
    // Left
    ctx.fillRect(0, sy, sx, squareSize);
    // Right
    ctx.fillRect(sx + squareSize, sy, w - sx - squareSize, squareSize);

    // Square border
    ctx.strokeStyle = 'rgba(200, 200, 200, 0.8)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(sx, sy, squareSize, squareSize);

    // Face oval guide
    const ovalW = squareSize * 0.38;
    const ovalH = squareSize * 0.52;
    const ovalCx = sx + squareSize / 2;
    const ovalCy = sy + squareSize * 0.44;

    ctx.beginPath();
    ctx.ellipse(ovalCx, ovalCy, ovalW, ovalH, 0, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(37, 99, 235, 0.7)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Label font setup
    const labelFont = '500 10px Inter, sans-serif';
    const labelOffsetX = ovalW + 8;

    // Eye line
    const eyeY = sy + squareSize * 0.40;
    const eyeLineHalf = ovalW * 0.7;

    ctx.beginPath();
    ctx.moveTo(ovalCx - eyeLineHalf, eyeY);
    ctx.lineTo(ovalCx + eyeLineHalf, eyeY);
    ctx.strokeStyle = 'rgba(34, 197, 94, 0.6)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Eye markers
    const eyeSpacing = ovalW * 0.38;
    ctx.fillStyle = 'rgba(34, 197, 94, 0.6)';
    [ovalCx - eyeSpacing, ovalCx + eyeSpacing].forEach(ex => {
      ctx.beginPath();
      ctx.arc(ex, eyeY, 3, 0, Math.PI * 2);
      ctx.fill();
    });

    // Eye label
    ctx.font = labelFont;
    ctx.fillStyle = 'rgba(34, 197, 94, 0.8)';
    ctx.textAlign = 'left';
    ctx.fillText('Eyes', ovalCx + labelOffsetX, eyeY + 4);

    // Nose line
    const noseY = sy + squareSize * 0.54;
    ctx.beginPath();
    ctx.moveTo(ovalCx - ovalW * 0.2, noseY);
    ctx.lineTo(ovalCx + ovalW * 0.2, noseY);
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.5)';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.font = labelFont;
    ctx.fillStyle = 'rgba(251, 191, 36, 0.8)';
    ctx.textAlign = 'left';
    ctx.fillText('Nose', ovalCx + labelOffsetX, noseY + 4);

    // Mouth line
    const mouthY = sy + squareSize * 0.62;
    ctx.beginPath();
    ctx.moveTo(ovalCx - ovalW * 0.25, mouthY);
    ctx.lineTo(ovalCx + ovalW * 0.25, mouthY);
    ctx.strokeStyle = 'rgba(251, 146, 60, 0.5)';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.font = labelFont;
    ctx.fillStyle = 'rgba(251, 146, 60, 0.8)';
    ctx.textAlign = 'left';
    ctx.fillText('Mouth', ovalCx + labelOffsetX, mouthY + 4);

    // Chin line
    const chinY = sy + squareSize * 0.70;
    ctx.beginPath();
    ctx.moveTo(ovalCx - ovalW * 0.3, chinY);
    ctx.lineTo(ovalCx + ovalW * 0.3, chinY);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.font = labelFont;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.textAlign = 'left';
    ctx.fillText('Chin', ovalCx + labelOffsetX, chinY + 4);

    // Top of head line
    const headTopY = sy + squareSize * 0.14;
    ctx.beginPath();
    ctx.moveTo(ovalCx - ovalW * 0.3, headTopY);
    ctx.lineTo(ovalCx + ovalW * 0.3, headTopY);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.font = labelFont;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.textAlign = 'left';
    ctx.fillText('Top of head', ovalCx + labelOffsetX, headTopY + 4);

    // Corner brackets on the square
    const bracketLen = 20;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([]);

    drawBracket(ctx, sx, sy, bracketLen, 'tl');
    drawBracket(ctx, sx + squareSize, sy, bracketLen, 'tr');
    drawBracket(ctx, sx, sy + squareSize, bracketLen, 'bl');
    drawBracket(ctx, sx + squareSize, sy + squareSize, bracketLen, 'br');

    // Dimension label
    ctx.font = '500 11px Inter, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.textAlign = 'center';
    ctx.fillText('2" x 2"', sx + squareSize / 2, sy - 8);

    animFrameId = requestAnimationFrame(draw);
  }

  draw();
}

function drawBracket(ctx, x, y, len, corner) {
  ctx.beginPath();
  switch (corner) {
    case 'tl':
      ctx.moveTo(x + len, y);
      ctx.lineTo(x, y);
      ctx.lineTo(x, y + len);
      break;
    case 'tr':
      ctx.moveTo(x - len, y);
      ctx.lineTo(x, y);
      ctx.lineTo(x, y + len);
      break;
    case 'bl':
      ctx.moveTo(x + len, y);
      ctx.lineTo(x, y);
      ctx.lineTo(x, y - len);
      break;
    case 'br':
      ctx.moveTo(x - len, y);
      ctx.lineTo(x, y);
      ctx.lineTo(x, y - len);
      break;
  }
  ctx.stroke();
}

// ===== Background Removal (ML-based) =====
async function removeAndWhitenBackground(sourceCanvas) {
  // Get the image as a blob from the source canvas
  const blob = await new Promise(resolve => {
    sourceCanvas.toBlob(resolve, 'image/png');
  });

  if (processingText) {
    processingText.textContent = 'Loading AI model (first time may take a moment)...';
  }

  // Use ML model to get foreground-only image (transparent background)
  const fgBlob = await removeBackground(blob, {
    model: 'isnet_quint8',
    output: { format: 'image/png', type: 'foreground' },
    progress: (key, current, total) => {
      if (processingText && total > 0) {
        const pct = Math.round((current / total) * 100);
        if (key.includes('fetch')) {
          processingText.textContent = `Downloading model... ${pct}%`;
        } else {
          processingText.textContent = 'Removing background...';
        }
      }
    },
  });

  if (processingText) {
    processingText.textContent = 'Compositing on white background...';
  }

  // Load the foreground blob into an image
  const fgImg = await new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = URL.createObjectURL(fgBlob);
  });

  // Draw white background + foreground onto the final canvas
  const ctx = canvasFinal.getContext('2d');
  canvasFinal.width = OUTPUT_SIZE;
  canvasFinal.height = OUTPUT_SIZE;

  // White background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, OUTPUT_SIZE, OUTPUT_SIZE);

  // Draw the foreground (with transparency) on top
  ctx.drawImage(fgImg, 0, 0, OUTPUT_SIZE, OUTPUT_SIZE);

  // Clean up
  URL.revokeObjectURL(fgImg.src);
}

// ===== Capture =====
function capturePhoto() {
  // Flash effect
  const flash = document.createElement('div');
  flash.className = 'flash';
  document.body.appendChild(flash);
  flash.addEventListener('animationend', () => flash.remove());

  const vw = video.videoWidth;
  const vh = video.videoHeight;

  const cropSize = Math.min(vw, vh);
  const cropX = (vw - cropSize) / 2;
  const cropY = (vh - cropSize) / 2;

  canvasCapture.width = OUTPUT_SIZE;
  canvasCapture.height = OUTPUT_SIZE;
  const ctxCap = canvasCapture.getContext('2d');

  // If using front camera, mirror the image
  if (facingMode === 'user') {
    ctxCap.translate(OUTPUT_SIZE, 0);
    ctxCap.scale(-1, 1);
  }

  ctxCap.drawImage(
    video,
    cropX, cropY, cropSize, cropSize,
    0, 0, OUTPUT_SIZE, OUTPUT_SIZE
  );

  ctxCap.setTransform(1, 0, 0, 1, 0, 0);

  stopCamera();

  // Show original photo in review (no background removal yet)
  const ctxFinal = canvasFinal.getContext('2d');
  canvasFinal.width = OUTPUT_SIZE;
  canvasFinal.height = OUTPUT_SIZE;
  ctxFinal.drawImage(canvasCapture, 0, 0);

  showScreen(screenReview);

  screenReview.querySelectorAll('input[type="checkbox"]').forEach(cb => {
    cb.checked = false;
  });
}

// ===== Upload & Background Conversion =====
const btnUpload = document.getElementById('btn-upload');
const fileUpload = document.getElementById('file-upload');

btnUpload.addEventListener('click', () => {
  fileUpload.click();
});

fileUpload.addEventListener('change', async (e) => {
  let file = e.target.files[0];
  if (!file) return;
  fileUpload.value = '';

  // Convert HEIC/HEIF to JPEG (browsers can't decode HEIC natively)
  const name = file.name.toLowerCase();
  const isHeic = name.endsWith('.heic') || name.endsWith('.heif') || file.type === 'image/heic' || file.type === 'image/heif';
  if (isHeic) {
    processingOverlay.style.display = 'flex';
    if (processingText) processingText.textContent = 'Converting HEIC to JPEG...';
    try {
      const jpegBlob = await window.heic2any({ blob: file, toType: 'image/jpeg', quality: 0.95 });
      file = Array.isArray(jpegBlob) ? jpegBlob[0] : jpegBlob;
    } catch (err) {
      console.error('HEIC conversion error:', err);
      processingOverlay.style.display = 'none';
      alert('Could not convert HEIC file. Please try a JPEG or PNG image.');
      return;
    }
  }

  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    URL.revokeObjectURL(url);
    cameFromUpload = true;
    processUploadedImage(img);
  };
  img.onerror = () => {
    URL.revokeObjectURL(url);
    processingOverlay.style.display = 'none';
    alert('Could not load this image. Please try a different file.');
  };
  img.src = url;
});

function processUploadedImage(img) {
  // Draw uploaded image to capture canvas, center-cropped to square
  const sw = img.width;
  const sh = img.height;
  const cropSize = Math.min(sw, sh);
  const cropX = (sw - cropSize) / 2;
  const cropY = (sh - cropSize) / 2;

  canvasCapture.width = OUTPUT_SIZE;
  canvasCapture.height = OUTPUT_SIZE;
  const ctx = canvasCapture.getContext('2d');
  ctx.drawImage(img, cropX, cropY, cropSize, cropSize, 0, 0, OUTPUT_SIZE, OUTPUT_SIZE);

  // Show original in review (no background removal yet)
  const ctxFinal = canvasFinal.getContext('2d');
  canvasFinal.width = OUTPUT_SIZE;
  canvasFinal.height = OUTPUT_SIZE;
  ctxFinal.drawImage(canvasCapture, 0, 0);

  processingOverlay.style.display = 'none';
  showScreen(screenReview);

  screenReview.querySelectorAll('input[type="checkbox"]').forEach(cb => {
    cb.checked = false;
  });
}

// ===== Download =====
function downloadPhoto() {
  const link = document.createElement('a');
  link.download = 'passport-photo-2x2.jpg';

  canvasFinal.toBlob(
    blob => {
      link.href = URL.createObjectURL(blob);
      link.click();
      URL.revokeObjectURL(link.href);
    },
    'image/jpeg',
    0.95
  );
}

// ===== Event Listeners =====
btnStart.addEventListener('click', () => {
  startCamera();
});

btnBack.addEventListener('click', () => {
  stopCamera();
  showScreen(screenWelcome);
});

btnFlip.addEventListener('click', () => {
  facingMode = facingMode === 'user' ? 'environment' : 'user';
  startCamera();
});

let countdownTimer = null;
const countdownEl = document.getElementById('countdown');

btnCapture.addEventListener('click', () => {
  // If countdown already running, cancel it
  if (countdownTimer) {
    clearInterval(countdownTimer);
    countdownTimer = null;
    countdownEl.style.display = 'none';
    btnCapture.disabled = false;
    return;
  }

  btnCapture.disabled = true;
  cameFromUpload = false;
  let remaining = 5;

  countdownEl.textContent = remaining;
  countdownEl.style.display = '';
  // Re-trigger animation
  countdownEl.style.animation = 'none';
  countdownEl.offsetHeight; // force reflow
  countdownEl.style.animation = '';

  countdownTimer = setInterval(() => {
    remaining--;
    if (remaining > 0) {
      countdownEl.textContent = remaining;
      // Re-trigger pop animation
      countdownEl.style.animation = 'none';
      countdownEl.offsetHeight;
      countdownEl.style.animation = '';
    } else {
      clearInterval(countdownTimer);
      countdownTimer = null;
      countdownEl.style.display = 'none';
      btnCapture.disabled = false;
      capturePhoto();
    }
  }, 1000);
});

btnRetake.addEventListener('click', () => {
  if (cameFromUpload) {
    showScreen(screenWelcome);
  } else {
    startCamera();
  }
});

btnRetake2.addEventListener('click', () => {
  if (cameFromUpload) {
    showScreen(screenWelcome);
  } else {
    startCamera();
  }
});

btnDownload.addEventListener('click', () => {
  downloadPhoto();
});

// Download with white background (ML removal on demand)
const btnDownloadWhite = document.getElementById('btn-download-white');
btnDownloadWhite.addEventListener('click', async () => {
  processingOverlay.style.display = 'flex';
  if (processingText) processingText.textContent = 'Converting background to white...';

  try {
    await removeAndWhitenBackground(canvasCapture);

    processingOverlay.style.display = 'none';

    // Download the white-background version
    canvasFinal.toBlob(
      blob => {
        const link = document.createElement('a');
        link.download = 'passport-photo-2x2-white-bg.jpg';
        link.href = URL.createObjectURL(blob);
        link.click();
        URL.revokeObjectURL(link.href);
      },
      'image/jpeg',
      0.95
    );
  } catch (err) {
    console.error('Background removal error:', err);
    processingOverlay.style.display = 'none';
    alert('Background removal failed. Please try again.');
  }
});

// Handle orientation changes
window.addEventListener('resize', () => {
  if (screenCamera.classList.contains('active') && stream) {
    // Overlay redraws automatically via requestAnimationFrame
  }
});
