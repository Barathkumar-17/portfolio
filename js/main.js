(() => {
  document.documentElement.classList.add("js");
  const header = document.querySelector(".header");
  const menu = header.querySelector(".menu");
  const links = Array.from(header.querySelectorAll("nav a"));

  function setMenu(open) {
    menu.setAttribute("aria-expanded", String(open));
    header.classList.toggle("expanded", open);
  }

  window.addEventListener("resize", () => {
    if (!menu.getClientRects().length) setMenu(false);
  });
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
    const description=card.querySelector(".description").cloneNode(true);
    const evidence=description.querySelector(".evidence");
    const preview = card.querySelector("summary .screen");
    if (preview) evidence.append(preview.cloneNode(true));
    content.replaceChildren(description);
    dialog.dataset.project = card.id;
    dialog.showModal();
    dialog.querySelector(".dialog-body").scrollTop = 0;
    close.focus({ preventScroll: true });
  }

  // Native details still provide the project information without scripting.
  document.querySelectorAll(".project summary").forEach(summary => {
    summary.setAttribute("aria-haspopup", "dialog");
    summary.setAttribute("aria-label", summary.querySelector(".project-title").textContent.trim() + " project details");

    summary.addEventListener("click", event => {
      event.preventDefault();
      openProject(summary.parentElement, event);
    });
  });
  document.querySelectorAll(".achievements a[href='#crownzero'],.achievements a[href='#recall']").forEach(link => {
    link.setAttribute("aria-haspopup", "dialog");
    link.addEventListener("click", event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      openProject(document.getElementById(link.hash.slice(1)), event);
    });
  });
  let opener, press, returnY, pendingBack = false;
  function openProject(card, event) {
    opener = event.currentTarget;
    returnY = window.scrollY;
    history.scrollRestoration = "manual";
    press = event.detail ? { x:event.clientX, y:event.clientY, at:performance.now() } : null;
    history.pushState({project:card.id,returnY}, "", "#" + card.id);
    showProject(card);
  }

  // Ignore the second half of a double tap where the trigger used to be.
  window.addEventListener("click", e => {
    if (!dialog.open || !press || !e.detail || e.target.closest(".close")) return;
    if (performance.now()-press.at < 420 && Math.hypot(e.clientX-press.x,e.clientY-press.y) < 24) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
    press = null;
  },true);

  function finishClose() {
    if (!dialog.open) return;
    dialog.close();
    if (returnY != null) window.scrollTo({top:returnY,behavior:"instant"});
    returnY = null;
    const trigger = opener;
    opener = press = null;
    if (!trigger?.isConnected) return;
    trigger.focus({preventScroll:true});
    const r = trigger.getBoundingClientRect();
    if (r.bottom < header.offsetHeight || r.top >= innerHeight)
      trigger.scrollIntoView({block:"center",behavior:"instant"});
  }

  function dismiss() {
    if (pendingBack) return;
    if (history.state?.project) {
      pendingBack = true;
      history.back();
    } else {
      history.replaceState(null, "", location.pathname + location.search + "#work");
      finishClose();
    }
  }
  close.addEventListener("click", dismiss);
  dialog.addEventListener("cancel", e => { e.preventDefault(); dismiss(); });
  dialog.addEventListener("click", e => {
    const r = dialog.getBoundingClientRect();
    if (e.target===dialog && (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom)) dismiss();
  });
  dialog.addEventListener("keydown", e => {
    if (e.key !== "Tab") return;
    const list = [...dialog.querySelectorAll("button,a[href],[tabindex='0']")].filter(el=>el.getClientRects().length);
    if (document.activeElement === (e.shiftKey ? list[0] : list.at(-1))) {
      e.preventDefault();
      (e.shiftKey ? list.at(-1) : list[0]).focus();
    }
  });

  function visitHash() {
    pendingBack = false;
    const target = document.getElementById(location.hash.slice(1));
    if (target?.classList.contains("project")) {
      if (dialog.open && opener?.closest(".project")===target) return;
      returnY = history.state?.returnY;
      opener = target.querySelector("summary");
      showProject(target);
    } else if (dialog.open) {
      finishClose();
      requestAnimationFrame(()=>{ if(!dialog.open)history.scrollRestoration="auto" });
    }
  }
  window.addEventListener("popstate", visitHash);
  window.addEventListener("hashchange", visitHash);
  visitHash();

  document.querySelectorAll(".project").forEach((el,i)=>el.style.setProperty("--order",i<2?i:(i-2)%3));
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
  document.querySelectorAll("section h2, .project, .contributions, .activity, #toolkit dl, .end").forEach(el => observer.observe(el));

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

(() => {
  for(const art of document.querySelectorAll(".product")){
    const reset=()=>art.removeAttribute("style");
    const tilt=e=>{
      if(document.documentElement.classList.contains("still"))return;
      const r=art.getBoundingClientRect(),x=2*(e.clientX-r.left)/r.width-1,y=2*(e.clientY-r.top)/r.height-1;
      art.style.setProperty("--yaw",x*4+"deg");
      art.style.setProperty("--pitch",-y*2+"deg");
      art.style.setProperty("--shift",x*r.width*.012+"px");
      art.style.setProperty("--lift",y*r.width*.008+"px");
      art.style.setProperty("--back",-x*r.width*.007+"px");
    };
    art.addEventListener("pointermove",tilt);
    art.addEventListener("pointerdown",tilt);
    art.addEventListener("pointerup",e=>{if(e.pointerType!=="mouse")reset()});
    art.addEventListener("pointercancel",reset);
    art.addEventListener("pointerleave",reset);
    document.querySelector(".motion").addEventListener("click",reset);
  }
})();
