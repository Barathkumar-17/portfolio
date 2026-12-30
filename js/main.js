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
    stopExit();
    title.textContent = card.querySelector(".project-title").textContent;
    const description=card.querySelector(".description").cloneNode(true);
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
  document.querySelectorAll(".achievements a[href='#crownzero'],.achievements a[href='#recall'],.skill-proof a").forEach(link => {
    link.setAttribute("aria-haspopup", "dialog");
    link.addEventListener("click", event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      openProject(document.getElementById(link.hash.slice(1)), event);
    });
  });
  const triggers = [...document.querySelectorAll('[aria-haspopup="dialog"]')];
  const body = dialog.querySelector(".dialog-body");
  const outside = event => {
    const r = dialog.getBoundingClientRect();
    return event.clientX < r.left || event.clientX > r.right ||
      event.clientY < r.top || event.clientY > r.bottom;
  };

  // A click may be dispatched after selecting text or dragging across a card.
  let gesture;
  document.addEventListener("pointerdown", e => {
    if (!e.isPrimary) return;
    gesture = {id:e.pointerId, x:e.clientX, y:e.clientY,
      backdrop:e.target === dialog && outside(e), moved:false};
  }, true);
  function trackDrag(e) {
    if (gesture?.id !== e.pointerId || gesture.moved) return;
    gesture.moved = Math.hypot(e.clientX-gesture.x, e.clientY-gesture.y) > 10;
  }
  document.addEventListener("pointermove", trackDrag, true);
  document.addEventListener("pointerup", trackDrag, true);
  document.addEventListener("pointercancel", () => { gesture = null; }, true);
  document.addEventListener("click", e => {
    if (e.detail && gesture?.moved && e.target.closest(".project summary")) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  }, true);

  let opener, press, returnY, pendingBack = false;
  let exitTimer;
  function openProject(card, event) {
    opener = event.currentTarget;
    returnY = window.scrollY;
    history.scrollRestoration = "manual";
    press = event.detail ? { x:event.clientX, y:event.clientY, at:performance.now() } : null;
    history.pushState({project:card.id,returnY,trigger:triggers.indexOf(opener)}, "", "#" + card.id);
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

  function stopExit() {
    clearTimeout(exitTimer);
    exitTimer = undefined;
    dialog.classList.remove("is-closing");
    dialog.style.removeProperty("--exit-transform");
    dialog.style.removeProperty("--exit-opacity");
  }

  function finishClose() {
    stopExit();
    if (!dialog.open) return;
    dialog.close();
    history.scrollRestoration = "auto";
    if (returnY != null) window.scrollTo({top:returnY,behavior:"instant"});
    returnY = null;
    const trigger = opener;
    opener = press = null;
    if (!trigger?.isConnected) return;
    trigger.focus({preventScroll:true});
    const r = trigger.getBoundingClientRect();
    if (r.bottom <= header.offsetHeight || r.top >= innerHeight ||
        (r.height < innerHeight - header.offsetHeight && (r.top < header.offsetHeight || r.bottom > innerHeight)))
      trigger.scrollIntoView({block:"center",behavior:"instant"});
  }

  function closeProject() {
    if (!dialog.open || exitTimer !== undefined) return;
    if (!document.documentElement.classList.contains("moving") ||
        matchMedia("(prefers-reduced-motion: reduce)").matches) {
      finishClose();
      return;
    }

    const pose = getComputedStyle(dialog);
    dialog.style.setProperty("--exit-transform", pose.transform);
    dialog.style.setProperty("--exit-opacity", pose.opacity);
    dialog.classList.add("is-closing");
    exitTimer = setTimeout(finishClose, 390);
  }

  dialog.addEventListener("animationend", event => {
    if (event.target === dialog && event.animationName === "project-exit") finishClose();
  });

  function dismiss() {
    if (pendingBack || exitTimer !== undefined) return;
    if (history.state?.project) {
      pendingBack = true;
      history.back();
    } else {
      history.replaceState(null, "", location.pathname + location.search + "#work");
      closeProject();
    }
  }
  close.addEventListener("click", dismiss);
  dialog.addEventListener("cancel", e => { e.preventDefault(); dismiss(); });
  dialog.addEventListener("mousedown", e => {
    if (e.detail > 1 && press && performance.now()-press.at < 420 &&
        Math.hypot(e.clientX-press.x,e.clientY-press.y) < 24) e.preventDefault();
  });
  dialog.addEventListener("click", e => {
    if (e.target === dialog && gesture?.backdrop && !gesture.moved && outside(e)) dismiss();
  });
  dialog.addEventListener("keydown", e => {
    if (e.target === close && ["PageDown", "PageUp", "Home", "End", "ArrowDown", "ArrowUp"].includes(e.key)) {
      e.preventDefault();
      const step = body.clientHeight * .85;
      const offsets = {PageDown:step, PageUp:-step, ArrowDown:48, ArrowUp:-48,
        Home:-body.scrollHeight, End:body.scrollHeight};
      body.scrollBy({top:offsets[e.key]});
      return;
    }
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
      stopExit();
      if (dialog.open && opener?.closest(".project")===target) return;
      returnY = history.state?.returnY;
      const origin = triggers[history.state?.trigger];
      opener = origin?.hash === location.hash ? origin : target.querySelector("summary");
      showProject(target);
    } else if (dialog.open) {
      closeProject();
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

  let sectionFrame = 0;
  window.addEventListener("scroll", () => {
    if (sectionFrame) return;
    sectionFrame = requestAnimationFrame(() => {
      sectionFrame = 0;
      highlightSection();
    });
  }, { passive: true });
  window.addEventListener("resize", highlightSection);
  document.addEventListener("toggle", highlightSection, true);
  highlightSection();
})();

(() => {
  for (const art of document.querySelectorAll(".project summary .product")) {
    const trigger = art.closest("summary");
    let frame = 0;
    let pointer;

    function reset() {
      cancelAnimationFrame(frame);
      frame = 0;
      art.removeAttribute("style");
    }

    function track(event) {
      if (!document.documentElement.classList.contains("moving")) return;
      pointer = event;
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (!document.documentElement.classList.contains("moving")) return;
        const rect = trigger.getBoundingClientRect();
        const x = Math.max(-1, Math.min(1, 2 * (pointer.clientX - rect.left) / rect.width - 1));
        const y = Math.max(-1, Math.min(1, 2 * (pointer.clientY - rect.top) / rect.height - 1));
        art.style.setProperty("--yaw", x * 6 + "deg");
        art.style.setProperty("--pitch", -y * 3 + "deg");
        art.style.setProperty("--shift", x * rect.width * .017 + "px");
        art.style.setProperty("--lift", y * rect.width * .01 + "px");
        art.style.setProperty("--back", -x * rect.width * .009 + "px");
      });
    }

    trigger.addEventListener("pointermove", track, {passive: true});
    trigger.addEventListener("pointerdown", track, {passive: true});
    trigger.addEventListener("pointerup", event => {
      if (event.pointerType !== "mouse") reset();
    });
    trigger.addEventListener("pointercancel", reset);
    trigger.addEventListener("pointerleave", reset);
    document.querySelector(".motion").addEventListener("click", reset);
  }
})();
