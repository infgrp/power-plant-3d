/* 발전소 원리 탐구 — 공용 3차원 부품
 *  makeShell   : 축(x)을 따라 도는 껍데기(반지름 단면). 일부를 잘라 내부를 보이게 하고, 잘린 조각은 반투명으로 따로 둔다
 *  Flow        : 관 속을 흐르는 증기·물·공기 알갱이 (thin instance)
 *  makeGenerator : 회전자(전자석) + 고정자(치·코일) 동기 발전기. 코일마다 유도 기전력에 비례해 빛난다
 *  makeSteamTurbine : 고압→저압으로 커지는 날개 열(회전 날개 + 고정 날개)
 *  좌표: 축 방향 x, 각 φ 는 (y, z) = (r cos φ, r sin φ) — φ=0 위, φ=−π/2 앞(카메라 쪽)
 */
"use strict";
(function () {
  const B = BABYLON;
  const PP = (window.PP = window.PP || {});
  const V3 = (x, y, z) => new B.Vector3(x, y, z);
  const C3 = (h) => B.Color3.FromHexString(h);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const TAU = Math.PI * 2;
  PP.V3 = V3; PP.C3 = C3; PP.clamp = clamp; PP.lerp = lerp; PP.TAU = TAU;

  /* 기본 앞쪽 절개 (수평 기계): 앞-아래에서 위 넘어까지 */
  PP.GAP_H = [-Math.PI / 2 - 0.55, 0.35];
  /* 세운 기계: 앞쪽 가운데 */
  PP.GAP_V = [-Math.PI / 2 - 0.85, -Math.PI / 2 + 0.85];

  /* ───────── 재질 ───────── */
  PP.makeMaterials = function (scene) {
    const cache = {};
    function mat(name, o = {}) {
      const key = name;
      if (cache[key] && !o.unique) return cache[key];
      const m = new B.StandardMaterial(name, scene);
      m.diffuseColor = C3(o.color || "#9aa4ae");
      m.specularColor = new B.Color3(1, 1, 1).scale(o.metal ? 0.55 : o.spec ?? 0.12);
      m.specularPower = o.metal ? 48 : o.power || 24;
      if (o.emissive) m.emissiveColor = C3(o.emissive).scale(o.glow ?? 1);
      if (o.alpha !== undefined && o.alpha < 1) {
        m.alpha = o.alpha;
        m.backFaceCulling = false;
        m.separateCullingPass = true;
        m.twoSidedLighting = true;
      }
      if (o.double) { m.backFaceCulling = false; m.twoSidedLighting = true; }
      if (o.unlit) { m.disableLighting = true; m.diffuseColor = B.Color3.Black(); m.emissiveColor = C3(o.color || "#ffffff"); }
      if (o.wire) m.wireframe = true;
      if (!o.unique) cache[key] = m;
      return m;
    }
    return {
      mat,
      steel: mat("steel", { color: "#a9b3bd", metal: true }),
      darkSteel: mat("darkSteel", { color: "#5d6873", metal: true }),
      paint: mat("paint", { color: "#3f7f74", spec: 0.25, double: true }),
      casing: mat("casing", { color: "#e6edf2", spec: 0.3, double: true }),
      glass: mat("glass", { color: "#bfe6ff", alpha: 0.16, spec: 0.9, power: 96 }),
      glassCut: mat("glassCut", { color: "#bfe6ff", alpha: 0.13, spec: 0.9, power: 96 }),
      concrete: mat("concrete", { color: "#c8c3b8", double: true }),
      concreteGlass: mat("concreteGlass", { color: "#d8d2c4", alpha: 0.28 }),
      copper: mat("copper", { color: "#c8773a", metal: true }),
      blade: mat("blade", { color: "#d7dde3", metal: true }),
      bladeStat: mat("bladeStat", { color: "#8f99a6", metal: true }),
      lam: mat("lam", { color: "#6c7682", metal: true, double: true }),
      ground: mat("ground", { color: "#8fa77a", spec: 0.02 }),
      water: mat("water", { color: "#1f6fa8", alpha: 0.72, spec: 0.9, power: 80 }),
      sand: mat("sand", { color: "#cdbb8f", spec: 0.02 }),
      north: mat("north", { color: "#e2453c", spec: 0.35, emissive: "#5a0d08" }),
      south: mat("south", { color: "#2f6fe0", spec: 0.35, emissive: "#081a52" }),
      white: mat("white", { color: "#f4f6f8", spec: 0.35 }),
    };
  };

  /* ───────── 그리드 → 메시 ───────── */
  function gridInto(acc, rows) {
    const cols = rows[0].length, base = acc.pos.length / 3;
    for (const row of rows) for (const p of row) acc.pos.push(p.x, p.y, p.z);
    for (let i = 0; i < rows.length - 1; i++)
      for (let j = 0; j < cols - 1; j++) {
        const a = base + i * cols + j, b = a + 1, c = a + cols, d = c + 1;
        acc.idx.push(a, b, c, b, d, c);
      }
  }
  function accToMesh(name, acc, scene) {
    const m = new B.Mesh(name, scene);
    const vd = new B.VertexData();
    vd.positions = acc.pos; vd.indices = acc.idx;
    const normals = [];
    B.VertexData.ComputeNormals(acc.pos, acc.idx, normals);
    vd.normals = normals;
    vd.applyToMesh(m);
    return m;
  }
  PP.gridMesh = function (name, rowsList, scene) {
    const acc = { pos: [], idx: [] };
    for (const rows of rowsList) gridInto(acc, rows);
    return accToMesh(name, acc, scene);
  };

  const P = (x, r, f) => V3(x, r * Math.cos(f), r * Math.sin(f));

  /* 회전 껍데기: profile [[x, r], ...] (바깥 반지름), 두께 t, φ 범위 [f0, f1] */
  function shellPart(name, profile, t, f0, f1, tess, scene, ends = true) {
    const acc = { pos: [], idx: [] };
    const n = Math.max(3, Math.ceil(tess * (f1 - f0) / TAU));
    const fs = []; for (let j = 0; j <= n; j++) fs.push(f0 + (f1 - f0) * j / n);
    const outer = profile.map(([x, r]) => fs.map((f) => P(x, r, f)));
    const inner = profile.map(([x, r]) => fs.map((f) => P(x, Math.max(0.001, r - t), f))).reverse();
    gridInto(acc, outer);
    if (t > 0) {
      gridInto(acc, inner);
      if (ends) {
        const [x0, r0] = profile[0], [x1, r1] = profile[profile.length - 1];
        gridInto(acc, [fs.map((f) => P(x0, Math.max(0.001, r0 - t), f)), fs.map((f) => P(x0, r0, f))]);
        gridInto(acc, [fs.map((f) => P(x1, r1, f)), fs.map((f) => P(x1, Math.max(0.001, r1 - t), f))]);
      }
      if (f1 - f0 < TAU - 1e-6) {
        gridInto(acc, [profile.map(([x, r]) => P(x, r, f0)), profile.map(([x, r]) => P(x, Math.max(0.001, r - t), f0))]);
        gridInto(acc, [profile.map(([x, r]) => P(x, Math.max(0.001, r - t), f1)), profile.map(([x, r]) => P(x, r, f1))]);
      }
    }
    return accToMesh(name, acc, scene);
  }

  PP.arcPart = shellPart;

  /* ctx.shells 에 등록 → 단면 보기 스위치가 잘린 조각을 숨기거나(절개) 반투명으로 보여 준다 */
  PP.makeShell = function (ctx, name, o) {
    const scene = ctx.scene;
    const node = new B.TransformNode(name, scene);
    const tess = o.tess || 64, t = o.thickness ?? 0.08;
    let shell, cut = null;
    if (o.gap) {
      const [g0, g1] = o.gap;
      shell = shellPart(name + "-shell", o.profile, t, g1, g0 + TAU, tess, scene, o.ends !== false);
      cut = shellPart(name + "-cut", o.profile, t, g0, g1, tess, scene, o.ends !== false);
      cut.material = o.cutMat || ctx.M.glassCut;
      cut.parent = node;
      cut.isPickable = false;
      cut.metadata = { noShadow: true };
    } else {
      shell = shellPart(name + "-shell", o.profile, t, 0, TAU, tess, scene, o.ends !== false);
    }
    shell.material = o.mat || ctx.M.casing;
    shell.parent = node;
    // 단면을 둥근 사각형(초타원)으로: squash = {a: 위아래 배율, b: 옆 배율, n: 모서리 각짐(2 = 원)}
    if (o.squash) {
      const { a = 1, b = 1, n = 4 } = o.squash;
      for (const m of [shell, cut]) {
        if (!m) continue;
        const pos = m.getVerticesData(B.VertexBuffer.PositionKind);
        for (let i = 0; i < pos.length; i += 3) {
          const y = pos[i + 1], z = pos[i + 2], f = Math.atan2(z, y);
          const k = Math.pow(Math.pow(Math.abs(Math.cos(f)) / a, n) + Math.pow(Math.abs(Math.sin(f)) / b, n), -1 / n);
          pos[i + 1] = y * k; pos[i + 2] = z * k;
        }
        m.setVerticesData(B.VertexBuffer.PositionKind, pos);
        const nor = []; B.VertexData.ComputeNormals(pos, m.getIndices(), nor);
        m.setVerticesData(B.VertexBuffer.NormalKind, nor);
      }
    }
    const api = { node, shell, cut, fullMat: o.mat || ctx.M.casing, seeThrough: o.seeThrough };
    if (cut) ctx.shells.push(api);
    return api;
  };

  /* 단면(xy 다각형)을 z 로 밀어 입체를 만든다 — 옆면과 양 끝 단면(capMat)을 따로 돌려준다 */
  function earclip(poly) {
    const idx = poly.map((_, i) => i), out = [];
    const area = poly.reduce((a, p, i) => { const q = poly[(i + 1) % poly.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0);
    const ccw = area > 0;
    const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const inside = (p, a, b, c) => { const d1 = cross(a, b, p), d2 = cross(b, c, p), d3 = cross(c, a, p); return ccw ? d1 >= 0 && d2 >= 0 && d3 >= 0 : d1 <= 0 && d2 <= 0 && d3 <= 0; };
    let guard = 0;
    while (idx.length > 3 && guard++ < 5000) {
      let cut = false;
      for (let i = 0; i < idx.length; i++) {
        const ia = idx[(i + idx.length - 1) % idx.length], ib = idx[i], ic = idx[(i + 1) % idx.length];
        const a = poly[ia], b = poly[ib], c = poly[ic];
        const cr = cross(a, b, c);
        if (ccw ? cr <= 1e-9 : cr >= -1e-9) continue;
        if (idx.some((j) => j !== ia && j !== ib && j !== ic && inside(poly[j], a, b, c))) continue;
        out.push(ia, ib, ic); idx.splice(i, 1); cut = true; break;
      }
      if (!cut) break;
    }
    if (idx.length === 3) out.push(idx[0], idx[1], idx[2]);
    return out;
  }
  function extrude(scene, name, poly, z0, z1, mat, capMat) {
    const pos = [], ind = [], uv = [], cap = [], ci = [], cuv = [];
    const n = poly.length;
    for (let i = 0; i < n; i++) {           // 옆면
      const [x0, y0] = poly[i], [x1, y1] = poly[(i + 1) % n], b = pos.length / 3, L = Math.hypot(x1 - x0, y1 - y0);
      pos.push(x0, y0, z0, x1, y1, z0, x1, y1, z1, x0, y0, z1);
      uv.push(0, z0, L, z0, L, z1, 0, z1);
      ind.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    const tri = earclip(poly);
    for (const [zz, flip] of [[z0, false], [z1, true]]) {  // 양 끝 단면
      const b = cap.length / 3;
      for (const [x, y] of poly) { cap.push(x, y, zz); cuv.push(x, y); }
      for (let k = 0; k < tri.length; k += 3) flip ? ci.push(b + tri[k], b + tri[k + 2], b + tri[k + 1]) : ci.push(b + tri[k], b + tri[k + 1], b + tri[k + 2]);
    }
    const mk = (nm, P, I, U, m) => { const me = new B.Mesh(nm, scene), vd = new B.VertexData(); vd.positions = P; vd.indices = I; vd.uvs = U; const nr = []; B.VertexData.ComputeNormals(P, I, nr); vd.normals = nr; vd.applyToMesh(me); me.material = m; return me; };
    return { side: mk(name, pos, ind, uv, mat), cap: mk(name + "Cap", cap, ci, cuv, capMat || mat) };
  }
  PP.extrudeXY = extrude;
  PP.earclip = earclip;

  /* ───────── 관 (모서리 둥글게) ───────── */
  PP.roundPath = function (pts, rad = 1, n = 6) {
    if (pts.length < 3) return pts.slice();
    const out = [pts[0]];
    for (let i = 1; i < pts.length - 1; i++) {
      const a = pts[i - 1], p = pts[i], c = pts[i + 1];
      const d1 = p.subtract(a), d2 = c.subtract(p);
      const l1 = d1.length(), l2 = d2.length();
      const r = Math.min(rad, l1 * 0.45, l2 * 0.45);
      const s = p.subtract(d1.scale(r / l1)), e = p.add(d2.scale(r / l2));
      for (let k = 0; k <= n; k++) {
        const t = k / n;
        const q = s.scale((1 - t) * (1 - t)).add(p.scale(2 * t * (1 - t))).add(e.scale(t * t));
        out.push(q);
      }
    }
    out.push(pts[pts.length - 1]);
    return out;
  };
  PP.makePipe = function (ctx, name, pts, radius, mat, round = 1.2) {
    const path = PP.roundPath(pts, round);
    const tube = B.MeshBuilder.CreateTube(name, { path, radius, tessellation: 18, cap: B.Mesh.CAP_ALL }, ctx.scene);
    tube.material = mat;
    return { mesh: tube, path };
  };

  /* ───────── 흐르는 알갱이 ───────── */
  class Flow {
    constructor(ctx, o) {
      this.scene = ctx.scene;
      this.count = o.count || 60;
      this.speed = o.speed || 4; // 단위/초 (rate=1 일 때)
      this.spread = o.spread || 0;
      this.fn = o.fn || null;
      this.density = 1;
      if (o.path) this.setPath(o.path);
      const mesh = B.MeshBuilder.CreateSphere("flow", { diameter: o.size || 0.22, segments: 5 }, ctx.scene);
      mesh.material = ctx.M.mat("flow-" + (o.color || "#fff") + (o.glow ? "g" : "") + (o.alpha ? "a" + o.alpha : ""), { color: o.color || "#ffffff", unlit: true });
      if (o.alpha) { mesh.material.alpha = o.alpha; mesh.material.disableDepthWrite = true; }
      if (o.parent) mesh.parent = o.parent;
      mesh.isPickable = false;
      mesh.alwaysSelectAsActiveMesh = true;
      mesh.metadata = { noShadow: true };
      this.mesh = mesh;
      if (!o.glow && ctx.glow) ctx.glow.addExcludedMesh(mesh);
      this.u = new Float32Array(this.count);
      this.off = [];
      this.seed = [];
      for (let i = 0; i < this.count; i++) {
        this.u[i] = i / this.count + Math.random() / this.count;
        const v = V3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().scale(this.spread * Math.sqrt(Math.random()));
        this.off.push(v);
        this.seed.push({ a: Math.random(), b: Math.random(), c: Math.random() });
      }
      this.buf = new Float32Array(16 * this.count);
      for (let i = 0; i < this.count; i++) { const o = i * 16; this.buf[o] = this.buf[o + 5] = this.buf[o + 10] = this.buf[o + 15] = 1; }
      mesh.thinInstanceSetBuffer("matrix", this.buf, 16, false);
      this.update(0, 0);
    }
    setPath(pts) {
      this.pts = pts;
      this.cum = [0];
      for (let i = 1; i < pts.length; i++) this.cum.push(this.cum[i - 1] + B.Vector3.Distance(pts[i - 1], pts[i]));
      this.len = this.cum[this.cum.length - 1] || 1;
    }
    at(u, out) {
      const L = u * this.len, c = this.cum;
      let lo = 0, hi = c.length - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (c[m] <= L) lo = m; else hi = m; }
      const t = (L - c[lo]) / Math.max(1e-6, c[hi] - c[lo]);
      B.Vector3.LerpToRef(this.pts[lo], this.pts[hi], t, out);
      return out;
    }
    update(dt, rate) {
      const tmp = B.TmpVectors.Vector3[0];
      const len = this.fn ? 1 : this.len;
      const du = (dt * rate * this.speed) / (this.fn ? (this.fnLen || 10) : len);
      const vis = Math.round(this.count * clamp(this.density, 0, 1));
      for (let i = 0; i < this.count; i++) {
        let u = this.u[i] + du;
        u -= Math.floor(u);
        this.u[i] = u;
        const o = i * 16;
        if (i >= vis) { this.buf[o] = this.buf[o + 5] = this.buf[o + 10] = 0; continue; }
        if (this.fn) this.fn(u, this.seed[i], tmp);
        else { this.at(u, tmp); tmp.addInPlace(this.off[i]); }
        let s = 1;
        if (this.fade) s = Math.min(1, u * 12, (1 - u) * 12);
        this.buf[o] = this.buf[o + 5] = this.buf[o + 10] = s;
        this.buf[o + 12] = tmp.x; this.buf[o + 13] = tmp.y; this.buf[o + 14] = tmp.z;
      }
      this.mesh.thinInstanceBufferUpdated("matrix");
    }
    setColor(hex) { this.mesh.material.emissiveColor = C3(hex); }
  }
  PP.Flow = Flow;

  /* ───────── 이름표 (HTML) ───────── */
  /* 이름표: 부품에서 비켜 위쪽에 띄우고 가는 지시선으로 가리킨다.
   *  서로 겹치면 위로 밀어 올리고, 다른 물체 뒤에 숨은 부품의 이름표는 감춘다 */
  PP.Labels = class {
    constructor(scene, host) {
      this.scene = scene; this.host = host; this.items = []; this.visible = true;
      host.innerHTML = "";
    }
    add(text, pos, o = {}) {
      const el = document.createElement("div");
      el.className = "tag" + (o.cls ? " " + o.cls : "");
      el.textContent = text;
      if (o.title) el.title = o.title;
      const line = document.createElement("div"); line.className = "tag-line";
      const dot = document.createElement("div"); dot.className = "tag-dot";
      this.host.append(line, dot, el);
      const it = { el, line, dot, pos, node: o.node || null, off: o.off ?? 34, maxDist: o.maxDist || 0, w: 0, h: 0, occ: false,
        set: (t) => { if (el.textContent !== t) { el.textContent = t; it.w = 0; } } };
      this.items.push(it);
      return it;
    }
    update(engine) {
      const cam = this.scene.activeCamera;
      if (!cam) return;
      const w = engine.getRenderWidth(), h = engine.getRenderHeight();
      const cw = this.host.clientWidth, ch = this.host.clientHeight;
      const vp = cam.viewport.toGlobal(w, h);
      const tm = this.scene.getTransformMatrix();
      const tmp = B.TmpVectors.Vector3[3];
      const now = performance.now();
      const doOcc = now - (this._occT || 0) > 250;
      if (doOcc) this._occT = now;
      const camPos = cam.globalPosition;
      const vis = [];
      for (const it of this.items) {
        let wp = it.pos;
        if (it.node) wp = B.Vector3.TransformCoordinates(it.pos, it.node.getWorldMatrix());
        if (doOcc && this.visible) {
          const dir = wp.subtract(camPos), dist = dir.length();
          const ray = new B.Ray(camPos, dir.scaleInPlace(1 / dist), dist - 0.6);
          const hit = this.scene.pickWithRay(ray, (m) => m.isVisible && m.isEnabled() && m.isPickable && (!m.material || m.material.alpha >= 1) && !(m.metadata && m.metadata.noOcclude), true);
          it.occ = !!(hit && hit.hit);
        }
        B.Vector3.ProjectToRef(wp, B.Matrix.IdentityReadOnly, tm, vp, tmp);
        const far = it.maxDist && B.Vector3.Distance(camPos, wp) > it.maxDist;
        const ok = this.visible && tmp.z > 0 && tmp.z < 1 && !it.hidden && !it.occ && !far;
        it.el.style.display = it.line.style.display = it.dot.style.display = ok ? "" : "none";
        if (!ok) continue;
        it.ax = (tmp.x * cw) / w; it.ay = (tmp.y * ch) / h; it.depth = tmp.z;
        if (it.ax < 0 || it.ax > cw || it.ay < 0 || it.ay > ch) { it.el.style.display = it.line.style.display = it.dot.style.display = "none"; continue; }
        if (!it.w) { it.w = it.el.offsetWidth; it.h = it.el.offsetHeight; }
        vis.push(it);
      }
      // 가까운 것부터 자리를 잡고, 겹치면 위로 올린다
      vis.sort((a, b) => a.depth - b.depth);
      const placed = [];
      for (const it of vis) {
        let x = Math.min(Math.max(4, it.ax - it.w / 2), cw - it.w - 4);
        let y = it.ay - it.off - it.h;
        for (let k = 0; k < 12; k++) {
          const hit = placed.find((r) => x < r.x + r.w + 4 && x + it.w + 4 > r.x && y < r.y + r.h + 3 && y + it.h + 3 > r.y);
          if (!hit) break;
          y = hit.y - it.h - 4;
        }
        if (y < 2) { it.el.style.display = it.line.style.display = it.dot.style.display = "none"; continue; }
        placed.push({ x, y, w: it.w, h: it.h });
        it.el.style.transform = `translate(${x}px, ${y}px)`;
        const bx = x + it.w / 2, by = y + it.h;
        const dx = it.ax - bx, dy = it.ay - by, len = Math.hypot(dx, dy);
        it.line.style.width = len + "px";
        it.line.style.transform = `translate(${bx}px, ${by}px) rotate(${Math.atan2(dy, dx)}rad)`;
        it.dot.style.transform = `translate(${it.ax - 3}px, ${it.ay - 3}px)`;
      }
    }
  };

  /* 메시와 그 자식에 설명을 붙인다 (누르면 오른쪽 '부품 설명' 에 표시) */
  PP.info = function (target, title, text) {
    const list = target.getChildMeshes ? target.getChildMeshes(false) : [];
    if (target instanceof B.AbstractMesh) list.push(target);
    for (const m of list) {
      m.metadata = Object.assign({}, m.metadata, { info: { title, text } });
      m.isPickable = true;
    }
  };

  /* 둥근 점 그림(입자용) */
  PP.puffTexture = function (scene, soft = 0.5) {
    const t = new B.DynamicTexture("puff", 64, scene, false);
    const g = t.getContext();
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, "rgba(255,255,255,1)");
    grd.addColorStop(soft, "rgba(255,255,255,0.45)");
    grd.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
    t.hasAlpha = true; t.update();
    return t;
  };
  PP.particles = function (ctx, o) {
    const ps = new B.ParticleSystem(o.name || "ps", o.capacity || 600, ctx.scene);
    ps.particleTexture = o.tex || ctx.puff;
    if (o.spin) { ps.minInitialRotation = 0; ps.maxInitialRotation = Math.PI * 2; ps.minAngularSpeed = -o.spin; ps.maxAngularSpeed = o.spin; }
    ps.emitter = o.emitter;
    ps.minEmitBox = o.min || V3(-0.5, 0, -0.5);
    ps.maxEmitBox = o.max || V3(0.5, 0, 0.5);
    ps.color1 = B.Color4.FromHexString(o.c1 || "#ffffffcc");
    ps.color2 = B.Color4.FromHexString(o.c2 || "#ddeeffaa");
    ps.colorDead = B.Color4.FromHexString(o.dead || "#ffffff00");
    ps.minSize = o.minSize ?? 0.6; ps.maxSize = o.maxSize ?? 1.6;
    ps.minLifeTime = o.minLife ?? 1.5; ps.maxLifeTime = o.maxLife ?? 3;
    ps.emitRate = o.rate ?? 60;
    ps.blendMode = o.add ? B.ParticleSystem.BLENDMODE_ADD : B.ParticleSystem.BLENDMODE_STANDARD;
    ps.gravity = o.gravity || V3(0, 0, 0);
    ps.direction1 = o.d1 || V3(-0.3, 1, -0.3);
    ps.direction2 = o.d2 || V3(0.3, 1.4, 0.3);
    ps.minEmitPower = o.p0 ?? 1; ps.maxEmitPower = o.p1 ?? 2;
    ps.updateSpeed = 0.016;
    if (o.grow) ps.addSizeGradient(0, o.minSize ?? 0.6), ps.addSizeGradient(1, (o.maxSize ?? 1.6) * o.grow);
    ps.start();
    ctx.systems.push(ps);
    return ps;
  };

  /* ───────── 발전기 ─────────
   *  o: {length, radius, poles, x (중심), parent, terminal}
   *  p 극 회전자, 3p 개의 고정자 치(코일). 코일 k 의 기계각 α_k = 2πk/(3p), 전기각 = (p/2)α_k
   *  자기 선속 Φ_k ∝ cos((p/2)(θ − α_k)),  기전력 ε_k = −N dΦ_k/dt ∝ ω sin((p/2)(θ − α_k))
   */
  const PHASES = [
    { name: "A", color: "#ff5a4a" }, { name: "C'", color: "#4ad6ff" }, { name: "B", color: "#ffd23f" },
    { name: "A'", color: "#ff5a4a" }, { name: "C", color: "#4ad6ff" }, { name: "B'", color: "#ffd23f" },
  ];
  PP.PHASES = PHASES;
  PP.makeGenerator = function (ctx, o = {}) {
    const scene = ctx.scene, M = ctx.M;
    const L = o.length || 4, R = o.radius || 2, p = o.poles || 2;
    const root = new B.TransformNode("generator", scene);
    if (o.parent) root.parent = o.parent;
    if (o.position) root.position = o.position;
    const nCoil = 3 * p;
    const rGap = 0.56 * R;      // 고정자 치 끝
    const rPole = 0.52 * R;     // 회전자 극 끝
    const rYoke = 0.86 * R;     // 고정자 철심 안쪽

    // 겉 외피 (도장 철판) + 고정자 철심 (적층 강판)
    const casing = PP.makeShell(ctx, "gen-casing", {
      profile: [[-L / 2, R * 0.9], [-L / 2 + 0.05 * L, R], [L / 2 - 0.05 * L, R], [L / 2, R * 0.9]],
      thickness: 0.05 * R, gap: o.gap || PP.GAP_H, mat: o.casingMat || M.paint,
    });
    casing.node.parent = root;
    let yoke;
    if (o.detail) {
      // 얇은 강판을 겹겹이 쌓은 철심: 조각마다 사이를 띄워 줄무늬가 보이게
      const nl = 22, lamDark = M.mat("lamDark", { color: "#4c5560", metal: true, double: true });
      const lamNode = new B.TransformNode("lamStack", scene); lamNode.parent = root;
      for (let i = 0; i < nl; i++) {
        const xa = -0.42 * L + (0.84 * L * i) / nl, xb = xa + ((0.84 * L) / nl) * 0.82;
        const sl = PP.makeShell(ctx, "gen-lam", { profile: [[xa, rYoke + 0.1 * R], [xb, rYoke + 0.1 * R]], thickness: 0.11 * R, gap: o.gap || PP.GAP_H,
          mat: i % 2 ? M.lam : lamDark, cutMat: M.mat("lamCut", { color: "#8a96a3", alpha: 0.12 }), tess: 72 });
        sl.node.parent = lamNode;
      }
      yoke = { node: lamNode };
      // 끝 덮개(엔드 실드)
      for (const sg of [1, -1]) {
        const prof = [[0.5 * L, 0.93 * R], [0.5 * L + 0.14 * R, 0.84 * R], [0.5 * L + 0.28 * R, 0.55 * R], [0.5 * L + 0.34 * R, 0.16 * R]].map(([x, r]) => [sg * x, r]);
        if (sg < 0) prof.reverse();
        const eg = o.gap || PP.GAP_H;
        const es = PP.makeShell(ctx, "gen-end", { profile: prof, thickness: 0.04 * R, gap: [eg[0] - 0.5, eg[1] + 0.55], mat: o.casingMat || M.paint });
        es.node.parent = root;
        PP.info(es.node, "끝 덮개 (엔드 실드)", "발전기 양 끝을 막고 축을 받치는 베어링을 품는 덮개. 안쪽 공기가 돌며 열을 식힌다.");
      }
    } else {
      yoke = PP.makeShell(ctx, "gen-yoke", {
        profile: [[-0.42 * L, rYoke + 0.09 * R], [0.42 * L, rYoke + 0.09 * R]],
        thickness: 0.09 * R, gap: o.gap || PP.GAP_H, mat: M.lam, cutMat: M.mat("lamCut", { color: "#8a96a3", alpha: 0.12 }),
      });
      yoke.node.parent = root;
    }
    PP.info(casing.node, "발전기 외피", "고정자(바깥에 고정된 철심과 코일)를 감싸는 통. 대형 발전기는 속을 수소 기체로 채워 열을 식힌다. 잘라 낸 부분으로 안쪽 회전자가 보인다.");
    PP.info(yoke.node, "고정자 철심", "얇은 규소 강판을 겹겹이 쌓아 만든 철심. 자기장이 잘 지나가게 하는 길이며, 맴돌이 전류로 인한 손실을 줄이려고 얇게 나누어 쌓는다.");

    // 고정자 치 + 코일
    const coils = [];
    const toothLen = rYoke - rGap + 0.02 * R;
    const pitch = TAU / nCoil;
    const toothW = Math.min(0.9, 2 * Math.sin(pitch / 2) * rGap * 0.42);
    const tooth = B.MeshBuilder.CreateBox("tooth", { width: 0.84 * L, height: toothLen, depth: toothW }, scene);
    tooth.material = M.lam;
    tooth.parent = root;
    for (let k = 0; k < nCoil; k++) {
      const a = k * pitch;
      const m = B.Matrix.Translation(0, rGap + toothLen / 2, 0).multiply(B.Matrix.RotationX(a));
      tooth.thinInstanceAdd(m);
    }
    PP.info(tooth, "고정자 치", "코일을 감는 철심의 이. 회전자 극에서 나온 자기력선이 이 치를 지나 코일을 꿰뚫는다.");
    if (o.detail) {
      // 치 끝(넓어지는 머리)
      const tipW = 2 * Math.sin(pitch / 2) * rGap * 0.78;
      const tip = B.MeshBuilder.CreateBox("toothTip", { width: 0.84 * L, height: 0.05 * R, depth: tipW }, scene);
      tip.material = M.lam; tip.parent = root;
      for (let k = 0; k < nCoil; k++) tip.thinInstanceAdd(B.Matrix.Translation(0, rGap + 0.025 * R, 0).multiply(B.Matrix.RotationX(k * pitch)));
      PP.info(tip, "치 끝", "회전자와 마주 보는 치의 넓은 머리. 회전자와의 좁은 틈(공극)을 지나는 자기장이 코일 쪽으로 잘 모이게 한다.");
    }
    const turns = o.turns || 3;
    for (let k = 0; k < nCoil; k++) {
      const a = k * pitch;
      const elec = ((p / 2) * a) % TAU;
      const ph = PHASES[Math.round(elec / (Math.PI / 3)) % 6];
      // 치를 감싸는 사각 코일 (반지름 방향으로 몇 바퀴 쌓음)
      const lx = 0.42 * L + 0.05 * R, lz = toothW / 2 + 0.045 * R;
      const path = [];
      const layers = o.detail ? 2 : 1, wr = o.detail ? 0.022 * R : 0.032 * R;
      for (let ly = 0; ly < layers; ly++) {
        const lzz = lz + ly * 2.3 * wr, lxx = lx + ly * 2.3 * wr;
        for (let t0 = 0; t0 < turns; t0++) {
          const t = ly % 2 ? turns - 1 - t0 : t0;
          const r = rGap + 0.16 * toothLen + (t / Math.max(1, turns - 1)) * 0.6 * toothLen;
          const pts = [V3(-lxx, r, -lzz), V3(lxx, r, -lzz), V3(lxx, r, lzz), V3(-lxx, r, lzz), V3(-lxx, r, -lzz)];
          if (!path.length) path.push(pts[0]);
          for (let q = 1; q < pts.length; q++) path.push(pts[q]);
        }
      }
      const rp = PP.roundPath(path, 0.07 * R, 3);
      const tube = B.MeshBuilder.CreateTube("coil" + k, { path: rp, radius: wr, tessellation: 8, cap: B.Mesh.CAP_ALL }, scene);
      const cm = M.mat("coilMat" + k, { color: "#c8773a", metal: true, unique: true });
      tube.material = cm;
      tube.parent = root;
      tube.rotation.x = a;
      PP.info(tube, `고정자 코일 (상 ${ph.name})`, "구리 도선을 감은 코일. 회전자가 돌면 이 코일을 꿰뚫는 자기 선속 Φ 가 계속 바뀌고, 패러데이 법칙 ε = −N·ΔΦ/Δt 에 따라 기전력이 생긴다. 빛나는 정도가 지금 이 코일의 유도 기전력 크기이다. 같은 색은 같은 상(A·B·C), 따옴표(')는 반대 방향으로 감은 짝이다.");
      coils.push({ mesh: tube, mat: cm, a, elec, ph, color: C3(ph.color), emf: 0 });
    }

    // 회전자
    const rotor = new B.TransformNode("rotor", scene);
    rotor.parent = root;
    const shaftLen = o.shaftLen || L * 1.5;
    const shaft = B.MeshBuilder.CreateCylinder("shaft", { height: shaftLen, diameter: 0.2 * R, tessellation: 24 }, scene);
    shaft.rotation.z = Math.PI / 2;
    shaft.position.x = o.shaftShift || 0;
    shaft.material = M.steel; shaft.parent = rotor;
    const core = B.MeshBuilder.CreateCylinder("rcore", { height: 0.82 * L, diameter: 0.5 * R, tessellation: 32 }, scene);
    core.rotation.z = Math.PI / 2; core.material = M.darkSteel; core.parent = rotor;
    const pw = Math.min(0.32 * R, 2 * Math.sin(Math.PI / p) * 0.25 * R * 1.1);
    const shoeW = Math.min(2 * Math.sin(Math.PI / p) * rPole * 0.72, R);
    for (let j = 0; j < p; j++) {
      const a = (j * TAU) / p;
      const isN = j % 2 === 0;
      const body = B.MeshBuilder.CreateBox("pole", { width: 0.8 * L, height: rPole - 0.22 * R, depth: pw }, scene);
      body.position = P(0, 0.22 * R + (rPole - 0.22 * R) / 2 - 0.04 * R, a);
      body.rotation.x = a; body.material = M.darkSteel; body.parent = rotor;
      let shoe;
      if (o.detail) {
        const dA = shoeW / 2 / rPole;
        shoe = PP.arcPart("shoe", [[-0.4 * L, rPole], [0.4 * L, rPole]], 0.075 * R, a - dA, a + dA, 64, scene);
      } else {
        shoe = B.MeshBuilder.CreateBox("shoe", { width: 0.8 * L, height: 0.07 * R, depth: shoeW }, scene);
        shoe.position = P(0, rPole - 0.035 * R, a);
        shoe.rotation.x = a;
      }
      shoe.material = isN ? M.north : M.south; shoe.parent = rotor;
      // 계자 코일 (극을 감은 구리)
      const fl = 0.4 * L, fz = pw / 2 + 0.04 * R, fr = 0.3 * R;
      const fraw = [];
      const fturns = o.detail ? 4 : 1;
      for (let t = 0; t < fturns; t++) {
        const dy = o.detail ? (t - (fturns - 1) / 2) * 0.055 * R : 0;
        const pts = [V3(-fl, dy, -fz), V3(fl, dy, -fz), V3(fl, dy, fz), V3(-fl, dy, fz), V3(-fl, dy, -fz)];
        if (!fraw.length) fraw.push(pts[0]);
        for (let q = 1; q < pts.length; q++) fraw.push(pts[q]);
      }
      const fpath = PP.roundPath(fraw, 0.05 * R, 3);
      const fc = B.MeshBuilder.CreateTube("fieldcoil", { path: fpath, radius: (o.detail ? 0.028 : 0.045) * R, tessellation: 8 }, scene);
      fc.material = M.copper; fc.parent = rotor;
      fc.position = P(0, fr, a); fc.rotation.x = a;
      PP.info(shoe, isN ? "회전자 N극" : "회전자 S극", "회전자는 전자석이다. 극을 감은 계자 코일에 직류(여자 전류)를 흘려 N극·S극을 만든다. 터빈이 축을 돌리면 이 자석이 함께 돌아 고정자 코일을 지나는 자기장이 바뀐다.");
      PP.info(body, "회전자 극", "철심 위에 계자 코일을 감아 만든 전자석의 극.");
      PP.info(fc, "계자 코일", "회전자를 전자석으로 만드는 코일. 축 끝의 슬립 링과 브러시를 통해 직류 전류를 받는다.");
    }
    PP.info(shaft, "회전축", "터빈(또는 날개)과 발전기 회전자를 잇는 축. 터빈의 회전 운동 에너지가 이 축을 통해 발전기로 전해진다.");
    PP.info(core, "회전자 철심", "회전자의 몸통. 극에서 나온 자기력선이 이 철심을 통해 되돌아온다.");

    // 슬립 링
    const ringX = [];
    for (let s = 0; s < 2; s++) {
      const rx = o.ringX !== undefined ? o.ringX - s * 0.16 * R : -L / 2 - 0.12 * R - s * 0.14 * R;
      ringX.push(rx);
      const ring = B.MeshBuilder.CreateTorus("slip", { diameter: 0.34 * R, thickness: 0.07 * R, tessellation: 24 }, scene);
      ring.rotation.z = Math.PI / 2; ring.position.x = rx;
      ring.material = M.copper; ring.parent = rotor;
      PP.info(ring, "슬립 링", "회전하는 계자 코일에 직류를 넣어 주는 고리. 고정된 브러시가 링에 닿아 전류를 전한다.");
      if (o.detail) {
        const brush = B.MeshBuilder.CreateBox("brush", { width: 0.07 * R, height: 0.12 * R, depth: 0.08 * R }, scene);
        brush.position.set(rx, 0.205 * R + 0.06 * R, 0); brush.material = M.mat("carbon", { color: "#1d1f22", spec: 0.2 }); brush.parent = root;
        const holder = B.MeshBuilder.CreateBox("holder", { width: 0.1 * R, height: 0.1 * R, depth: 0.12 * R }, scene);
        holder.position.set(rx, 0.205 * R + 0.17 * R, 0); holder.material = M.mat("brass", { color: "#c9a24a", metal: true }); holder.parent = root;
        const lead = B.MeshBuilder.CreateTube("lead", { path: [V3(rx, 0.43 * R, 0), V3(rx, 0.62 * R, 0), V3(rx - 0.25 * R, 0.62 * R, 0.0)], radius: 0.012 * R }, scene);
        lead.material = s ? M.mat("leadRed", { color: "#c0392b" }) : M.mat("leadBlk", { color: "#222222" }); lead.parent = root;
        PP.info(brush, "탄소 브러시", "용수철로 슬립 링에 눌러 붙인 탄소 덩어리. 미끄러지며 닿아 있어서, 도는 링에 직류(여자 전류)를 흘려 넣을 수 있다.");
      }
    }
    if (o.detail) {
      // 축에 달린 냉각 팬
      const fan = new B.TransformNode("fan", scene); fan.parent = rotor; fan.position.x = 0.45 * L;
      const fh = B.MeshBuilder.CreateCylinder("fanHub", { height: 0.08 * R, diameter: 0.34 * R }, scene);
      fh.rotation.z = Math.PI / 2; fh.material = M.darkSteel; fh.parent = fan;
      for (let i = 0; i < 10; i++) {
        const bl = B.MeshBuilder.CreateBox("fanBlade", { width: 0.07 * R, height: 0.26 * R, depth: 0.02 * R }, scene);
        bl.bakeTransformIntoVertices(B.Matrix.RotationY(0.5).multiply(B.Matrix.Translation(0, 0.27 * R, 0)).multiply(B.Matrix.RotationX((i / 10) * TAU)));
        bl.material = M.mat("fanMat", { color: "#9aa6b2", metal: true }); bl.parent = fan;
        PP.info(bl, "냉각 팬", "회전자와 함께 돌며 발전기 안으로 공기를 불어 코일과 철심의 열을 식힌다. 전류가 흐르는 코일과 맴돌이 전류 때문에 열이 난다.");
      }
    }

    // 자기력선 (회전자와 함께 돈다): 극 j → j+1, N 에서 나와 S 로
    const lineParts = [];
    const lineMat = M.mat("fieldline", { color: "#7ef2ff", unlit: true });
    lineMat.alpha = 0.75;
    const xs = o.lineXs || [-0.25 * L, 0.08 * L];
    for (let j = 0; j < p; j++) {
      const a0 = (j * TAU) / p, a1 = ((j + 1) * TAU) / p;
      const fromN = j % 2 === 0;
      for (const x of xs)
        for (const depth of [0.55, 0.85]) {
          const pts = [];
          const n = 28;
          for (let s = 0; s <= n; s++) {
            const t = s / n;
            const f = a0 + (a1 - a0) * (0.12 + 0.76 * t);
            const r = rPole + (rYoke + 0.03 * R - rPole) * depth * Math.pow(Math.sin(Math.PI * t), 0.45);
            pts.push(P(x, r, f));
          }
          if (!fromN) pts.reverse();
          const tube = B.MeshBuilder.CreateTube("fl", { path: pts, radius: 0.011 * R, tessellation: 5 }, scene);
          lineParts.push(tube);
          // 화살표 (가운데)
          const mid = pts[Math.floor(n / 2)], nxt = pts[Math.floor(n / 2) + 1];
          const cone = B.MeshBuilder.CreateCylinder("arrow", { height: 0.09 * R, diameterTop: 0, diameterBottom: 0.07 * R, tessellation: 8 }, scene);
          const dir = nxt.subtract(mid).normalize();
          cone.position = mid;
          const axis = B.Vector3.Cross(B.Axis.Y, dir);
          const ang = Math.acos(clamp(B.Vector3.Dot(B.Axis.Y, dir), -1, 1));
          cone.rotationQuaternion = axis.length() > 1e-6 ? B.Quaternion.RotationAxis(axis.normalize(), ang) : B.Quaternion.Identity();
          lineParts.push(cone);
        }
    }
    const fieldLines = B.Mesh.MergeMeshes(lineParts, true, true);
    fieldLines.material = lineMat;
    fieldLines.parent = rotor;
    fieldLines.isPickable = false;
    fieldLines.metadata = { noShadow: true };
    ctx.fieldLines.push(fieldLines);

    const api = {
      root, rotor, coils, poles: p, L, R, ringX, theta: 0, omega: 0, drive: 0,
      /* θ: 기계 회전각(보이는 각), drive: 0..1 (코일 빛 세기 = 전류) */
      update(theta, drive, omegaSign = 1) {
        this.theta = theta; this.drive = drive;
        rotor.rotation.x = theta;
        for (const c of coils) {
          const e = Math.sin((p / 2) * (theta - c.a)) * omegaSign;
          c.emf = e;
          const g = Math.abs(e) * drive;
          c.mat.emissiveColor.copyFrom(c.color).scaleInPlace(0.95 * g);
          c.mat.diffuseColor.set(0.78 * (1 - 0.4 * g), 0.47 * (1 - 0.4 * g), 0.23 * (1 - 0.4 * g));
        }
      },
      phaseEmf(theta) {
        const e = (p / 2) * theta;
        return [Math.sin(e), Math.sin(e - (2 * Math.PI) / 3), Math.sin(e - (4 * Math.PI) / 3)];
      },
    };
    return api;
  };

  /* ───────── 증기 터빈 ─────────
   *  x0..x1 (증기가 x 증가 방향으로 흐름), 반지름 r0 → r1 로 커짐, stages 단
   */
  PP.makeSteamTurbine = function (ctx, o) {
    const scene = ctx.scene, M = ctx.M;
    const x0 = o.x0, x1 = o.x1, n = o.stages || 7;
    const rShaft = o.rShaft || 0.35;
    const root = new B.TransformNode("turbine", scene);
    if (o.parent) root.parent = o.parent;
    const rOut = (x) => lerp(o.r0, o.r1, Math.pow(clamp((x - x0) / (x1 - x0), 0, 1), 1.3));
    const prof = [];
    for (let i = 0; i <= 12; i++) {
      const x = lerp(x0 - 0.5, x1 + 0.6, i / 12);
      prof.push([x, rOut(x) + 0.35]);
    }
    const casing = PP.makeShell(ctx, "turb-casing", { profile: prof, thickness: 0.12, gap: o.gap || PP.GAP_H, mat: o.casingMat || M.casing });
    casing.node.parent = root;
    PP.info(casing.node, "터빈 외피", "고온·고압 증기가 새지 않게 터빈을 감싸는 두꺼운 강철 통. 앞쪽을 잘라 내어(또는 반투명하게 하여) 안에서 도는 날개가 보이게 했다. 증기가 지나며 압력이 낮아지고 부피가 커지므로 뒤로 갈수록 통이 굵어진다.");

    const rotor = new B.TransformNode("turbRotor", scene);
    rotor.parent = root;
    const shaft = B.MeshBuilder.CreateCylinder("tshaft", { height: x1 - x0 + 2.4 + (o.shaftExtra || 0), diameter: rShaft * 2, tessellation: 24 }, scene);
    shaft.rotation.z = Math.PI / 2;
    shaft.position.x = (x0 + x1) / 2 + (o.shaftExtra || 0) / 2;
    shaft.material = M.steel; shaft.parent = rotor;
    PP.info(shaft, "터빈 축", "모든 회전 날개 원판이 꽂힌 축. 발전기 회전자와 이어져 있어 함께 돈다.");

    const span = (x) => rOut(x) - rShaft - 0.28;
    for (let i = 0; i < n; i++) {
      const xr = lerp(x0 + 0.6, x1 - 0.2, i / Math.max(1, n - 1));
      const xs = xr - ((x1 - x0) / n) * 0.45;
      const sp = span(xr), chord = clamp(0.18 + sp * 0.08, 0.2, 0.55);
      const count = Math.round(lerp(o.bladesHP || 44, o.bladesLP || 30, i / Math.max(1, n - 1)));
      // 원판
      const disk = B.MeshBuilder.CreateCylinder("disk", { height: chord * 0.7, diameter: (rShaft + 0.2) * 2, tessellation: 32 }, scene);
      disk.rotation.z = Math.PI / 2; disk.position.x = xr; disk.material = M.darkSteel; disk.parent = rotor;
      // 회전 날개 (이 열의 모든 날개를 thin instance 로)
      const bl = B.MeshBuilder.CreateBox("blade", { width: chord, height: sp, depth: 0.035 + sp * 0.012 }, scene);
      bl.material = M.blade; bl.parent = rotor;
      const stagger = 0.75;
      for (let k = 0; k < count; k++) {
        const a = (k * TAU) / count;
        const m = B.Matrix.RotationY(stagger).multiply(B.Matrix.Translation(xr, rShaft + 0.12 + sp / 2, 0)).multiply(B.Matrix.RotationX(a));
        bl.thinInstanceAdd(m);
      }
      PP.info(bl, `회전 날개 ${i + 1}단`, "증기가 비스듬히 부딪혀 방향이 꺾일 때 날개를 미는 힘(반작용)이 생겨 축이 돈다. 증기의 열에너지·운동 에너지가 회전 운동 에너지로 바뀌는 곳이다. 뒤 단으로 갈수록 압력이 낮아져 증기 부피가 커지므로 날개가 길어진다.");
      // 고정 날개 (외피에 붙어 증기 방향을 바꿔 줌)
      const spS = span(xs);
      const st = B.MeshBuilder.CreateBox("stator", { width: chord * 0.9, height: spS, depth: 0.03 + spS * 0.01 }, scene);
      st.material = M.bladeStat; st.parent = root;
      const cs = Math.round(count * 0.9);
      for (let k = 0; k < cs; k++) {
        const a = ((k + 0.5) * TAU) / cs;
        const m = B.Matrix.RotationY(-stagger).multiply(B.Matrix.Translation(xs, rOut(xs) + 0.33 - spS / 2 - 0.02, 0)).multiply(B.Matrix.RotationX(a));
        st.thinInstanceAdd(m);
      }
      PP.info(st, `고정 날개 ${i + 1}단 (노즐)`, "외피에 고정된 날개. 좁은 틈에서 증기를 빠르게 내뿜어(노즐) 다음 회전 날개에 알맞은 방향으로 보낸다.");
    }

    // 증기 알갱이 (날개 사이 고리 모양 통로를 따라 약간 소용돌이치며)
    const steam = new Flow(ctx, {
      count: o.steamCount || 320, size: 0.15, color: o.steamColor || "#f2fbff", alpha: 0.5,
      fn: (u, s, out) => {
        const x = lerp(x0 - 0.3, x1 + 0.3, u);
        const r = rShaft + 0.2 + (rOut(x) - rShaft - 0.1) * (0.12 + 0.8 * s.a);
        const f = s.b * TAU + u * 2.2;
        out.set(x, r * Math.cos(f), r * Math.sin(f));
        return out;
      },
    });
    steam.fnLen = x1 - x0;
    steam.mesh.parent = root;
    steam.speed = 6;
    return { root, rotor, casing, steam, rOut };
  };

  /* ───────── 3상 기전력 그래프 ───────── */
  PP.drawPhases = function (g, w, h, theta, poles, amp, title) {
    g.clearRect(0, 0, w, h);
    const pad = 26, mid = h / 2 + 6, A = (h / 2 - 22) * clamp(amp, 0, 1);
    g.strokeStyle = "rgba(255,255,255,.18)"; g.lineWidth = 1;
    g.beginPath(); g.moveTo(pad, mid); g.lineTo(w - 6, mid); g.stroke();
    g.beginPath(); g.moveTo(pad, 18); g.lineTo(pad, h - 6); g.stroke();
    g.fillStyle = "rgba(230,244,255,.85)"; g.font = "12px system-ui, sans-serif";
    g.fillText(title || "코일 A · B · C 의 유도 기전력", pad + 4, 13);
    g.fillText("ε", 8, 24); g.fillText("t", w - 14, mid - 6);
    const span = 4 * Math.PI; // 전기각 2주기
    const cols = ["#ff5a4a", "#ffd23f", "#4ad6ff"];
    const e0 = (poles / 2) * theta;
    for (let ph = 0; ph < 3; ph++) {
      g.strokeStyle = cols[ph]; g.lineWidth = 2;
      g.beginPath();
      for (let i = 0; i <= 160; i++) {
        const t = i / 160;
        const e = e0 - span * (1 - t);
        const y = mid - A * Math.sin(e - (ph * 2 * Math.PI) / 3);
        const x = pad + t * (w - pad - 10);
        i ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.stroke();
      const yNow = mid - A * Math.sin(e0 - (ph * 2 * Math.PI) / 3);
      g.fillStyle = cols[ph]; g.beginPath(); g.arc(w - 10, yNow, 3.5, 0, TAU); g.fill();
    }
    g.fillStyle = "rgba(230,244,255,.7)";
    g.fillText("A", w - 60, h - 6); g.fillStyle = cols[1]; g.fillText("B", w - 44, h - 6); g.fillStyle = cols[2]; g.fillText("C", w - 28, h - 6);
    g.fillStyle = cols[0]; g.fillText("A", w - 60, h - 6);
  };

  /* 송전: 변압기 + 철탑 */
  PP.makeGrid = function (ctx, at, len = 26) {
    const scene = ctx.scene, M = ctx.M;
    const root = new B.TransformNode("grid", scene);
    root.position = at;
    const tr = B.MeshBuilder.CreateBox("trans", { width: 3.2, height: 3.4, depth: 2.6 }, scene);
    tr.position.y = 1.7; tr.material = M.mat("transMat", { color: "#6f7b5e", spec: 0.3 }); tr.parent = root;
    for (let i = 0; i < 3; i++) {
      const b = B.MeshBuilder.CreateCylinder("bush", { height: 1.4, diameterTop: 0.14, diameterBottom: 0.3, tessellation: 10 }, scene);
      b.position.set(-0.9 + i * 0.9, 4.0, 0); b.material = M.mat("porcelain", { color: "#7a4a32", spec: 0.6 }); b.parent = root;
    }
    PP.info(tr, "승압 변압기", "발전기에서 나온 전압(약 20 kV)을 345 kV·765 kV 같은 높은 전압으로 올린다. 같은 전력을 보낼 때 전압이 높으면 전류가 작아져 송전선에서 열로 잃는 전력(I²R)이 줄어든다. 변압기도 전자기 유도로 작동한다 — 1차 코일의 교류가 만드는 변하는 자기장이 2차 코일에 기전력을 유도한다.");
    const tower = new B.TransformNode("pylon", scene);
    tower.parent = root; tower.position.x = len * 0.6;
    const legs = [];
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const leg = B.MeshBuilder.CreateTube("leg", { path: [V3(sx * 1.6, 0, sz * 1.6), V3(sx * 0.35, 16, sz * 0.35)], radius: 0.09 }, scene);
      legs.push(leg);
    }
    for (const y of [4, 8, 12]) {
      const s = 1.6 - (1.25 * y) / 16;
      const ring = B.MeshBuilder.CreateTube("ring", { path: [V3(-s, y, -s), V3(s, y, -s), V3(s, y, s), V3(-s, y, s), V3(-s, y, -s)], radius: 0.06 }, scene);
      legs.push(ring);
    }
    for (const y of [11.5, 14.5]) {
      const arm = B.MeshBuilder.CreateBox("arm", { width: 0.2, height: 0.2, depth: 6 }, scene);
      arm.position.y = y; legs.push(arm);
    }
    const tw = B.Mesh.MergeMeshes(legs, true);
    tw.material = M.steel; tw.parent = tower;
    PP.info(tw, "송전탑", "높은 전압의 교류 전기를 멀리 보내는 송전선을 받친다. 우리나라 전력망의 주파수는 60 Hz — 발전기 회전자가 1초에 60번(2극 기준) 도는 것과 같다.");
    const wireMat = M.mat("hvwire", { color: "#3a3a3a", spec: 0.3 });
    const wires = [];
    for (let i = 0; i < 3; i++) {
      const z = -2.4 + i * 2.4, y = i === 1 ? 14.5 : 11.5;
      const pts = [];
      for (let s = 0; s <= 16; s++) {
        const t = s / 16;
        const x = lerp(-0.9 + i * 0.9, len * 0.6, t);
        pts.push(V3(x, lerp(4.7, y, t) - 1.6 * Math.sin(Math.PI * t), lerp(0, z, t)));
      }
      for (let s = 1; s <= 10; s++) pts.push(V3(len * 0.6 + s * 4, y - 1.8 * Math.sin((Math.PI * s) / 10), z));
      const wm = B.MeshBuilder.CreateTube("hv", { path: pts, radius: 0.05 }, scene);
      wm.material = wireMat; wm.parent = root; wires.push({ mesh: wm, path: pts });
    }
    const flows = wires.map((w, i) => {
      const f = new Flow(ctx, { path: w.path.map((p) => p.add(at)), count: 26, size: 0.22, color: PHASES[[0, 2, 4][i]].color, glow: true });
      return f;
    });
    return { root, flows };
  };

  /* 땅 */
  PP.makeGround = function (ctx, o = {}) {
    const g = B.MeshBuilder.CreateDisc("ground", { radius: o.radius || 170, tessellation: 64 }, ctx.scene);
    g.rotation.x = Math.PI / 2;
    g.position.y = o.y || 0;
    g.material = o.mat || ctx.M.ground;
    g.receiveShadows = true;
    g.isPickable = false;
    g.metadata = { noShadow: true };
    return g;
  };

  /* 쌍곡면 냉각탑 */
  PP.makeCoolingTower = function (ctx, at, o = {}) {
    const H = o.height || 26, R0 = o.r0 || 10, Rm = o.rm || 6.2, R1 = o.r1 || 7;
    const prof = [];
    for (let i = 0; i <= 20; i++) {
      const y = (H * i) / 20;
      const t = y / H;
      const throat = 0.78;
      const r = t < throat ? lerp(R0, Rm, Math.sin((t / throat) * Math.PI / 2)) : lerp(Rm, R1, (t - throat) / (1 - throat));
      prof.push([y, r]);
    }
    const s = PP.makeShell(ctx, "tower", { profile: prof, thickness: 0.35, gap: PP.GAP_V, mat: ctx.M.concrete, cutMat: ctx.M.concreteGlass });
    s.node.rotation.z = Math.PI / 2;
    s.node.position = at;
    // 안쪽 물 뿌림(충전재)
    const fill = B.MeshBuilder.CreateCylinder("fill", { height: 2.2, diameter: R0 * 1.6, tessellation: 40 }, ctx.scene);
    fill.position = at.add(V3(0, 3.5, 0));
    fill.material = ctx.M.mat("fillMat", { color: "#8aa3b3", alpha: 0.55 });
    PP.info(fill, "냉각탑 충전재", "복수기에서 데워진 냉각수를 위에서 뿌리면 얇은 막이 되어 흘러내리며 아래에서 올라오는 공기에 열을 준다. 물 일부가 증발하며 많은 열을 가져가 남은 물이 식는다.");
    PP.info(s.node, "냉각탑", "복수기에서 증기를 식히느라 데워진 냉각수를 다시 식히는 탑. 위로 나오는 흰 구름은 연기가 아니라 수증기가 식어 생긴 작은 물방울이다. 열기관은 열의 일부를 반드시 낮은 온도 쪽으로 버려야 한다(열역학 제2법칙) — 이 탑이 그 열을 버리는 곳이다.");
    if (!ctx.cloud) ctx.cloud = PP.cloudTexture(ctx.scene);
    // 수증기 기둥: 진한 아랫부분 + 바람에 밀려 퍼지는 윗부분
    const vapor = PP.particles(ctx, {
      emitter: at.add(V3(0, H - 0.5, 0)), min: V3(-R1 * 0.65, 0, -R1 * 0.65), max: V3(R1 * 0.65, 0, R1 * 0.65), tex: ctx.cloud, spin: 0.25,
      minSize: 4, maxSize: 8, grow: 2.6, minLife: 4, maxLife: 8, rate: 40, p0: 2.2, p1: 3.6, gravity: V3(0.9, 0.25, 0.1),
      c1: "#ffffffd0", c2: "#eef3f7c0", dead: "#e8eef200", d1: V3(-0.25, 1, -0.25), d2: V3(0.35, 1.3, 0.3), capacity: 900,
    });
    vapor.addColorGradient(0, B.Color4.FromHexString("#ffffffd8"));
    vapor.addColorGradient(0.5, B.Color4.FromHexString("#f1f5f8a0"));
    vapor.addColorGradient(1, B.Color4.FromHexString("#e6ecf000"));
    // 충전재 아래로 떨어지는 냉각수 (빗줄기)
    const rain = PP.particles(ctx, {
      emitter: at.add(V3(0, 2.3, 0)), min: V3(-R0 * 0.62, 0, -R0 * 0.62), max: V3(R0 * 0.62, 0, R0 * 0.62),
      minSize: 0.08, maxSize: 0.16, minLife: 0.35, maxLife: 0.5, rate: 700, p0: 0.5, p1: 1, gravity: V3(0, -14, 0),
      c1: "#cfe9ffcc", c2: "#9fd2ffaa", dead: "#9fd2ff00", d1: V3(0, -1, 0), d2: V3(0, -1, 0), capacity: 900,
    });
    rain.billboardMode = B.ParticleSystem.BILLBOARDMODE_STRETCHED;
    // 바닥 물받이
    const basin = PP.makeWater(ctx, { x0: at.x - 6.6, x1: at.x + 6.6, z0: at.z - 6.6, z1: at.z + 6.6, nx: 40, nz: 40, level: 0.55, deep: "#0c4466", shallow: "#2a8db0", alpha: 0.92, crestFoam: 0.2,
      waves: [{ dir: [1, 0.4], A: 0.04, L: 1.6, T: 0.9 }, { dir: [-0.5, 1], A: 0.03, L: 1.1, T: 0.8, phase: 2 }, { dir: [0.2, -1], A: 0.025, L: 0.8, T: 0.7, phase: 4 }] });
    basin.mesh.position.y = 0;
    PP.info(basin.mesh, "냉각탑 물받이", "충전재를 지나며 식은 냉각수가 모이는 곳. 여기서 다시 복수기로 보낸다.");
    basin.mesh.isPickable = true;
    const update = (dt, f) => {
      vapor.emitRate = 55 * f;
      rain.emitRate = 900 * f;
      basin.update(dt);
    };
    return { shell: s, vapor, rain, basin, update, top: at.add(V3(0, H, 0)), fill };
  };
})();
