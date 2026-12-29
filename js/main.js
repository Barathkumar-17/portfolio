(() => {
  document.documentElement.classList.add("js");
  const header = document.querySelector(".header");
  const menu = header.querySelector(".menu");
  const links = Array.from(header.querySelectorAll("nav a"));

  function setMenu(open) {
    menu.setAttribute("aria-expanded", String(open));
    header.classList.toggle("expanded", open);
  }

  menu.addEventListener("click", () => {
    const open = !header.classList.contains("expanded");
    setMenu(open);
    if (open) links[0].focus({ preventScroll: true });
  });
  document.addEventListener("click", event => {
    if (!menu.contains(event.target)) setMenu(false);
  });
  document.addEventListener("focusin", event => {
    if (!header.contains(event.target)) setMenu(false);
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && header.classList.contains("expanded")) {
      setMenu(false);
      menu.focus();
    }
  });

  const dialog = document.querySelector("#project-info");
  const title = dialog.querySelector("#project-title");
  const content = dialog.querySelector(".project-info");
  const close = dialog.querySelector(".close");

  function showProject(card) {
    title.textContent = card.querySelector(".project-title").textContent;
    dialog.querySelector(".lead").textContent = card.querySelector(".summary").textContent;
    content.replaceChildren();
    const preview = card.querySelector(".screen");
    const venue=card.querySelector(".venue");
    const credit=card.querySelector(".credit");
    if (venue) {
      const context=document.createElement("p");
      context.className="venue";
      context.textContent=(credit ? "1st place · "+Array.from(card.querySelector("small").childNodes).map(n => n.nodeType === 3 ? n.textContent : " · ").join("")+" · " : "")+venue.textContent;
      content.append(context);
    }
    if (credit) content.append(credit.cloneNode(true));
    content.append(card.querySelector(".description").cloneNode(true));
    if (preview) {
      const caption = document.createElement("p");
      caption.className = "preview-caption";
      caption.textContent = card.id === "recall"
        ? "Flutter app · Sample class data"
        : "Training dashboard · Earlier run at 6.45 million steps";
      const gallery = preview.cloneNode(true);
      gallery.querySelectorAll("img").forEach(image => {
        image.tabIndex = 0;
        image.setAttribute("role", "button");
        image.setAttribute("aria-label", "Zoom " + image.alt);
        image.setAttribute("aria-pressed", "false");
        const zoom = () => {
          const expanded = image.parentElement.classList.toggle("zoomed");
          gallery.classList.toggle("enlarged", expanded);
          image.setAttribute("aria-pressed", String(expanded));
          gallery.scrollTo(0,0);
          if (expanded) gallery.scrollIntoView({block:"nearest"});
        };
        image.addEventListener("click", zoom);
        image.addEventListener("keydown", e => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            zoom();
          }
        });
      });
      content.append(caption, gallery);
    }
    const demo=content.querySelector(".demo-preview");
    if(demo)content.append(demo);
    dialog.showModal();
    dialog.scrollTop = 0;
    close.focus({ preventScroll: true });
  }

  // Native details still provide the project information without scripting.
  document.querySelectorAll(".project summary").forEach(summary => {
    summary.setAttribute("aria-haspopup", "dialog");
    summary.addEventListener("click", event => {
      event.preventDefault();
      showProject(summary.parentElement);
    });
  });
  document.querySelectorAll(".achievements a[href='#crownzero'],.achievements a[href='#recall']").forEach(link => {
    link.setAttribute("aria-haspopup", "dialog");
    link.addEventListener("click", event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      showProject(document.getElementById(link.hash.slice(1)));
    });
  });
  close.addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", event => {
    if (event.target === dialog) dialog.close();
  });
  function visitHash() {
    const target = document.getElementById(location.hash.slice(1));
    if (target?.classList.contains("project")) showProject(target);
  }
  window.addEventListener("hashchange", visitHash);
  visitHash();

  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      if (!document.documentElement.classList.contains("still")) {
        entry.target.classList.add("visible");
        setTimeout(() => entry.target.classList.remove("visible"), 1000);
      }
      observer.unobserve(entry.target);
    }
  });
  document.querySelectorAll("section h2, .project, .contributions, .activity, #toolkit dl").forEach(el => observer.observe(el));

  const progress = document.querySelector(".progress");
  const sections = links.map(link => document.getElementById(link.hash.slice(1)));
  let current = -1;
  function highlightSection() {
    header.classList.toggle("scrolled", scrollY > 16);
    const max = document.documentElement.scrollHeight - innerHeight;
    progress.style.transform = "scaleX(" + Math.min(1, scrollY / Math.max(max, 1)) + ")";
    const top = Math.max(header.offsetHeight + 45, window.innerHeight * .27);
    const active = scrollY >= max - 3 ? sections.length - 1 : sections.findIndex(section => {
      const bounds = section.getBoundingClientRect();
      return bounds.top <= top && bounds.bottom > top;
    });
    if (current === active) return;
    links[current]?.removeAttribute("aria-current");
    links[active]?.setAttribute("aria-current", "location");
    current = active;
  }

  window.addEventListener("scroll", highlightSection, { passive: true });
  window.addEventListener("resize", highlightSection);
  document.addEventListener("toggle", highlightSection, true);
  highlightSection();
})();
