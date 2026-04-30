(function (root) {
  const SETTINGS_VERSION = 1;
  const SETTINGS_KEY = 'interludeSettings';

  const CONTENT_MODES = ['mindful', 'quotes', 'breathing', 'animals', 'minimal', 'surprise'];
  const REMINDERS_MODES = ['builtin-only', 'mix', 'only-mine'];
  const BREATHING_PATTERNS = ['box', '4-7-8', 'deep'];

  const GRADIENTS = [
    'lavender-dusk',
    'sage-garden',
    'warm-earth',
    'ocean-calm',
    'sandstone',
    'slate-mist'
  ];

  const FONTS = ['serif-elegant', 'serif-modern', 'sans-clean', 'sans-warm'];

  const ACCENT_PALETTE = [
    '#7d6f9e', '#9d8ec0', '#5a8068', '#7ea88e',
    '#a9826b', '#c9a98f', '#5d7e8c', '#82a3b1',
    '#b89a7a', '#d4b896', '#5e6a7a', '#8694a3'
  ];

  const DEFAULT_SETTINGS = {
    version: SETTINGS_VERSION,
    enabled: true,
    contentMode: 'mindful',
    remindersMode: 'builtin-only',
    breathingPattern: 'box',
    aiEnabled: true,
    throttleMinutes: 10,
    theme: {
      gradient: 'lavender-dusk',
      accent: '#7d6f9e',
      font: 'serif-elegant'
    }
  };

  const constants = {
    SETTINGS_VERSION,
    SETTINGS_KEY,
    CONTENT_MODES,
    REMINDERS_MODES,
    BREATHING_PATTERNS,
    GRADIENTS,
    FONTS,
    ACCENT_PALETTE,
    DEFAULT_SETTINGS
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = constants;
  } else {
    root.Interlude = root.Interlude || {};
    root.Interlude.constants = constants;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
