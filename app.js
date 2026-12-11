const canvas = document.querySelector("#icon-canvas");
const context = canvas.getContext("2d");
const backgroundMode = document.querySelector("#background-mode");
const backgroundColor = document.querySelector("#background-color");
const middleColor = document.querySelector("#middle-color");
const endColor = document.querySelector("#end-color");
const foregroundColor = document.querySelector("#foreground-color");
const textInput = document.querySelector("#icon-text");
const zoomInput = document.querySelector("#zoom");
const zoomNumber = document.querySelector("#zoom-number");
const rotationInput = document.querySelector("#rotation");
const rotationNumber = document.querySelector("#rotation-number");
const fileInput = document.querySelector("#svg-file");
const fileStatus = document.querySelector("#file-status");
const exportStatus = document.querySelector("#export-status");
const donwloadFormatSelector = document.querySelector('#format-selector')

let activeContent = "text";
let importedPaths = [];
let svgViewBox = { x: 0, y: 0, width: 512, height: 512 };

function roundedSquarePath() {
  const radius = 116;
  const path = new Path2D();
  path.moveTo(radius, 0);
  path.lineTo(512 - radius, 0);
  path.quadraticCurveTo(512, 0, 512, radius);
  path.lineTo(512, 512 - radius);
  path.quadraticCurveTo(512, 512, 512 - radius, 512);
  path.lineTo(radius, 512);
  path.quadraticCurveTo(0, 512, 0, 512 - radius);
  path.lineTo(0, radius);
  path.quadraticCurveTo(0, 0, radius, 0);
  path.closePath();
  return path;
}

function drawBackground() {
  context.save();
  context.clip(roundedSquarePath());

  if (backgroundMode.value === "conic") {
    const gradient = context.createConicGradient(-Math.PI / 2, 256, 256);
    gradient.addColorStop(0, backgroundColor.value);
    gradient.addColorStop(1 / 3, middleColor.value);
    gradient.addColorStop(2 / 3, endColor.value);
    gradient.addColorStop(1, backgroundColor.value);
    context.fillStyle = gradient;
  } else {
    context.fillStyle = backgroundColor.value;
  }

  context.fillRect(0, 0, canvas.width, canvas.height);
  context.restore();
}

function drawText() {
  const value = textInput.value.trim();
  if (!value) {
    return;
  }

  const baseFontSize = 150;
  context.font = `700 ${baseFontSize}px "Segoe UI", Arial, sans-serif`;
  const measuredWidth = context.measureText(value).width;
  const fitScale = Math.min(1, 390 / measuredWidth);

  context.translate(256, 256);
  context.rotate((Number(rotationInput.value) * Math.PI) / 180);
  context.scale(fitScale * Number(zoomInput.value) / 100, fitScale * Number(zoomInput.value) / 100);
  context.fillStyle = foregroundColor.value;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(value, 0, 0);
}

function drawImportedSvg() {
  if (importedPaths.length === 0) {
    return;
  }

  const fitScale = 360 / Math.max(svgViewBox.width, svgViewBox.height);
  context.translate(256, 256);
  context.rotate((Number(rotationInput.value) * Math.PI) / 180);
  context.scale(fitScale * Number(zoomInput.value) / 100, fitScale * Number(zoomInput.value) / 100);
  context.translate(
    -(svgViewBox.x + svgViewBox.width / 2),
    -(svgViewBox.y + svgViewBox.height / 2),
  );
  context.fillStyle = foregroundColor.value;

  for (const path of importedPaths) {
    context.fill(path.path, path.fillRule);
  }
}

function render() {
  context.clearRect(0, 0, canvas.width, canvas.height);
  drawBackground();

  context.save();
  context.beginPath();
  context.rect(0, 0, canvas.width, canvas.height);
  context.clip(roundedSquarePath());

  if (activeContent === "text") {
    drawText();
  } else {
    drawImportedSvg();
  }
  context.restore();
}

function updateGradientControls() {
  const isConic = backgroundMode.value === "conic";
  document.querySelectorAll(".gradient-field").forEach((element) => {
    element.hidden = !isConic;
  });
}

function normalizeTransformValue(slider, value) {
  const min = Number(slider.min);
  const max = Number(slider.max);
  const step = Number(slider.step) || 1;
  const clampedValue = Math.min(max, Math.max(min, value));
  return Math.min(max, Math.max(min, min + Math.round((clampedValue - min) / step) * step));
}

function updateTransform(slider, numberInput, value) {
  const normalizedValue = normalizeTransformValue(slider, value);
  slider.value = String(normalizedValue);
  numberInput.value = String(normalizedValue);
  render();
}

function connectTransformControls(slider, numberInput) {
  slider.addEventListener("input", () => {
    numberInput.value = slider.value;
    render();
  });

  numberInput.addEventListener("input", () => {
    if (numberInput.value === "") {
      return;
    }

    const value = Number(numberInput.value);
    if (Number.isFinite(value)) {
      slider.value = String(normalizeTransformValue(slider, value));
      render();
    }
  });

  numberInput.addEventListener("change", () => {
    const value = Number(numberInput.value);
    updateTransform(slider, numberInput, Number.isFinite(value) ? value : Number(slider.value));
  });
}

function setContentMode(mode) {
  activeContent = mode;
  const textSelected = mode === "text";
  document.querySelector("#text-tab").classList.toggle("active", textSelected);
  document.querySelector("#text-tab").setAttribute("aria-selected", String(textSelected));
  document.querySelector("#svg-tab").classList.toggle("active", !textSelected);
  document.querySelector("#svg-tab").setAttribute("aria-selected", String(!textSelected));
  document.querySelector("#text-controls").hidden = !textSelected;
  document.querySelector("#svg-controls").hidden = textSelected;
  render();
}

