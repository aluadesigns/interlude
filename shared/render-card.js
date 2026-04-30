(function (root) {
  const HOST_SENTINEL = 'data-interlude-host';

  function createHost(parent) {
    const host = document.createElement('div');
    host.setAttribute(HOST_SENTINEL, '');
    host.style.position = 'absolute';
    host.style.inset = '0';
    host.style.zIndex = '2147483647';
    host.style.pointerEvents = 'auto';
    parent.appendChild(host);
    return host;
  }

  function applyTheme(_shadowRoot, _theme) {
    // Stubbed in Unit 1; real implementation lands in Unit 6.
  }

  function reducedMotion() {
    try {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch (_e) {
      return false;
    }
  }

  function renderQuoteOrReminder(text, payload) {
    const t = document.createElement('div');
    t.style.fontSize = '22px';
    t.style.lineHeight = '1.45';
    t.textContent = (payload && payload.text) ? payload.text : '';
    text.appendChild(t);
    if (payload && payload.author) {
      const a = document.createElement('div');
      a.style.fontSize = '13px';
      a.style.opacity = '0.65';
      a.style.marginTop = '14px';
      a.style.letterSpacing = '0.04em';
      a.textContent = '— ' + payload.author;
      text.appendChild(a);
    }
  }

  function renderMinimal(text) {
    text.innerHTML = '<span style="font-size:13px;letter-spacing:0.3em;text-transform:uppercase;opacity:0.55">interlude</span>';
  }

  function renderAnimal(text, payload) {
    const wrap = document.createElement('div');
    wrap.style.display = 'flex';
    wrap.style.flexDirection = 'column';
    wrap.style.alignItems = 'center';
    wrap.style.gap = '14px';

    const img = document.createElement('img');
    img.src = payload && payload.imageUrl ? payload.imageUrl : '';
    img.alt = '';
    img.style.maxWidth = '70%';
    img.style.maxHeight = '60vh';
    img.style.borderRadius = '12px';
    img.style.objectFit = 'cover';
    img.style.boxShadow = '0 6px 24px rgba(0,0,0,0.18)';
    wrap.appendChild(img);

    if (payload && payload.caption) {
      const c = document.createElement('div');
      c.style.fontSize = '14px';
      c.style.opacity = '0.7';
      c.style.fontStyle = 'italic';
      c.textContent = payload.caption;
      wrap.appendChild(c);
    }
    text.appendChild(wrap);
  }

  // Renders a breathing card. Returns a stop() function so the caller
  // can halt the timer when unmounting.
  function renderBreathing(text, payload) {
    const phases = (payload && payload.phases) || [
      { label: 'Breathe in', seconds: 4 },
      { label: 'Hold',       seconds: 4 },
      { label: 'Breathe out', seconds: 4 },
      { label: 'Hold',       seconds: 4 }
    ];
    const reduced = reducedMotion();

    const wrap = document.createElement('div');
    wrap.style.display = 'flex';
    wrap.style.flexDirection = 'column';
    wrap.style.alignItems = 'center';
    wrap.style.gap = '24px';

    const ring = document.createElement('div');
    ring.style.width = '120px';
    ring.style.height = '120px';
    ring.style.borderRadius = '50%';
    ring.style.background = 'rgba(255,255,255,0.45)';
    ring.style.boxShadow = '0 0 40px rgba(255,255,255,0.35)';
    ring.style.transition = reduced ? 'none' : 'transform 1s ease, opacity 1s ease';
    ring.style.transform = 'scale(0.7)';
    ring.style.opacity = '0.7';
    wrap.appendChild(ring);

    const label = document.createElement('div');
    label.style.fontSize = '20px';
    label.style.letterSpacing = '0.04em';
    label.style.minHeight = '24px';
    wrap.appendChild(label);

    text.appendChild(wrap);

    let i = 0;
    let timeoutId = null;
    function tick() {
      const phase = phases[i % phases.length];
      label.textContent = phase.label;
      if (!reduced) {
        // expand on inhale, contract on exhale, hold steady on holds
        const lower = phase.label.toLowerCase();
        if (lower.includes('in')) {
          ring.style.transform = 'scale(1.05)';
          ring.style.opacity = '0.95';
          ring.style.transitionDuration = phase.seconds + 's';
        } else if (lower.includes('out')) {
          ring.style.transform = 'scale(0.7)';
          ring.style.opacity = '0.6';
          ring.style.transitionDuration = phase.seconds + 's';
        }
      }
      i++;
      timeoutId = setTimeout(tick, phase.seconds * 1000);
    }
    tick();

    return function stop() {
      if (timeoutId) clearTimeout(timeoutId);
    };
  }

  function create({ parent, payload, theme, sourceLabel, onSkip }) {
    if (!parent) throw new Error('render-card: parent is required');
    const host = createHost(parent);
    const shadow = host.attachShadow({ mode: 'open' });
    applyTheme(shadow, theme);

    const root = document.createElement('div');
    root.className = 'card';
    root.style.position = 'absolute';
    root.style.inset = '0';
    root.style.display = 'flex';
    root.style.alignItems = 'center';
    root.style.justifyContent = 'center';
    root.style.background = 'linear-gradient(135deg, #cabfe0 0%, #a89cc9 100%)';
    root.style.color = '#2a2540';
    root.style.fontFamily = 'Georgia, "Hoefler Text", serif';
    root.style.padding = '24px';
    root.style.opacity = '0';
    root.style.transition = 'opacity 200ms ease';
    root.style.boxSizing = 'border-box';

    const text = document.createElement('div');
    text.style.maxWidth = '720px';
    text.style.textAlign = 'center';
    text.style.lineHeight = '1.5';

    let stopBreathing = null;

    if (!payload || payload.type === 'minimal') {
      renderMinimal(text);
    } else if (payload.type === 'quote' || payload.type === 'reminder' || payload.type === 'mindful') {
      renderQuoteOrReminder(text, payload.payload);
    } else if (payload.type === 'animal') {
      renderAnimal(text, payload.payload);
    } else if (payload.type === 'breathing') {
      stopBreathing = renderBreathing(text, payload.payload);
    } else {
      renderMinimal(text);
    }

    root.appendChild(text);

    if (sourceLabel) {
      const label = document.createElement('div');
      label.style.position = 'absolute';
      label.style.bottom = '14px';
      label.style.right = '16px';
      label.style.fontSize = '11px';
      label.style.opacity = '0.5';
      label.style.letterSpacing = '0.06em';
      label.textContent = sourceLabel;
      root.appendChild(label);
    }

    let skipBtn = null;
    function showSkipButton() {
      if (skipBtn || !onSkip) return;
      skipBtn = document.createElement('button');
      skipBtn.textContent = 'Skip';
      skipBtn.style.position = 'absolute';
      skipBtn.style.bottom = '24px';
      skipBtn.style.right = '24px';
      skipBtn.style.padding = '8px 18px';
      skipBtn.style.background = 'rgba(255,255,255,0.92)';
      skipBtn.style.border = 'none';
      skipBtn.style.borderRadius = '4px';
      skipBtn.style.cursor = 'pointer';
      skipBtn.style.fontSize = '13px';
      skipBtn.style.color = '#2a2540';
      skipBtn.style.fontFamily = 'inherit';
      skipBtn.style.letterSpacing = '0.04em';
      skipBtn.addEventListener('click', () => onSkip());
      root.appendChild(skipBtn);
    }

    shadow.appendChild(root);

    function mount() {
      requestAnimationFrame(() => { root.style.opacity = '1'; });
    }

    function unmount() {
      if (stopBreathing) {
        try { stopBreathing(); } catch (_e) {}
        stopBreathing = null;
      }
      root.style.opacity = '0';
      setTimeout(() => {
        if (host.parentNode) host.parentNode.removeChild(host);
      }, 220);
    }

    return { host, shadow, mount, unmount, showSkipButton };
  }

  const render = { create, applyTheme, HOST_SENTINEL };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = render;
  } else {
    root.Interlude = root.Interlude || {};
    root.Interlude.render = render;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
