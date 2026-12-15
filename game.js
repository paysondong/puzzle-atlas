"use strict";
(() => {
  const $ = (id) => document.getElementById(id);
  const qs = (selector) => document.querySelector(selector);
  const levels = [4, 5, 6, 8];
  const trips = [
    {
      id: "fuji",
      name: "Mount Fuji",
      place: "Yamanashi, Japan",
      country: "Japan",
      find: "Can you spot a bird among the cherry blossoms?",
    },
    {
      id: "greatwall",
      name: "Great Wall",
      place: "Beijing, China",
      country: "China",
      find: "What little animal is sitting beside the wall?",
    },
    {
      id: "paris",
      name: "Eiffel Tower",
      place: "Paris, France",
      country: "France",
      find: "What is the cat by the river watching?",
    },
    {
      id: "venice",
      name: "Venice",
      place: "Veneto, Italy",
      country: "Italy",
      find: "Can you find a cat peeking out of a window?",
    },
  ];
  // The standalone edition embeds images in the page instead of loading adjacent files.
  const imageBundle = document.getElementById("scene-images");
  const embedded = imageBundle ? JSON.parse(imageBundle.textContent) : {};
  trips.forEach((t) => (t.src = embedded[t.id] || t.id + ".webp"));
  const board = $("board"),
    ctx = board.getContext("2d"),
    box = $("pieces"),
    modal = $("modal"),
    float = $("floatPiece");
  const css = document.body.style,
    reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const icon = (id) => '<svg aria-hidden="true"><use href="#' + id + '"/></svg>';
  const key = "travel-puzzle-v1";
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(key)) || {};
  } catch {}
  if (!saved.maps || typeof saved.maps !== "object") saved.maps = {};
  let n = levels.includes(saved.n) ? saved.n : 4,
    trip = trips.find((t) => t.id === saved.trip) || trips[0];
  let guide = saved.guide !== false,
    sound = saved.sound !== false;
  let art,
    tiles = [],
    todo = [],
    paths = [],
    done = new Set(),
    selected = null,
    over = null,
    hint = null;
  let page = 0,
    capacity = 16,
    pointer = null,
    loading = false,
    ticket = 0,
    notice,
    flash;
  let photo = null,
    aud;
  // Keep the remaining IDs in tray order. Placed IDs are their complement.
  function persist() {
    saved.guide = guide;
    saved.sound = sound;
    if (trip.id !== "photo" && art && !loading) {
      saved.n = n;
      saved.trip = trip.id;
      const k = trip.id + n;
      saved.maps[k] = {
        todo: [...todo],
        complete: done.size === n * n || !!saved.maps[k]?.complete,
      };
    }
    try {
      localStorage.setItem(key, JSON.stringify(saved));
    } catch {}
  }
  function cue(notes, soft = false) {
    if (!sound) return;
    try {
      if (!aud) aud = new (window.AudioContext || window.webkitAudioContext)();
      if (aud.state === "suspended") aud.resume();
      notes.forEach((f, i) => {
        let t = aud.currentTime + i * 0.105,
          o = aud.createOscillator(),
          gain = aud.createGain();
        o.type = "sine";
        o.frequency.value = f;
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(soft ? 0.024 : 0.072, t + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.29);
        o.connect(gain);
        gain.connect(aud.destination);
        o.start(t);
        o.stop(t + 0.3);
      });
    } catch {}
  }
  function message(text, ms = 1700) {
    clearTimeout(notice);
    $("toast").textContent = text;
    $("toast").classList.toggle("show", !!text);
    if (text) notice = setTimeout(() => message(""), ms);
  }
  function shuffled(arr) {
    let a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    if (a.length > 1 && a.every((id, i) => id === arr[i])) a.push(a.shift());
    return a;
  }
  // Fit the board and a whole number of tray rows within the usable viewport.
  function layout() {
    clearPointer();
    const body = document.body,
      styles = getComputedStyle(body);
    const w =
      document.documentElement.clientWidth -
      parseFloat(styles.paddingLeft) -
      parseFloat(styles.paddingRight);
    const h =
      document.documentElement.clientHeight -
      parseFloat(styles.paddingTop) -
      parseFloat(styles.paddingBottom);
    const portrait = w < 520 || w < h * 1.03;
    const flat = !portrait && (h < 565 || w < 700);
    const small = !portrait && !flat && (h < 730 || w < 945);
    body.className = portrait ? "portrait" : flat ? "flat" : small ? "compact" : "desktop";
    const prop = (k, v) => css.setProperty("--" + k, Math.floor(v) + "px");
    let b,
      t,
      rows,
      head,
      caption,
      tools,
      bar,
      pad,
      gap = 0,
      gutter = 0;
    const first = page * capacity;
    if (portrait) {
      const short = h < 730,
        mini = h < 610;
      const limit = Math.min(w - (w < 360 ? 20 : 28), 640);
      head = mini ? 44 : short ? 51 : clamp(Math.round(h * 0.076), 54, 84);
      caption = mini ? 54 : short ? 65 : clamp(Math.round(h * 0.105), 76, 108);
      tools = mini ? 52 : short ? 58 : clamp(Math.round(h * 0.081), 60, 76);
      bar = mini ? 38 : short ? 42 : 48;
      pad = short ? 5 : 7;
      gap = mini ? 8 : short ? 11 : 14;
      const available = h - 10 - head - caption - tools - bar - pad - gap;
      rows = available >= 1.35 * limit || w > 590 ? 2 : 1;
      b = Math.floor(Math.min(limit, Math.max(237, available / (1 + rows * 0.248))));
      t = Math.floor(bar + pad + b * rows * 0.248);
      if (rows === 1) body.classList.add("one");
      if (b < 350) body.classList.add("trim");
      if (b < 308) body.classList.add("tiny");
    } else {
      gutter = flat ? 12 : small ? 18 : clamp(w * 0.022, 24, 38);
      head = flat ? 49 : small ? 62 : clamp(h * 0.096, 74, 106);
      caption = flat ? head : small ? 90 : clamp(h * 0.143, 114, 153);
      tools = flat ? 56 : caption;
      bar = flat ? 39 : small ? 52 : clamp(h * 0.079, 61, 80);
      pad = flat ? 5 : small ? 9 : 14;
      const room = h - head - (flat ? 12 : caption + (small ? 24 : 40));
      b = Math.floor(Math.min((w - gutter - (flat ? 24 : small ? 48 : 88)) / 1.92, room, 734));
      t = Math.floor(Math.min(w - b - gutter - (flat ? 24 : 42), b * (flat ? 1.2 : 0.92)));
      rows = flat ? 2 : 4;
      if (b < 405) body.classList.add("trim");
      if (b < 305) body.classList.add("tiny");
    }
    for (const [k, v] of Object.entries({ b, t, head, caption, tools, bar, pad, gap, gutter }))
      prop(k, v);
    css.setProperty("--rows", rows);
    capacity = 4 * rows;
    page = Math.max(0, Math.floor((selected !== null ? todo.indexOf(selected) : first) / capacity));
    const size = clamp(
      Math.round(board.getBoundingClientRect().width * Math.max(2, devicePixelRatio)),
      600,
      2000,
    );
    board.width = board.height = size;
    if (art) {
      renderTray();
      paint();
    }
  }
  // All edge coordinates use a 100-unit square. Neighbours trace the same curve in reverse.
  function makePaths() {
    let s = 956731 + n * 723;
    const random = () => (s = (Math.imul(1664525, s) + 1013904223) >>> 0) / 4294967296;
    const edge = () => ({
      sign: random() < 0.5 ? -1 : 1,
      center: 44 + random() * 12,
      size: 0.93 + random() * 0.13,
    });
    const horiz = Array.from({ length: n * (n - 1) }, edge);
    const vert = Array.from({ length: n * (n - 1) }, edge);
    return Array.from({ length: n * n }, (_, i) => {
      const x = i % n,
        y = Math.floor(i / n),
        p = new Path2D();
      p.moveTo(0, 0);
      function side(ax, ay, bx, by, e) {
        const dx = (bx - ax) / 100,
          dy = (by - ay) / 100;
        if (e) {
          const c = dx + dy < 0 ? 100 - e.center : e.center;
          const point = (u, v) => {
            const t = c + u * e.size,
              d = v * e.sign * e.size;
            return [ax + t * dx + (dy ? d : 0), ay + t * dy + (dx ? d : 0)];
          };
          const curve = (a, b, c, d, x, y) =>
            p.bezierCurveTo(...point(a, b), ...point(c, d), ...point(x, y));
          p.lineTo(...point(-17, 0));
          curve(-9, 0, -6, 1, -10, 7);
          curve(-16, 17, -8, 23, 0, 23);
          curve(8, 23, 16, 17, 10, 7);
          curve(6, 1, 9, 0, 17, 0);
        }
        p.lineTo(bx, by);
      }
      side(0, 0, 100, 0, y ? horiz[i - n] : null);
      side(100, 0, 100, 100, x < n - 1 ? vert[y * (n - 1) + x] : null);
      side(100, 100, 0, 100, y < n - 1 ? horiz[i] : null);
      side(0, 100, 0, 0, x ? vert[y * (n - 1) + x - 1] : null);
      p.closePath();
      return p;
    });
  }
  function bitmap(c, i) {
    c.drawImage(art, -(i % n) * 100, -Math.floor(i / n) * 100, n * 100, n * 100);
  }
  function createTile(i) {
    const tile = document.createElement("canvas");
    tile.width = tile.height = 360;
    const c = tile.getContext("2d");
    c.scale(2.4, 2.4);
    c.translate(25, 25);
    c.save();
    c.clip(paths[i]);
    bitmap(c, i);
    c.lineWidth = 2.2;
    c.strokeStyle = "#ffffffb0";
    c.stroke(paths[i]);
    c.restore();
    c.strokeStyle = "#142f3d45";
    c.lineWidth = 0.55;
    c.stroke(paths[i]);
    return tile;
  }
  // Only repaint the expensive image clips after the board changes.
  // During a drag, restore this layer and draw the changing highlight on top.
  let cache = null;
  function paint() {
    if (!art) return;
    const k = board.width / (n * 100),
      w = board.getBoundingClientRect().width / (n * 100);
    ctx.setTransform(k, 0, 0, k, 0, 0);
    const changed =
      !cache ||
      cache.width !== board.width ||
      cache.n !== n ||
      cache.guide !== guide ||
      cache.done !== done ||
      cache.count !== done.size;
    if (changed) {
      ctx.fillStyle = "#ebe9e2";
      ctx.fillRect(0, 0, n * 100, n * 100);
      if (guide || !todo.length) {
        ctx.globalAlpha = todo.length ? 0.59 : 1;
        ctx.drawImage(art, 0, 0, n * 100, n * 100);
        ctx.globalAlpha = 1;
      }
      if (!todo.length) return;
    }
    function at(i, fn) {
      ctx.save();
      ctx.translate((i % n) * 100, Math.floor(i / n) * 100);
      fn(paths[i]);
      ctx.restore();
    }
    if (changed) {
      for (let i of done)
        at(i, (p) => {
          ctx.clip(p);
          bitmap(ctx, i);
        });
      for (let i = 0; i < n * n; i++) {
        at(i, (p) => {
          ctx.strokeStyle = done.has(i) ? "#183b5330" : guide ? "#22334191" : "#71645574";
          ctx.lineWidth = (done.has(i) ? 1.1 : 2.25) / w;
          ctx.stroke(p);
          ctx.strokeStyle = done.has(i) ? "#ffffffb0" : "#ffffffd9";
          ctx.lineWidth = (done.has(i) ? 0.6 : 1.25) / w;
          ctx.stroke(p);
        });
      }
      cache = {
        width: board.width,
        n,
        guide,
        done,
        count: done.size,
        layer: cache?.layer || document.createElement("canvas"),
      };
      const layer = cache.layer;
      if (layer.width !== board.width) layer.width = layer.height = board.width;
      layer.getContext("2d").drawImage(board, 0, 0);
    } else {
      ctx.save();
      ctx.resetTransform();
      ctx.drawImage(cache.layer, 0, 0);
      ctx.restore();
    }
    const highlight = (i, bright) => {
      if (i === null || done.has(i)) return;
      at(i, (p) => {
        ctx.fillStyle = bright ? "#ffe6a68f" : "#ffffff66";
        ctx.fill(p);
        ctx.strokeStyle = bright ? "#9a5900" : "#173c3f";
        ctx.lineWidth = 4.4 / w;
        ctx.stroke(p);
        ctx.strokeStyle = bright ? "#ffd55b" : "#fcffff";
        ctx.lineWidth = 2.4 / w;
        ctx.stroke(p);
      });
    };
    highlight(over, false);
    highlight(hint, true);
  }
  function renderTray() {
    const count = Math.ceil(todo.length / capacity);
    page = clamp(page, 0, Math.max(count - 1, 0));
    $("score").textContent = done.size + " / " + n * n;
    $("score").setAttribute("aria-label", done.size + " of " + n * n + " pieces placed");
    $("tray").classList.toggle("paged", count > 1);
    qs(".line i").style.width = (100 * done.size) / (n * n) + "%";
    qs(".paging").hidden = count < 2;
    $("pages").textContent = page + 1 + " / " + count;
    $("prev").disabled = page === 0;
    $("next").disabled = page >= count - 1;
    $("shuffle").disabled = todo.length < 2;
    $("victory").hidden = !!todo.length;
    box.hidden = !todo.length;
    box.replaceChildren();
    $("guide").disabled = $("tip").disabled = !todo.length;
    if (!todo.length) {
      $("stampName").textContent = trip.country;
      $("look").textContent = trip.find;
      board.style.cursor = "default";
      return;
    }
    todo.slice(page * capacity, (page + 1) * capacity).forEach((id, i) => {
      let b = document.createElement("button");
      b.className = "tile";
      b.dataset.tile = id;
      b.setAttribute("aria-label", "Piece " + (page * capacity + i + 1));
      b.setAttribute("aria-pressed", id === selected);
      if (!tiles[id]) tiles[id] = createTile(id);
      b.append(tiles[id]);
      box.append(b);
      b.addEventListener("pointerdown", (e) => start(e, id, b));
      b.addEventListener("click", (e) => {
        if (e.detail === 0) {
          select(id);
          if (selected !== null) {
            board.focus();
            over = todo[0];
            paint();
          }
        }
      });
    });
  }
  function select(id) {
    selected = selected === id ? null : id;
    hint = null;
    over = null;
    box
      .querySelectorAll("button")
      .forEach((b) => b.setAttribute("aria-pressed", +b.dataset.tile === selected));
    board.style.cursor = selected !== null ? "crosshair" : "default";
    if (selected !== null) cue([440], true);
    paint();
  }
  async function load(next = trip, grid = n, reset = false) {
    // A later scene choice takes priority while the previous image is decoding.
    const version = ++ticket;
    clearPointer();
    message("");
    loading = true;
    let pic = art;
    if (!art || next !== trip) {
      pic = new Image();
      pic.src = next.src;
      try {
        await pic.decode();
      } catch {
        if (version !== ticket) return;
        loading = false;
        message("Try a different image.", 4000);
        return;
      }
    }
    if (version !== ticket) return;
    clearTimeout(flash);
    selected = hint = over = null;
    page = 0;
    art = pic;
    trip = next;
    n = grid;
    let ids = Array.from({ length: n * n }, (_, i) => i);
    const prior = !reset && trip.id !== "photo" ? saved.maps[trip.id + n]?.todo : null;
    if (
      Array.isArray(prior) &&
      new Set(prior).size === prior.length &&
      prior.every((i) => ids.includes(i))
    )
      todo = prior.slice();
    else todo = shuffled(ids);
    done = new Set(ids.filter((i) => !todo.includes(i)));
    paths = makePaths();
    tiles = [];
    $("sceneName").textContent = trip.name;
    $("location").textContent = trip.place;
    $("postCountry").textContent = trip.country.toUpperCase();
    $("stampArt").setAttribute("href", "#" + trip.id + "Stamp");
    qs("#level span").textContent = n * n;
    $("level").setAttribute("aria-label", "Choose puzzle size, currently " + n * n + " pieces");
    board.style.cursor = "default";
    loading = false;
    layout();
    persist();
  }
  function cell(x, y) {
    const rect = board.getBoundingClientRect(),
      side = rect.width / n;
    const col = (x - rect.left) / side,
      row = (y - rect.top) / side;
    if (col < 0 || row < 0 || col >= n || row >= n) return -1;
    return Math.floor(row) * n + Math.floor(col);
  }
  function near(id, x, y) {
    const rect = board.getBoundingClientRect(),
      side = rect.width / n;
    const a = (x - rect.left) / side - (id % n),
      b = (y - rect.top) / side - Math.floor(id / n);
    if (Math.hypot(a - 0.5, b - 0.5) < 0.65 || cell(x, y) === id) return true;
    ctx.save();
    ctx.resetTransform();
    const inside = ctx.isPointInPath(paths[id], a * 100, b * 100);
    ctx.restore();
    return inside;
  }
  function glow(id) {
    const rect = board.getBoundingClientRect(),
      side = rect.width / n;
    burst(
      rect.left + ((id % n) + 0.5) * side,
      rect.top + (Math.floor(id / n) + 0.5) * side,
      10,
      false,
    );
  }
  function burst(x, y, num, full) {
    if (reduce.matches || !Element.prototype.animate) return;
    const colors = ["#daa858", "#cb5539", "#277e71", "#fff9e8", "#71a6b9"];
    for (let i = 0; i < num; i++) {
      const s = document.createElement("i");
      $("sparkles").append(s);
      const a = (Math.PI * 2 * i) / num,
        r = (full ? innerWidth * 0.6 : 48) * (0.38 + 0.62 * Math.random());
      s.style.cssText =
        "left:" +
        x +
        "px;top:" +
        y +
        "px;background:" +
        colors[i % 5] +
        (full ? "" : ";width:7px;height:7px;border-radius:50%");
      const tx = Math.cos(a) * r,
        ty = full ? -innerHeight * (0.3 + Math.random() * 0.7) : Math.sin(a) * r;
      s.animate(
        [
          { transform: "translate(0,0)" },
          {
            transform: "translate(" + tx + "px," + ty + "px) rotate(220deg)",
            opacity: 1,
            offset: full ? 0.48 : 0.85,
          },
          {
            transform:
              "translate(" +
              tx * 1.22 +
              "px," +
              (full ? innerHeight : ty * 1.3) +
              "px) rotate(480deg)",
            opacity: 0,
          },
        ],
        { duration: full ? 1250 + Math.random() * 700 : 370, easing: full ? "ease-out" : "ease" },
      ).finished.then(() => s.remove());
    }
  }
  function attempt(id, ok) {
    if (loading || !todo.includes(id)) return;
    over = null;
    if (!ok) {
      if (selected !== id) select(id);
      const el = qs('[data-tile="' + id + '"]');
      if (el) {
        el.classList.remove("shake");
        void el.offsetWidth;
        el.classList.add("shake");
      }
      paint();
      return;
    }
    message("");
    selected = hint = null;
    board.style.cursor = "default";
    // Fill just the vacated slot so other pieces stay where the player saw them.
    const index = todo.indexOf(id),
      last = todo.pop();
    if (last !== id) todo[index] = last;
    done.add(id);
    persist();
    renderTray();
    paint();
    if (todo.length) {
      cue([587.33, 783.99]);
      glow(id);
    } else {
      cue([523, 659, 784, 1047, 1319]);
      burst(innerWidth / 2, innerHeight * 0.58, 74, true);
    }
  }
  function start(e, id, button) {
    if (pointer || loading || e.button !== 0 || !e.isPrimary) return;
    e.preventDefault();
    button.setPointerCapture(e.pointerId);
    const w = board.getBoundingClientRect().width / n;
    pointer = {
      id,
      button,
      pid: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      active: false,
      w,
      dy: e.pointerType === "touch" ? Math.min(46, w * 0.56) : 0,
    };
    if (sound && !aud) cue([], true);
  }
  function move(e) {
    const p = pointer;
    if (!p || e.pointerId !== p.pid) return;
    if (!p.active) {
      if (Math.hypot(e.clientX - p.x, e.clientY - p.y) < 7) return;
      p.active = true;
      p.button.classList.add("held");
      if (selected !== p.id) select(p.id);
      float.width = float.height = 360;
      float.style.width = float.style.height = p.w * 1.5 + "px";
      float.hidden = false;
      float.getContext("2d").drawImage(tiles[p.id], 0, 0);
      message("");
    }
    const x = e.clientX,
      y = e.clientY - p.dy;
    float.style.transform = "translate3d(" + (x - 0.75 * p.w) + "px," + (y - 0.75 * p.w) + "px,0)";
    const here = cell(x, y);
    const target = near(p.id, x, y) || near(p.id, x, e.clientY) ? p.id : here < 0 ? null : here;
    if (over !== target) {
      over = target;
      paint();
    }
  }
  function clearPointer() {
    if (!pointer) return;
    const p = pointer;
    pointer = null;
    p.button.classList.remove("held");
    float.hidden = true;
    over = null;
    if (p.button.hasPointerCapture(p.pid)) p.button.releasePointerCapture(p.pid);
    paint();
  }
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", (e) => {
    if (!pointer || pointer.pid !== e.pointerId) return;
    const p = pointer;
    clearPointer();
    if (!p.active) {
      select(p.id);
      return;
    }
    const x = e.clientX,
      y = e.clientY;
    attempt(p.id, near(p.id, x, y - p.dy) || near(p.id, x, y));
  });
  window.addEventListener("pointercancel", clearPointer);
  window.addEventListener("blur", clearPointer);
  board.addEventListener("click", (e) => {
    if (pointer || loading || !todo.length) return;
    if (selected === null) {
      message("Choose a piece first.");
      return;
    }
    attempt(selected, near(selected, e.clientX, e.clientY));
  });
  board.addEventListener("keydown", (e) => {
    if (selected === null || loading) return;
    const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -n, ArrowDown: n }[e.key];
    if (d) {
      e.preventDefault();
      over = clamp((over ?? 0) + d, 0, n * n - 1);
      paint();
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      const id = selected;
      attempt(id, (over ?? 0) === id);
      if (selected === null) box.querySelector("button")?.focus();
    } else if (e.key === "Escape") select(selected);
  });
  function changePage(p) {
    if (pointer || loading) return;
    selected = hint = over = null;
    page = p;
    board.style.cursor = "default";
    renderTray();
    paint();
  }
  $("prev").onclick = () => changePage(page - 1);
  $("next").onclick = () => changePage(page + 1);
  $("shuffle").onclick = () => {
    if (pointer || loading) return;
    todo = shuffled(todo);
    changePage(0);
    persist();
    cue([392, 490], true);
  };
  $("tip").onclick = () => {
    if (!todo.length || loading) return;
    if (selected === null) select(todo[page * capacity]);
    hint = selected;
    paint();
    clearTimeout(flash);
    flash = setTimeout(() => {
      hint = null;
      paint();
    }, 3600);
  };
  function switches() {
    $("guide").setAttribute("aria-pressed", guide);
    $("audio").setAttribute("aria-pressed", sound);
    qs("#audio use").setAttribute("href", sound ? "#sound" : "#silent");
  }
  $("guide").onclick = () => {
    guide = !guide;
    switches();
    paint();
    persist();
  };
  $("audio").onclick = () => {
    sound = !sound;
    switches();
    cue([494, 659]);
    persist();
  };
  function show(kind, title, html) {
    clearPointer();
    message("");
    modal.dataset.kind = kind;
    $("modalTitle").textContent = title;
    $("inside").innerHTML = html;
    modal.showModal();
    modal.scrollTop = 0;
    $("exit").focus({ preventScroll: true });
  }
  $("exit").onclick = () => modal.close();
  modal.addEventListener("click", (e) => {
    if (e.target !== modal) return;
    const r = modal.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
      modal.close();
  });
  $("preview").onclick = () => {
    if (!art || loading) return;
    show("picture", trip.name, '<img class="full" alt="Full puzzle image">');
    const full = qs(".full");
    full.src = trip.src;
    full.onclick = () => modal.close();
  };
  $("how").onclick = () =>
    show(
      "help",
      "How to play",
      '<div class="helpList">' +
        [
          [
            "piece",
            "Drag a piece onto the board. It snaps into place when it fits. You can also tap a piece, then tap its spot.",
          ],
          [
            "layers",
            "Use <b>Preview</b> to see the whole picture. Tap <b>Guide</b> to hide or show the image beneath the pieces.",
          ],
          ["hint", "Choose a piece and tap <b>Hint</b> to see where it belongs."],
          [
            "mix",
            "Use <b>Prev</b> and <b>Next</b> to browse the tray. <b>Shuffle</b> rearranges the loose pieces.",
          ],
          [
            "album",
            "Visit the <b>Gallery</b> to switch scenes. This browser remembers your progress for each scene and puzzle size.",
          ],
        ]
          .map(([id, str]) => "<div>" + icon(id) + "<span>" + str + "</span></div>")
          .join("") +
        "</div>",
    );
  $("level").onclick = () => {
    show(
      "level",
      "Puzzle size",
      '<div class="levelGrid">' +
        levels
          .map((v, i) => {
            const k = saved.maps[trip.id + v],
              s = trip.id === "photo" ? null : k?.todo?.length;
            let label = ["Easy", "Medium", "Hard", "Expert"][i];
            if (s === 0) label = "Complete";
            else if (s && s < v * v) label = v * v - s + " placed";
            return (
              '<button data-size="' +
              v +
              '" class="difficulty ' +
              (v === n ? "chosen" : "") +
              '"><span>' +
              v * v +
              " pieces</span><small>" +
              v +
              " × " +
              v +
              " · " +
              label +
              "</small></button>"
            );
          })
          .join("") +
        "</div>",
    );
    for (const b of document.querySelectorAll("[data-size]"))
      b.onclick = () => {
        modal.close();
        if (+b.dataset.size !== n) load(trip, +b.dataset.size);
      };
  };
  function gallery() {
    const list = photo ? [...trips, photo] : trips;
    show(
      "gallery",
      "Gallery",
      '<div class="albumGrid">' +
        list
          .map((t, i) => {
            const record = saved.maps[t.id + n],
              count = record?.todo?.length;
            let status = t.country;
            if (count === 0) status += " · Complete";
            else if (count > 0 && count < n * n) status += " · " + (n * n - count) + " of " + n * n;
            return (
              '<button data-scene="' +
              i +
              '" class="scene ' +
              (t === trip ? "chosen" : "") +
              '"><img alt=""><span>' +
              t.name +
              "</span><small>" +
              status +
              "</small></button>"
            );
          })
          .join("") +
        '</div><input id="localFile" type="file" accept="image/*" hidden><button class="primary" id="photo">' +
        icon("plus") +
        'Use your own photo</button><small id="photoNote">Your photo stays on this device. Progress for photos isn’t saved.</small>',
    );
    for (const b of document.querySelectorAll("[data-scene]")) {
      const t = list[+b.dataset.scene];
      b.querySelector("img").src = t.src;
      b.onclick = () => {
        modal.close();
        if (trip !== t) load(t, n);
      };
    }
    $("photo").onclick = () => $("localFile").click();
    // Local photos live in memory and are excluded from persistent game state.
    $("localFile").onchange = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const url = URL.createObjectURL(file),
        p = new Image();
      p.src = url;
      try {
        await p.decode();
        const size = Math.min(p.naturalWidth, p.naturalHeight),
          c = document.createElement("canvas");
        c.width = c.height = Math.min(1600, size);
        const context = c.getContext("2d");
        context.fillStyle = "#fff";
        context.fillRect(0, 0, c.width, c.height);
        context.drawImage(
          p,
          (p.naturalWidth - size) / 2,
          (p.naturalHeight - size) / 2,
          size,
          size,
          0,
          0,
          c.width,
          c.height,
        );
        if (!modal.open || modal.dataset.kind !== "gallery") return;
        photo = {
          id: "photo",
          name: "My photo",
          country: "Photo",
          place: "Personal collection",
          src: c.toDataURL("image/jpeg", 0.93),
          find: "Your photo is back in one piece.",
        };
        modal.close();
        load(photo, n);
      } catch {
        if ($("photoNote")) $("photoNote").textContent = "Try another photo in JPG or PNG format.";
      } finally {
        URL.revokeObjectURL(url);
      }
    };
  }
  $("gallery").onclick = gallery;
  $("again").onclick = () => {
    if (loading) return;
    if (!done.size || !todo.length) {
      load(trip, n, true);
      return;
    }
    show(
      "reset",
      "Restart puzzle?",
      "<p>This will clear the " +
        done.size +
        (done.size === 1 ? " piece" : " pieces") +
        ' you’ve placed in this puzzle.</p><div class="winButtons"><button id="cancel">Keep playing</button><button id="restart" class="primary">Restart</button></div>',
    );
    $("cancel").onclick = () => modal.close();
    $("restart").onclick = () => {
      modal.close();
      load(trip, n, true);
    };
  };
  $("replay").onclick = () => load(trip, n, true);
  $("onward").onclick = () => {
    const i = trips.indexOf(trip);
    for (let j = 1; j <= trips.length; j++) {
      const choice = trips[(i + j) % trips.length];
      if (saved.maps[choice.id + n]?.todo?.length !== 0) {
        load(choice, n);
        return;
      }
    }
    gallery();
  };
  let raf;
  window.addEventListener("resize", () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(layout);
  });
  window.addEventListener("contextmenu", (e) => {
    if (e.target.closest("#pieces,#board")) e.preventDefault();
  });
  switches();
  layout();
  load();
})();
