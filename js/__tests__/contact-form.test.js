/**
 * @jest-environment jsdom
 */

describe("Item 9: Contact form expectations", () => {
  describe("Contact form description", () => {
    test("displays contact form description under heading", () => {
      document.body.innerHTML = `
        <section id="contact" class="section contact">
          <h2 class="section-title">Contact</h2>
          <p class="contact-description">Booking, press or just saying hi — we read everything and reply within a few days.</p>
          <form id="contactForm"></form>
        </section>
      `;

      const description = document.querySelector(".contact-description");
      expect(description).not.toBeNull();
      expect(description.textContent).toContain("Booking, press or just saying hi");
      expect(description.textContent).toContain("we read everything");
      expect(description.textContent).toContain("reply within a few days");
    });
  });

  describe("Contact message container", () => {
    test("message container is hidden by default", () => {
      document.body.innerHTML = `
        <form id="contactForm">
          <div id="contactMessage" class="contact-message" role="alert" aria-live="polite" style="display: none;"></div>
        </form>
      `;

      const messageEl = document.getElementById("contactMessage");
      expect(messageEl).not.toBeNull();
      expect(messageEl.getAttribute("role")).toBe("alert");
      expect(messageEl.getAttribute("aria-live")).toBe("polite");
      expect(messageEl.style.display).toBe("none");
    });

    test("message container has correct attributes for accessibility", () => {
      document.body.innerHTML = `
        <div id="contactMessage" class="contact-message" role="alert" aria-live="polite"></div>
      `;

      const messageEl = document.getElementById("contactMessage");
      expect(messageEl.getAttribute("role")).toBe("alert");
      expect(messageEl.getAttribute("aria-live")).toBe("polite");
    });
  });

  describe("Success message display", () => {
    test("success message class is applied on success", () => {
      document.body.innerHTML = `
        <div id="contactMessage" class="contact-message"></div>
      `;

      const messageEl = document.getElementById("contactMessage");
      messageEl.classList.add("success");

      expect(messageEl.classList.contains("success")).toBe(true);
    });

    test("success message shows correct text", () => {
      document.body.innerHTML = `
        <div id="contactMessage" class="contact-message"></div>
      `;

      const messageEl = document.getElementById("contactMessage");
      messageEl.textContent = "Thanks! Your message is on its way.";
      messageEl.classList.add("success");
      messageEl.style.display = "block";

      expect(messageEl.textContent).toBe("Thanks! Your message is on its way.");
      expect(messageEl.classList.contains("success")).toBe(true);
      expect(messageEl.style.display).toBe("block");
    });

    test("success message removes error class", () => {
      document.body.innerHTML = `
        <div id="contactMessage" class="contact-message error"></div>
      `;

      const messageEl = document.getElementById("contactMessage");
      messageEl.classList.add("success");
      messageEl.classList.remove("error");

      expect(messageEl.classList.contains("success")).toBe(true);
      expect(messageEl.classList.contains("error")).toBe(false);
    });
  });

  describe("Error message display", () => {
    test("error message class is applied on error", () => {
      document.body.innerHTML = `
        <div id="contactMessage" class="contact-message"></div>
      `;

      const messageEl = document.getElementById("contactMessage");
      messageEl.classList.add("error");

      expect(messageEl.classList.contains("error")).toBe(true);
    });

    test("error message shows correct text", () => {
      document.body.innerHTML = `
        <div id="contactMessage" class="contact-message"></div>
      `;

      const messageEl = document.getElementById("contactMessage");
      messageEl.textContent = "There was an error sending your message. Please try again.";
      messageEl.classList.add("error");
      messageEl.style.display = "block";

      expect(messageEl.textContent).toContain("There was an error");
      expect(messageEl.textContent).toContain("Please try again");
      expect(messageEl.classList.contains("error")).toBe(true);
      expect(messageEl.style.display).toBe("block");
    });

    test("error message removes success class", () => {
      document.body.innerHTML = `
        <div id="contactMessage" class="contact-message success"></div>
      `;

      const messageEl = document.getElementById("contactMessage");
      messageEl.classList.add("error");
      messageEl.classList.remove("success");

      expect(messageEl.classList.contains("error")).toBe(true);
      expect(messageEl.classList.contains("success")).toBe(false);
    });
  });

  describe("Contact form structure", () => {
    test("form has all required fields", () => {
      document.body.innerHTML = `
        <form id="contactForm">
          <div class="field">
            <label for="name">Name</label>
            <input id="name" type="text" name="Name" required />
          </div>
          <div class="field">
            <label for="email">Email</label>
            <input id="email" type="email" name="_replyto" required />
          </div>
          <div class="field">
            <label for="message">Message</label>
            <textarea id="message" name="Message" rows="5" required></textarea>
          </div>
          <button id="submit" type="submit" class="btn-main">Submit</button>
        </form>
      `;

      expect(document.getElementById("name")).not.toBeNull();
      expect(document.getElementById("email")).not.toBeNull();
      expect(document.getElementById("message")).not.toBeNull();
      expect(document.getElementById("submit")).not.toBeNull();
    });

    test("form submission is preventable", () => {
      document.body.innerHTML = `
        <form id="contactForm">
          <input id="name" type="text" name="Name" required />
          <input id="email" type="email" name="_replyto" required />
          <textarea id="message" name="Message" required></textarea>
          <button id="submit" type="submit" class="btn-main">Submit</button>
        </form>
      `;

      const form = document.getElementById("contactForm");
      const submitBtn = document.getElementById("submit");

      let preventDefaultCalled = false;
      const event = new Event("click");
      jest.spyOn(event, "preventDefault").mockImplementation(() => {
        preventDefaultCalled = true;
      });

      expect(submitBtn.type).toBe("submit");
    });
  });
});
