(function (root) {
  function next() {
    return { type: 'minimal', payload: {}, sourceLabel: 'Interlude' };
  }

  const minimal = { next };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = minimal;
  } else {
    root.Interlude = root.Interlude || {};
    root.Interlude.content = root.Interlude.content || {};
    root.Interlude.content.minimal = minimal;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
