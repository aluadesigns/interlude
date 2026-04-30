// content/youtube.js — Unit 4.
// Detects YouTube ads via MutationObserver on .html5-video-player's
// class attribute (YouTube adds 'ad-showing' while an ad plays).
// Mirrors the ad's skip semantics 1:1: when YouTube's skip button
// appears, surface our own Skip button on the card; clicking ours
// triggers a click on YouTube's. We never auto-skip.
//
// All shared code is loaded ahead of this script via the manifest's
// content_scripts[0].js array, so globalThis.Interlude.* is populated.

(function () {
  if (window.__interludeYoutubeLoaded) return;
  window.__interludeYoutubeLoaded = true;

  const I = globalThis.Interlude;
  if (!I || !I.settings || !I.render || !I.content || !I.content.provider) {
    console.warn('[interlude] youtube: shared modules missing; aborting');
    return;
  }

  const { settings, render, content } = I;
  const { provider } = content;

  let liveSettings = null;
  let activeCard = null;
  let activePlayer = null;
  let playerObserver = null;
  let skipPoller = null;
  let attachRetryTimer = null;
  let savedAudioState = null;       // { muted, volume } | null
  let muteEnforcer = null;          // event listener fn | null
  let suppressUntilAdEnds = false;  // user clicked Skip on this ad-showing instance
  let endedListener = null;         // fires on each ad's end within an ad pod
  let endedListenerVideo = null;

  console.log('[interlude] youtube content script loaded');

  bootstrap();

  async function bootstrap() {
    try {
      liveSettings = await settings.get();
    } catch (err) {
      console.warn('[interlude] youtube: settings load failed', err);
      liveSettings = settings.DEFAULT_SETTINGS;
    }

    settings.subscribe((next) => {
      const wasEnabled = liveSettings && liveSettings.enabled;
      liveSettings = next;
      if (wasEnabled && !next.enabled) {
        tearDownActiveCard();
        detachEndedListener();
        restoreAdAudio();
      }
      // If the user re-enables and an ad is already playing, the player
      // observer's next mutation will pick it up. If the ad is *currently*
      // showing on re-enable, the next class change may not fire — so
      // poke once.
      if (!wasEnabled && next.enabled && activePlayer
          && activePlayer.classList.contains('ad-showing') && !activeCard) {
        showCard(activePlayer);
      }
    });

    attachToPlayer();
    document.addEventListener('yt-navigate-finish', () => {
      // Re-resolve the player; it may be the same node or a fresh one.
      attachToPlayer();
    });
  }

  function attachToPlayer() {
    clearTimeout(attachRetryTimer);
    const player = document.querySelector('.html5-video-player');
    if (!player) {
      attachRetryTimer = setTimeout(attachToPlayer, 500);
      return;
    }

    // If the player node was replaced, drop our reference and re-attach.
    if (activePlayer && activePlayer !== player) {
      tearDownActiveCard();
      detachEndedListener();
      restoreAdAudio();
      if (playerObserver) {
        playerObserver.disconnect();
        playerObserver = null;
      }
    }

    activePlayer = player;

    if (player.dataset.interludeAttached === '1' && playerObserver) {
      // Same node, observer still alive — nothing to do.
      checkAdStateNow();
      return;
    }

    player.dataset.interludeAttached = '1';
    playerObserver = new MutationObserver(checkAdStateNow);
    playerObserver.observe(player, { attributes: true, attributeFilter: ['class'] });
    checkAdStateNow();
  }

  function checkAdStateNow() {
    if (!activePlayer || !document.contains(activePlayer)) {
      // Orphaned player — try to re-resolve.
      tearDownActiveCard();
      detachEndedListener();
      restoreAdAudio();
      if (playerObserver) { playerObserver.disconnect(); playerObserver = null; }
      activePlayer = null;
      attachRetryTimer = setTimeout(attachToPlayer, 250);
      return;
    }
    const isAd = activePlayer.classList.contains('ad-showing');
    if (!isAd) {
      // Whole ad pod is over. Clear suppress, tear down, restore audio,
      // detach the per-pod ended-event listener.
      suppressUntilAdEnds = false;
      if (activeCard) tearDownActiveCard();
      detachEndedListener();
      restoreAdAudio();
      return;
    }
    // We are in an ad pod. Make sure we're listening for individual
    // ad-ends so we can mount a fresh card on the next ad in the pod.
    attachEndedListener(activePlayer);
    if (suppressUntilAdEnds) return;
    if (!activeCard && liveSettings && liveSettings.enabled) {
      showCard(activePlayer);
    }
  }

  function attachEndedListener(player) {
    if (endedListener) return;
    const video = player.querySelector('video');
    if (!video) return;
    endedListenerVideo = video;
    endedListener = () => {
      console.log('[interlude] youtube: ad video ended; checking for next in pod');
      tearDownActiveCard();
      // Brief delay so YouTube's class machinery / next-ad load settles
      // before we decide whether another ad is starting.
      setTimeout(() => {
        suppressUntilAdEnds = false;
        checkAdStateNow();
      }, 150);
    };
    video.addEventListener('ended', endedListener);
  }

  function detachEndedListener() {
    if (endedListener && endedListenerVideo) {
      try { endedListenerVideo.removeEventListener('ended', endedListener); } catch (_e) {}
    }
    endedListener = null;
    endedListenerVideo = null;
  }

  async function showCard(player) {
    // Compute payload first so we don't mount an empty card.
    let payload;
    try {
      payload = await provider.next(liveSettings);
    } catch (err) {
      console.warn('[interlude] youtube: provider error', err);
      payload = { type: 'minimal', payload: {}, sourceLabel: 'Interlude' };
    }

    // Race guard: ad might have ended while we awaited.
    if (!player.classList.contains('ad-showing') || !liveSettings.enabled) return;
    if (activeCard) return;

    muteAdAudio(player);

    activeCard = render.create({
      parent: player,
      payload,
      theme: liveSettings.theme,
      sourceLabel: payload.sourceLabel,
      onSkip: () => triggerYouTubeSkip(player)
    });
    activeCard.mount();

    // Begin polling for skip-button availability. We don't click it
    // ourselves; we surface OUR Skip button when YouTube's appears.
    if (skipPoller) clearInterval(skipPoller);
    skipPoller = setInterval(() => {
      // findYouTubeSkipButton already filters for visibility; only
      // surface our Skip when YouTube actually has a clickable one.
      const ytSkip = findYouTubeSkipButton(player);
      if (ytSkip && activeCard) {
        activeCard.showSkipButton();
        clearInterval(skipPoller);
        skipPoller = null;
      }
    }, 250);
  }

  // Selectors are tried in order; the first one that matches AND yields a
  // clickable element wins. We list explicit-button selectors first because
  // some YouTube experiments wrap the skip control in clickable container
  // divs that don't actually invoke the skip handler when clicked.
  const SKIP_SELECTORS = [
    'button.ytp-skip-ad-button',
    'button.ytp-ad-skip-button',
    'button.ytp-ad-skip-button-modern',
    '.ytp-ad-skip-button-modern button',
    '.ytp-ad-skip-button-container button',
    '.ytp-skip-ad-button',
    '.ytp-ad-skip-button-modern',
    '.ytp-ad-skip-button'
  ];

  function isVisible(el) {
    if (!el) return false;
    if (el.offsetParent === null) {
      // offsetParent is null for display:none elements. Fixed-position
      // elements also have null offsetParent but they're not relevant
      // for skip buttons (always position:absolute inside the player).
      return false;
    }
    try {
      const cs = getComputedStyle(el);
      if (cs.display === 'none') return false;
      if (cs.visibility === 'hidden') return false;
      if (parseFloat(cs.opacity) === 0) return false;
    } catch (_e) {}
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function findYouTubeSkipButton(player) {
    for (const sel of SKIP_SELECTORS) {
      const els = player.querySelectorAll(sel);
      for (const el of els) {
        if (isVisible(el)) return el;
      }
    }
    return null;
  }

  function clickElementHard(el) {
    // Try a real .click() first (works for most <button>s).
    try { el.click(); } catch (_e) {}
    // Then dispatch synthetic pointer + mouse events for elements
    // whose handler is bound to pointerdown/pointerup or mousedown.
    try {
      const opts = { bubbles: true, cancelable: true, view: window, button: 0 };
      el.dispatchEvent(new PointerEvent('pointerdown', opts));
      el.dispatchEvent(new MouseEvent('mousedown', opts));
      el.dispatchEvent(new PointerEvent('pointerup', opts));
      el.dispatchEvent(new MouseEvent('mouseup', opts));
      el.dispatchEvent(new MouseEvent('click', opts));
    } catch (err) {
      console.warn('[interlude] youtube: synthetic click failed', err);
    }
  }

  function triggerYouTubeSkip(player) {
    // Best-effort: try clicking YouTube's own visible skip button.
    // Synthetic clicks are usually rejected by the isTrusted check, but
    // some experiments accept them; harmless when ignored.
    const ytSkip = findYouTubeSkipButton(player);
    if (ytSkip) clickElementHard(ytSkip);

    // Fast-forward the underlying ad <video>. Works for some streams,
    // ignored by others (MSE pipeline doesn't fire 'ended' on a bare
    // seek-to-duration). Either way the card comes down so the user
    // can use YouTube's own skip button if our skip didn't take.
    try {
      const video = player.querySelector('video');
      if (video) {
        if (isFinite(video.duration) && video.duration > 0) {
          video.currentTime = video.duration;
        }
        try { video.playbackRate = 16; } catch (_e) {}
      }
    } catch (_err) {}

    // Suppress re-mount until the ad-showing class actually toggles
    // off, so the overlay doesn't flash back if our skip didn't work.
    suppressUntilAdEnds = true;
    tearDownActiveCard();
  }

  function muteAdAudio(player) {
    try {
      const video = player.querySelector('video');
      if (!video) {
        console.warn('[interlude] youtube: no <video> to mute');
        return;
      }
      if (savedAudioState === null) {
        savedAudioState = { muted: video.muted, volume: video.volume };
      }
      // Remove any prior enforcer so successive ads in a pod don't leak
      // volumechange listeners.
      if (muteEnforcer) {
        try { video.removeEventListener('volumechange', muteEnforcer); } catch (_e) {}
      }
      video.muted = true;
      video.volume = 0;

      // YouTube's player code can flip muted/volume back on its own.
      // Re-enforce on every volumechange while the ad is showing.
      muteEnforcer = () => {
        if (!video.muted || video.volume > 0) {
          video.muted = true;
          video.volume = 0;
        }
      };
      video.addEventListener('volumechange', muteEnforcer);
    } catch (err) {
      console.warn('[interlude] youtube: mute failed', err);
    }
  }

  function restoreAdAudio() {
    try {
      if (!activePlayer) return;
      const video = activePlayer.querySelector('video');
      if (video && muteEnforcer) {
        video.removeEventListener('volumechange', muteEnforcer);
      }
      if (video && savedAudioState !== null) {
        video.muted = savedAudioState.muted;
        video.volume = savedAudioState.volume;
      }
    } catch (err) {
      console.warn('[interlude] youtube: unmute failed', err);
    } finally {
      muteEnforcer = null;
      savedAudioState = null;
    }
  }

  function tearDownActiveCard() {
    if (activeCard) {
      try { activeCard.unmount(); } catch (_e) {}
      activeCard = null;
    }
    if (skipPoller) {
      clearInterval(skipPoller);
      skipPoller = null;
    }
    // Note: audio is intentionally NOT restored here. We restore only
    // when ad-showing toggles off (whole ad pod is over) so back-to-back
    // ads in a pod stay muted continuously.
  }
})();
