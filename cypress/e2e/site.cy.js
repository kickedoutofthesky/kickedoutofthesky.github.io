/* eslint-disable no-undef */

// Main site: home page, legal pages (shared navbar from navbar.html) and 404.

const LEGAL_PAGES = [
  { path: "/legal/terms-and-conditions.html", heading: "Terms" },
  { path: "/legal/privacy-policy.html", heading: "Privacy Policy" },
  { path: "/legal/cookie-policy.html", heading: "Cookie Policy" },
  { path: "/legal/shipping-policy.html", heading: "Shipping" },
  { path: "/legal/disclaimer.html", heading: "Disclaimer" },
  { path: "/legal/contact.html", heading: "Contact" },
  { path: "/legal/copyright-notice.html", heading: "Copyright" },
  { path: "/legal/accessibility-statement.html", heading: "Accessibility" },
];

describe("Main site", () => {
  describe("Home page", () => {
    it("loads without console errors", () => {
      cy.visitWith("/", {
        onBeforeLoad: win => cy.spy(win.console, "error").as("consoleError"),
      });
      cy.get("#navbarMain").should("be.visible");
      cy.get("@consoleError").should("not.have.been.called");
    });

    it("uses our own feature video thumbnail and maxres side thumbnails with an hqdefault fallback", () => {
      // EmFTUu78lZg has no maxres image (404); 7zPW4Q5THXU gets YouTube's tiny placeholder.
      cy.intercept("GET", "https://i.ytimg.com/vi/EmFTUu78lZg/maxresdefault.jpg", { statusCode: 404 });
      cy.intercept("GET", "https://i.ytimg.com/vi/7zPW4Q5THXU/maxresdefault.jpg", req => {
        req.redirect("/img/down_arrow.png");
      });
      cy.intercept("GET", "https://i.ytimg.com/vi/*/hqdefault.jpg", req => req.redirect("/img/og-image.jpg"));
      cy.visitWith("/");

      cy.get(".video-feature .yt-facade[data-id='39Mb_DiXffA'] picture source[type='image/webp']")
        .should("have.attr", "srcset")
        .and("include", "not-alone-video-1920.webp 1920w");
      cy.get(".video-feature .yt-facade img")
        .should("have.attr", "alt", "Not Alone (Official Lyric Video) thumbnail")
        .and("have.attr", "src", "img/not-alone-video-960.jpg")
        .and($img => expect($img[0].currentSrc).to.not.include("ytimg.com"));
      cy.get(".yt-facade[data-id='q2F5YubcJwg'] img")
        .should("have.attr", "src", "img/better-part-of-me-video-960.jpg")
        .and("have.attr", "alt", "Better Part Of Me (Official Lyric Video) thumbnail");

      cy.get(".yt-facade[data-id='LFMK7ynZ4wE'] img")
        .should("have.attr", "src", "https://i.ytimg.com/vi/LFMK7ynZ4wE/maxresdefault.jpg")
        .and("have.attr", "width", "1280")
        .and("have.attr", "height", "720");

      ["EmFTUu78lZg", "7zPW4Q5THXU"].forEach(id => {
        cy.get(`.yt-facade[data-id='${id}'] img`)
          .should("have.attr", "width", "1280")
          .scrollIntoView()
          .should("have.attr", "src", `https://i.ytimg.com/vi/${id}/hqdefault.jpg`);
      });
    });

    it("captions each thumbnail with its video title", () => {
      cy.visitWith("/");
      cy.get(".video-side .video-caption").then($captions =>
        expect([...$captions].map(c => c.textContent)).to.deep.equal([
          "Better Part Of Me (Official Lyric Video)",
          "How I Feel (Official Video)",
          "Kicked Out Of The Sky (Official Video)",
          "Rise Above (Official Video)",
        ])
      );
    });

    it("keeps section headings clear of the fixed header when jumping to a menu link", () => {
      cy.visitWith("/");
      cy.get("section[id]").each($section => {
        const margin = parseFloat(getComputedStyle($section[0]).scrollMarginTop);
        cy.get("#navbarMain").then($header => expect(margin).to.be.at.least($header[0].offsetHeight - 1));
      });
    });

    it("has the title, description, canonical, favicon and social sharing tags", () => {
      cy.visitWith("/");
      cy.title().should("eq", "Kicked Out Of The Sky | Pop Punk / Alt Rock | Official Website");
      cy.get("meta[name='description']").should("have.attr", "content").and("have.length.greaterThan", 20);
      cy.get("meta[name='viewport']").should("have.attr", "content").and("include", "width=device-width");
      cy.get("link[rel='canonical']").should("have.attr", "href", "https://www.kickedoutofthesky.com");
      cy.get("link[rel='icon']").should("have.attr", "href", "/img/star-64.ico");
      cy.get("meta[property='og:title']").should("have.attr", "content").and("eq", "Kicked Out Of The Sky");
      const DESCRIPTION =
        "Pop punk from Los Angeles songwriter Matt Bachman. New single Happy Ever After out January 15 — pre-save now.";
      cy.get("meta[name='description']").should("have.attr", "content", DESCRIPTION);
      cy.get("meta[name='keywords']")
        .should("have.attr", "content")
        .and("include", "Not Alone")
        .and("include", "Happy Ever After")
        .and("not.include", "Better Part Of Me");
      cy.get("meta[property='og:description']").should("have.attr", "content", DESCRIPTION);
      cy.get("meta[name='twitter:description']").should("have.attr", "content", DESCRIPTION);
      cy.get("meta[property='og:image']").should(
        "have.attr",
        "content",
        "https://www.kickedoutofthesky.com/img/og-image.jpg"
      );
      cy.get("meta[property='og:image']")
        .should("have.attr", "content")
        .and("match", /^https:\/\//);
      cy.get("meta[property='og:image']")
        .should("have.attr", "content")
        .and("match", /\/img\/og-image\.jpg$/);
      cy.get("meta[name='twitter:card']").should("have.attr", "content", "summary_large_image");
      cy.get("meta[name='twitter:image']")
        .should("have.attr", "content")
        .and("match", /^https:\/\//);
      cy.get("meta[property='og:url']").should("have.attr", "content", "https://www.kickedoutofthesky.com");
      cy.get("meta[property='og:type']").should("have.attr", "content", "website");
    });

    describe("About section", () => {
      const PRESS = [
        "https://recovery-arts.org/pr-magazine/issue-16/",
        "https://idioteq.com/pop-punk-sober-kicked-out-of-the-sky-better-part-of-me/",
        "https://shoutoutla.com/meet-matt-bachman-musician-producer-music-craftsman/",
        "https://voyagela.com/interview/check-out-matt-bachmans-story",
        "https://girlattherockshows.com/2021/05/25/an-interview-with-kicked-out-of-the-sky/",
        "https://www.musicconnection.com/new-music-critique-kicked-out-of-the-sky/",
      ];

      it("sits between Videos and Merch with the bio, photo and caption", () => {
        cy.visitWith("/");
        cy.get("#music + #videos + #about + #merch + #signup + #contact").should("exist");
        cy.get("#about h2.section-title").should("have.text", "About");
        cy.get("#about .about-body > p").should("have.length.at.least", 3);
        cy.get("#about-release-line").should("contain.text", "Happy Ever After out January 15");
        cy.get("#about picture img")
          .should("have.attr", "alt", "Matt Bachman of Kicked Out Of The Sky")
          .and("have.attr", "loading", "lazy")
          .and("have.attr", "width", "1200");
        cy.get("#about figcaption").should("have.text", "Photo: Christa Bachman / Let Go Media");
      });

      it("keeps the photo in 3:2 and as wide as the text below it", () => {
        cy.viewport(1280, 800);
        cy.visitWith("/");
        cy.get("#about picture img")
          .scrollIntoView()
          .should($img => {
            const { width, height } = $img[0].getBoundingClientRect();
            expect(Math.abs(width / height - 1.5)).to.be.lessThan(0.01);
          });
        cy.get("#about picture img").then($img =>
          cy.get("#about .about-body").then($v => {
            expect(Math.round($img[0].getBoundingClientRect().width)).to.equal(
              Math.round($v[0].getBoundingClientRect().width)
            );
          })
        );
      });

      it("links the six press features and the EPK button", () => {
        cy.visitWith("/");
        cy.get("#about .about-press li").should("have.length", PRESS.length);
        cy.get("#about .about-press li a")
          .first()
          .should("have.attr", "href", PRESS[0])
          .and("contain.text", "Performing Recovery (cover story)");
        PRESS.forEach(href =>
          cy
            .get(`#about .about-press a[href='${href}']`)
            .should("have.attr", "target", "_blank")
            .and("have.attr", "rel", "noopener noreferrer")
        );
        cy.get("#about .about-actions a")
          .should("have.length", 1)
          .and("have.class", "btn-main")
          .and("contain.text", "Download EPK")
          .and("have.attr", "href", "https://drive.google.com/file/d/1INWfa_4ks2JwLZ37ZgM65aEQi8zSE9FF/view")
          .and("have.attr", "target", "_blank")
          .and("have.attr", "rel", "noopener noreferrer")
          .and("have.attr", "aria-label", "Download the Kicked Out Of The Sky electronic press kit (PDF)");
      });

      it("has an About link in the menu on the homepage and on the store", () => {
        cy.viewport(1280, 800);
        cy.visitWith("/");
        cy.get("#siteNav a[href='#about']").should("have.text", "About");
        cy.visitWith("/store/index.html");
        cy.get("#siteNav a[href='/#about']").should("have.text", "About");
      });

      it("highlights About in the menu when scrolled to it", () => {
        cy.viewport(1280, 800);
        cy.visitWith("/");
        cy.get("#about").scrollIntoView();
        cy.get("#siteNav a[href='#about']").should("have.attr", "aria-current", "true");
      });
    });

    it("shows the main sections with in-page navigation", () => {
      cy.visitWith("/");
      ["Music", "Videos", "About", "Merch", "Contact"].forEach(section => cy.contains("h2", section).should("exist"));
      ["#music", "#videos", "#about", "#contact"].forEach(anchor => {
        cy.get(`#siteNav a[href='${anchor}']`).should("exist");
        cy.get(anchor).should("exist");
      });
      cy.get("#tour").should("not.exist");
      cy.get("h1").should("contain.text", "Pop Punk / Alt Rock");
    });

    it("uses the same menu as the store: six links plus the cart icon", () => {
      const menu = () =>
        cy.get("#navbarMain").then($nav => ({
          links: [...$nav.find("#siteNav a")].map(a => a.textContent.trim()),
          cart: $nav.find(".header-cart").attr("href"),
          badge: $nav.find("[data-testid='cart-count']").length,
        }));
      const expected = {
        links: ["Music", "Videos", "About", "Merch", "Orders", "Contact"],
        cart: "/store/cart.html",
        badge: 1,
      };

      cy.viewport(1280, 800);
      cy.visitWith("/");
      menu().should("deep.equal", expected);
      cy.get("#navbarMain .header-cart").should("be.visible");
      cy.visitWith("/store/index.html");
      menu().should("deep.equal", expected);
      cy.get("#navbarMain .header-cart").should("be.visible");

      cy.viewport(375, 800);
      ["/", "/store/index.html"].forEach(path => {
        cy.visitWith(path);
        cy.get("#navbarMain .header-cart").should("be.visible");
        cy.get("#menuToggle").click().should("have.attr", "aria-expanded", "true");
        menu().should("deep.equal", expected);
        cy.get("#siteNav a:visible").should("have.length", 6);
      });
    });

    it("shows the cart count on the homepage", () => {
      cy.visitWith("/", { cart: [{ id: "x", quantity: 2 }] });
      cy.get("[data-testid='cart-count']").should("be.visible").and("have.text", "2");
      cy.get("#navbarMain .header-cart").should("have.attr", "aria-label", "Cart, 2 items");
    });

    it("keeps in-page links on the homepage and a transparent header that turns solid on scroll", () => {
      cy.viewport(1280, 800);
      cy.visitWith("/");
      cy.get("#siteNav a").first().should("have.attr", "href", "#music");
      cy.get("#navbarMain")
        .should("have.css", "position", "fixed")
        .and("have.css", "background-color", "rgba(0, 0, 0, 0)");
      cy.scrollTo(0, 300);
      cy.get("#navbarMain").should("have.class", "is-solid").and("have.css", "background-color", "rgb(5, 5, 5)");
    });

    it("links Merch to the store", () => {
      cy.visitWith("/");
      cy.get("#siteNav a").contains("Merch").should("have.attr", "href", "/store/index.html");
      cy.get(".merch-tile").should("have.length", 3);
      cy.get(".merch-tile span").then($names =>
        expect([...$names].map(n => n.textContent)).to.deep.equal([
          "Happiness Is Overrated Tee",
          "Singles Color Block Hoodie",
          "Happiness Is Overrated Long Sleeve",
        ])
      );
    });

    it("gives each Out now card one Listen button, matching its cover link", () => {
      cy.visitWith("/");
      [
        ["Not Alone", "notalone"],
        ["Better Part Of Me", "betterpartofme"],
        ["Wasting My Life Away", "wastingmylifeaway"],
        ["Levity Of Lies", "levityoflies"],
        ["Kicked Out Of The Sky", "kickedoutofthesky"],
      ].forEach(([title, slug]) => {
        const url = `https://listen.kickedoutofthesky.com/${slug}`;
        cy.contains(".release", title).within(() => {
          cy.get("a.btn-small")
            .should("have.length", 1)
            .and("have.attr", "href", url)
            .and("have.attr", "target", "_blank")
            .and("have.attr", "rel", "noopener");
          cy.get("a").first().should("have.attr", "href", url);
          cy.get(".also-on").should("not.exist");
        });
      });
    });

    it("validates the contact form natively and reports send errors next to the button", () => {
      cy.intercept("POST", "https://formspree.io/f/xqknernz", { statusCode: 500, body: {} }).as("send");
      cy.visitWith("/");
      cy.get("#submit").scrollIntoView().click();
      cy.get("@send.all").should("have.length", 0);
      cy.get("#name").type("Fan");
      cy.get("#email").type("fan@example.com");
      cy.get("#message").type("Hello");
      cy.get("#submit").click();
      cy.wait("@send");
      cy.get("#contactMessage").should("be.visible").and("have.class", "error").and("contain", "Instagram");
      cy.get("#submit").should("not.be.disabled");
    });

    describe("Happy Ever After hero", () => {
      const HAPPY_EVER_AFTER_URL = "https://listen.kickedoutofthesky.com/happyeverafter";
      const RELEASE_AT = "2027-01-15T00:00:00Z";
      // Only Date is faked so timers (video, fades) keep running
      const visitAt = iso => {
        cy.clock(new Date(iso).getTime(), ["Date"]);
        cy.visitWith("/");
      };
      const tickerText = () => cy.get("#tickerTrack span").first().invoke("text");

      it("shows the pre-save state before release", () => {
        visitAt("2027-01-14T23:59:00Z");
        cy.get("#heroLabel").should("have.text", "NEW SINGLE");
        cy.get("#heroTitle").should("have.text", "HAPPY EVER AFTER");
        cy.get("#heroDate").should("be.visible").and("have.text", "OUT JANUARY 15");
        cy.accentRgb().then(accent => cy.get("#heroDate").should("have.css", "color", accent));
        cy.get("#hero .hero-actions a").should("have.length", 1);
        cy.get("#heroCta").should("have.attr", "href", HAPPY_EVER_AFTER_URL).and("have.text", "Pre-save");
        cy.get("#hero .social-row a").should("have.length.at.least", 5);
        cy.get("#hero .social-row a[aria-label='Discord']")
          .should("have.attr", "href", "https://www.kickedoutofthesky.com/discord")
          .and("have.attr", "target", "_blank");
        cy.get("#countdown").should("be.visible");
        tickerText().should("include", "HAPPY EVER AFTER \u2736 OUT 15.01.2027 \u2736 PRE-SAVE NOW \u2736");
      });

      it("switches to the out-now state from release", () => {
        visitAt("2027-01-15T00:00:00Z");
        cy.get("#heroLabel").should("have.text", "OUT NOW");
        cy.get("#heroTitle").should("have.text", "HAPPY EVER AFTER");
        cy.get("#heroDate").should("not.be.visible");
        cy.get("#hero .hero-actions a").should("have.length", 1);
        cy.get("#heroCta").should("have.attr", "href", HAPPY_EVER_AFTER_URL).and("have.text", "Listen");
        tickerText().should("include", "HAPPY EVER AFTER \u2736 OUT NOW \u2736").and("not.include", "PRE-SAVE");
      });

      const digits = () =>
        cy.get("#countdown .countdown-digits span").then($s => [...$s].map(el => el.textContent).join(":"));

      it("counts down to release with a screen-reader sentence instead of ticking digits", () => {
        cy.clock(new Date("2027-01-11T21:56:55Z").getTime(), ["Date", "setTimeout", "clearTimeout"]);
        cy.visitWith("/");
        cy.get("#countdown").should("be.visible");
        cy.get("#countdown .countdown-digits").should("have.attr", "aria-hidden", "true");
        cy.get("#countdown small").then($l =>
          expect([...$l].map(el => el.textContent)).to.deep.eq(["DAYS", "HRS", "MIN", "SEC"])
        );
        digits().should("eq", "03:02:03:05");
        cy.get("#countdownText")
          .should("have.text", "Happy Ever After is out in 3 days")
          .and("not.have.attr", "aria-live");
        cy.tick(5000);
        digits().should("eq", "03:02:03:00");
        // The countdown sits between the date line and the Pre-save button
        cy.get("#heroDate").next().should("have.id", "countdown");
        cy.get("#countdown").next().find("#heroCta").should("exist");
      });

      it("rolls over to OUT NOW at release without a reload", () => {
        cy.clock(new Date("2027-01-14T23:59:57Z").getTime(), ["Date", "setTimeout", "clearTimeout"]);
        cy.visitWith("/");
        digits().should("eq", "00:00:00:03");
        cy.tick(2000);
        digits().should("eq", "00:00:00:01");
        cy.tick(1000);
        cy.get("#countdown").should("not.be.visible");
        cy.get("#heroDate").should("not.be.visible");
        cy.get("#heroLabel").should("have.text", "OUT NOW");
        cy.get("#heroCta").should("have.text", "Listen");
      });

      it("has no countdown after release", () => {
        visitAt("2027-01-15T09:00:00Z");
        cy.get("#heroCta").should("have.text", "Listen");
        cy.get("#countdown").should("not.be.visible");
      });

      const rectOf = sel => cy.get(sel).then($el => $el[0].getBoundingClientRect());

      // Hero block = top of cover/label to bottom of the social icons; maxPct of the viewport height
      [
        [320, 568, 60],
        [375, 667, 55],
        [390, 844, 45],
        [430, 932, 45],
      ].forEach(([width, height, maxPct]) => {
        [false, true].forEach(withBanner => {
          const when = withBanner ? "with the cookie banner open" : "after consent";
          it(`keeps the hero compact with Pre-save on the first screen at ${width}x${height} ${when}`, () => {
            cy.viewport(width, height);
            cy.clock(new Date("2027-01-05T12:00:00Z").getTime(), ["Date"]);
            cy.visitWith("/", { consent: withBanner ? null : "declined" });
            cy.get("#countdown").should("be.visible");
            if (withBanner) cy.get("#cookie-consent-banner").should("be.visible");
            cy.document().should(doc => {
              const r = sel => doc.querySelector(sel).getBoundingClientRect();
              expect(doc.documentElement.scrollWidth, "no horizontal scroll").to.be.at.most(
                doc.documentElement.clientWidth + 1
              );
              const boxes = [...doc.querySelectorAll("#countdown .countdown-digits > div")].map(b =>
                b.getBoundingClientRect()
              );
              expect(new Set(boxes.map(b => Math.round(b.top))).size, "countdown on one line").to.eq(1);
              boxes.forEach(b => expect(b.right).to.be.at.most(width));
              const socials = [...doc.querySelectorAll("#hero .social-row li")].map(li =>
                Math.round(li.getBoundingClientRect().top)
              );
              expect(new Set(socials).size, "socials on one line").to.eq(1);

              // Compact row: cover left of label/title/date
              const cover = r("#heroCover");
              expect(cover.width, "cover size").to.be.within(84, 110);
              expect(cover.right, "cover left of title").to.be.at.most(r("#heroTitle").left);
              expect(cover.right, "cover left of date").to.be.at.most(r("#heroDate").left);

              const top = Math.min(cover.top, r("#heroLabel").top);
              const bottom = r("#hero .social-row").bottom;
              if (!withBanner) {
                const headerBottom = r("#navbarMain").bottom;
                expect(top, "hero block below the header").to.be.at.least(headerBottom + 16);
                expect(((bottom - top) / height) * 100, "hero block % of screen").to.be.at.most(maxPct);
              }
              const banner = doc.getElementById("cookie-consent-banner");
              const cta = r("#heroCta");
              expect(cta.top, "Pre-save top").to.be.at.least(0);
              expect(cta.bottom, "Pre-save bottom").to.be.at.most(banner ? banner.getBoundingClientRect().top : height);
              expect(cta.height, "Pre-save tap target").to.be.at.least(44);
            });
          });
        });
      });

      it("uses tablet sizes at 768x1024", () => {
        cy.viewport(768, 1024);
        visitAt("2027-01-05T12:00:00Z");
        cy.get("#heroTitle").should($t =>
          expect($t[0].scrollWidth, "title on one line").to.be.at.most($t[0].clientWidth)
        );
        rectOf("#heroCover").then(cover => {
          rectOf("#heroTitle").then(title => {
            expect(cover.width, "cover size").to.be.within(180, 220);
            expect(cover.right, "cover beside the text").to.be.at.most(title.left);
          });
        });
        cy.document().should(doc =>
          expect(doc.documentElement.scrollWidth).to.be.at.most(doc.documentElement.clientWidth + 1)
        );
      });

      [
        [1024, 768],
        [1280, 800],
        [1440, 900],
        [1920, 1080],
        [2560, 1440],
      ].forEach(([width, height]) => {
        it(`lines the cover up with the label and Pre-save, right-aligned with the nav, at ${width}x${height}`, () => {
          cy.viewport(width, height);
          visitAt("2027-01-05T12:00:00Z");
          // home.js sizes the cover once the text has laid out
          cy.document().should(doc => {
            const r = sel => doc.querySelector(sel).getBoundingClientRect();
            const cover = r("#heroCover");
            const label = r("#heroLabel");
            const cta = r("#heroCta");
            expect(Math.abs(cover.top - label.top), "cover top vs label top").to.be.at.most(4);
            expect(Math.abs(cover.bottom - cta.bottom), "cover bottom vs Pre-save bottom").to.be.at.most(8);
            expect(cover.right, "cover left of the text").to.be.at.most(r("#heroTitle").left);

            const socials = [...doc.querySelectorAll("#hero .social-row li")].map(li =>
              Math.round(li.getBoundingClientRect().top)
            );
            expect(new Set(socials).size, "socials on one row").to.eq(1);

            const navRight = Math.max(
              ...[...doc.querySelectorAll("#navbarMain .header-cart")].map(a => a.getBoundingClientRect().right)
            );
            const text = r("#hero .hero-text");
            const groupRight = Math.max(cover.right, text.right);
            const groupLeft = Math.min(cover.left, text.left);
            expect(Math.abs(groupRight - navRight), "group right edge vs nav right edge").to.be.at.most(4);
            expect(groupLeft, "Matt's side (left 40%) clear").to.be.at.least(r("#hero").width * 0.4);
            expect(text.width, "text column").to.be.at.least(278);

            expect(doc.documentElement.scrollWidth, "no horizontal scroll").to.be.at.most(
              doc.documentElement.clientWidth + 1
            );
            if (width >= 1440) expect(cta.height, "Pre-save height").to.be.within(52, 60);
          });
        });
      });

      it("scales the hero up on big screens", () => {
        cy.viewport(1920, 1080);
        visitAt("2027-01-05T12:00:00Z");
        cy.get("#heroTitle").should($t => expect(parseFloat(getComputedStyle($t[0]).fontSize)).to.be.at.least(56));
        cy.get("#heroCover").should($c => expect($c[0].getBoundingClientRect().width).to.be.at.least(320));
      });

      ["2027-01-05T12:00:00Z", "2027-01-15T09:00:00Z"].forEach(iso => {
        it(`links the cover to the Happy Ever After pre-save (${iso < RELEASE_AT ? "before" : "after"} release)`, () => {
          visitAt(iso);
          cy.get("#heroCover")
            .should("have.attr", "href", HAPPY_EVER_AFTER_URL)
            .and("have.attr", "aria-label", "Pre-save Happy Ever After");
          cy.get("#heroCover img")
            .should("have.attr", "alt", "Happy Ever After single cover art")
            .and($img => expect($img[0].naturalWidth, "loaded").to.be.greaterThan(0));
        });
      });

      it("uses the store display names for the Merch card images", () => {
        cy.visitWith("/");
        cy.fixture("../../store/data/products.json").then(({ products }) => {
          cy.get("#merch .merch-tile").each($tile => {
            const key = new URL($tile.attr("href"), "http://x").searchParams.get("key");
            const product = products.find(p => p.product_key === key);
            cy.wrap($tile).find("img").should("have.attr", "alt", product.display_name);
            cy.wrap($tile).find("span").should("have.text", product.display_name);
          });
        });
      });

      it("leads the Music grid with Happy Ever After and flips it after release", () => {
        visitAt("2027-01-14T12:00:00Z");
        cy.get("#music .feature").should("not.exist");
        cy.get("#music .releases .release").should("have.length", 6);
        cy.get("#music .releases .release h4").first().should("have.text", "Happy Ever After");
        cy.get("#featuredCta").should("have.text", "Pre-save").and("have.attr", "href", HAPPY_EVER_AFTER_URL);
        cy.get("#featuredSticker").should("be.visible");
      });

      it("flips the featured Music card to Listen after release", () => {
        visitAt("2027-01-16T12:00:00Z");
        cy.get("#featuredCta").should("have.text", "Listen");
        cy.get("#featuredSticker").should("not.be.visible");
      });
    });

    [1440, 2560].forEach(width => {
      it(`runs the Merch background edge to edge and centres every section heading at ${width}px`, () => {
        cy.viewport(width, 900);
        cy.visitWith("/");
        cy.get("#merch").scrollIntoView();
        cy.document().then(doc => {
          const vw = doc.documentElement.clientWidth;
          const merch = doc.getElementById("merch");
          const rect = merch.getBoundingClientRect();
          expect(rect.left, "merch left").to.eq(0);
          expect(rect.width, "merch width").to.be.closeTo(vw, 1);
          // Resolve var(--bg-soft) to rgb() so it compares with the computed background
          const probe = doc.createElement("div");
          probe.style.background = "var(--bg-soft)";
          doc.body.appendChild(probe);
          const bgSoft = getComputedStyle(probe).backgroundColor;
          probe.remove();
          expect(getComputedStyle(merch).backgroundColor, "grey background").to.eq(bgSoft);
          ["music", "videos", "merch", "contact"].forEach(id => {
            const h = doc.querySelector(`#${id} .section-title`).getBoundingClientRect();
            expect(Math.abs(h.left + h.width / 2 - vw / 2), `${id} heading centre`).to.be.at.most(2);
          });
          const grid = doc.querySelector("#merch .merch-grid").getBoundingClientRect();
          expect(Math.abs(grid.left + grid.width / 2 - vw / 2), "merch grid centre").to.be.at.most(2);
        });
      });
    });

    it("loads YouTube only after the thumbnail is clicked", () => {
      cy.visitWith("/");
      cy.get("iframe").should("not.exist");
      cy.get(".yt-facade").first().click();
      cy.get("iframe.yt-frame").should("have.attr", "src").and("include", "youtube.com/embed/39Mb_DiXffA");
    });

    it("lists social and streaming links in the footer, opening in a new tab safely", () => {
      cy.visitWith("/");
      [
        "instagram.com",
        "facebook.com",
        "tiktok.com",
        "youtube.com",
        "open.spotify.com",
        "music.apple.com",
        "kickedoutofthesky.com/discord",
      ].forEach(host => {
        cy.get(`footer a[href*='${host}']`)
          .should("have.attr", "target", "_blank")
          .and("have.attr", "rel")
          .and("include", "noopener");
      });
    });

    it("gives every image alt text and every link an accessible name", () => {
      cy.visitWith("/");
      cy.get("img").each($img => expect($img).to.have.attr("alt"));
      cy.get("a").each($link => {
        const hasName = $link.text().trim() || $link.attr("aria-label") || $link.find("img[alt], svg, i").length;
        expect(Boolean(hasName), $link.attr("href")).to.be.true;
      });
    });
  });

  describe("Legal pages", () => {
    it("load their content with the shared navbar and no draft banner", () => {
      LEGAL_PAGES.forEach(({ path, heading }) => {
        cy.visitWith(path);
        cy.get(".legal-container h1").should("contain", heading);
        cy.get("#navbarMain").should("be.visible");
        cy.get("#navbarMain a[href='/store/cart.html']").should("exist");
        cy.contains("DRAFT").should("not.exist");
      });
    });

    it("show the cart count in the shared navbar", () => {
      cy.visitWith("/legal/contact.html", {
        cart: [{ productKey: "product_421296994", color: "Black", size: "M", quantity: 2 }],
      });
      cy.get("[data-testid='cart-count']").should("be.visible").and("have.text", "2");
    });
  });

  describe("404 page", () => {
    it("offers links back to the home page and the store", () => {
      cy.visitWith("/404.html");
      cy.title().should("include", "404 - Page Not Found");
      cy.contains("h1", "Page Not Found").should("be.visible");
      cy.contains("a", "Return to Home").should("have.attr", "href", "/");
      cy.contains("a", "Browse Store").should("have.attr", "href", "/store");
      // Site styling: black background and the pink accent from css/theme.css
      cy.get("body").should("have.css", "background-color", "rgb(11, 11, 11)");
      cy.accentRgb().then(accent => {
        cy.contains("a", "Return to Home").should("have.css", "background-color", accent);
        cy.get(".error-code").should("have.css", "color", accent);
      });
      cy.contains("a", "contact us").should("have.attr", "href", "/legal/contact.html");
      cy.get(".suggestion p").invoke("text").should("eq", "If you believe this is an error, please contact us.");
    });

    it("responds with 404 for unknown URLs", () => {
      cy.request({ url: "/this-page-does-not-exist", failOnStatusCode: false }).its("status").should("eq", 404);
    });
  });
});
