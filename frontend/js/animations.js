/**
 * SecurePixel — Scroll & text animations (classic script, works on file:// and HTTP)
 *
 * What it does
 *   1. Scroll entrances  — fade-up / fade-left / fade-right / zoom-in, with
 *                          staggered groups (cards, steps, spec items…).
 *   2. Text animations   — headline word-by-word reveal (hero + every section
 *                          title) and a typewriter on the hero eyebrow.
 *   3. Scroll extras     — thin brass reading-progress bar and a light
 *                          parallax on the hero specimen frame.
 *
 * Add your own animation to any element in index.html:
 *     <div data-anim="fade-up" data-anim-delay="200">…</div>
 * Types: fade-up | fade-left | fade-right | zoom-in | fade
 *
 * Everything is skipped when the visitor prefers reduced motion, and nothing
 * is hidden unless this script runs (html.sp-anim-ready is added here).
 */
(function () {
  "use strict";

  var reduceMotion =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var hasIO = "IntersectionObserver" in window;

  /* ------------------------------------------------------------------ */
  /* Configuration — selectors the script animates automatically         */
  /* ------------------------------------------------------------------ */

  // Single elements: [selector, animation, { delay, dur, loadOnly }]
  // loadOnly = the delay is page-load choreography, so it only applies when the
  // element is already on screen at load (never when scrolled to later).
  var SINGLES = [
    [".hero-supporting", "fade-up", { delay: 900, loadOnly: true }],
    [".hero-qualifier", "fade-up", { delay: 1050, loadOnly: true }],
    [".hero-actions", "fade-up", { delay: 1200, loadOnly: true }],
    [".hero-secondary-row", "fade-up", { delay: 1350, loadOnly: true }],
    [".hero-visual-frame", "zoom-in", { delay: 450, dur: 1300, loadOnly: true }],
    [".section-header .section-index", "fade-right", {}],
    [".section-header > .lead", "fade-up", { delay: 280 }],
    [".section-header-row > .btn, .section-header-row > .status-badge", "fade-left", { delay: 420 }],
    [".results-empty", "zoom-in", {}],
    [".contact-cta-strip", "zoom-in", {}],
    ["#history-disclosure", "fade-up", {}],
    [".reverse-flow-panel > .cluster-between", "fade-up", {}]
  ];

  // Staggered groups: [parent, children, animation, step ms, base delay ms, loadOnly]
  var GROUPS = [
    [".hero-specs", ".hero-spec-item", "fade-up", 90, 1500, true],
    [".pipeline-grid", ".pipeline-step", "fade-up", 100, 0],
    [".reverse-flow-steps", ".reverse-node, .reverse-arrow", "fade-up", 110, 150],
    [".how-notes-grid", ":scope > *", "fade-up", 130, 0],
    [".hide-stepper", ".hide-step-card", "fade-up", 90, 0],
    ["#hide-form", ":scope > .card", "fade-up", 160, 0],
    ["#recover .grid-task", ":scope > *", "fade-up", 160, 0],
    [".recover-guidance-list", ".recover-rule-item", "fade-right", 120, 200],
    [".contact-grid", ":scope > .card", "fade-up", 150, 0],
    [".footer-grid", ":scope > *", "fade-up", 110, 0]
  ];

  // Headlines that animate word by word, and their start delay (ms)
  var SPLITS = [
    [".hero-title", 250]
  ];

  /* ------------------------------------------------------------------ */
  /* Helpers                                                             */
  /* ------------------------------------------------------------------ */

  function $all(sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  }

  function childrenOf(parent, sel) {
    if (sel.indexOf(":scope") === 0) {
      // Avoid relying on :scope support in querySelectorAll for old engines
      var direct = Array.prototype.slice.call(parent.children);
      var rest = sel.replace(/^:scope\s*>\s*/, "");
      if (rest === "*") return direct;
      return direct.filter(function (el) {
        return el.matches(rest);
      });
    }
    return $all(sel, parent);
  }

  function onScreenAtLoad(el) {
    var r = el.getBoundingClientRect();
    return r.top < window.innerHeight && r.bottom > 0;
  }

  function tag(el, type, delay, dur) {
    if (el.hasAttribute("data-anim") || el.classList.contains("sp-split")) return;
    el.setAttribute("data-anim", type);
    if (delay) el.setAttribute("data-anim-delay", String(delay));
    if (dur) el.setAttribute("data-anim-dur", String(dur));
  }

  /* ------------------------------------------------------------------ */
  /* Headline word split                                                 */
  /* ------------------------------------------------------------------ */

  function splitWords(el, baseDelay) {
    var index = 0;

    (function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (child) {
        if (child.nodeType === 3) {
          var frag = document.createDocumentFragment();
          child.textContent.split(/(\s+)/).forEach(function (part) {
            if (!part) return;
            if (/^\s+$/.test(part)) {
              frag.appendChild(document.createTextNode(part));
            } else {
              var span = document.createElement("span");
              span.className = "sp-word";
              span.style.setProperty("--i", String(index++));
              span.textContent = part;
              frag.appendChild(span);
            }
          });
          child.parentNode.replaceChild(frag, child);
        } else if (child.nodeType === 1 && child.tagName !== "BR") {
          if (child.tagName === "EM") child.classList.add("sp-em");
          walk(child);
        }
      });
    })(el);

    el.classList.add("sp-split");
    el.style.setProperty("--sp-delay", baseDelay + "ms");
  }

  /* ------------------------------------------------------------------ */
  /* Typewriter (hero eyebrow)                                           */
  /* ------------------------------------------------------------------ */

  function typewriter(el, startDelay) {
    var full = el.textContent.replace(/\s+/g, " ").trim();
    if (!full) return;

    // Screen readers get the full sentence immediately; sighted users see it typed.
    var sr = document.createElement("span");
    sr.className = "visually-hidden";
    sr.textContent = full;
    var vis = document.createElement("span");
    vis.setAttribute("aria-hidden", "true");

    el.style.minHeight = el.offsetHeight + "px"; // prevent layout shift
    el.textContent = "";
    el.appendChild(sr);
    el.appendChild(vis);
    el.classList.add("sp-typing");

    var i = 0;
    var step = Math.max(18, Math.min(34, 1100 / full.length));

    function tick() {
      i += 1;
      vis.textContent = full.slice(0, i);
      if (i < full.length) {
        window.setTimeout(tick, step);
      } else {
        window.setTimeout(function () {
          el.classList.remove("sp-typing");
          el.style.minHeight = "";
        }, 1600);
      }
    }
    window.setTimeout(tick, startDelay);
  }

  /* ------------------------------------------------------------------ */
  /* Repeating typewriter for every .section-title (replays each view)   */
  /* ------------------------------------------------------------------ */

  function setupSectionHeadingTyping() {
    var headings = $all(".section-title");
    if (!headings.length) return;

    headings.forEach(function (el) {
      var full = el.textContent.replace(/\s+/g, " ").trim();
      if (!full) return;

      // Screen readers always see the intact heading; the hidden sizer reserves
      // exact wrapped height at every viewport width to avoid layout shift.
      var sr = document.createElement("span");
      sr.className = "visually-hidden";
      sr.textContent = full;

      var sizer = document.createElement("span");
      sizer.className = "sp-type-sizer";
      sizer.setAttribute("aria-hidden", "true");
      sizer.textContent = full;

      var live = document.createElement("span");
      live.className = "sp-type-live";
      live.setAttribute("aria-hidden", "true");

      el.textContent = "";
      el.appendChild(sr);
      el.appendChild(sizer);
      el.appendChild(live);
      el.classList.add("sp-type-heading");

      var baseStep = Math.max(28, Math.min(58, 1280 / full.length));
      var timerId = 0;
      var caretTimerId = 0;
      var active = false;

      function clearTimers() {
        if (timerId) {
          window.clearTimeout(timerId);
          timerId = 0;
        }
        if (caretTimerId) {
          window.clearTimeout(caretTimerId);
          caretTimerId = 0;
        }
      }

      function resetHeading() {
        clearTimers();
        active = false;
        live.textContent = "";
        el.classList.remove("is-typing", "is-typed", "is-caret-done");
      }

      function startTyping() {
        clearTimers();
        active = true;
        live.textContent = "";
        el.classList.remove("is-typed", "is-caret-done");
        el.classList.add("is-typing");

        var i = 0;
        function tick() {
          if (!active) return;
          i += 1;
          live.textContent = full.slice(0, i);
          if (i < full.length) {
            var ch = full.charAt(i - 1);
            var pause = ch === " " || ch === "&" || ch === "—" ? 22 : 0;
            timerId = window.setTimeout(tick, baseStep + pause);
          } else {
            timerId = 0;
            el.classList.remove("is-typing");
            el.classList.add("is-typed");
            caretTimerId = window.setTimeout(function () {
              caretTimerId = 0;
              if (active) {
                el.classList.add("is-caret-done");
              }
            }, 1800);
          }
        }

        timerId = window.setTimeout(tick, 140);
      }

      var observer = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (!entry.isIntersecting) {
              if (active || live.textContent) resetHeading();
              return;
            }
            if (entry.intersectionRatio >= 0.2 && !active) {
              startTyping();
            }
          });
        },
        { threshold: [0, 0.2], rootMargin: "0px 0px -4% 0px" }
      );

      observer.observe(el);
    });
  }

  /* ------------------------------------------------------------------ */
  /* Reveal engine                                                       */
  /* ------------------------------------------------------------------ */

  var pending = []; // elements waiting to enter

  function play(el, instant) {
    if (el.classList.contains("sp-in") || el.classList.contains("sp-instant")) return;

    if (instant) {
      el.classList.add("sp-in", "sp-instant");
      return;
    }

    var delay = parseInt(el.getAttribute("data-anim-delay"), 10) || 0;
    var dur = parseInt(el.getAttribute("data-anim-dur"), 10) || 0;
    if (el.hasAttribute("data-anim")) {
      el.style.setProperty("--sp-delay", delay + "ms");
      if (dur) el.style.setProperty("--sp-dur", dur + "ms");
    }
    el.classList.add("sp-in");

    if (el.hasAttribute("data-anim")) {
      // Hand the element back to its normal CSS once the entrance is done,
      // so hover transitions etc. are exactly as before.
      var cleaned = false;
      var cleanup = function () {
        if (cleaned) return;
        cleaned = true;
        el.removeAttribute("data-anim");
        el.classList.remove("sp-in");
        el.style.removeProperty("--sp-delay");
        el.style.removeProperty("--sp-dur");
      };
      el.addEventListener("animationend", function onEnd(e) {
        if (e.target !== el) return;
        el.removeEventListener("animationend", onEnd);
        cleanup();
      });
      window.setTimeout(cleanup, delay + (dur || 900) + 600);
    }
  }

  function revealTarget(entry) {
    var el = entry.target;
    var rect = entry.boundingClientRect;
    // Already scrolled past (e.g. jumped via a link): show without animating.
    play(el, rect.bottom < 0);
  }

  function setupObserver() {
    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting && entry.boundingClientRect.bottom >= 0) return;
          observer.unobserve(entry.target);
          pending = pending.filter(function (el) {
            return el !== entry.target;
          });
          revealTarget(entry);
        });
      },
      { threshold: 0.1, rootMargin: "0px 0px -6% 0px" }
    );

    pending.forEach(function (el) {
      observer.observe(el);
    });

    // Safety net: anything the visitor has jumped past is revealed instantly.
    var sweeping = false;
    function sweep() {
      sweeping = false;
      pending = pending.filter(function (el) {
        if (el.getBoundingClientRect().bottom < 0) {
          observer.unobserve(el);
          play(el, true);
          return false;
        }
        return true;
      });
    }
    window.addEventListener(
      "scroll",
      function () {
        if (!sweeping && pending.length) {
          sweeping = true;
          window.requestAnimationFrame(sweep);
        }
      },
      { passive: true }
    );
  }

  /* ------------------------------------------------------------------ */
  /* Scroll progress + parallax                                          */
  /* ------------------------------------------------------------------ */

  function setupScrollEffects() {
    var bar = document.createElement("div");
    bar.className = "sp-progress";
    bar.setAttribute("aria-hidden", "true");
    document.body.appendChild(bar);

    var frame = document.querySelector(".hero-visual-frame");
    var ticking = false;

    function update() {
      ticking = false;
      var y = window.pageYOffset || document.documentElement.scrollTop || 0;
      var max = document.documentElement.scrollHeight - window.innerHeight;
      var p = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
      document.documentElement.style.setProperty("--sp-progress", p.toFixed(4));

      if (frame && y < window.innerHeight * 1.3) {
        frame.style.setProperty("--sp-py", (-y * 0.07).toFixed(1) + "px");
      }
    }

    function onScroll() {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(update);
      }
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    update();
  }

  /* ------------------------------------------------------------------ */
  /* Interactive card optics (cursor spotlight + subtle 3D tilt)         */
  /* ------------------------------------------------------------------ */

  var SPOTLIGHT_SEL =
    ".card, .pipeline-step, .reverse-node, .hide-step-card, .metric-card, .results-empty, .recovered-vault, .contact-cta-strip";

  var TILT_LIMITS = [
    [".metric-card", 3.6],
    [".pipeline-step", 3.0],
    [".hide-step-card", 3.0],
    [".reverse-node", 2.8],
    [".contact-grid > .card", 1.8],
    [".results-empty", 1.4]
  ];

  var GLINT_SEL = ".card, .pipeline-step, .reverse-node, .contact-cta-strip";

  function tiltLimitFor(el) {
    for (var i = 0; i < TILT_LIMITS.length; i++) {
      if (el.matches && el.matches(TILT_LIMITS[i][0])) return TILT_LIMITS[i][1];
    }
    return 0;
  }

  function bindCardOptics(el) {
    if (!el || el.dataset.spOptics === "1") return;
    el.dataset.spOptics = "1";

    var maxTilt = tiltLimitFor(el);
    var rafId = 0;
    var lastX = 0;
    var lastY = 0;

    function apply() {
      rafId = 0;
      var rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      var px = Math.min(1, Math.max(0, (lastX - rect.left) / rect.width));
      var py = Math.min(1, Math.max(0, (lastY - rect.top) / rect.height));
      el.style.setProperty("--card-mx", (px * 100).toFixed(1) + "%");
      el.style.setProperty("--card-my", (py * 100).toFixed(1) + "%");
      if (maxTilt > 0) {
        var rx = (0.5 - py) * maxTilt * 2;
        var ry = (px - 0.5) * maxTilt * 2;
        el.style.setProperty("--card-rx", rx.toFixed(2) + "deg");
        el.style.setProperty("--card-ry", ry.toFixed(2) + "deg");
      }
    }

    el.addEventListener(
      "pointermove",
      function (e) {
        if (e.pointerType && e.pointerType !== "mouse" && e.pointerType !== "pen") return;
        lastX = e.clientX;
        lastY = e.clientY;
        if (!rafId) rafId = window.requestAnimationFrame(apply);
      },
      { passive: true }
    );

    el.addEventListener(
      "pointerleave",
      function () {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
        el.style.removeProperty("--card-rx");
        el.style.removeProperty("--card-ry");
        el.style.removeProperty("--card-mx");
        el.style.removeProperty("--card-my");
      },
      { passive: true }
    );
  }

  function setupCardOptics() {
    var finePointer =
      window.matchMedia && window.matchMedia("(pointer: fine)").matches;

    if (finePointer) {
      $all(SPOTLIGHT_SEL).forEach(bindCardOptics);
    }

    // One-shot sheen sweep as cards scroll into view
    var glintTargets = $all(GLINT_SEL);
    if (glintTargets.length && hasIO) {
      var glintIO = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (!entry.isIntersecting) return;
            var el = entry.target;
            glintIO.unobserve(el);
            window.setTimeout(function () {
              el.classList.add("sp-card-glint");
              window.setTimeout(function () {
                el.classList.remove("sp-card-glint");
              }, 1450);
            }, 420);
          });
        },
        { threshold: 0.25 }
      );
      glintTargets.forEach(function (el) {
        glintIO.observe(el);
      });
    }
  }

  function setupMetricCardObserver() {
    var grid = document.getElementById("results-metrics-grid");
    if (!grid || !("MutationObserver" in window)) return;

    var finePointer =
      window.matchMedia && window.matchMedia("(pointer: fine)").matches;

    function enhanceCards() {
      $all(".metric-card", grid).forEach(function (card, idx) {
        if (card.dataset.spMetricBound === "1") return;
        card.dataset.spMetricBound = "1";
        card.style.setProperty("--sp-delay", idx * 90 + "ms");
        card.classList.add("sp-metric-enter");
        if (finePointer) bindCardOptics(card);
        window.setTimeout(function () {
          card.classList.remove("sp-metric-enter");
          card.style.removeProperty("--sp-delay");
        }, idx * 90 + 900);
      });
    }

    var mo = new MutationObserver(enhanceCards);
    mo.observe(grid, { childList: true });
    enhanceCards();
  }

  /* ------------------------------------------------------------------ */
  /* Init                                                                */
  /* ------------------------------------------------------------------ */

  function init() {
    if (reduceMotion || !hasIO) return;

    // 1. Mark what should animate
    SINGLES.forEach(function (row) {
      $all(row[0]).forEach(function (el) {
        var d = row[2].delay;
        if (row[2].loadOnly && !onScreenAtLoad(el)) d = 0;
        tag(el, row[1], d, row[2].dur);
      });
    });

    GROUPS.forEach(function (row) {
      $all(row[0]).forEach(function (parent) {
        var base = row[5] && !onScreenAtLoad(parent) ? 0 : row[4];
        childrenOf(parent, row[1]).forEach(function (child, i) {
          tag(child, row[2], base + i * row[3]);
        });
      });
    });

    SPLITS.forEach(function (row) {
      $all(row[0]).forEach(function (el) {
        splitWords(el, row[1]);
      });
    });

    // Section header rules draw themselves in
    $all(".section-header-row").forEach(function (el) {
      el.classList.add("sp-rule");
    });

    // 2. Switch the enhancement on (this is what makes pending items invisible)
    document.documentElement.classList.add("sp-anim-ready");

    // 3. Everything that should wait for the viewport
    pending = $all("[data-anim], .sp-split, .section-header-row.sp-rule");
    setupObserver();

    // 4. Hero typewriter + repeating section heading typewriter
    var eyebrow = document.querySelector(".hero-section .eyebrow");
    if (eyebrow) typewriter(eyebrow, 350);
    setupSectionHeadingTyping();

    // 5. Progress bar + parallax
    setupScrollEffects();

    // 6. Interactive card optics & staggered dynamic metric reveals
    setupCardOptics();
    setupMetricCardObserver();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
