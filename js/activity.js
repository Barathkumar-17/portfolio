(() => {
  // The local preview and offline fallback use the last bundled public snapshot.
  let start = Date.UTC(2026, 6, 1);
  let counts = [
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
  const dateFormat = new Intl.DateTimeFormat("en-US", {month:"short", day:"numeric", timeZone:"UTC"});
  const last = counts.length-1;
  let selected = last;
  let cells;
  grid.setAttribute("aria-valuemax", last);

  function renderCalendar(first, values) {
    start = first;
    counts = values;
    const end = start+last*86400000;
    const iso = t => new Date(t).toISOString().slice(0,10);
    const month = t => new Date(t).toLocaleString("en-US",{month:"short",timeZone:"UTC"});
    const year = t => new Date(t).getUTCFullYear();
    const period = year(start)===year(end)
      ? month(start)+" – "+month(end)+" "+year(end)
      : month(start)+" ’"+String(year(start)).slice(2)+" – "+month(end)+" ’"+String(year(end)).slice(2);
    chart.querySelector(".period").textContent = period;
    chart.querySelector("figcaption a").href =
      "https://github.com/Barathkumar-17?tab=overview&from="+iso(start)+"&to="+iso(end);
    const total = counts.reduce((sum,count)=>sum+count,0);
    chart.querySelector("#total").textContent = total.toLocaleString("en-US")+" GitHub contributions";
    months.replaceChildren();
    cells = counts.map((count,i) => {
      const cell = document.createElement("span");
      cell.dataset.level = [1,3,10,30].filter(min=>count>=min).length;
      cell.dataset.index = i;
      const date = new Date(start+i*86400000);
      const day = date.getUTCDate();
      if (day === 1 || (i === 0 && day <= 15)) {
        const label = document.createElement("span");
        label.textContent = month(date);
        const week = Math.floor(i / 7) + 1;
        label.style.gridColumn = week;
        if (week === Math.ceil(values.length / 7)) label.classList.add("last-week");
        months.append(label);
      }
      return cell;
    });
    grid.replaceChildren(...cells);
    tooltip.hidden = true;
    updateValue();
    chart.hidden = false;
  }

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
  renderCalendar(start, counts);

  const section = document.querySelector("#opensource");
  const list = section.querySelector(".contributions");
  const headline = document.querySelector('.achievements a[href="#opensource"]');
  const originals = new Map();
  const captions = new Map();
  const labels = new Map([
    ["owasp/legacy2mcp", "OWASP"], ["apache/maven-surefire", "Apache Maven"],
    ["jenkinsci/label-linked-jobs-plugin", "Jenkins plugin"], ["erkamyaman/sleepytoken", "sleepytoken"]
  ]);

  // Keep the editor's shorter descriptions and logos on the existing projects.
  for (const row of list.children) {
    const first = row.matches("a") ? row : row.querySelector("a");
    const key = first.pathname.split("/pull/")[0].slice(1).toLowerCase();
    originals.set(key, row);
    for (const link of row.querySelectorAll(".pulls a")) {
      captions.set(link.href, link.lastChild.textContent);
    }
    if (row.matches("a")) captions.set(row.href, row.querySelector("strong + span").textContent);
  }
  function element(tag, className, text) {
    const item = document.createElement(tag);
    if (className) item.className = className;
    if (text) item.textContent = text;
    return item;
  }
  function makeRow(key, prs) {
    const original = originals.get(key);
    const single = prs.length === 1;
    const latest = prs[0];
    const link = element(single ? "a" : "summary", "repo");
    link.append((original?.querySelector("img, .repo-symbol") ||
      section.querySelector("figcaption img")).cloneNode(true));
    if (link.firstChild.tagName === "IMG") link.firstChild.alt = "";
    const details = element("span");
    const title = original?.querySelector("strong").textContent || latest.repo;
    const description = original && captions.has(latest.url)
      ? original.querySelector("strong + span").textContent : latest.title;
    details.append(element("strong", "", title), element("span", "", description));
    link.append(details);
    if (single) {
      link.href = latest.url;
      link.append(element("span", "count", "#"+latest.number),
        section.querySelector(".all-prs svg").cloneNode(true));
      return link;
    }
    const group = element("details");
    group.dataset.repo = key;
    const plus = element("span", "plus");
    plus.setAttribute("aria-hidden", "true");
    link.append(element("span", "count", prs.length+" PRs"), plus);
    const pulls = element("ul", "pulls");
    for (const pr of prs) {
      const li = element("li");
      const a = element("a");
      a.href = pr.url;
      a.append(element("span", "", "#"+pr.number), captions.get(pr.url) || pr.title,
        section.querySelector(".all-prs svg").cloneNode(true));
      li.append(a);
      pulls.append(li);
    }
    group.append(link, pulls);
    return group;
  }
  let previousPulls = "";
  function showPulls(data) {
    const signature = JSON.stringify(data.pulls);
    if (signature === previousPulls) return;
    const groups = new Map();
    for (const pr of data.pulls) {
      const key = pr.repo.toLowerCase();
      const url = "https://github.com/"+pr.repo+"/pull/"+pr.number;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push({...pr, url});
    }
    // Put the latest new work first without shuffling the original four rows.
    const order = [...groups.keys()].sort((a,b) => {
      const priority = key => captions.has(groups.get(key)[0].url)
        ? 1 + [...originals.keys()].indexOf(key) : 0;
      return priority(a)-priority(b);
    });
    const rows = order.map(key => makeRow(key, groups.get(key)));
    const expanded = new Set([...list.querySelectorAll("details[open]")].map(row => row.dataset.repo));
    for (const row of rows) if (row.dataset.repo && expanded.has(row.dataset.repo)) row.open = true;
    const names = [...new Set(order.map(key => labels.get(key) || groups.get(key)[0].repo.split("/")[0]))];
    const count = data.pulls.length;
    headline.querySelector("strong").textContent = count+" merged PR"+(count===1?"":"s");
    headline.querySelector("span").textContent = names.length > 4 || names.join(", ").length > 60
      ? "across "+groups.size+" repositories"
      : new Intl.ListFormat("en", {style:"short"}).format(names);
    section.querySelector(".all-prs").href =
      "https://github.com/search?type=pullrequests&q="+encodeURIComponent(data.search);
    const focused = list.contains(document.activeElement) ? document.activeElement : null;
    const previousGroup = focused?.closest("details")?.dataset.repo;
    list.replaceChildren(...rows);
    if (focused) {
      const replacement = [...list.querySelectorAll("a")].find(a=>a.href===focused.href)
        || rows.find(row => row.dataset.repo===previousGroup)?.querySelector("summary");
      if (replacement?.matches("a") && replacement.closest("details")) replacement.closest("details").open = true;
      replacement?.focus({preventScroll:true});
    }
    previousPulls = signature;
  }

  const feed = "https://raw.githubusercontent.com/Barathkumar-17/portfolio/activity-data/activity.json";
  async function refresh() {
    if (document.hidden || location.protocol==="file:") return;
    try {
      const response = await fetch(feed, {credentials:"omit", referrerPolicy:"no-referrer",
        signal:AbortSignal.timeout(10000)});
      if (!response.ok) return;
      const data = await response.json();
      if (data.version!==1 || typeof data.search!=="string" || !data.pulls?.length ||
          !data.pulls.every(p => /^[\w.-]+\/[\w.-]+$/.test(p.repo) &&
            Number.isSafeInteger(p.number) && p.number>0 && typeof p.title==="string") ||
          !Number.isFinite(Date.parse(data.start)) || data.counts.length!==182 ||
          !data.counts.every(n=>Number.isSafeInteger(n) && n>=0)) return;
      showPulls(data);
      if (start!==Date.parse(data.start) || counts.some((n,i)=>n!==data.counts[i])) {
        renderCalendar(Date.parse(data.start),data.counts);
      }
    } catch {
      // Network errors leave the last complete rendering intact.
    }
  }
  refresh();
  setInterval(refresh, 15*60*1000);
  document.addEventListener("visibilitychange", refresh);
})();
