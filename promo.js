(function () {
  'use strict';

  const BASE =
    'https://stormpulsegames.github.io/stormpulse-promo/';

  let opts = {};
  let busy = false;
  let previousFocus;
  let lastEvent = null;

  const safeURL = (v) => {
    try {
      const u = new URL(v);
      return u.protocol === 'https:' &&
        u.hostname === 'www.amazon.com'
        ? u.href : null;
    } catch {
      return null;
    }
  };

  const el = (tag, cls, txt) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (txt) n.textContent = txt;
    return n;
  };

  function close() {
    const overlay = document.getElementById('sp-overlay');
    if (!overlay) return;

    overlay.remove();
    previousFocus?.focus();
    opts.onClose?.();
  }

  function open(url) {
    if (!safeURL(url)) return;
    if (opts.openStore) {
      opts.openStore(url);
    } else {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  }

  async function show(force = false, event = 'launch') {
    if (busy || document.getElementById('sp-overlay')) {
      return false;
    }

    busy = true;

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2500);

      let config;
      try {
        const r = await fetch(
          BASE + 'games.json',
          {
            cache: 'no-store',
            signal: controller.signal
          }
        );

        if (!r.ok) throw Error('config');
        config = await r.json();

      } finally {
        clearTimeout(timer);
      }

      if (!config.enabled || !Array.isArray(config.games)) {
        return false;
      }

      if (!force) {
        if (event === 'launch' && config.onLaunch === false) {
          return false;
        }

        if (event === 'mainMenu' && config.onMainMenu === false) {
          return false;
        }
      }

      // Filter eligible games.
      const games = config.games.filter(g =>
        g.id !== opts.gameId &&
        (!g.horror || opts.allowHorror === true) &&
        safeURL(g.url)
      );

      // Randomize eligible games when more than 3 are available.
      if (games.length > 3) {
        for (let i = games.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [games[i], games[j]] = [games[j], games[i]];
        }
      }

      // Keep the approved 3-card layout.
      games.splice(3);

      if (!games.length) return false;

      const overlay = el('div');
      overlay.id = 'sp-overlay';

      const panel = el('section', 'sp-panel');
      panel.setAttribute('role', 'dialog');
      panel.setAttribute('aria-modal', 'true');
      panel.setAttribute(
        'aria-label',
        'More games from StormPulse Games'
      );

      const x = el('button', 'sp-close', '×');
      x.setAttribute('aria-label', 'Close promotion');
      x.onclick = close;
      panel.append(x);

      const brand = el('div', 'sp-brand', '⚡ StormPulse');
      brand.append(el('span', '', 'GAMES'));

      panel.append(
        brand,
        el('h2', '', '★ More Great Games from StormPulse Games! ★')
      );

      const grid = el('div', 'sp-grid');

      for (const g of games) {
        const card = el('article', 'sp-card');
        const img = el('img');

        img.alt = g.title;
        img.src = BASE + String(g.image).replace(/^\/+/, '');

        card.append(
          img,
          el('div', 'sp-name', g.title)
        );

        if (
          opts.market === config.market &&
          typeof g.price === 'string'
        ) {
          card.append(el('div', 'sp-price', g.price));
        }

        const b = el('button', 'sp-buy', '🛒 BUY NOW');
        b.onclick = () => open(g.url);

        card.append(b);
        grid.append(card);
      }

      panel.append(grid);

      if (safeURL(config.moreGames)) {
        const more = el(
          'button',
          'sp-more',
          '🎮 MORE GAMES »'
        );

        more.onclick = () => open(config.moreGames);
        panel.append(more);
      }

      panel.append(
        el(
          'p',
          'sp-note',
          'Prices may vary by region. Confirm the final price on Amazon.'
        )
      );

      overlay.append(panel);

      previousFocus = document.activeElement;
      document.body.append(overlay);

      overlay.addEventListener('keydown', e => {
        if (e.key === 'Escape') {
          e.preventDefault();
          close();
        }

        if (e.key === 'Tab') {
          const buttons = [...overlay.querySelectorAll('button')];

          if (
            e.shiftKey &&
            document.activeElement === buttons[0]
          ) {
            e.preventDefault();
            buttons[buttons.length - 1].focus();
          } else if (
            !e.shiftKey &&
            document.activeElement === buttons[buttons.length - 1]
          ) {
            e.preventDefault();
            buttons[0].focus();
          }
        }
      });

      x.focus();

      return true;

    } catch {
      return false;

    } finally {
      busy = false;
    }
  }

  window.StormPulsePromo = {
    init(o) {
      opts = { ...o };
      lastEvent = null;
    },

    show,
    close,

    onLaunch() {
      if (lastEvent !== null) return false;
      lastEvent = 'launch';
      return show(false, 'launch');
    },

    onGameplayStart() {
      lastEvent = 'gameplay';
      close();
    },

    onMainMenu() {
      if (lastEvent !== 'gameplay') return false;
      lastEvent = 'mainMenu';
      return show(false, 'mainMenu');
    }
  };

})();