function parseSvgViewBox(svg) {
  const viewBox = svg.getAttribute("viewBox");
  if (viewBox) {
    const values = viewBox.trim().split(/[\s,]+/).map(Number);
    if (values.length === 4 && values.every(Number.isFinite) && values[2] > 0 && values[3] > 0) {
      return { x: values[0], y: values[1], width: values[2], height: values[3] };
    }
  }

  const parsedWidth = Number.parseFloat(svg.getAttribute("width"));
  const parsedHeight = Number.parseFloat(svg.getAttribute("height"));
  const width = parsedWidth > 0 ? parsedWidth : 512;
  const height = parsedHeight > 0 ? parsedHeight : 512;
  return { x: 0, y: 0, width, height };
}

async function loadSvg(file) {
  fileStatus.textContent = "Loading SVG…";

  try {
    const source = await file.text();
    const documentNode = new DOMParser().parseFromString(source, "image/svg+xml");
    const svg = documentNode.documentElement;
    if (svg.localName !== "svg" || documentNode.querySelector("parsererror")) {
      throw new Error("The selected file is not a valid SVG.");
    }

    const paths = [...svg.querySelectorAll("path")]
      .map((element) => {
        const data = element.getAttribute("d");
        return data ? { path: new Path2D(data), fillRule: element.getAttribute("fill-rule") === "evenodd" ? "evenodd" : "nonzero" } : null;
      })
      .filter(Boolean);

    if (paths.length === 0) {
      throw new Error("This SVG does not contain any path elements.");
    }

    importedPaths = paths;
    svgViewBox = parseSvgViewBox(svg);
    fileStatus.textContent = `${file.name} · ${paths.length} path${paths.length === 1 ? "" : "s"}`;
    setContentMode("svg");
  } catch (error) {
    fileStatus.textContent = error instanceof Error ? error.message : "Could not read this SVG.";
  }
}

for (const input of [
  backgroundMode,
  backgroundColor,
  middleColor,
  endColor,
  foregroundColor,
  textInput,
]) {
  input.addEventListener("input", () => {
    updateGradientControls();
    render();
  });
}

connectTransformControls(zoomInput, zoomNumber);
connectTransformControls(rotationInput, rotationNumber);

document.querySelector("#text-tab").addEventListener("click", () => setContentMode("text"));
document.querySelector("#svg-tab").addEventListener("click", () => setContentMode("svg"));
fileInput.addEventListener("change", () => {
  const file = fileInput.files?.[0];
  if (file) {
    loadSvg(file);
  }
});

document.querySelector("#download").addEventListener("click", () => {
  if(donwloadFormatSelector.value === 'png') {
    canvas.toBlob((blob) => {
      if (!blob) {
        setExportStatusContext("Could not export the icon. Please try again.", 5000);
        return;
      }

      const link = document.createElement("a");
      const objectUrl = URL.createObjectURL(blob);
      link.href = objectUrl;
      link.download = "icon.png";
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
      setExportStatusContext("PNG downloaded.");
    }, "image/png");
  } else {
    const sizes = [256, 128, 64, 48, 32, 24, 16];
    const allSizeImages = sizes.map(size => {
      return new Promise((resolve) => {
        const temp = document.createElement('canvas');
        temp.width = size;
        temp.height = size;
        const ctx = temp.getContext('2d');
        ctx.drawImage(canvas, 0, 0, size, size);
        temp.toBlob((blob) => {
          blob.arrayBuffer().then(buffer => {
            resolve(new Uint8Array(buffer))
          })
        }, 'image/png')
      })
    })
    Promise.all(allSizeImages).then(images => {
      const headerSize = 6 + sizes.length * 16;
      const totalSize = headerSize +
      images.reduce((sum, img) => sum + img.length, 0);
      const buffer = new ArrayBuffer(totalSize);
      const view = new DataView(buffer);
      const bytes = new Uint8Array(buffer);
      view.setUint16(0, 0, true);
      view.setUint16(2, 1, true);
      view.setUint16(4, sizes.length, true);
      let offset = headerSize;
      // ICONDIRENTRY + image data
      for (let i = 0; i < sizes.length; i++) {
        const size = sizes[i];
        const image = images[i];
        const entry = 6 + i * 16;

        // Width / Height: 0 represents 256
        view.setUint8(entry, size === 256 ? 0 : size);
        view.setUint8(entry + 1, size === 256 ? 0 : size);

        view.setUint8(entry + 2, 0);
        view.setUint8(entry + 3, 0);

        view.setUint16(entry + 4, 1, true);
        view.setUint16(entry + 6, 32, true);

        view.setUint32(entry + 8, image.length, true);
        view.setUint32(entry + 12, offset, true);

        bytes.set(image, offset);
        offset += image.length;
      }
      const icoBlob = new Blob([buffer], {
        type: 'image/x-icon'
      });
      const link = document.createElement("a");
      const objectUrl = URL.createObjectURL(icoBlob);
      link.href = objectUrl;
      link.download = "favicon.ico";
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
      setExportStatusContext("ICO downloaded.");
    }).catch(() => {
      setExportStatusContext("ICO Format export failed. Please try again.", 5000)
    })
  }
});

function setExportStatusContext(content, ticks) {
  exportStatus.textContent = content
  if (ticks && ticks > 0) {
    setTimeout(() => {
      exportStatus.textContent = ''
    }, ticks)
  }
}

document.fonts?.ready.then(render);
updateGradientControls();
render();
