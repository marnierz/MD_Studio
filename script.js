// Team carousel — text rotates between 3 states, photo stays static.
// Auto-advances every 1.5s once scrolled into view (same pattern as the
// WhatsApp block's autoplay — no scroll-position math, no wheel/touch
// interception, nothing that can fight real input). Clicking a dot takes
// over manually and stops the timer for good.
(function initTeamCarousel() {
  const dots = Array.from(document.querySelectorAll('.team-card .dot'));
  const panels = Array.from(document.querySelectorAll('.team-card .team-panel'));
  const card = document.querySelector('.team-card');
  if (!dots.length || !panels.length || !card) return;

  const STEP_INTERVAL_MS = 5000;
  let index = 0;
  let timer = null;

  function setActive(newIndex) {
    index = newIndex;
    panels.forEach((panel) => {
      panel.classList.toggle('is-active', panel.getAttribute('data-panel') === String(index));
    });
    dots.forEach((dot) => {
      const active = dot.getAttribute('data-index') === String(index);
      dot.classList.toggle('is-active', active);
      dot.setAttribute('aria-selected', active ? 'true' : 'false');
    });
  }

  function stopAutoplay() {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  }

  dots.forEach((dot) => {
    dot.addEventListener('click', () => {
      stopAutoplay();
      setActive(Number(dot.getAttribute('data-index')));
    });
  });

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReducedMotion) return;

  function startAutoplay() {
    timer = setInterval(() => {
      setActive((index + 1) % panels.length);
    }, STEP_INTERVAL_MS);
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          startAutoplay();
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.4 }
  );

  observer.observe(card);
})();

// Entrance reveal — one animation per block, skipped entirely under prefers-reduced-motion.
(function initReveal() {
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const targets = document.querySelectorAll('.reveal');

  if (prefersReducedMotion || !('IntersectionObserver' in window)) {
    targets.forEach((el) => el.classList.add('is-visible'));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.15 }
  );

  targets.forEach((el) => observer.observe(el));
})();

// Chat bubbles — each one reveals independently as it scrolls into view.
(function initChatStream() {
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const bubbles = document.querySelectorAll('.bubble-reveal');

  if (prefersReducedMotion || !('IntersectionObserver' in window)) {
    bubbles.forEach((el) => el.classList.add('is-visible'));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.4 }
  );

  bubbles.forEach((el) => observer.observe(el));
})();

// Chat track — auto-plays through the conversation on its own timer once
// the block scrolls into view. No wheel/touch interception at all: that
// was the fragile part before (fighting the browser's own scroll handling).
// This is simpler and can't get into a tug-of-war with real input.
(function initChatAutoplay() {
  const track = document.querySelector('.chat-track');
  if (!track) return;

  const body = track.querySelector('.chat-viewport-body');
  const inner = track.querySelector('.chat-inner');
  const bubbles = inner ? Array.from(inner.querySelectorAll('.bubble')) : [];
  if (!body || !inner || !bubbles.length) return;

  const STEP_INTERVAL_MS = 1900;
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let index = 0;

  function targetOffset() {
    const bubble = bubbles[index];
    const maxTranslate = Math.max(0, inner.scrollHeight - body.clientHeight);
    const wanted = bubble.offsetTop + bubble.offsetHeight - body.clientHeight + 24;
    return Math.max(0, Math.min(wanted, maxTranslate));
  }

  function render() {
    inner.style.transform = `translateY(-${targetOffset()}px)`;
    bubbles[index].classList.add('is-shown');
  }

  if (prefersReducedMotion) {
    index = bubbles.length - 1;
    bubbles.forEach((b) => b.classList.add('is-shown'));
    render();
    return;
  }

  function play() {
    render(); // show bubble 0 immediately
    const timer = setInterval(() => {
      index += 1;
      render();
      if (index >= bubbles.length - 1) clearInterval(timer);
    }, STEP_INTERVAL_MS);
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          play();
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.4 }
  );

  observer.observe(track);
  window.addEventListener('resize', render);
  document.fonts?.ready?.then(render);
  render();
})();

// Contact form — submits to Formspree via fetch (stays on the page, shows
// the thank-you message in place, no redirect). Falls back to a normal
// form POST — which Formspree also accepts and will redirect after — if
// fetch fails for any reason (offline, ad-blocker, etc.), so the form
// never silently does nothing. Requires the real Formspree form ID to be
// set in the <form action> in index.html before this actually delivers
// anywhere; until then Formspree will just 404 and the fallback fires.
(function initContactForm() {
  const form = document.getElementById('contact-form');
  if (!form) return;

  function showSuccess() {
    const success = form.querySelector('.contact-form-success');
    Array.from(form.elements).forEach((el) => {
      if ('disabled' in el) el.disabled = true;
    });
    if (success) success.hidden = false;
  }

  form.addEventListener('submit', (e) => {
    if (!form.reportValidity()) {
      e.preventDefault();
      return;
    }

    e.preventDefault();

    fetch(form.action, {
      method: form.method,
      body: new FormData(form),
      headers: { Accept: 'application/json' },
    })
      .then((response) => {
        if (response.ok) {
          showSuccess();
        } else {
          form.submit(); // let the browser do a plain POST + redirect as fallback
        }
      })
      .catch(() => {
        form.submit();
      });
  });
})();

// Stagger index — tags each card inside a .stagger container with --i so
// the CSS transition-delay can cascade them one after another.
(function initStaggerIndex() {
  document.querySelectorAll('.stagger').forEach((container) => {
    Array.from(container.querySelectorAll(':scope > .card')).forEach((card, i) => {
      card.style.setProperty('--i', i);
    });
  });
})();

// Count-up numbers — the leading integer in a .stat-number counts up from 0
// once the card scrolls into view. Non-numeric stats (like "?") are left
// alone. Skipped entirely under prefers-reduced-motion.
(function initCountUp() {
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const targets = document.querySelectorAll('.stat-number');

  if (prefersReducedMotion || !('IntersectionObserver' in window)) return;

  function animate(el) {
    const original = el.textContent.trim();
    const match = original.match(/^(\d+)/);
    if (!match) return; // nothing numeric to count (e.g. "?")

    const target = parseInt(match[1], 10);
    const prefix = original.slice(0, match.index);
    const suffix = original.slice(match.index + match[1].length);
    const duration = 2200;
    const start = performance.now();

    function tick(now) {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const value = Math.round(target * eased);
      el.textContent = `${prefix}${value}${suffix}`;
      if (progress < 1) requestAnimationFrame(tick);
      else el.textContent = original;
    }

    el.textContent = `${prefix}0${suffix}`;
    requestAnimationFrame(tick);
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          animate(entry.target);
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.5 }
  );

  targets.forEach((el) => observer.observe(el));
})();

// Scroll progress bar — rAF-throttled scroll listener.
(function initScrollFlair() {
  const progressBar = document.querySelector('.scroll-progress');

  function update() {
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    const progress = scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0;

    if (progressBar) {
      progressBar.style.transform = `scaleX(${progress})`;
    }
  }

  let ticking = false;
  function onScroll() {
    if (!ticking) {
      requestAnimationFrame(() => {
        update();
        ticking = false;
      });
      ticking = true;
    }
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', update);
  update();
})();
