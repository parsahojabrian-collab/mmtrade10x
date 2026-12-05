(() => {
  'use strict';

  if (window.__MM_BG_LOCK_R1__) return;
  window.__MM_BG_LOCK_R1__ = true;

  const processed = new WeakSet();

  function layers(text) {
    const result = [];
    let depth = 0, part = '';

    for (const c of text) {
      if (c === '(') depth++;
      if (c === ')') depth--;

      if (c === ',' && depth === 0) {
        result.push(part.trim());
        part = '';
      } else {
        part += c;
      }
    }

    result.push(part.trim());
    return result;
  }

  function pixelPosition(value, space, image) {
    value = (value || '50%').trim();

    if (value === 'center') return (space - image) / 2;
    if (value === 'left' || value === 'top') return 0;
    if (value === 'right' || value === 'bottom')
      return space - image;

    if (value.endsWith('%'))
      return (space - image) * parseFloat(value) / 100;

    if (value.endsWith('px'))
      return parseFloat(value);

    return 0;
  }

  function lock(el) {
    if (processed.has(el)) return;

    const css = getComputedStyle(el);
    const images = layers(css.backgroundImage);
    const index = images.findIndex(x => x.startsWith('url('));

    if (index < 0) return;

    const match = images[index].match(
      /^url\(["']?(.*?)["']?\)$/
    );

    if (!match) return;

    const sizes = layers(css.backgroundSize);
    const positions = layers(css.backgroundPosition);

    const mode = (
      sizes[index] || sizes[0] || ''
    ).trim();

    if (!/^(cover|contain|(?:[\d.]+%\s*){1,2})$/.test(mode))
      return;

    const rect = el.getBoundingClientRect();
    const width = rect.width;
    const height = rect.height;

    if (width < 100 || height < 100) return;

    processed.add(el);

    const image = new Image();

    image.onload = () => {
      if (!el.isConnected) return;

      const nw = image.naturalWidth;
      const nh = image.naturalHeight;

      if (!nw || !nh) return;

      let iw, ih;

      if (mode === 'cover' || mode === 'contain') {
        const ratio = (
          mode === 'cover' ? Math.max : Math.min
        )(width / nw, height / nh);

        iw = nw * ratio;
        ih = nh * ratio;
      } else {
        const parts = mode.split(/\s+/);

        iw = width * parseFloat(parts[0]) / 100;
        ih = parts[1]
          ? height * parseFloat(parts[1]) / 100
          : iw * nh / nw;
      }

      const pos = (
        positions[index] || '50% 50%'
      ).split(/\s+/);

      const x = pixelPosition(pos[0], width, iw);
      const y = pixelPosition(pos[1] || '50%', height, ih);

      sizes[index] =
        `${iw.toFixed(2)}px ${ih.toFixed(2)}px`;

      positions[index] =
        `${x.toFixed(2)}px ${y.toFixed(2)}px`;

      el.style.setProperty(
        'background-size',
        sizes.join(', '),
        'important'
      );

      el.style.setProperty(
        'background-position',
        positions.join(', '),
        'important'
      );

      window.__MM_BG_LOCK_COUNT__ =
        (window.__MM_BG_LOCK_COUNT__ || 0) + 1;
    };

    image.onerror = () => processed.delete(el);
    image.src = match[1];
  }

  let pending = false;

  function scan() {
    if (pending) return;
    pending = true;

    requestAnimationFrame(() => {
      pending = false;

      document.querySelectorAll(
        '.mmvs-r98-section-backdrop-layer,' +
        '.mm-app, .mm-stages, body'
      ).forEach(lock);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener(
      'DOMContentLoaded', scan, { once: true }
    );
  } else {
    scan();
  }

  new MutationObserver(scan).observe(
    document.documentElement,
    { childList: true, subtree: true }
  );
})();
