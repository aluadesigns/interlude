(function (root) {
  const SETTINGS_VERSION = 2;
  const SETTINGS_KEY = 'interludeSettings';

  // Content modes are now multi-select. The user can have any subset
  // active; the provider picks one at random for each impression.
  const CONTENT_MODES = ['quote', 'image', 'breathing', 'custom', 'minimal'];

  // Sub-options revealed only when the parent content mode is selected.
  const QUOTE_GENRES = ['mindfulness', 'stoic', 'poetic', 'zen', 'ai'];
  const IMAGE_SOURCES = ['random', 'nature', 'upload'];
  const BREATHING_PATTERNS = ['box', '4-7-8', 'deep'];

  // Font picker is now a single string family the user picks freely.
  const FONTS = [
    { id: 'helvetica',  family: '"Helvetica Neue", Helvetica, Arial, sans-serif',     label: 'Helvetica Neue' },
    { id: 'inter',      family: '"Inter", "Helvetica Neue", sans-serif',              label: 'Inter' },
    { id: 'iowan',      family: '"Iowan Old Style", "Palatino", serif',               label: 'Iowan Old Style' },
    { id: 'georgia',    family: 'Georgia, "Hoefler Text", serif',                     label: 'Georgia' },
    { id: 'arial',      family: 'Arial, Helvetica, sans-serif',                       label: 'Arial' },
    { id: 'arial-narrow', family: '"Arial Narrow", "Helvetica Neue Condensed", sans-serif', label: 'Arial Narrow' }
  ];

  const DEFAULT_SETTINGS = {
    version: SETTINGS_VERSION,
    enabled: true,
    contentModes: ['quote'],
    quoteGenre: 'mindfulness',
    imageSource: 'random',
    breathingPattern: 'box',
    aiEnabled: true,
    throttleMinutes: 10,
    theme: {
      font: 'helvetica',
      cardBackground: '#e8e4f0',
      textColor: '#1a1a1a'
    }
  };

  const constants = {
    SETTINGS_VERSION,
    SETTINGS_KEY,
    CONTENT_MODES,
    QUOTE_GENRES,
    IMAGE_SOURCES,
    BREATHING_PATTERNS,
    FONTS,
    DEFAULT_SETTINGS
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = constants;
  } else {
    root.Interlude = root.Interlude || {};
    root.Interlude.constants = constants;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
