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
    root.style.fontFamily = 'Georgia, serif';
    root.style.padding = '24px';
    root.style.opacity = '0';
    root.style.transition = 'opacity 200ms ease';
    root.style.boxSizing = 'border-box';

    const text = document.createElement('div');
    text.style.maxWidth = '600px';
    text.style.textAlign = 'center';
    text.style.lineHeight = '1.5';

    if (payload && payload.type === 'minimal') {
      text.innerHTML = '<span style="font-size:13px;letter-spacing:0.2em;text-transform:uppercase;opacity:0.6">interlude</span>';
    } else if (payload && (payload.type === 'quote' || payload.type === 'reminder')) {
      const t = document.createElement('div');
      t.style.fontSize = '20px';
      t.textContent = payload.payload && payload.payload.text ? payload.payload.text : '';
      text.appendChild(t);
      if (payload.payload && payload.payload.author) {
        const a = document.createElement('div');
        a.style.fontSize = '13px';
        a.style.opacity = '0.65';
        a.style.marginTop = '12px';
        a.textContent = '— ' + payload.payload.author;
        text.appendChild(a);
      }
    } else {
      text.textContent = '';
    }
    root.appendChild(text);

    if (sourceLabel) {
      const label = document.createElement('div');
      label.style.position = 'absolute';
      label.style.bottom = '12px';
      label.style.right = '14px';
      label.style.fontSize = '11px';
      label.style.opacity = '0.5';
      label.style.letterSpacing = '0.05em';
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
      skipBtn.style.padding = '8px 16px';
      skipBtn.style.background = 'rgba(255,255,255,0.85)';
      skipBtn.style.border = 'none';
      skipBtn.style.borderRadius = '4px';
      skipBtn.style.cursor = 'pointer';
      skipBtn.style.fontSize = '13px';
      skipBtn.style.color = '#2a2540';
      skipBtn.addEventListener('click', () => onSkip());
      root.appendChild(skipBtn);
    }

    shadow.appendChild(root);

    function mount() {
      requestAnimationFrame(() => { root.style.opacity = '1'; });
    }

    function unmount() {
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
