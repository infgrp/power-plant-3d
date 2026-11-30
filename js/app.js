/* 발전소 원리 탐구 — 화면 조작: 발전소 고르기, 카메라, 단면 보기, 조작 막대, 값·그래프, 부품 설명 */
"use strict";
(function () {
  const B = BABYLON, PP = window.PP;
  const $ = (id) => document.getElementById(id);
  const canvas = $("canvas");
  let engine;
  try {
    engine = new B.Engine(canvas, true, { stencil: true, preserveDrawingBuffer: false, antialias: true }, true);
  } catch (e) {
    $("unavailable").hidden = false;
    $("unavailable").textContent = "이 브라우저에서는 3차원 그래픽(WebGL)을 쓸 수 없습니다.";
    return;
  }
  engine.setHardwareScalingLevel(1 / Math.min(window.devicePixelRatio || 1, 2));

  const state = { plant: null, scene: null, api: null, ctx: null, paused: false, speed: 1, shellMode: "cut", labels: true, field: true, quality: true, camAnim: null };

  /* ───── 장면 하나 만들기 ───── */
  function makeContext(scene) {
    const ctx = {
      scene, engine, M: PP.makeMaterials(scene), shells: [], fieldLines: [], systems: [],
      values: {}, puff: PP.puffTexture(scene),
      labels: new PP.Labels(scene, $("tags")),
      val: (id) => ctx.values[id],
      label: (text, pos, o) => ctx.labels.add(text, pos, o),
    };
    return ctx;
  }

  function baseScene(scene, o = {}) {
    scene.clearColor = new B.Color4(0, 0, 0, 0);
    scene.ambientColor = new B.Color3(0.25, 0.28, 0.32);
    const cam = new B.ArcRotateCamera("cam", -Math.PI / 2 - 0.5, 1.1, 60, B.Vector3.Zero(), scene);
    cam.attachControl(canvas, true);
    cam.wheelDeltaPercentage = 0.02;
    cam.zoomToMouseLocation = true;      // 휠: 마우스가 가리키는 곳으로 확대
    cam.angularSensibilityX = 900; cam.angularSensibilityY = 900;
    cam.useNaturalPinchZoom = true;
    cam.pinchDeltaPercentage = 0.004;
    cam.lowerRadiusLimit = 2; cam.upperRadiusLimit = 260;
    cam.lowerBetaLimit = 0.08; cam.upperBetaLimit = Math.PI / 2 + (o.below ? 0.6 : 0.02);
    cam.minZ = 0.1; cam.maxZ = 2000;
    cam.panningSensibility = 60;
    cam.inertia = 0.85;
    const hemi = new B.HemisphericLight("hemi", new B.Vector3(0.2, 1, -0.3), scene);
    hemi.intensity = 0.75; hemi.groundColor = new B.Color3(0.32, 0.34, 0.38);
    hemi.specular = new B.Color3(0.2, 0.2, 0.2);
    const sun = new B.DirectionalLight("sun", new B.Vector3(-0.45, -1, 0.55), scene);
    sun.position = new B.Vector3(60, 120, -80);
    sun.intensity = 1.05;
    const sg = new B.ShadowGenerator(2048, sun);
    sg.usePercentageCloserFiltering = true;
    sg.filteringQuality = B.ShadowGenerator.QUALITY_MEDIUM;
    sg.bias = 0.0008; sg.normalBias = 0.02;
    const glow = new B.GlowLayer("glow", scene, { mainTextureSamples: 2, blurKernelSize: 48 });
    glow.intensity = 0.75;
    return { cam, hemi, sun, sg, glow };
  }

  function load(id) {
    const plant = PP.plants.find((p) => p.id === id) || PP.plants[0];
    if (state.scene) { state.scene.dispose(); }
    $("tags").innerHTML = "";
    const scene = new B.Scene(engine);
    const base = baseScene(scene, plant);
    const ctx = makeContext(scene);
    Object.assign(ctx, base);
    for (const c of plant.controls || []) if (c.id) ctx.values[c.id] = c.value;
    const api = plant.build(ctx);
    api.plant = plant;
    state.plant = plant; state.scene = scene; state.api = api; state.ctx = ctx;
    // 그림자
    for (const m of scene.meshes) {
      const a = m.material ? m.material.alpha : 1;
      if (m.metadata && m.metadata.noShadow) continue;
      if (a < 1 || !m.isVisible || m.getTotalVertices() === 0) continue;
      base.sg.addShadowCaster(m, false);
      m.receiveShadows = true;
    }
    // 입체감: 주변광 차폐(SSAO) — 부품이 맞닿은 곳이 은은하게 어두워진다
    if (plant.ssao) {
      try {
        const ssao = new B.SSAO2RenderingPipeline("ssao", scene, { ssaoRatio: 0.6, blurRatio: 0.6 }, [base.cam]);
        ssao.radius = 1.6; ssao.totalStrength = 1.15; ssao.base = 0.12; ssao.samples = 16; ssao.maxZ = 350; ssao.minZAspect = 0.4; ssao.expensiveBlur = true;
        ctx.ssao = ssao;
      } catch (e) { /* 지원하지 않으면 생략 */ }
      scene.imageProcessingConfiguration.contrast = 1.12;
      scene.imageProcessingConfiguration.exposure = 1.04;
    }
    // 선택 표시
    const hl = new B.HighlightLayer("hl", scene, { isStroke: true, mainTextureRatio: 0.5 });
    hl.innerGlow = false; hl.outerGlow = true;
    ctx.hl = hl;
    scene.onPointerObservable.add((pi) => {
      if (pi.type === B.PointerEventTypes.POINTERDOUBLETAP) {   // 두 번 누르면 그 자리를 회전 중심으로 하고 다가감
        const pk = scene.pick(scene.pointerX, scene.pointerY, (m) => m.isPickable && m.isEnabled() && m.isVisible);
        if (pk && pk.hit) {
          const cam = scene.activeCamera;
          state.camAnim = { from: { t: cam.target.clone(), a: cam.alpha, b: cam.beta, r: cam.radius }, to: { t: pk.pickedPoint.clone(), a: cam.alpha, b: cam.beta, r: Math.max(cam.lowerRadiusLimit, cam.radius * 0.55) }, k: 0 };
        }
        return;
      }
      if (pi.type !== B.PointerEventTypes.POINTERTAP) return;
      const pick = scene.pick(scene.pointerX, scene.pointerY, (m) => m.isPickable && m.isEnabled() && m.isVisible && m.metadata && m.metadata.info);
      if (pick && pick.hit && pick.pickedMesh) showInfo(pick.pickedMesh);
    });
    // 화면 글
    document.body.dataset.plant = plant.id;
    for (const b of document.querySelectorAll("#tabs button")) b.setAttribute("aria-selected", String(b.dataset.id === plant.id));
    $("p-title").textContent = plant.name;
    $("p-sub").textContent = plant.sub || "";
    $("chain").innerHTML = (plant.chain || []).map((c, i) => `${i ? '<span class="arrow">→</span>' : ""}<span class="chip">${c}</span>`).join("");
    $("explain").innerHTML = plant.explain || "";
    if (plant.generator !== false) $("explain").insertAdjacentHTML("beforeend", PP.FARADAY_HTML);
    $("info").innerHTML = "3차원 모형에서 부품을 누르면 여기에 설명이 나옵니다.";
    $("info-title").textContent = "부품 설명";
    drawControls(plant, ctx);
    drawCams(api);
    $("field-switch").hidden = !ctx.fieldLines.length;
    $("shell-mode").hidden = !ctx.shells.length;
    $("graph-note").textContent = api.graphNote || "";
    applyShellMode(); applyField(); applyQuality();
    ctx.labels.visible = state.labels;
    setCam(api.cams[api.defaultCam || Object.keys(api.cams)[0]], true);
    if (location.hash.slice(1) !== plant.id) history.replaceState(null, "", "#" + plant.id);
  }

  /* ───── 부품 설명 ───── */
  let hlTimer = 0;
  function showInfo(mesh) {
    const info = mesh.metadata.info;
    $("info-title").textContent = info.title;
    $("info").textContent = info.text;
    $("info-card").classList.remove("flash"); void $("info-card").offsetWidth; $("info-card").classList.add("flash");
    const hl = state.ctx.hl;
    hl.removeAllMeshes();
    try { hl.addMesh(mesh, B.Color3.FromHexString("#ffd84a")); } catch (e) { /* 일부 메시는 강조 불가 */ }
    clearTimeout(hlTimer);
    hlTimer = setTimeout(() => hl.removeAllMeshes(), 2200);
    if (window.matchMedia("(max-width: 900px)").matches) $("info-card").scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  /* ───── 조작 막대 ───── */
  function drawControls(plant, ctx) {
    const host = $("controls");
    host.innerHTML = "";
    for (const c of plant.controls || []) {
      if (c.type === "button") {
        const b = document.createElement("button");
        b.type = "button"; b.className = "btn" + (c.cls ? " " + c.cls : ""); b.textContent = c.label;
        b.addEventListener("click", () => state.api.action && state.api.action(c.action));
        host.appendChild(b);
        continue;
      }
      if (c.type === "check") {
        const l = document.createElement("label");
        l.className = "check";
        l.innerHTML = `<input type="checkbox" ${c.value ? "checked" : ""}> <span>${c.label}</span>`;
        l.querySelector("input").addEventListener("change", (e) => { ctx.values[c.id] = e.target.checked; });
        if (c.hint) l.title = c.hint;
        host.appendChild(l);
        continue;
      }
      if (c.type === "select") {
        const l = document.createElement("label");
        l.className = "sel";
        l.innerHTML = `<span>${c.label}</span><select>${c.options.map(([v, t]) => `<option value="${v}" ${v === c.value ? "selected" : ""}>${t}</option>`).join("")}</select>`;
        l.querySelector("select").addEventListener("change", (e) => { ctx.values[c.id] = e.target.value; });
        host.appendChild(l);
        continue;
      }
      const row = document.createElement("div");
      row.className = "slider";
      const fmt = c.fmt || ((v) => `${v}${c.unit || ""}`);
      row.innerHTML = `<div class="slider-top"><label for="c-${c.id}">${c.label}</label><output id="o-${c.id}">${fmt(c.value)}</output></div>
        <input id="c-${c.id}" type="range" min="${c.min}" max="${c.max}" step="${c.step || 1}" value="${c.value}">
        ${c.hint ? `<small>${c.hint}</small>` : ""}`;
      const inp = row.querySelector("input"), out = row.querySelector("output");
      inp.addEventListener("input", () => { ctx.values[c.id] = +inp.value; out.textContent = fmt(+inp.value); });
      c._sync = (v) => { inp.value = v; out.textContent = fmt(v); };
      host.appendChild(row);
    }
    // 발전소 스크립트가 값을 바꿀 때(예: 긴급 정지) 막대도 따라가게
    ctx.set = (id, v) => {
      ctx.values[id] = v;
      const c = (plant.controls || []).find((q) => q.id === id);
      if (c && c._sync) c._sync(v);
    };
  }

  /* ───── 카메라 ───── */
  function drawCams(api) {
    const host = $("cams");
    host.innerHTML = "";
    for (const [k, c] of Object.entries(api.cams)) {
      const b = document.createElement("button");
      b.type = "button"; b.textContent = c.label; b.dataset.k = k;
      b.addEventListener("click", () => setCam(c));
      host.appendChild(b);
    }
  }
  function setCam(c, instant) {
    const cam = state.scene.activeCamera;
    const to = { t: new B.Vector3(...c.target), a: c.alpha, b: c.beta, r: c.radius };
    if (instant) {
      cam.target.copyFrom(to.t); cam.alpha = to.a; cam.beta = to.b; cam.radius = to.r;
      state.camAnim = null; return;
    }
    // 가장 가까운 방향으로 돌도록 alpha 를 맞춘다
    let a0 = cam.alpha;
    while (to.a - a0 > Math.PI) a0 += 2 * Math.PI;
    while (a0 - to.a > Math.PI) a0 -= 2 * Math.PI;
    cam.alpha = a0;
    state.camAnim = { from: { t: cam.target.clone(), a: a0, b: cam.beta, r: cam.radius }, to, k: 0 };
  }
  function stepCam(dt) {
    const an = state.camAnim;
    if (!an) return;
    an.k = Math.min(1, an.k + dt / 1.4);
    const e = an.k < 0.5 ? 4 * an.k ** 3 : 1 - (-2 * an.k + 2) ** 3 / 2;
    const cam = state.scene.activeCamera;
    B.Vector3.LerpToRef(an.from.t, an.to.t, e, cam.target);
    cam.alpha = PP.lerp(an.from.a, an.to.a, e);
    cam.beta = PP.lerp(an.from.b, an.to.b, e);
    cam.radius = PP.lerp(an.from.r, an.to.r, e);
    if (an.k >= 1) state.camAnim = null;
  }
  canvas.addEventListener("pointerdown", () => { state.camAnim = null; });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  const zoomBy = (f) => {
    const cam = state.scene.activeCamera;
    state.camAnim = { from: { t: cam.target.clone(), a: cam.alpha, b: cam.beta, r: cam.radius }, to: { t: cam.target.clone(), a: cam.alpha, b: cam.beta, r: PP.clamp(cam.radius * f, cam.lowerRadiusLimit, cam.upperRadiusLimit) }, k: 0.35 };
  };
  $("zoom-in").addEventListener("click", () => zoomBy(0.7));
  $("zoom-out").addEventListener("click", () => zoomBy(1.4));
  $("spin").addEventListener("click", () => {
    state.spin = !state.spin;
    $("spin").setAttribute("aria-pressed", String(state.spin));
  });
  window.addEventListener("keydown", (e) => {
    if (e.target.closest && e.target.closest("input, select, textarea")) return;
    if (e.key === "+" || e.key === "=") zoomBy(0.8);
    else if (e.key === "-") zoomBy(1.25);
    else if (e.key.toLowerCase() === "l") $("show-labels").click();
  });
  canvas.addEventListener("wheel", () => { state.camAnim = null; }, { passive: true });

  /* ───── 단면 · 자기력선 · 품질 ───── */
  const glassCache = new WeakMap();
  function glassOf(mat, scene) {
    if (glassCache.has(mat)) return glassCache.get(mat);
    const g = mat.clone(mat.name + "-see");
    g.alpha = 0.2; g.backFaceCulling = false; g.separateCullingPass = true; g.twoSidedLighting = true;
    g.specularColor = new B.Color3(0.9, 0.9, 0.9);
    glassCache.set(mat, g);
    return g;
  }
  function applyShellMode() {
    const m = state.shellMode;
    for (const s of state.ctx.shells) {
      if (m === "cut") { s.shell.material = s.fullMat; s.cut.isVisible = false; }
      else if (m === "glass") { const g = glassOf(s.fullMat); s.shell.material = g; s.cut.isVisible = true; s.cut.material = g; }
      else { s.shell.material = s.fullMat; s.cut.isVisible = true; s.cut.material = s.fullMat; }
      s.shell.isPickable = m !== "glass" || true;
    }
    for (const b of document.querySelectorAll("#shell-mode button")) b.setAttribute("aria-pressed", String(b.dataset.m === m));
  }
  function applyField() {
    for (const f of state.ctx.fieldLines) f.setEnabled(state.field);
    $("show-field").checked = state.field;
  }
  function applyQuality() {
    const sg = state.ctx.sg;
    sg.getShadowMap().refreshRate = state.quality ? 1 : 0;
    state.ctx.sun.shadowEnabled = state.quality;
    state.ctx.glow.isEnabled = true;
    if (state.ctx.ssao) state.ctx.ssao.totalStrength = state.quality ? 1.15 : 0;
    $("show-quality").checked = state.quality;
  }
  for (const b of document.querySelectorAll("#shell-mode button"))
    b.addEventListener("click", () => { state.shellMode = b.dataset.m; applyShellMode(); });
  $("show-field").addEventListener("change", (e) => { state.field = e.target.checked; applyField(); });
  $("show-labels").addEventListener("change", (e) => { state.labels = e.target.checked; state.ctx.labels.visible = state.labels; });
  $("show-quality").addEventListener("change", (e) => { state.quality = e.target.checked; applyQuality(); });
  $("pause").addEventListener("click", () => {
    state.paused = !state.paused;
    $("pause").textContent = state.paused ? "▶ 계속" : "❚❚ 멈춤";
    $("pause").setAttribute("aria-pressed", String(state.paused));
  });
  $("speed").addEventListener("input", (e) => { state.speed = +e.target.value; $("speed-out").textContent = "×" + (+e.target.value).toFixed(2).replace(/\.?0+$/, ""); });
  $("fullscreen").addEventListener("click", () => {
    const el = $("stage");
    if (document.fullscreenElement) document.exitFullscreen(); else el.requestFullscreen && el.requestFullscreen();
  });
  document.addEventListener("fullscreenchange", () => setTimeout(() => engine.resize(), 60));

  /* ───── 탭 ───── */
  const tabs = $("tabs");
  for (const p of PP.plants) {
    const b = document.createElement("button");
    b.type = "button"; b.dataset.id = p.id; b.setAttribute("role", "tab");
    b.innerHTML = `<span class="ico" aria-hidden="true">${p.icon}</span><span>${p.short || p.name}</span>`;
    b.addEventListener("click", () => load(p.id));
    tabs.appendChild(b);
  }
  window.addEventListener("hashchange", () => { const id = location.hash.slice(1); if (state.plant && id !== state.plant.id && PP.plants.some((p) => p.id === id)) load(id); });

  /* ───── 그래프 · 값 ───── */
  const graph = $("graph");
  const gctx = graph.getContext("2d");
  function sizeGraph() {
    const r = graph.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2);
    graph.width = Math.max(10, Math.round(r.width * d)); graph.height = Math.max(10, Math.round(r.height * d));
    gctx.setTransform(d, 0, 0, d, 0, 0);
  }
  window.addEventListener("resize", () => { engine.resize(); sizeGraph(); });
  sizeGraph();
  let tRead = 0, tGraph = 0;
  function drawReadouts() {
    const rows = state.api.readouts ? state.api.readouts() : [];
    $("readouts").innerHTML = rows.map(([k, v, cls]) => `<div class="ro${cls ? " " + cls : ""}"><dt>${k}</dt><dd>${v}</dd></div>`).join("");
  }

  const initial = location.hash.slice(1);
  load(PP.plants.some((p) => p.id === initial) ? initial : PP.plants[0].id);

  engine.runRenderLoop(() => {
    const dtReal = Math.min(0.05, engine.getDeltaTime() / 1000);
    const dt = state.paused ? 0 : dtReal * state.speed;
    stepCam(dtReal);
    if (state.spin && !state.camAnim) state.scene.activeCamera.alpha += dtReal * 0.18;
    state.api.update(dt, dtReal);
    state.scene.render();
    state.ctx.labels.update(engine);
    tRead += dtReal; tGraph += dtReal;
    if (tRead > 0.2) { tRead = 0; drawReadouts(); }
    if (tGraph > 1 / 30) {
      tGraph = 0;
      const r = graph.getBoundingClientRect();
      if (state.api.draw) state.api.draw(gctx, r.width, r.height);
    }
  });
  window.PPApp = state;
})();
