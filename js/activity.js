// Daily counts from the public GitHub contribution calendar, July 1 – December 29, 2026.
(() => {
  const start = Date.UTC(2026, 6, 1);
  const counts = [
    11, 0, 1, 6, 15, 3, 3, 0, 2, 2, 12, 12, 14, 3, 1, 3, 1, 0, 0, 0, 0, 0, 1, 0, 2, 1, 0, 0, 0, 0, 0,
    0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3, 2, 0, 0, 1, 33, 12, 0, 0, 2, 3, 7, 4, 4, 5,
    1, 1, 1, 1, 3, 1, 5, 9, 1, 2, 1, 1, 1, 1, 1, 1, 1, 1, 38, 37, 1, 0, 1, 1, 1, 1, 48, 30, 72, 19,
    0, 41, 88, 102, 118, 0, 0, 0, 0, 0, 0, 0, 0, 3, 4, 0, 0, 0, 0, 0, 0, 55, 16, 43, 19, 19, 1, 6, 0, 1, 1,
    0, 0, 16, 23, 0, 1, 0, 0, 0, 1, 1, 14, 0, 0, 1, 1, 0, 0, 1, 1, 13, 209, 198, 14, 16, 13, 1, 1, 1, 1,
    7, 122, 2, 119, 116, 1, 1, 39, 1, 49, 71, 71, 4, 6, 25, 2, 1, 8, 6, 2, 13, 3, 9, 19, 1, 1, 1, 1, 2
  ];
  const chart = document.querySelector(".activity");
  const grid = chart.querySelector(".calendar");
  const months = chart.querySelector(".months");
  const tooltip = chart.querySelector(".tooltip");
  const total = counts.reduce((sum, count) => sum + count, 0);
  chart.querySelector("#total").textContent = total.toLocaleString("en-US") + " contributions";
  const dateFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  const cells = counts.map((count, i) => {
    const cell = document.createElement("span");
    cell.dataset.level = [1, 3, 10, 30].filter(min => count >= min).length;
    cell.dataset.index = i;
    cell.style.setProperty("--delay", Math.floor(i / 7) * 13 + "ms");
    grid.append(cell);
    const date = new Date(start + i * 86400000);
    if (date.getUTCDate() === 1) {
      const month = document.createElement("span");
      month.textContent = date.toLocaleString("en-US", { month: "short", timeZone: "UTC" });
      months.append(month);
    }
    return cell;
  });
  const last = counts.length - 1;
  let selected = last;
  grid.setAttribute("aria-valuemax", last);

  function updateValue() {
    const date = dateFormat.format(start + selected * 86400000);
    const count = counts[selected];
    const label = date + " · " + count + (count === 1 ? " contribution" : " contributions");
    grid.setAttribute("aria-valuenow", selected);
    grid.setAttribute("aria-valuetext", label);
    tooltip.textContent = label;
  }

  function inspect(index) {
    if (selected === index && !tooltip.hidden) return;
    cells[selected].classList.remove("active");
    selected = Math.max(0, Math.min(index, last));
    updateValue();
    const cell = cells[selected];
    cell.classList.add("active");
    tooltip.hidden = false;
    const half = tooltip.offsetWidth / 2;
    const center = cell.offsetLeft + cell.offsetWidth / 2;
    tooltip.style.left = Math.max(half, Math.min(center, chart.clientWidth - half)) + "px";
    tooltip.style.top = cell.offsetTop + "px";
  }

  function hide() {
    cells[selected].classList.remove("active");
    tooltip.hidden = true;
  }

  grid.addEventListener("pointerover", event => {
    if (event.target.dataset.index !== undefined) inspect(Number(event.target.dataset.index));
  });
  // A touch drag stays captured by the first square, even over another day.
  grid.addEventListener("pointermove", event => {
    if (event.pointerType !== "touch") return;
    const cell = document.elementFromPoint(event.clientX, event.clientY);
    if (cell?.parentElement === grid) inspect(Number(cell.dataset.index));
  });
  grid.addEventListener("pointercancel", hide);
  grid.addEventListener("pointerleave", event => {
    if (event.pointerType !== "touch") hide();
  });
  document.addEventListener("pointerdown", event => {
    if (!grid.contains(event.target)) hide();
  });
  grid.addEventListener("focus", () => inspect(selected));
  grid.addEventListener("blur", hide);
  grid.addEventListener("keydown", event => {
    if (event.key === "Escape") hide();
    const destinations = {
      ArrowRight: selected + 7, ArrowLeft: selected - 7,
      ArrowDown: selected + 1, ArrowUp: selected - 1, Home: 0, End: last
    };
    if (Object.hasOwn(destinations, event.key)) {
      event.preventDefault();
      inspect(destinations[event.key]);
    }
  });
  window.addEventListener("resize", hide);
  updateValue();
  chart.hidden = false;
})();
