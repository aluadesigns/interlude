(function (root) {
  const FALLBACK_IMAGES = [
    // 1×1 transparent PNG data URLs as last-resort fallbacks. Real
    // bundled images are out-of-scope for v1 — when dog.ceo fails we
    // still want SOMETHING to render rather than a broken card.
    'data:image/svg+xml;utf8,' + encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600">' +
      '<rect width="800" height="600" fill="#cabfe0"/>' +
      '<text x="400" y="320" text-anchor="middle" font-family="Georgia,serif" font-size="36" fill="#3a335a" opacity="0.5">a quiet creature</text>' +
      '</svg>'
    )
  ];

  const CAPTIONS = [
    'A small witness.',
    'Going at their own pace.',
    'Already at peace.',
    'Quiet company.',
    'Soft attention.'
  ];

  async function fetchOne(opts = {}) {
    const fetchFn = opts.fetcher || (typeof fetch === 'function' ? fetch : null);
    const random = opts.random || Math.random;
    const caption = CAPTIONS[Math.floor(random() * CAPTIONS.length)];

    if (!fetchFn) {
      return {
        imageUrl: FALLBACK_IMAGES[Math.floor(random() * FALLBACK_IMAGES.length)],
        caption,
        source: 'bundled'
      };
    }

    try {
      const response = await fetchFn('https://dog.ceo/api/breeds/image/random');
      if (!response.ok) throw new Error('dog.ceo ' + response.status);
      const json = await response.json();
      if (!json || !json.message) throw new Error('dog.ceo: missing message');
      return { imageUrl: json.message, caption, source: 'dog.ceo' };
    } catch (_err) {
      return {
        imageUrl: FALLBACK_IMAGES[Math.floor(random() * FALLBACK_IMAGES.length)],
        caption,
        source: 'bundled'
      };
    }
  }

  const animals = { fetchOne, FALLBACK_IMAGES, CAPTIONS };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = animals;
  } else {
    root.Interlude = root.Interlude || {};
    root.Interlude.content = root.Interlude.content || {};
    root.Interlude.content.animals = animals;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
