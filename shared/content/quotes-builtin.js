// Curated mindfulness quotes — voice-anchored toward Mary Oliver,
// Marcus Aurelius, and Thich Nhat Hanh, with adjacent voices that share
// the register (no imperative self-help, no exclamation marks, no
// hashtag-friendly quips, no fake attribution).
//
// These are also used as the few-shot examples for the AI prompt in
// Unit 3 — the voice the AI is asked to imitate is the voice on this
// list. Add or remove with that in mind.

(function (root) {
  const QUOTES = [
    { text: "You do not have to be good. You do not have to walk on your knees for a hundred miles through the desert, repenting.", author: "Mary Oliver" },
    { text: "Tell me, what is it you plan to do with your one wild and precious life?", author: "Mary Oliver" },
    { text: "Pay attention. Be astonished. Tell about it.", author: "Mary Oliver" },
    { text: "Attention is the beginning of devotion.", author: "Mary Oliver" },
    { text: "Instructions for living a life: pay attention, be astonished, tell about it.", author: "Mary Oliver" },

    { text: "You have power over your mind — not outside events. Realize this, and you will find strength.", author: "Marcus Aurelius" },
    { text: "When you arise in the morning, think of what a precious privilege it is to be alive — to breathe, to think, to enjoy, to love.", author: "Marcus Aurelius" },
    { text: "Confine yourself to the present.", author: "Marcus Aurelius" },
    { text: "The best revenge is not to be like your enemy.", author: "Marcus Aurelius" },
    { text: "Waste no more time arguing what a good man should be. Be one.", author: "Marcus Aurelius" },

    { text: "Walk as if you are kissing the earth with your feet.", author: "Thich Nhat Hanh" },
    { text: "Smile, breathe, and go slowly.", author: "Thich Nhat Hanh" },
    { text: "The present moment is filled with joy and happiness. If you are attentive, you will see it.", author: "Thich Nhat Hanh" },
    { text: "Drink your tea slowly and reverently, as if it is the axis on which the world earth revolves — slowly, evenly, without rushing toward the future.", author: "Thich Nhat Hanh" },
    { text: "Feelings come and go like clouds in a windy sky. Conscious breathing is my anchor.", author: "Thich Nhat Hanh" },

    { text: "Nature does not hurry, yet everything is accomplished.", author: "Lao Tzu" },
    { text: "Knowing others is intelligence; knowing yourself is true wisdom.", author: "Lao Tzu" },
    { text: "When I let go of what I am, I become what I might be.", author: "Lao Tzu" },

    { text: "The wound is the place where the light enters you.", author: "Rumi" },
    { text: "Don't grieve. Anything you lose comes round in another form.", author: "Rumi" },

    { text: "You are the sky. Everything else is just the weather.", author: "Pema Chödrön" },

    { text: "Be patient toward all that is unsolved in your heart and try to love the questions themselves.", author: "Rainer Maria Rilke" },
    { text: "The only journey is the one within.", author: "Rainer Maria Rilke" },

    { text: "In the beginner's mind there are many possibilities, but in the expert's there are few.", author: "Shunryu Suzuki" },

    { text: "Be here now.", author: "Ram Dass" },
    { text: "We're all just walking each other home.", author: "Ram Dass" },

    { text: "How we spend our days is, of course, how we spend our lives.", author: "Annie Dillard" },
    { text: "Live in each season as it passes; breathe the air, drink the drink, taste the fruit.", author: "Henry David Thoreau" },

    { text: "Realize deeply that the present moment is all you ever have.", author: "Eckhart Tolle" },
    { text: "What we plant in the soil of contemplation, we shall reap in the harvest of action.", author: "Meister Eckhart" }
  ];

  function next(random = Math.random) {
    return QUOTES[Math.floor(random() * QUOTES.length)];
  }

  function all() {
    return QUOTES.slice();
  }

  const builtin = { next, all, count: QUOTES.length };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = builtin;
  } else {
    root.Interlude = root.Interlude || {};
    root.Interlude.content = root.Interlude.content || {};
    root.Interlude.content.builtin = builtin;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
