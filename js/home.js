/* Homepage behaviour: release state, hero media, header, menu, video facades. */
(function () {
  "use strict";

  // Edit this object for the next single. The hero switches to the "after" texts at releaseAt.
  var RELEASE = {
    releaseAt: "2027-01-15T00:00:00Z",
    title: "HAPPY EVER AFTER",
    name: "Happy Ever After",
    labelBefore: "NEW SINGLE",
    labelAfter: "OUT NOW",
    dateText: "OUT JANUARY 15",
    tickerBefore: "HAPPY EVER AFTER \u2736 OUT 15.01.2027 \u2736 PRE-SAVE NOW \u2736",
    tickerAfter: "HAPPY EVER AFTER \u2736 OUT NOW \u2736",
    ctaBefore: "Pre-save",
    ctaAfter: "Listen",
    ctaUrl: "https://listen.kickedoutofthesky.com/happyeverafter",
    hero: {
      horizontal: {
        webm: "img/video/hero-horizontal.webm",
        mp4: "img/video/hero-horizontal.mp4",
        poster: "img/hero-horizontal-poster.jpg",
        avif: "img/hero-horizontal-poster.avif",
        width: 1920,
        height: 1080,
      },
      vertical: {
        webm: "img/video/hero-vertical.webm",
        mp4: "img/video/hero-vertical.mp4",
        poster: "img/hero-vertical-poster.jpg",
        avif: "img/hero-vertical-poster.avif",
        width: 606,
        height: 1080,
      },
    },
  };

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $ = function (id) {
    return document.getElementById(id);
  };

  function setText(id, text) {
    var el = $(id);
    if (el) el.textContent = text;
  }

  var releaseTime = new Date(RELEASE.releaseAt).getTime();

  function applyReleaseState() {
    var released = Date.now() >= releaseTime;
    setText("heroLabel", released ? RELEASE.labelAfter : RELEASE.labelBefore);
    setText("heroTitle", RELEASE.title);
    var date = $("heroDate");
    if (date) {
      date.textContent = RELEASE.dateText;
      date.hidden = released;
    }
    var countdown = $("countdown");
    if (countdown) countdown.hidden = released;
    var cta = $("heroCta");
    if (cta) {
      cta.textContent = released ? RELEASE.ctaAfter : RELEASE.ctaBefore;
      cta.setAttribute("href", RELEASE.ctaUrl);
    }
    var track = $("tickerTrack");
    if (track) {
      var text = released ? RELEASE.tickerAfter : RELEASE.tickerBefore;
      if (track.dataset.text !== text) {
        track.dataset.text = text;
        var chunk = (text + " ").repeat(6);
        track.innerHTML = "";
        for (var i = 0; i < 2; i++) {
          var span = document.createElement("span");
          span.textContent = chunk;
          track.appendChild(span);
        }
      }
    }
    return released;
  }

  var pad = function (n) {
    return String(n).padStart(2, "0");
  };

  // Screen-reader wording changes at most once a minute (the digits themselves are aria-hidden)
  function countdownSentence(totalMins) {
    var days = Math.floor(totalMins / 1440);
    var hours = Math.floor(totalMins / 60);
    var when =
      days >= 1
        ? days + (days === 1 ? " day" : " days")
        : hours >= 1
          ? hours + (hours === 1 ? " hour" : " hours")
          : totalMins >= 1
            ? totalMins + (totalMins === 1 ? " minute" : " minutes")
            : "less than a minute";
    return RELEASE.name + " is out in " + when;
  }

  // Counts whole seconds up (ceil) so the last value shown before release is 00:00:00:01, never 00.
  function tick() {
    if (applyReleaseState()) return;
    var remainingMs = releaseTime - Date.now();
    var secs = Math.ceil(remainingMs / 1000);
    setText("cdDays", pad(Math.floor(secs / 86400)));
    setText("cdHours", pad(Math.floor((secs % 86400) / 3600)));
    setText("cdMins", pad(Math.floor((secs % 3600) / 60)));
    setText("cdSecs", pad(secs % 60));
    var sr = $("countdownText");
    var sentence = countdownSentence(Math.floor(secs / 60));
    if (sr && sr.textContent !== sentence) sr.textContent = sentence;
    var countdown = $("countdown");
    if (countdown) countdown.classList.remove("is-pending");
    // Run again at the next whole-second boundary
    setTimeout(tick, remainingMs % 1000 || 1000);
  }

  tick();

  // Desktop: size the cover so its top and bottom line up with the label and the Pre-save button
  var desktop = window.matchMedia("(min-width: 1024px)");
  function sizeCover() {
    var cover = $("heroCover");
    var label = $("heroLabel");
    var cta = $("heroCta");
    if (!cover || !label || !cta) return;
    if (!desktop.matches) {
      cover.style.width = "";
      return;
    }
    var height = Math.round(cta.getBoundingClientRect().bottom - label.getBoundingClientRect().top);
    if (height > 0 && cover.style.width !== height + "px") cover.style.width = height + "px";
  }
  var heroText = document.querySelector("#hero .hero-text");
  if (heroText && "ResizeObserver" in window) {
    new ResizeObserver(sizeCover).observe(heroText);
  } else {
    window.addEventListener("resize", sizeCover, { passive: true });
  }
  if (desktop.addEventListener) desktop.addEventListener("change", sizeCover);
  sizeCover();

  // Lift the hero content just enough that Pre-save sits above the cookie banner while it's open
  // (the social icons below it may go under the banner until it's dismissed)
  var hero = $("hero");
  function syncConsentOffset() {
    var banner = document.getElementById("cookie-consent-banner");
    var offset = 0;
    var content = hero.querySelector(".hero-content");
    var actions = hero.querySelector(".hero-actions");
    if (banner && content && actions) {
      var padding = parseFloat(getComputedStyle(content).paddingBottom);
      var current = parseFloat(hero.style.getPropertyValue("--consent-offset")) || 0;
      var below = content.getBoundingClientRect().bottom - padding - actions.getBoundingClientRect().bottom;
      // Pre-save ends 16px above the banner; padding minus the current offset is the layout's own bottom padding
      offset = Math.max(0, banner.offsetHeight + 16 - (padding - current) - below);
    }
    hero.style.setProperty("--consent-offset", offset + "px");
  }
  if (hero && "MutationObserver" in window) {
    syncConsentOffset();
    new MutationObserver(syncConsentOffset).observe(document.body, { childList: true });
    window.addEventListener("resize", syncConsentOffset, { passive: true });
  }

  // Hero: pick one video/poster by orientation so only one file downloads.
  var portrait = window.matchMedia("(orientation: portrait) and (max-width: 820px)");
  var video = $("heroVideo");
  var heroSrc = null;

  function setupHero() {
    var set = portrait.matches ? RELEASE.hero.vertical : RELEASE.hero.horizontal;
    if (heroSrc === set) return;
    heroSrc = set;
    if (!video || reduceMotion) return;
    video.setAttribute("poster", set.poster);
    video.textContent = "";
    [
      [set.webm, "video/webm"],
      [set.mp4, "video/mp4"],
    ].forEach(function (f) {
      var source = document.createElement("source");
      source.src = f[0];
      source.type = f[1];
      video.appendChild(source);
    });
    video.load();
    video.muted = true;
    video.preload = "auto";
    video.addEventListener(
      "playing",
      function () {
        video.classList.add("is-playing");
      },
      { once: true }
    );
    var p = video.play();
    if (p && p.catch) p.catch(function () {});
  }

  if (reduceMotion && video) video.remove();
  setupHero();
  if (portrait.addEventListener) portrait.addEventListener("change", setupHero);

  // Header turns solid on scroll
  var header = $("navbarMain");
  function onScroll() {
    if (header) header.classList.toggle("is-solid", window.scrollY > 40);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // Mobile menu
  var toggle = $("menuToggle");
  var nav = $("siteNav");
  function setMenu(open) {
    if (!toggle || !nav) return;
    nav.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    if (header) header.classList.toggle("menu-open", open);
  }
  if (toggle) {
    toggle.addEventListener("click", function () {
      setMenu(toggle.getAttribute("aria-expanded") !== "true");
    });
    nav.addEventListener("click", function (e) {
      if (e.target.closest("a")) setMenu(false);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") setMenu(false);
    });
  }

  // maxresdefault doesn't exist for every video: YouTube then errors or serves a 120x90 placeholder.
  document.querySelectorAll('.yt-facade img[src*="/maxresdefault.jpg"]').forEach(function (img) {
    var done = false;
    function fallback() {
      if (done) return;
      done = true;
      img.src = img.src.replace("/maxresdefault.jpg", "/hqdefault.jpg");
    }
    function check() {
      if (img.naturalWidth <= 120) fallback();
    }
    if (img.complete) {
      check();
    } else {
      img.addEventListener("load", check, { once: true });
      img.addEventListener("error", fallback, { once: true });
    }
  });

  // Click-to-load YouTube facades
  document.querySelectorAll(".yt-facade").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var frame = document.createElement("iframe");
      frame.src = btn.dataset.src;
      frame.title = btn.dataset.title;
      frame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
      frame.allowFullscreen = true;
      frame.className = "yt-frame";
      btn.replaceWith(frame);
      frame.focus();
    });
  });

  // Fade-ins
  var fades = document.querySelectorAll(".section");
  if ("IntersectionObserver" in window && !reduceMotion) {
    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("in");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08 }
    );
    fades.forEach(function (el) {
      el.classList.add("fade");
      io.observe(el);
    });
  }
})();
