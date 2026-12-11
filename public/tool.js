(function () {
  'use strict';

  var toolCard = document.querySelector('[data-resizer-tool]');
  if (!toolCard) return;

  var fileInput = document.getElementById('file-input');
  var dropZone = document.getElementById('drop-zone');
  var loadedStage = document.getElementById('loaded-stage');
  var selectedThumb = document.getElementById('selected-thumb');
  var selectedFileName = document.getElementById('selected-file-name');
  var selectedFileInfo = document.getElementById('selected-file-info');
  var selectedFileBadge = document.getElementById('selected-file-badge');
  var stageOutputTarget = document.getElementById('stage-output-target');
  var rotateBtn = document.getElementById('rotate-btn');
  var changeFileBtn = document.getElementById('change-file-btn');

  var stepEls = Array.prototype.slice.call(document.querySelectorAll('[data-studio-step]'));

  var sizeChips = Array.prototype.slice.call(document.querySelectorAll('.size-chip'));
  var customKbInput = document.getElementById('custom-kb');
  var widthInput = document.getElementById('width-input');
  var heightInput = document.getElementById('height-input');
  var ratioLockBtn = document.getElementById('ratio-lock-btn');
  var resetDimsBtn = document.getElementById('reset-dims-btn');
  var enhanceScanToggle = document.getElementById('enhance-scan-toggle');
  var resizeBtn = document.getElementById('resize-btn');
  var resizeBtnLabel = document.getElementById('resize-btn-label');

  var statusBanner = document.getElementById('status-banner');
  var resultCard = document.getElementById('result-card');
  var resultBadge = document.getElementById('result-badge');
  var resultBadgeText = document.getElementById('result-badge-text');
  var resultSavings = document.getElementById('result-savings');
  var beforeImg = document.getElementById('before-img');
  var afterImg = document.getElementById('after-img');
  var beforeStats = document.getElementById('before-stats');
  var afterStats = document.getElementById('after-stats');
  var resultNote = document.getElementById('result-note');
  var downloadBtn = document.getElementById('download-btn');
  var resetAllBtn = document.getElementById('reset-all-btn');

  // Preview mode controls (Side by Side vs Split Compare)
  var viewGridBtn = document.getElementById('view-grid-btn');
  var viewSplitBtn = document.getElementById('view-split-btn');
  var viewModeHint = document.getElementById('view-mode-hint');
  var previewGrid = document.getElementById('preview-grid');
  var splitCompareStage = document.getElementById('split-compare-stage');
  var splitViewport = document.getElementById('split-viewport');
  var splitRange = document.getElementById('split-range');
  var splitBeforeImg = document.getElementById('split-before-img');
  var splitAfterImg = document.getElementById('split-after-img');
  var splitBeforeStats = document.getElementById('split-before-stats');
  var splitAfterStats = document.getElementById('split-after-stats');

  var state = {
    file: null,
    image: null,
    origWidth: 0,
    origHeight: 0,
    origSizeBytes: 0,
    origUrl: null,
    resultUrl: null,
    keepRatio: true,
    viewMode: 'grid',
    targetKb: parseInt(toolCard.getAttribute('data-default-kb') || '50', 10)
  };

  var ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

  function formatBytes(bytes) {
    if (bytes < 1024) {
      return bytes + ' B';
    }
    var kb = bytes / 1024;
    if (kb < 1024) {
      return kb.toFixed(1) + ' KB';
    }
    return (kb / 1024).toFixed(2) + ' MB';
  }

  function getFormatLabel(file) {
    if (!file) return 'IMG';
    var name = (file.name || '').toLowerCase();
    if (file.type === 'image/png' || /\.png$/.test(name)) return 'PNG';
    if (file.type === 'image/webp' || /\.webp$/.test(name)) return 'WEBP';
    return 'JPG';
  }

  function setStudioStep(stepNumber) {
    if (!stepEls.length) return;
    stepEls.forEach(function (el) {
      var n = parseInt(el.getAttribute('data-studio-step'), 10);
      el.classList.toggle('is-done', n < stepNumber);
      el.classList.toggle('is-active', n === stepNumber);
    });
  }

  function showStatus(message, type) {
    statusBanner.textContent = message;
    statusBanner.className = 'status-banner ' + (type === 'warning' ? 'is-warning' : 'is-error');
    statusBanner.hidden = false;
  }

  function clearStatus() {
    statusBanner.hidden = true;
    statusBanner.textContent = '';
  }

  function revokeUrl(url) {
    if (url) {
      try {
        URL.revokeObjectURL(url);
      } catch (e) {
        // Ignore revoke errors
      }
    }
  }

  function updateStageTargetReadout() {
    if (!stageOutputTarget) return;
    var kbVal = parseInt(customKbInput.value || String(state.targetKb), 10);
    var kbText = !isNaN(kbVal) && kbVal > 0 ? kbVal + ' KB JPG' : 'Auto JPG';
    var reqW = parseInt(widthInput.value, 10);
    var reqH = parseInt(heightInput.value, 10);

    var dimText = 'Auto dimensions';
    if (state.origWidth && state.origHeight) {
      if (!isNaN(reqW) && reqW > 0 && !isNaN(reqH) && reqH > 0) {
        dimText = reqW + ' \u00D7 ' + reqH + ' px';
      } else if (!isNaN(reqW) && reqW > 0) {
        dimText = reqW + ' \u00D7 ' + Math.max(1, Math.round((reqW * state.origHeight) / state.origWidth)) + ' px';
      } else if (!isNaN(reqH) && reqH > 0) {
        dimText = Math.max(1, Math.round((reqH * state.origWidth) / state.origHeight)) + ' \u00D7 ' + reqH + ' px';
      }
    }
    stageOutputTarget.textContent = dimText + ' \u00B7 ' + kbText;
  }

  function setTargetKb(kb, source) {
    var parsed = parseInt(kb, 10);
    if (!isNaN(parsed) && parsed > 0) {
      state.targetKb = parsed;
    }

    sizeChips.forEach(function (chip) {
      var chipVal = parseInt(chip.getAttribute('data-kb'), 10);
      var active = !isNaN(parsed) && chipVal === parsed;
      chip.classList.toggle('is-active', active);
      chip.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    if (source !== 'input' && !isNaN(parsed) && parsed > 0) {
      customKbInput.value = String(parsed);
    }

    updateStageTargetReadout();
  }

  setTargetKb(state.targetKb, 'init');
  setStudioStep(1);

  if (ratioLockBtn) {
    ratioLockBtn.addEventListener('click', function () {
      state.keepRatio = !state.keepRatio;
      ratioLockBtn.setAttribute('aria-pressed', state.keepRatio ? 'true' : 'false');
      ratioLockBtn.title = state.keepRatio ? 'Aspect ratio locked' : 'Aspect ratio unlocked';
    });
  }

  function setPreviewMode(mode) {
    state.viewMode = mode === 'split' ? 'split' : 'grid';
    var isSplit = state.viewMode === 'split';

    if (viewGridBtn) {
      viewGridBtn.classList.toggle('is-active', !isSplit);
      viewGridBtn.setAttribute('aria-pressed', !isSplit ? 'true' : 'false');
    }
    if (viewSplitBtn) {
      viewSplitBtn.classList.toggle('is-active', isSplit);
      viewSplitBtn.setAttribute('aria-pressed', isSplit ? 'true' : 'false');
    }
    if (previewGrid) previewGrid.hidden = isSplit;
    if (splitCompareStage) splitCompareStage.hidden = !isSplit;
    if (viewModeHint) {
      viewModeHint.textContent = isSplit
        ? 'Drag the slider left or right to compare sharpness.'
        : 'Compare original and JPG output side by side.';
    }
  }

  if (viewGridBtn) {
    viewGridBtn.addEventListener('click', function () {
      setPreviewMode('grid');
    });
  }
  if (viewSplitBtn) {
    viewSplitBtn.addEventListener('click', function () {
      setPreviewMode('split');
    });
  }
  if (splitRange && splitViewport) {
    splitRange.addEventListener('input', function () {
      splitViewport.style.setProperty('--split-pos', splitRange.value + '%');
    });
  }

  function updateStageReadout() {
    if (!state.file || !state.image) return;
    if (selectedFileBadge) {
      selectedFileBadge.textContent = getFormatLabel(state.file);
    }
    selectedFileName.textContent = state.file.name || 'selected-image';
    selectedFileInfo.textContent =
      formatBytes(state.origSizeBytes) + ' \u00B7 ' + state.origWidth + ' \u00D7 ' + state.origHeight + ' px';
    widthInput.placeholder = String(state.origWidth);
    heightInput.placeholder = String(state.origHeight);
    updateStageTargetReadout();
  }

  function resetToolToEmpty() {
    clearStatus();
    revokeUrl(state.origUrl);
    revokeUrl(state.resultUrl);
    state.file = null;
    state.image = null;
    state.origWidth = 0;
    state.origHeight = 0;
    state.origSizeBytes = 0;
    state.origUrl = null;
    state.resultUrl = null;

    widthInput.value = '';
    heightInput.value = '';
    widthInput.placeholder = 'Auto';
    heightInput.placeholder = 'Auto';

    if (selectedThumb) selectedThumb.src = '';
    if (loadedStage) loadedStage.hidden = true;
    dropZone.hidden = false;
    resultCard.hidden = true;
    setStudioStep(1);
    updateStageTargetReadout();
  }

  if (resetAllBtn) {
    resetAllBtn.addEventListener('click', function () {
      resetToolToEmpty();
      dropZone.focus();
    });
  }

  function loadSelectedFile(file) {
    clearStatus();
    if (!file) return;

    var extMatch = /\.(jpe?g|png|webp)$/i.test(file.name || '');
    if (ALLOWED_TYPES.indexOf(file.type) === -1 && !extMatch) {
      showStatus('Please choose a JPG, PNG, or WebP image file.', 'error');
      return;
    }

    var objectUrl = URL.createObjectURL(file);
    var img = new Image();

    img.onload = function () {
      revokeUrl(state.origUrl);
      revokeUrl(state.resultUrl);
      state.resultUrl = null;

      state.file = file;
      state.image = img;
      state.origWidth = img.naturalWidth || img.width;
      state.origHeight = img.naturalHeight || img.height;
      state.origSizeBytes = file.size;
      state.origUrl = objectUrl;

      if (selectedThumb) {
        selectedThumb.src = objectUrl;
        selectedThumb.alt = 'Preview of ' + (file.name || 'selected image');
      }
      updateStageReadout();

      dropZone.hidden = true;
      if (loadedStage) loadedStage.hidden = false;
      resultCard.hidden = true;
      setStudioStep(2);
    };

    img.onerror = function () {
      revokeUrl(objectUrl);
      showStatus('This image could not be read. Please try a different JPG, PNG, or WebP file.', 'error');
    };

    img.src = objectUrl;
  }

  function rotateLoadedImage() {
    if (!state.image || !state.file) return;
    clearStatus();

    var srcW = state.origWidth;
    var srcH = state.origHeight;
    var rotCanvas = document.createElement('canvas');
    rotCanvas.width = srcH;
    rotCanvas.height = srcW;
    var ctx = rotCanvas.getContext('2d');
    if (!ctx) return;

    ctx.translate(srcH / 2, srcW / 2);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(state.image, -srcW / 2, -srcH / 2);

    var mime = state.file.type === 'image/png' ? 'image/png' : 'image/jpeg';
    rotCanvas.toBlob(
      function (blob) {
        if (!blob) return;
        var nextUrl = URL.createObjectURL(blob);
        var nextImg = new Image();
        nextImg.onload = function () {
          revokeUrl(state.origUrl);
          revokeUrl(state.resultUrl);
          state.resultUrl = null;

          state.image = nextImg;
          state.origWidth = nextImg.naturalWidth || srcH;
          state.origHeight = nextImg.naturalHeight || srcW;
          state.origUrl = nextUrl;

          if (selectedThumb) {
            selectedThumb.src = nextUrl;
          }
          if (widthInput.value || heightInput.value) {
            var oldW = widthInput.value;
            widthInput.value = heightInput.value;
            heightInput.value = oldW;
          }
          updateStageReadout();
          resultCard.hidden = true;
          setStudioStep(2);
        };
        nextImg.src = nextUrl;
      },
      mime,
      0.96
    );
  }

  dropZone.addEventListener('click', function () {
    fileInput.click();
  });

  dropZone.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fileInput.click();
    }
  });

  if (changeFileBtn) {
    changeFileBtn.addEventListener('click', function () {
      fileInput.click();
    });
  }

  if (rotateBtn) {
    rotateBtn.addEventListener('click', function () {
      rotateLoadedImage();
    });
  }

  fileInput.addEventListener('change', function () {
    if (fileInput.files && fileInput.files[0]) {
      loadSelectedFile(fileInput.files[0]);
      fileInput.value = '';
    }
  });

  dropZone.addEventListener('dragover', function (e) {
    e.preventDefault();
    dropZone.classList.add('is-dragover');
  });

  dropZone.addEventListener('dragleave', function () {
    dropZone.classList.remove('is-dragover');
  });

  dropZone.addEventListener('drop', function (e) {
    e.preventDefault();
    dropZone.classList.remove('is-dragover');
    if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
      loadSelectedFile(e.dataTransfer.files[0]);
    }
  });

  // Clipboard paste support (Ctrl+V / Cmd+V)
  document.addEventListener('paste', function (e) {
    if (!e.clipboardData || !e.clipboardData.items) return;
    var activeTag = document.activeElement && document.activeElement.tagName;
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return;

    var items = e.clipboardData.items;
    for (var i = 0; i < items.length; i++) {
      if (items[i].type && items[i].type.indexOf('image/') === 0) {
        var pastedFile = items[i].getAsFile();
        if (pastedFile) {
          loadSelectedFile(pastedFile);
          break;
        }
      }
    }
  });

  sizeChips.forEach(function (chip) {
    chip.addEventListener('click', function () {
      clearStatus();
      setTargetKb(chip.getAttribute('data-kb'), 'chip');
    });
  });

  customKbInput.addEventListener('input', function () {
    clearStatus();
    var raw = customKbInput.value.trim();
    if (!raw) {
      sizeChips.forEach(function (c) {
        c.classList.remove('is-active');
        c.setAttribute('aria-pressed', 'false');
      });
      state.targetKb = 0;
      updateStageTargetReadout();
      return;
    }
    setTargetKb(raw, 'input');
  });

  widthInput.addEventListener('input', function () {
    if (state.keepRatio && state.origWidth && state.origHeight) {
      var w = parseInt(widthInput.value, 10);
      if (!isNaN(w) && w > 0) {
        heightInput.value = String(Math.max(1, Math.round((w * state.origHeight) / state.origWidth)));
      } else if (!widthInput.value.trim()) {
        heightInput.value = '';
      }
    }
    updateStageTargetReadout();
  });

  heightInput.addEventListener('input', function () {
    if (state.keepRatio && state.origWidth && state.origHeight) {
      var h = parseInt(heightInput.value, 10);
      if (!isNaN(h) && h > 0) {
        widthInput.value = String(Math.max(1, Math.round((h * state.origWidth) / state.origHeight)));
      } else if (!heightInput.value.trim()) {
        widthInput.value = '';
      }
    }
    updateStageTargetReadout();
  });

  if (resetDimsBtn) {
    resetDimsBtn.addEventListener('click', function () {
      widthInput.value = '';
      heightInput.value = '';
      updateStageTargetReadout();
    });
  }

  // Builds a pre-flattened white-background source canvas, optionally whitening dim paper backgrounds for signatures
  function buildSourceCanvas(img, enhanceScan) {
    var srcW = img.naturalWidth || img.width;
    var srcH = img.naturalHeight || img.height;
    var canvas = document.createElement('canvas');
    canvas.width = srcW;
    canvas.height = srcH;
    var ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas is not supported in this browser.');
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, srcW, srcH);
    ctx.drawImage(img, 0, 0, srcW, srcH);

    if (enhanceScan) {
      var imgData = ctx.getImageData(0, 0, srcW, srcH);
      var data = imgData.data;

      // Sample paper brightness using high percentile luminance
      var hist = new Uint32Array(256);
      var step = Math.max(1, Math.floor((srcW * srcH) / 60000));
      for (var p = 0; p < data.length; p += 4 * step) {
        var lum = Math.round(0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2]);
        hist[lum]++;
      }

      var totalSamples = 0;
      for (var h = 0; h < 256; h++) totalSamples += hist[h];
      var acc = 0;
      var paperLum = 215;
      var targetRank = Math.floor(totalSamples * 0.72);
      for (var k = 0; k < 256; k++) {
        acc += hist[k];
        if (acc >= targetRank) {
          paperLum = Math.max(145, Math.min(242, k - 8));
          break;
        }
      }

      var blackPoint = Math.min(48, Math.floor(paperLum * 0.25));
      var span = Math.max(40, paperLum - blackPoint);

      for (var i = 0; i < data.length; i += 4) {
        var r = data[i];
        var g = data[i + 1];
        var b = data[i + 2];
        var pixelLum = 0.299 * r + 0.587 * g + 0.114 * b;

        if (pixelLum >= paperLum) {
          data[i] = 255;
          data[i + 1] = 255;
          data[i + 2] = 255;
        } else {
          var gain = 255 / span;
          data[i] = Math.max(0, Math.min(255, Math.round((r - blackPoint) * gain)));
          data[i + 1] = Math.max(0, Math.min(255, Math.round((g - blackPoint) * gain)));
          data[i + 2] = Math.max(0, Math.min(255, Math.round((b - blackPoint) * gain)));
        }
      }

      ctx.putImageData(imgData, 0, 0);
    }

    return canvas;
  }

  function renderJpegBlob(srcCanvas, targetW, targetH, quality) {
    return new Promise(function (resolve, reject) {
      var w = Math.max(1, Math.round(targetW));
      var h = Math.max(1, Math.round(targetH));

      var curCanvas = srcCanvas;
      while (curCanvas.width * 0.5 > w && curCanvas.height * 0.5 > h) {
        var nextW = Math.max(w, Math.floor(curCanvas.width * 0.5));
        var nextH = Math.max(h, Math.floor(curCanvas.height * 0.5));
        var stepCanvas = document.createElement('canvas');
        stepCanvas.width = nextW;
        stepCanvas.height = nextH;
        var stepCtx = stepCanvas.getContext('2d');
        stepCtx.imageSmoothingEnabled = true;
        stepCtx.imageSmoothingQuality = 'high';
        stepCtx.drawImage(curCanvas, 0, 0, nextW, nextH);
        curCanvas = stepCanvas;
      }

      var finalCanvas = document.createElement('canvas');
      finalCanvas.width = w;
      finalCanvas.height = h;
      var finalCtx = finalCanvas.getContext('2d');
      finalCtx.fillStyle = '#FFFFFF';
      finalCtx.fillRect(0, 0, w, h);
      finalCtx.imageSmoothingEnabled = true;
      finalCtx.imageSmoothingQuality = 'high';
      finalCtx.drawImage(curCanvas, 0, 0, w, h);

      finalCanvas.toBlob(
        function (blob) {
          if (!blob) {
            reject(new Error('Could not encode JPEG image.'));
            return;
          }
          resolve(blob);
        },
        'image/jpeg',
        quality
      );
    });
  }

  async function findBestQuality(srcCanvas, w, h, targetBytes, minQ, maxQ) {
    var highBlob = await renderJpegBlob(srcCanvas, w, h, maxQ);
    if (highBlob.size <= targetBytes) {
      return { blob: highBlob, quality: maxQ, fits: true };
    }

    var lowBlob = await renderJpegBlob(srcCanvas, w, h, minQ);
    if (lowBlob.size > targetBytes) {
      return { blob: lowBlob, quality: minQ, fits: false };
    }

    var lo = minQ;
    var hi = maxQ;
    var bestBlob = lowBlob;
    var bestQ = minQ;

    for (var i = 0; i < 8; i++) {
      var mid = (lo + hi) / 2;
      var midBlob = await renderJpegBlob(srcCanvas, w, h, mid);
      if (midBlob.size <= targetBytes) {
        bestBlob = midBlob;
        bestQ = mid;
        lo = mid;
      } else {
        hi = mid;
      }
    }

    return { blob: bestBlob, quality: bestQ, fits: true };
  }

  async function compressToTarget(srcCanvas, startW, startH, targetBytes) {
    var attempt = await findBestQuality(srcCanvas, startW, startH, targetBytes, 0.2, 0.96);
    if (attempt.fits) {
      return {
        blob: attempt.blob,
        quality: attempt.quality,
        width: startW,
        height: startH,
        fits: true,
        shrunk: false
      };
    }

    var scale = 0.85;
    var lastCandidate = { blob: attempt.blob, quality: attempt.quality, width: startW, height: startH };

    while (scale >= 0.08) {
      var nextW = Math.max(24, Math.round(startW * scale));
      var nextH = Math.max(24, Math.round(startH * scale));

      if (nextW === lastCandidate.width && nextH === lastCandidate.height) {
        scale *= 0.82;
        continue;
      }

      var scaledAttempt = await findBestQuality(srcCanvas, nextW, nextH, targetBytes, 0.25, 0.95);
      lastCandidate = { blob: scaledAttempt.blob, quality: scaledAttempt.quality, width: nextW, height: nextH };

      if (scaledAttempt.fits) {
        return {
          blob: scaledAttempt.blob,
          quality: scaledAttempt.quality,
          width: nextW,
          height: nextH,
          fits: true,
          shrunk: true
        };
      }

      if (nextW <= 24 && nextH <= 24) break;
      scale *= 0.84;
    }

    var minAttempt = await findBestQuality(srcCanvas, lastCandidate.width, lastCandidate.height, targetBytes, 0.05, 0.25);
    return {
      blob: minAttempt.blob,
      quality: minAttempt.quality,
      width: lastCandidate.width,
      height: lastCandidate.height,
      fits: minAttempt.fits,
      shrunk: lastCandidate.width !== startW || lastCandidate.height !== startH
    };
  }

  function getOutputFilename(originalName, kb) {
    var base = (originalName || 'image').replace(/\.[^/.]+$/, '');
    base = base.replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || 'resized-image';
    return base + '-' + kb + 'kb.jpg';
  }

  resizeBtn.addEventListener('click', async function () {
    clearStatus();

    if (!state.file || !state.image) {
      showStatus('Please choose or drop an image first.', 'error');
      return;
    }

    var kbVal = parseInt(customKbInput.value || String(state.targetKb), 10);
    if (isNaN(kbVal) || kbVal < 1 || kbVal > 10000) {
      showStatus('Please enter a valid target size between 1 KB and 10000 KB.', 'error');
      customKbInput.focus();
      return;
    }

    var reqW = parseInt(widthInput.value, 10);
    var reqH = parseInt(heightInput.value, 10);
    var startW = state.origWidth;
    var startH = state.origHeight;

    if (!isNaN(reqW) && reqW > 0 && !isNaN(reqH) && reqH > 0) {
      startW = reqW;
      startH = reqH;
    } else if (!isNaN(reqW) && reqW > 0) {
      startW = reqW;
      startH = Math.max(1, Math.round((reqW * state.origHeight) / state.origWidth));
    } else if (!isNaN(reqH) && reqH > 0) {
      startH = reqH;
      startW = Math.max(1, Math.round((reqH * state.origWidth) / state.origHeight));
    }

    if (startW > 6000 || startH > 6000) {
      showStatus('Width and height must be 6000 px or smaller.', 'error');
      return;
    }

    resizeBtn.disabled = true;
    resizeBtn.classList.add('is-loading');
    if (resizeBtnLabel) resizeBtnLabel.textContent = 'Resizing...';

    try {
      var enhanceScan = Boolean(enhanceScanToggle && enhanceScanToggle.checked);
      var srcCanvas = buildSourceCanvas(state.image, enhanceScan);
      var targetBytes = kbVal * 1024;
      var result = await compressToTarget(srcCanvas, startW, startH, targetBytes);

      revokeUrl(state.resultUrl);
      state.resultUrl = URL.createObjectURL(result.blob);

      var beforeLabel =
        formatBytes(state.origSizeBytes) + ' \u00B7 ' + state.origWidth + ' \u00D7 ' + state.origHeight + ' px';
      var afterLabel =
        formatBytes(result.blob.size) + ' \u00B7 ' + result.width + ' \u00D7 ' + result.height + ' px';

      beforeImg.src = state.origUrl;
      afterImg.src = state.resultUrl;
      beforeStats.textContent = beforeLabel;
      afterStats.textContent = afterLabel;

      if (splitBeforeImg) splitBeforeImg.src = state.origUrl;
      if (splitAfterImg) splitAfterImg.src = state.resultUrl;
      if (splitBeforeStats) splitBeforeStats.textContent = 'Before: ' + beforeLabel;
      if (splitAfterStats) splitAfterStats.textContent = 'After (JPG): ' + afterLabel;
      if (splitRange && splitViewport) {
        splitRange.value = '50';
        splitViewport.style.setProperty('--split-pos', '50%');
      }

      downloadBtn.href = state.resultUrl;
      downloadBtn.download = getOutputFilename(state.file.name, kbVal);

      var qualityPct = Math.round((result.quality || 0.9) * 100);
      if (resultSavings) {
        if (result.blob.size < state.origSizeBytes) {
          var pct = Math.round(((state.origSizeBytes - result.blob.size) / state.origSizeBytes) * 100);
          resultSavings.textContent =
            (pct > 0 ? pct + '% smaller' : 'Optimized') +
            ' \u00B7 ' +
            qualityPct +
            '% JPG quality' +
            (enhanceScan ? ' \u00B7 Clean paper boost' : '');
        } else {
          resultSavings.textContent =
            'Standard JPG \u00B7 ' +
            qualityPct +
            '% quality' +
            (enhanceScan ? ' \u00B7 Clean paper boost' : '');
        }
      }

      var badgeLabel =
        formatBytes(result.blob.size) + (result.fits ? ' \u00B7 Under ' + kbVal + ' KB' : ' \u00B7 Above ' + kbVal + ' KB');
      if (resultBadgeText) {
        resultBadgeText.textContent = badgeLabel;
      } else {
        resultBadge.textContent = badgeLabel;
      }

      if (result.fits) {
        resultBadge.className = 'size-badge is-success';
        resultNote.textContent = result.shrunk
          ? 'Dimensions were adjusted slightly to keep your image clear while fitting under ' + kbVal + ' KB.'
          : 'Saved as a clean JPG at the highest quality that fits under ' + kbVal + ' KB.';
      } else {
        resultBadge.className = 'size-badge is-warning';
        resultNote.textContent =
          'We could not reach ' +
          kbVal +
          ' KB even at minimum size (' +
          formatBytes(result.blob.size) +
          ' is the smallest possible). Try a slightly higher target KB, or crop empty space around your photo first.';
        showStatus(
          'Target of ' +
            kbVal +
            ' KB could not be reached for this image. Try a slightly higher KB target such as ' +
            Math.max(kbVal + 5, Math.ceil(result.blob.size / 1024) + 1) +
            ' KB.',
          'warning'
        );
      }

      resultCard.hidden = false;
      setStudioStep(3);
      resultCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } catch (err) {
      showStatus('Something went wrong while resizing this image. Please try another file.', 'error');
    } finally {
      resizeBtn.disabled = false;
      resizeBtn.classList.remove('is-loading');
      if (resizeBtnLabel) resizeBtnLabel.textContent = 'Resize Image';
    }
  });
})();
