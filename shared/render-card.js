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

  // Maps the FONTS list ids (defined in shared/constants.js) to actual
  // CSS font-family stacks. Kept inline here rather than re-importing
  // constants so render-card stays usable in node:test without the
  // namespace bootstrap chain.
  const FONT_STACKS = {
    helvetica:    '"Helvetica Neue", Helvetica, Arial, sans-serif',
    inter:        '"Inter", "Helvetica Neue", sans-serif',
    iowan:        '"Iowan Old Style", "Palatino", serif',
    georgia:      'Georgia, "Hoefler Text", serif',
    arial:        'Arial, Helvetica, sans-serif',
    'arial-narrow': '"Arial Narrow", "Helvetica Neue Condensed", sans-serif'
  };

  function applyTheme(theme) {
    if (!theme) return null;
    return {
      background: theme.cardBackground || 'linear-gradient(135deg, #cabfe0 0%, #a89cc9 100%)',
      color:      theme.textColor || '#2a2540',
      fontFamily: FONT_STACKS[theme.font] || FONT_STACKS.helvetica
    };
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

  // Renders the inter[ ]lude logo intro that plays before the payload.
  //
  // Design: a FIXED-WIDTH stage. The text "inter <gap> lude" sits centered
  // in the middle and the gap collapses to 0 to read "interlude". The
  // brackets are absolutely positioned and animate from inner positions
  // (flanking the gap) to the stage's outer edges (left: 0, right: 0).
  //
  // We use `right` for the right bracket rather than `left: 100% - …`
  // so that bracket positioning is independent of the stage's current
  // width — important because earlier attempts let the right bracket
  // chase a shrinking edge and visually disappear before fadeout.

  function renderIntroLogo(parentEl) {
    // Stage width is sized to the *closed* logo plus a little outer
    // padding so the brackets in the final `[ interlude ]` state sit
    // close to the word — not floating in white space.
    const stage = document.createElement('div');
    stage.style.cssText = [
      'position: relative',
      'display: inline-block',
      "font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif",
      'font-weight: 500',
      'font-size: 60px',
      'letter-spacing: -0.005em',
      'line-height: 1',
      'color: inherit',
      'opacity: 0',
      'transition: opacity 500ms ease',
      'width: 7em',
      'text-align: center'
    ].join(';');

    const textRow = document.createElement('span');
    textRow.style.cssText = 'display: inline-block; white-space: nowrap;';

    const inter = document.createElement('span');
    inter.textContent = 'inter';
    inter.style.display = 'inline-block';

    // Wider initial gap so the brackets have visible breathing room
    // inside it — reads as `inter [ ] lude` not `inter[]lude`.
    const gap = document.createElement('span');
    gap.style.cssText = 'display: inline-block; width: 1.7em; transition: width 1s cubic-bezier(0.4, 0, 0.2, 1);';

    const lude = document.createElement('span');
    lude.textContent = 'lude';
    lude.style.display = 'inline-block';

    textRow.appendChild(inter);
    textRow.appendChild(gap);
    textRow.appendChild(lude);

    // Initial bracket positions: spaced ~0.7em from the centerline so
    // they sit clearly *inside* the gap (visible inner space).
    // Final bracket positions: 1em from each edge of the 7em stage,
    // so the closed `[ interlude ]` reads tight without overlap.
    const leftBracket = document.createElement('span');
    leftBracket.textContent = '[';
    leftBracket.style.cssText = 'position: absolute; top: 0; left: calc(50% - 0.75em); opacity: 0.5; transition: left 1s cubic-bezier(0.4, 0, 0.2, 1);';

    const rightBracket = document.createElement('span');
    rightBracket.textContent = ']';
    rightBracket.style.cssText = 'position: absolute; top: 0; right: calc(50% - 0.75em); opacity: 0.5; transition: right 1s cubic-bezier(0.4, 0, 0.2, 1);';

    stage.appendChild(textRow);
    stage.appendChild(leftBracket);
    stage.appendChild(rightBracket);
    parentEl.appendChild(stage);

    return {
      fadeIn()  { stage.style.opacity = '1'; },
      close() {
        gap.style.width = '0';
        leftBracket.style.left = '1em';
        rightBracket.style.right = '1em';
      },
      fadeOut() { stage.style.opacity = '0'; }
    };
  }

  function create({ parent, payload, theme, sourceLabel, onSkip }) {
    if (!parent) throw new Error('render-card: parent is required');
    const host = createHost(parent);
    const shadow = host.attachShadow({ mode: 'open' });
    const themed = applyTheme(theme);

    const root = document.createElement('div');
    root.className = 'card';
    root.style.position = 'absolute';
    root.style.inset = '0';
    root.style.display = 'flex';
    root.style.alignItems = 'center';
    root.style.justifyContent = 'center';
    root.style.background = (themed && themed.background) || 'linear-gradient(135deg, #cabfe0 0%, #a89cc9 100%)';
    root.style.color = (themed && themed.color) || '#2a2540';
    root.style.fontFamily = (themed && themed.fontFamily) || '"Helvetica Neue", Helvetica, Arial, sans-serif';
    root.style.padding = '24px';
    root.style.opacity = '0';
    root.style.transition = 'opacity 200ms ease';
    root.style.boxSizing = 'border-box';

    const text = document.createElement('div');
    text.style.maxWidth = '720px';
    text.style.textAlign = 'center';
    text.style.lineHeight = '1.5';

    let stopBreathing = null;
    const introTimeouts = [];

    function renderPayload() {
      // Clear any intro DOM and any prior payload; render the requested
      // payload type. Caller must guarantee payload args are valid.
      text.innerHTML = '';
      if (stopBreathing) { try { stopBreathing(); } catch (_e) {} stopBreathing = null; }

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
    }

    // Logo intro plays once per session (per-tab). Set the flag EARLY
    // so a torn-down intro still counts as "shown" — the next ad in the
    // same session goes straight to its payload.
    const introAlreadyShown = !!window.__interludeIntroShown;
    if (!introAlreadyShown) window.__interludeIntroShown = true;

    if (introAlreadyShown) {
      renderPayload();
    } else {
      const intro = renderIntroLogo(text);
      // Phase 1 (50–550 ms):   fade in
      // Phase 2 (700–1700 ms): brackets slide outward + gap collapses
      // Phase 3 (2000–2500 ms): fade out so we never flash the closed
      //                         logo without brackets
      // Phase 4 (2500 ms):     replace with payload
      introTimeouts.push(setTimeout(() => intro.fadeIn(),  50));
      introTimeouts.push(setTimeout(() => intro.close(),   700));
      introTimeouts.push(setTimeout(() => intro.fadeOut(), 2000));
      introTimeouts.push(setTimeout(() => renderPayload(), 2500));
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
      // Cancel any pending intro phases so torn-down cards don't render
      // a payload after the host is gone.
      while (introTimeouts.length) clearTimeout(introTimeouts.pop());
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
