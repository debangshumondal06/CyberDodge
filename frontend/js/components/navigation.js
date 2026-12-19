/**
 * SecurePixel — Global Navigation Component
 * Sticky header scroll state, active section tracking, keyboard-operable
 * mobile menu drawer with focus management, and Escape closing.
 */

import { scrollToSection } from "../utils/accessibility.js";

export function initNavigation() {
  const header = document.getElementById("site-header");
  const navToggle = document.getElementById("mobile-nav-toggle");
  const drawer = document.getElementById("mobile-nav-drawer");
  const backdrop = document.getElementById("mobile-nav-backdrop");
  const closeBtn = document.getElementById("mobile-nav-close");
  const desktopLinks = Array.from(document.querySelectorAll(".nav-desktop .nav-link"));
  const mobileLinks = Array.from(document.querySelectorAll(".mobile-nav-drawer .mobile-nav-link"));

  let lastFocusedEl = null;

  function updateHeaderScroll() {
    if (!header) return;
    header.classList.toggle("is-scrolled", window.scrollY > 24);
  }

  function openDrawer() {
    if (!drawer || !backdrop || !navToggle) return;
    lastFocusedEl = document.activeElement;
    drawer.hidden = false;
    backdrop.hidden = false;
    navToggle.setAttribute("aria-expanded", "true");
    document.body.style.overflow = "hidden";
    window.requestAnimationFrame(() => closeBtn && closeBtn.focus());
  }

  function closeDrawer(restoreFocus = true) {
    if (!drawer || !backdrop || !navToggle) return;
    drawer.hidden = true;
    backdrop.hidden = true;
    navToggle.setAttribute("aria-expanded", "false");
    document.body.style.overflow = "";
    if (restoreFocus && lastFocusedEl && typeof lastFocusedEl.focus === "function") {
      lastFocusedEl.focus();
    }
  }

  if (navToggle) {
    navToggle.addEventListener("click", () => {
      const isExpanded = navToggle.getAttribute("aria-expanded") === "true";
      if (isExpanded) closeDrawer();
      else openDrawer();
    });
  }

  if (closeBtn) closeBtn.addEventListener("click", () => closeDrawer());
  if (backdrop) backdrop.addEventListener("click", () => closeDrawer());

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && drawer && !drawer.hidden) {
      closeDrawer();
    }
    // Simple focus trap while drawer is open
    if (event.key === "Tab" && drawer && !drawer.hidden) {
      const focusables = drawer.querySelectorAll("a[href], button:not(:disabled)");
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });

  // Close mobile drawer when selecting a nav link
  mobileLinks.forEach((link) => {
    link.addEventListener("click", () => closeDrawer(false));
  });

  // Wire Launch Demo / scroll links
  document.querySelectorAll("[data-scroll-target]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.getAttribute("data-scroll-target");
      if (target) {
        closeDrawer(false);
        scrollToSection(target);
      }
    });
  });

  // Active section highlight via IntersectionObserver
  const sections = ["home", "how-it-works", "hide", "recover", "results", "project"]
    .map((id) => document.getElementById(id))
    .filter(Boolean);

  if ("IntersectionObserver" in window && sections.length) {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (!visible.length) return;
        const activeId = visible[0].target.id;
        [...desktopLinks, ...mobileLinks].forEach((link) => {
          const href = link.getAttribute("href");
          link.classList.toggle("is-active", href === `#${activeId}`);
        });
      },
      { rootMargin: "-25% 0px -55% 0px", threshold: [0.1, 0.35, 0.6] }
    );
    sections.forEach((sec) => observer.observe(sec));
  }

  window.addEventListener("scroll", updateHeaderScroll, { passive: true });
  updateHeaderScroll();
}
