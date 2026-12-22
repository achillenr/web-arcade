/**
 * Image to Grid Converter
 * Converts any user uploaded image into a cellular automaton matrix.
 * Supports luminosity thresholding, aspect ratio scaling, inversion and Floyd-Steinberg dithering.
 */

export class ImageImporter {
  /**
   * Load an image file into an HTMLImageElement
   */
  static readFileAsImage(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = e.target.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  /**
   * Convert image to binary 2D matrix (0 = dead, 1 = alive)
   * options: {
   *   targetWidth: number,
   *   threshold: number (0-255),
   *   invert: boolean,
   *   dithering: boolean
   * }
   */
  static processImage(img, options = {}) {
    const {
      targetWidth = 60,
      threshold = 128,
      invert = false,
      dithering = false
    } = options;

    // Maintain aspect ratio
    const aspect = img.height / img.width;
    const targetHeight = Math.max(1, Math.round(targetWidth * aspect));

    // Create an offscreen canvas to sample image pixels
    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');

    // Draw downscaled image
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
    const imgData = ctx.getImageData(0, 0, targetWidth, targetHeight);
    const data = imgData.data;

    // Convert pixels to grayscale luminosity array
    const gray = new Float32Array(targetWidth * targetHeight);
    for (let i = 0; i < gray.length; i++) {
      const r = data[i * 4];
      const g = data[i * 4 + 1];
      const b = data[i * 4 + 2];
      const a = data[i * 4 + 3] / 255;
      // Perceived luminance formula (ITU-R BT.601)
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) * a;
      gray[i] = lum;
    }

    const matrix = [];

    if (dithering) {
      // Floyd-Steinberg error diffusion dithering for artistic detail
      const w = targetWidth;
      const h = targetHeight;
      const errors = new Float32Array(gray);

      for (let y = 0; y < h; y++) {
        const row = [];
        for (let x = 0; x < w; x++) {
          const idx = y * w + x;
          const oldVal = errors[idx];
          const isAlive = invert ? (oldVal <= threshold) : (oldVal > threshold);
          const newVal = isAlive ? 255 : 0;
          const err = oldVal - (invert ? (255 - newVal) : newVal);

          row.push(isAlive ? 1 : 0);

          // Diffuse error to neighboring pixels
          if (x + 1 < w) errors[idx + 1] += err * (7 / 16);
          if (x - 1 >= 0 && y + 1 < h) errors[idx + w - 1] += err * (3 / 16);
          if (y + 1 < h) errors[idx + w] += err * (5 / 16);
          if (x + 1 < w && y + 1 < h) errors[idx + w + 1] += err * (1 / 16);
        }
        matrix.push(row);
      }
    } else {
      // Standard direct threshold
      for (let y = 0; y < targetHeight; y++) {
        const row = [];
        for (let x = 0; x < targetWidth; x++) {
          const lum = gray[y * targetWidth + x];
          let alive = lum > threshold;
          if (invert) alive = !alive;
          row.push(alive ? 1 : 0);
        }
        matrix.push(row);
      }
    }

    return {
      matrix,
      width: targetWidth,
      height: targetHeight
    };
  }
}
