(function (root) {
  // Durations are in seconds.
  // 'box' = box breathing 4-4-4-4. '4-7-8' = inhale 4 / hold 7 / exhale 8.
  // 'deep' = simple deep breath, 6 in / 6 out.
  const PATTERNS = {
    box: {
      name: 'Box Breathing',
      phases: [
        { label: 'Breathe in', seconds: 4 },
        { label: 'Hold',       seconds: 4 },
        { label: 'Breathe out', seconds: 4 },
        { label: 'Hold',       seconds: 4 }
      ]
    },
    '4-7-8': {
      name: '4-7-8',
      phases: [
        { label: 'Breathe in', seconds: 4 },
        { label: 'Hold',       seconds: 7 },
        { label: 'Breathe out', seconds: 8 }
      ]
    },
    deep: {
      name: 'Deep Breath',
      phases: [
        { label: 'Breathe in', seconds: 6 },
        { label: 'Breathe out', seconds: 6 }
      ]
    }
  };

  function get(patternName) {
    return PATTERNS[patternName] || PATTERNS.box;
  }

  function names() {
    return Object.keys(PATTERNS);
  }

  const breathing = { get, names, PATTERNS };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = breathing;
  } else {
    root.Interlude = root.Interlude || {};
    root.Interlude.content = root.Interlude.content || {};
    root.Interlude.content.breathing = breathing;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
