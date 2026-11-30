/* 핵분열 확대 실험실 — 원자로 노심 속을 수백만 배 크게, 수십억 배 느리게 보인다
 *  우라늄-235 원자핵(양성자 빨강 · 중성자 회색), 우라늄-238, 물 분자(감속재), 제어봉(붕소)
 *  빠른 중성자(주황) → 물 분자와 부딪혀 느려짐 → 열중성자(하늘색) → U-235 에 흡수 → 원자핵이 출렁이다 둘로 쪼개짐
 *  → 파편 두 개(Ba · Kr)가 빠르게 날아가며 열을 내고, 새 빠른 중성자 2 ~ 3 개 → 연쇄 반응
 *  제어봉은 중성자를 흡수해 연쇄 반응을 줄인다. 원자로 출력(P)과 제어봉 깊이에 따라 중성자 수가 맞춰진다.
 */
"use strict";
(function () {
  const B = BABYLON, PP = window.PP, V3 = PP.V3, TAU = PP.TAU, clamp = PP.clamp, lerp = PP.lerp;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const rdir = () => { const z = rnd(-1, 1), a = rnd(0, TAU), r = Math.sqrt(1 - z * z); return V3(r * Math.cos(a), z, r * Math.sin(a)); };

  /* 핵자(양성자·중성자) 공을 뭉쳐 원자핵 메시를 만든다 — 꼭짓점 색으로 칠해 인스턴스로 복제 */
  function nucleonLayout(R, nP, nN) {
    const pts = [], total = nP + nN, step = Math.round(total / nP);
    for (let i = 0; i < total; i++) {           // 피보나치 구 껍질 여러 겹으로 고르게
      const shell = i < total * 0.25 ? 0.35 : i < total * 0.6 ? 0.7 : 1.0;
      const k = i + 0.5, phi = Math.acos(1 - (2 * k) / total), th = Math.PI * (1 + Math.sqrt(5)) * k;
      pts.push({ p: V3(Math.cos(th) * Math.sin(phi), Math.sin(th) * Math.sin(phi), Math.cos(phi)).scale(R * shell * 0.78), isP: i % step === 0 });
    }
    return pts;
  }
  PP.nucleonLayout = nucleonLayout;
  function nucleusMesh(scene, name, R, nP, nN, pCol, nCol) {
    const parts = [];
    const lay = nucleonLayout(R, nP, nN);
    lay.forEach(({ p, isP }) => {
      const s = B.MeshBuilder.CreateSphere("nuc", { diameter: R * 0.52, segments: 6 }, scene);
      s.position = p;
      const c = isP ? pCol : nCol;
      const n = s.getTotalVertices(), col = [];
      for (let k = 0; k < n; k++) col.push(c[0], c[1], c[2], 1);
      s.setVerticesData(B.VertexBuffer.ColorKind, col);
      parts.push(s);
    });
    const m = B.Mesh.MergeMeshes(parts, true, true);
    m.name = name;
    const mat = new B.StandardMaterial(name + "Mat", scene);
    mat.diffuseColor = B.Color3.White(); mat.specularColor = new B.Color3(0.5, 0.5, 0.5); mat.specularPower = 40;
    m.material = mat; m.useVertexColors = true;
    m.isPickable = false; m.metadata = { noShadow: true };
    return m;
  }

  PP.makeFissionLab = function (ctx, o) {
    const scene = ctx.scene, M = ctx.M;
    const C = o.center, HX = o.hx || 9, HY = o.hy || 5.5, HZ = o.hz || 4.5;
    const root = new B.TransformNode("fissionLab", scene); root.position = C.clone();
    const L = (x, y, z) => V3(C.x + x, C.y + y, C.z + z);

    /* 상자: 유리 + 철 틀 + 받침 */
    const glass = B.MeshBuilder.CreateBox("labGlass", { width: 2 * HX, height: 2 * HY, depth: 2 * HZ, sideOrientation: B.Mesh.DOUBLESIDE }, scene);
    glass.parent = root; glass.material = M.mat("labGlassMat", { color: "#bfe6ff", alpha: 0.07, spec: 1, power: 128 });
    glass.isPickable = false; glass.metadata = { noShadow: true, noOcclude: true };
    const water = B.MeshBuilder.CreateBox("labWater", { width: 2 * HX - 0.1, height: 2 * HY - 0.1, depth: 2 * HZ - 0.1 }, scene);
    water.parent = root; water.material = M.mat("labWaterMat", { color: "#1d5f9a", alpha: 0.1, spec: 0.3 });
    water.isPickable = false; water.metadata = { noShadow: true, noOcclude: true };
    const edges = [];
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      edges.push([V3(-HX, sy * HY, sx * HZ), V3(HX, sy * HY, sx * HZ)], [V3(sx * HX, -HY, sy * HZ), V3(sx * HX, HY, sy * HZ)], [V3(sx * HX, sy * HY, -HZ), V3(sx * HX, sy * HY, HZ)]);
    }
    const frame = B.Mesh.MergeMeshes(edges.map(([a, b]) => B.MeshBuilder.CreateTube("edge", { path: [a, b], radius: 0.09, tessellation: 8 }, scene)), true);
    frame.parent = root; frame.material = M.mat("labFrame", { color: "#c9d0d6", metal: true });
    const ped = B.MeshBuilder.CreateBox("labPedestal", { width: 2 * HX + 1, height: C.y - HY, depth: 2 * HZ + 1 }, scene);
    ped.position.set(C.x, (C.y - HY) / 2, C.z); ped.material = M.mat("labPed", { color: "#2c3a48", spec: 0.3 });
    PP.info(ped, "핵분열 확대 모형", "원자로 노심 속을 원자핵이 보일 만큼 수백만 배 크게, 수십억 배 느리게 보인 모형. 실제 노심에는 이런 원자핵이 셀 수 없이 많고, 1초에 약 10²⁰ 번의 핵분열이 일어난다.");
    PP.info(glass, "핵분열 확대 모형", "원자로 노심 속을 수백만 배 크게 보인 모형.");

    // 범례 판
    const lt = new B.DynamicTexture("labLegend", { width: 1600, height: 220 }, scene, true);
    { const g = lt.getContext(); g.fillStyle = "rgba(8,24,40,.88)"; g.fillRect(0, 0, 1600, 220);
      g.font = "bold 46px 'Malgun Gothic', sans-serif"; g.fillStyle = "#ffd23f"; g.fillText("노심 속 확대 — 핵분열 연쇄 반응", 30, 62);
      const items = [["#e74c3c", "양성자"], ["#aeb6bf", "중성자(원자핵 속)"], ["#ffae35", "빠른 중성자"], ["#58e1ff", "느린 중성자"], ["#ffffff", "물 분자 H₂O"], ["#5d6670", "제어봉(붕소)"]];
      g.font = "36px 'Malgun Gothic', sans-serif";
      items.forEach(([c, t], i) => { const x = 40 + (i % 3) * 520, y = 125 + Math.floor(i / 3) * 62; g.fillStyle = c; g.beginPath(); g.arc(x, y - 12, 15, 0, TAU); g.fill(); g.fillStyle = "#eaf5ff"; g.fillText(t, x + 30, y); });
      lt.update(); }
    const legend = B.MeshBuilder.CreatePlane("legend", { width: 2 * HX, height: (2 * HX * 220) / 1600 }, scene);
    const lm = new B.StandardMaterial("legendMat", scene); lm.emissiveTexture = lt; lm.disableLighting = true; lm.diffuseColor = B.Color3.Black(); lm.backFaceCulling = false;
    legend.material = lm; legend.position = L(0, HY + 1.6, -HZ); legend.isPickable = false; legend.metadata = { noShadow: true };
    if (ctx.glow) ctx.glow.addExcludedMesh(legend);

    /* 물 분자 (감속재) */
    const NWm = 70;
    const oMesh = B.MeshBuilder.CreateSphere("waterO", { diameter: 0.42, segments: 8 }, scene); oMesh.material = M.mat("wO", { color: "#e2564a", spec: 0.5 });
    const hMesh = B.MeshBuilder.CreateSphere("waterH", { diameter: 0.26, segments: 6 }, scene); hMesh.material = M.mat("wH", { color: "#f4f6f8", spec: 0.5 });
    for (const m of [oMesh, hMesh]) { m.parent = root; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.metadata = { noShadow: true }; }
    const wm = [];
    const oBuf = new Float32Array(16 * NWm), hBuf = new Float32Array(32 * NWm);
    for (let i = 0; i < NWm; i++) { wm.push({ p: V3(rnd(-HX + 0.5, HX - 0.5), rnd(-HY + 0.5, HY - 0.5), rnd(-HZ + 0.5, HZ - 0.5)), a: rnd(0, TAU), b: rnd(0, TAU), w: rnd(0.5, 1.5) }); oBuf[i * 16 + 15] = 1; hBuf[i * 32 + 15] = hBuf[i * 32 + 31] = 1; }
    oMesh.thinInstanceSetBuffer("matrix", oBuf, 16, false); hMesh.thinInstanceSetBuffer("matrix", hBuf, 16, false);

    /* 원자핵 */
    const u235 = nucleusMesh(scene, "U235", 0.62, 9, 13, [0.91, 0.3, 0.24], [0.68, 0.71, 0.75]);
    const u238 = nucleusMesh(scene, "U238", 0.66, 8, 14, [0.6, 0.22, 0.2], [0.42, 0.46, 0.5]);
    const ba = nucleusMesh(scene, "Ba", 0.46, 6, 8, [0.95, 0.6, 0.2], [0.72, 0.7, 0.6]);
    const kr = nucleusMesh(scene, "Kr", 0.4, 5, 7, [0.75, 0.42, 0.95], [0.62, 0.62, 0.72]);
    for (const m of [u235, u238, ba, kr]) { m.parent = root; m.position.y = -500; }
    const spawnPos = (minD) => {
      for (let t = 0; t < 60; t++) {
        const p = V3(rnd(-HX + 1, HX - 1), rnd(-HY + 1, HY - 1), rnd(-HZ + 1, HZ - 1));
        if (nuclei.every((n) => !n.alive || B.Vector3.DistanceSquared(n.p, p) > minD * minD) && rods.every((r) => Math.abs(p.x - r.x) > 1.2)) return p;
      }
      return V3(rnd(-HX + 1, HX - 1), rnd(-HY + 1, HY - 1), rnd(-HZ + 1, HZ - 1));
    };
    const rods = [-HX * 0.5, 0, HX * 0.5].map((x) => ({ x }));
    const nuclei = [];
    const addNucleus = (type) => {
      const inst = (type === 235 ? u235 : u238).createInstance("n" + type);
      inst.parent = root; inst.isPickable = true;
      const n = { type, inst, p: spawnPos(2.2), alive: true, state: "idle", t: 0, rot: rdir(), spin: rnd(0.3, 0.9), appear: 1 };
      inst.position.copyFrom(n.p);
      PP.info(inst, type === 235 ? "우라늄-235 원자핵" : "우라늄-238 원자핵", type === 235
        ? "양성자 92 개와 중성자 143 개로 된 원자핵(그림은 수를 줄였다). 느린 중성자를 흡수하면 불안정해져 출렁이다가 두 조각으로 쪼개진다(핵분열). 천연 우라늄에는 0.7 % 뿐이라 3 ~ 5 % 로 농축해 연료로 쓴다."
        : "중성자가 3 개 더 많은 우라늄. 느린 중성자로는 거의 쪼개지지 않고, 가끔 중성자를 흡수해 플루토늄-239 로 바뀐다. 연료의 대부분(95 % 이상)을 차지한다.");
      nuclei.push(n);
      return n;
    };
    for (let i = 0; i < 15; i++) addNucleus(235);
    for (let i = 0; i < 8; i++) addNucleus(238);

    /* 제어봉 */
    const rodMat = M.mat("labRod", { color: "#5d6670", metal: true });
    const rodMeshes = rods.map((r) => {
      const m = B.MeshBuilder.CreateCylinder("labRod", { height: 2 * HY, diameter: 0.7, tessellation: 20 }, scene);
      m.parent = root; m.material = rodMat; m.position.x = r.x;
      PP.info(m, "제어봉 (붕소)", "붕소-10 은 중성자를 아주 잘 흡수한다. 제어봉을 깊이 넣으면 핵분열을 일으킬 중성자가 줄어 연쇄 반응이 약해진다. 흡수할 때 보라색으로 빛난다.");
      return m;
    });

    /* 중성자 · 파편 · 섬광 */
    const pool = (name, color, n, size, glow) => {
      const m = B.MeshBuilder.CreateSphere(name, { diameter: 1, segments: 8 }, scene);
      m.material = M.mat(name + "M", { color, unlit: true }); m.parent = root;
      m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.metadata = { noShadow: true };
      if (!glow && ctx.glow) ctx.glow.addExcludedMesh(m);
      const buf = new Float32Array(16 * n); for (let i = 0; i < n; i++) buf[i * 16 + 15] = 1;
      m.thinInstanceSetBuffer("matrix", buf, 16, false);
      return { m, buf, n, size };
    };
    const NN = 140;
    const fastP = pool("nFast", "#ffae35", NN, 0.3, true), slowP = pool("nSlow", "#58e1ff", NN, 0.26, true);
    const flashP = pool("flash", "#fff0c0", 30, 1, true), absP = pool("absorb", "#c77dff", 30, 1, true);
    const neutrons = [], frags = [], flashes = [], absorbs = [];
    const stats = { fissions: [], absorbed: [], leaked: [], born: 0, tot: 0 };
    const fireN = (p, fast = true, dir = null) => {
      if (neutrons.length >= NN) return null;
      const nn = { p: p.clone(), v: (dir || rdir()).scale(fast ? rnd(5.5, 7.5) : rnd(2.4, 3.2)), fast, age: 0 };
      neutrons.push(nn); return nn;
    };
    /* ── 핵분열 과정 (핵자 단위) ─────────────────────────────────────────────
     *  ① 흡수: 느린 중성자가 U-235 에 들어가 합쳐짐 → U-236* (들뜬 복합핵)
     *  ② 진동: 들뜬 에너지(약 6.5 MeV) 때문에 원자핵 전체가 물방울처럼 출렁인다
     *  ③ 변형: 길쭉해지고 가운데가 잘록해진다(목). 전기적 반발이 표면 장력(핵력)을 이기기 시작
     *  ④ 분열: 목이 끊어져 크기가 다른 두 조각(약 141 : 92)으로 나뉜다
     *  ⑤ 가속: 두 조각이 양(+)전하끼리 밀어내는 힘으로 빠르게 멀어지며(약 170 MeV), 조각에서 즉발 중성자 2 ~ 3 개와 감마선이 나온다
     *  ⑥ 감속: 조각이 물 분자에 부딪혀 느려지며 운동 에너지가 열로 바뀐다
     */
    const U_R = 0.62, U_LAY = nucleonLayout(U_R, 9, 13);
    const NUC_D = U_R * 0.52;
    const PMAX = 900;
    const mkNucPool = (name, col, emis) => {
      const m = B.MeshBuilder.CreateSphere(name, { diameter: NUC_D, segments: 8 }, scene);
      const mt = new B.StandardMaterial(name + "Mat", scene); mt.diffuseColor = B.Color3.FromHexString(col); mt.specularColor = new B.Color3(0.5, 0.5, 0.5); mt.specularPower = 40; mt.emissiveColor = B.Color3.FromHexString(emis);
      m.material = mt; m.parent = root; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.metadata = { noShadow: true };
      const buf = new Float32Array(16 * PMAX); m.thinInstanceSetBuffer("matrix", buf, 16, false);
      if (ctx.glow) ctx.glow.addExcludedMesh(m);
      return { m, buf, n: 0 };
    };
    const protP = mkNucPool("fisP", "#e74c3c", "#3a0a06"), neutP = mkNucPool("fisN", "#aeb6bf", "#15181c");
    const hotP = mkNucPool("fisHot", "#ffb347", "#a8501a");         // 막 분열한 뜨거운 조각의 테두리 빛
    const gammaP = pool("gamma", "#fff59a", 120, 0.08, true);
    const gammas = [];
    const events = [];
    const T_ABS = 0.22, T_VIB = 0.75, T_NECK = 1.35, T_END = 3.0;
    function startFission(n, inDir, slow = 1) {
      n.state = "fissioning"; n.inst.isVisible = false;
      const R = B.Matrix.RotationYawPitchRoll(n.inst.rotation.y, n.inst.rotation.x, n.inst.rotation.z);
      const nucs = U_LAY.map((q) => ({ base: B.Vector3.TransformCoordinates(q.p, R), isP: q.isP }));
      // 들어온 중성자도 핵자가 된다
      nucs.push({ base: inDir.scale(-U_R * 0.55), isP: false, incoming: true, from: inDir.scale(-2.4) });
      // 분열 축과 두 조각 나누기 (무거운 쪽 14 : 가벼운 쪽 9 → 141 : 92 과 비슷한 비)
      const axis = rdir();
      const sorted = nucs.map((q, i) => ({ i, a: B.Vector3.Dot(q.base, axis) })).sort((x, y) => y.a - x.a);
      sorted.forEach((o, k) => { nucs[o.i].frag = k < 14 ? 0 : 1; });
      // 즉발 중성자: 각 조각의 바깥쪽 중성자 2 ~ 3 개
      const k = Math.random() < 0.45 ? 3 : 2;
      const cand = sorted.filter((o) => !nucs[o.i].isP && !nucs[o.i].incoming);
      const pick = [cand[0], cand[cand.length - 1], cand[1]].slice(0, k);
      pick.forEach((o) => { nucs[o.i].prompt = true; });
      const cen = [V3(0, 0, 0), V3(0, 0, 0)], cnt = [0, 0];
      nucs.forEach((q) => { if (!q.prompt) { cen[q.frag].addInPlace(q.base); cnt[q.frag]++; } });
      cen[0].scaleInPlace(1 / cnt[0]); cen[1].scaleInPlace(1 / cnt[1]);
      // 조각 안에서의 상대 위치(둥글게 다시 뭉친 모양)
      nucs.forEach((q) => { if (!q.prompt) { const rel = q.base.subtract(cen[q.frag]); q.rel = rel.scale(0.82); } });
      const ev = { n, t: 0, slow, axis, nucs, cen, sep: 0, vsep: 0, mass: [cnt[0], cnt[1]], emitted: false, stage: 0 };
      events.push(ev);
      return ev;
    }
    function respawnLater(n, delay) { setTimeout(() => { if (!disposed) respawn(n); }, delay); }
    function stepEvent(ev, dt) {
      ev.t += dt * ev.slow;
      const t = ev.t, P0 = ev.n.p, ax = ev.axis;
      let pos = [];
      if (t < T_ABS) {                                       // ① 흡수
        const u = t / T_ABS;
        for (const q of ev.nucs) pos.push(q.incoming ? B.Vector3.Lerp(q.from, q.base, u * u) : q.base.clone());
        ev.stage = 1;
      } else if (t < T_VIB) {                                // ② 진동 (사중극 모양 출렁임, 점점 커짐)
        const u = (t - T_ABS) / (T_VIB - T_ABS), amp = 0.1 + 0.26 * u, w = Math.sin((t - T_ABS) * 26);
        for (const q of ev.nucs) {
          const a = B.Vector3.Dot(q.base, ax), perp = q.base.subtract(ax.scale(a));
          pos.push(ax.scale(a * (1 + amp * w)).add(perp.scale(1 - 0.5 * amp * w)));
        }
        ev.stage = 2;
      } else if (t < T_NECK) {                               // ③ 길쭉해지고 목이 생김
        const u = (t - T_VIB) / (T_NECK - T_VIB), e = u * u * (3 - 2 * u), d = e * U_R * 0.95;
        for (const q of ev.nucs) {
          const sgn = q.frag === 0 ? 1 : -1, a = B.Vector3.Dot(q.base, ax), perp = q.base.subtract(ax.scale(a));
          const target = ev.cen[q.frag].add(ax.scale(sgn * d)).add(q.rel || V3(0, 0, 0));
          const stretched = ax.scale(a * (1 + 1.5 * e)).add(perp.scale(1 - 0.75 * e * Math.exp(-((a / (U_R * 0.5)) ** 2))));
          pos.push(B.Vector3.Lerp(stretched, q.prompt ? stretched : target, e * 0.85));
        }
        ev.stage = 3;
      } else {                                               // ④ 분열 → ⑤ 쿨롱 가속 → ⑥ 물속에서 감속
        const tau = t - T_NECK;
        if (!ev.emitted) {
          ev.emitted = true; stats.fissions.push(tNow);
          flashes.push({ p: P0.clone(), t: 0 });
          for (let g = 0; g < 10; g++) gammas.push({ p: P0.clone(), v: rdir().scale(rnd(14, 18)), t: 0 });
        }
        const coul = 9 / Math.max(0.25, ev.sep) ** 2, drag = tau > 0.35 ? 2.2 : 0.2;
        ev.vsep += (coul - drag * ev.vsep) * dt * ev.slow; ev.sep += ev.vsep * dt * ev.slow;
        const dA = ev.sep * (ev.mass[1] / (ev.mass[0] + ev.mass[1])), dB = ev.sep * (ev.mass[0] / (ev.mass[0] + ev.mass[1]));   // 운동량 보존: 가벼운 조각이 더 멀리
        const rot = tau * 3;
        for (const q of ev.nucs) {
          if (q.prompt) {
            if (!q.freed && tau > 0.04) { q.freed = true; const dirN = q.base.normalize().add(rdir().scale(0.6)).normalize(); const nn = fireN(P0.add(dirN.scale(0.8)), true, dirN); if (nn && ev.slow < 1) { nn.child = true; nn.v.scaleInPlace(0.35); } stats.born++; }
            pos.push(q.freed ? null : q.base.scale(1 + tau * 6));
            continue;
          }
          const sgn = q.frag === 0 ? 1 : -1, c = ev.cen[q.frag].add(ax.scale(sgn * (U_R * 0.95 + (q.frag === 0 ? dA : dB))));
          const r = q.rel, cr = Math.cos(rot * sgn), sr = Math.sin(rot * sgn);
          pos.push(c.add(V3(r.x * cr - r.z * sr, r.y, r.x * sr + r.z * cr)));
        }
        ev.stage = tau < 0.12 ? 4 : tau < 0.7 ? 5 : 6;
        ev.fragPos = [ev.cen[0].add(ax.scale(U_R * 0.95 + dA)).add(P0), ev.cen[1].add(ax.scale(-(U_R * 0.95 + dB))).add(P0)];
        ev.hot = Math.max(0, 1 - tau / 1.4);
        if (t > T_END || ev.fragPos.some((fp) => Math.abs(fp.x) > HX || Math.abs(fp.y) > HY || Math.abs(fp.z) > HZ)) ev.fade = (ev.fade || 0) + dt * 2.5;
      }
      ev.pos = pos;
      ev.scale = ev.fade ? Math.max(0, 1 - ev.fade) : 1;
      if (ev.scale <= 0) { ev.done = true; respawnLater(ev.n, 900); }
    }
    function drawEvents() {
      protP.n = neutP.n = hotP.n = 0;
      const put = (P, x, y, z, sc) => { if (P.n >= PMAX) return; const o = P.n++ * 16; P.buf[o] = P.buf[o + 5] = P.buf[o + 10] = sc; P.buf[o + 15] = 1; P.buf[o + 12] = x; P.buf[o + 13] = y; P.buf[o + 14] = z; };
      for (const ev of events) {
        if (!ev.pos) continue;
        const P0 = ev.n.p, glow = ev.stage >= 2 && ev.stage <= 3 ? 0.5 + 0.5 * Math.sin(ev.t * 40) : 0;
        ev.nucs.forEach((q, i) => {
          const p = ev.pos[i]; if (!p) return;
          const x = P0.x + p.x, y = P0.y + p.y, z = P0.z + p.z;
          put(q.isP ? protP : neutP, x, y, z, ev.scale);
          if ((ev.hot > 0 && !q.prompt) || glow > 0) put(hotP, x, y, z, ev.scale * (1.18 + 0.12 * Math.max(glow, ev.hot || 0)) * (ev.hot > 0 ? 1 : glow * 0.9));
        });
      }
      for (const P of [protP, neutP, hotP]) { for (let j = P.n; j < PMAX; j++) { const o = j * 16; if (!P.buf[o] && !P.buf[o + 5]) break; P.buf[o] = P.buf[o + 5] = P.buf[o + 10] = 0; } P.m.thinInstanceBufferUpdated("matrix"); }
      hotP.m.material.alpha = 0.35;
    }
    function respawn(n) {
      n.p = n.fixed ? n.fixed.clone() : spawnPos(2.2); n.inst.position.copyFrom(n.p); n.alive = true; n.state = "idle"; n.appear = 0; n.inst.isVisible = true;
    }
    let disposed = false;
    scene.onDisposeObservable.addOnce(() => { disposed = true; });

    let t = 0, srcAcc = 0, tNow = 0;
    // 천천히 보기: 가운데에 고정한 U-235 하나에 느린 중성자 하나를 쏜다
    const demo = { on: false, ev: null, nn: null, t: 0 };
    const demoNuc = addNucleus(235);
    { const old = demoNuc.inst; demoNuc.inst = u235.clone("demoU235"); demoNuc.inst.parent = root; demoNuc.inst.isVisible = true; demoNuc.inst.metadata = old.metadata; demoNuc.inst.isPickable = true; old.dispose(); }
    demoNuc.fixed = V3(0.8, 0.3, -0.6); demoNuc.reserved = true; demoNuc.p = demoNuc.fixed.clone(); demoNuc.inst.position.copyFrom(demoNuc.p);
    const stageTag = ctx.label("", L(0.8, 2.4, -0.6), { cls: "big" }); stageTag.hidden = true;
    const fragTags = [ctx.label("바륨-141 (조각)", L(0, 0, 0), { cls: "hot" }), ctx.label("크립톤-92 (조각)", L(0, 0, 0), { cls: "hot" })]; fragTags.forEach((f) => (f.hidden = true));
    const STAGES = ["", "① 흡수: ²³⁵U + n → ²³⁶U* (들뜬 상태)", "② 들뜬 원자핵이 물방울처럼 출렁인다", "③ 길쭉해지고 가운데가 잘록해진다", "④ 분열! 두 조각 + 즉발 중성자 + γ선", "⑤ 양(+)전하끼리 밀어내 빠르게 멀어진다 (약 170 MeV)", "⑥ 물 분자에 부딪혀 느려지며 열이 된다"];
    const api = {
      root, stats,
      demo() {
        if (demo.on) return;
        demoNuc.reserved = true;
        if (demoNuc.state !== "idle" || !demoNuc.alive) return;
        const from = demoNuc.p.add(V3(-3.4, 0.6, -1.2)), dir = demoNuc.p.subtract(from).normalize();
        const nn = { p: from, v: dir.scale(1.2), fast: false, age: 0, demo: true };
        neutrons.push(nn); demo.nn = nn; demo.on = true;
      },
      rate: 0, absRate: 0, nCount: 0, rodFrac: 0,
      update(dt, rodFrac, P) {
        if (dt <= 0) return;
        t += dt; tNow = t;
        dt = Math.min(dt, 0.05);
        this.rodFrac = rodFrac;
        // 제어봉 깊이: 위에서 아래로 (rodFrac = 1 이면 바닥까지)
        const rodBottom = HY - 2 * HY * rodFrac;
        rodMeshes.forEach((m) => { m.scaling.y = Math.max(0.001, rodFrac); m.position.y = HY - HY * rodFrac; });
        // 목표 중성자 수에 맞춰 바깥으로 새어 나가는 비율(누설)과 중성자원을 조절 — 출력 P 와 연쇄 반응의 세기를 맞춘다
        const Nt = 2 + 34 * clamp(P, 0, 1.1);
        const leak = clamp(0.25 + 0.9 * (neutrons.length - Nt) / Math.max(4, Nt), 0.05, 0.98);
        srcAcc += dt * (P > 0.03 ? 0.6 + 2.4 * P : 0) * (neutrons.length < Nt * 0.4 ? 1 : 0);
        if (demo.on) srcAcc = 0;
        while (srcAcc > 1) { srcAcc -= 1; fireN(V3(rnd(-HX + 1, HX - 1), rnd(-HY + 1, HY - 1), rnd(-HZ + 1, HZ - 1)), true); }
        // 중성자 움직임
        for (let i = neutrons.length - 1; i >= 0; i--) {
          const nn = neutrons[i];
          if (demo.on && !nn.demo && !nn.child) continue;     // 천천히 보기 동안 나머지는 멈춤
          nn.age += dt;
          nn.p.addInPlace(nn.v.scale(dt));
          // 물 분자와 충돌(감속): 빠른 중성자는 부딪힐 때마다 느려지고 방향이 바뀐다
          if (!nn.demo && Math.random() < dt * (nn.fast ? 2.6 : 0.9)) {
            const sp = nn.v.length() * (nn.fast ? 0.55 : 1);
            nn.v = rdir().scale(nn.fast && sp < 3.4 ? rnd(2.4, 3.2) : sp);
            if (nn.fast && sp < 3.4) nn.fast = false;
          }
          let gone = false;
          // 물·구조물에 흡수되거나 노심 밖으로 빠져나감 (중성자가 목표보다 많을수록 잦다)
          if (Math.random() < dt * clamp(0.04 + 1.6 * (neutrons.length - Nt) / Math.max(3, Nt), 0, 4)) { gone = true; stats.leaked.push(t); }
          // 벽: 반사 또는 누설
          for (const [ax, h] of [["x", HX], ["y", HY], ["z", HZ]]) {
            if (Math.abs(nn.p[ax]) > h - 0.15) {
              if (Math.random() < leak) { gone = true; stats.leaked.push(t); break; }
              nn.p[ax] = Math.sign(nn.p[ax]) * (h - 0.16); nn.v[ax] *= -1;
            }
          }
          // 제어봉 흡수
          if (!gone && !nn.demo) for (const r of rods) {
            const dx = nn.p.x - r.x, dz = nn.p.z, rr = Math.hypot(dx, dz);
            if (nn.p.y > rodBottom && rr < 2.4 && !nn.fast) { const pull = V3(-dx, 0, -dz).normalize().scale(nn.v.length()); nn.v = B.Vector3.Lerp(nn.v, pull, Math.min(1, dt * 3)); }
            if (nn.p.y > rodBottom && rr < 0.6) { gone = true; absorbs.push({ p: nn.p.clone(), t: 0 }); stats.absorbed.push(t); break; }
          }
          // 원자핵과 만남
          if (!gone && !(demo.on && nn.child)) for (const n of nuclei) {
            if (!n.alive || n.state !== "idle" || n.appear < 1) continue;
            if (n.reserved && !nn.demo) continue;
            if (nn.demo && !n.reserved) continue;
            // 느린 중성자는 U-235 에 아주 잘 흡수된다(흡수 단면적이 크다) — 가까이 오면 끌려 들어가듯 그린다
            const d2 = B.Vector3.DistanceSquared(n.p, nn.p);
            if (n.type === 235 && !nn.fast && d2 < 2.6 * 2.6 && !nn.demo) { const pull = n.p.subtract(nn.p).normalize().scale(nn.v.length()); nn.v = B.Vector3.Lerp(nn.v, pull, Math.min(1, dt * 4)); }
            if (d2 < (n.type === 235 && !nn.fast ? 0.9 : 0.75) ** 2) {
              if (n.type === 235 && !nn.fast && !n.reserved) { startFission(n, nn.v.clone().normalize(), n.demoSlow || 1); n.demoSlow = 0; gone = true; }
              else if (n.reserved && nn.demo) { startFission(n, nn.v.clone().normalize(), 0.28); gone = true; demo.ev = events[events.length - 1]; }
              else if (n.type === 238 && Math.random() < 0.25) { gone = true; absorbs.push({ p: nn.p.clone(), t: 0 }); }
              else { const d = nn.p.subtract(n.p).normalize(); nn.v = d.scale(nn.v.length()); }
              break;
            }
          }
          if (gone) neutrons.splice(i, 1);
        }
        // 원자핵: 회전 · 들뜸(출렁임) · 분열
        for (const n of nuclei) {
          if (!n.alive) continue;
          n.appear = Math.min(1, n.appear + dt * 1.5);
          n.inst.rotation.addInPlace(n.rot.scale(n.spin * dt));
          n.inst.scaling.setAll(n.appear);
        }
        // 분열 장면 · 감마선
        for (let i = events.length - 1; i >= 0; i--) { if (!demo.on || events[i] === demo.ev) stepEvent(events[i], dt); if (events[i].done) { if (demo.ev === events[i]) demo.ev = null; events.splice(i, 1); } }
        drawEvents();
        for (let i = gammas.length - 1; i >= 0; i--) { const g = gammas[i]; g.t += dt; g.p.addInPlace(g.v.scale(dt)); if (g.t > 0.5) gammas.splice(i, 1); }
        for (let j = 0; j < gammaP.n; j++) {
          const o = j * 16, g = gammas[j];
          if (!g) { for (const k of [0, 1, 2, 4, 5, 6, 8, 9, 10]) gammaP.buf[o + k] = 0; continue; }
          const d = g.v.clone().normalize(), up = Math.abs(d.y) > 0.95 ? V3(1, 0, 0) : V3(0, 1, 0), s1 = B.Vector3.Cross(d, up).normalize(), s2 = B.Vector3.Cross(s1, d), L2 = 1.4, th = 0.06;
          gammaP.buf[o] = d.x * L2; gammaP.buf[o + 1] = d.y * L2; gammaP.buf[o + 2] = d.z * L2;
          gammaP.buf[o + 4] = s2.x * th; gammaP.buf[o + 5] = s2.y * th; gammaP.buf[o + 6] = s2.z * th;
          gammaP.buf[o + 8] = s1.x * th; gammaP.buf[o + 9] = s1.y * th; gammaP.buf[o + 10] = s1.z * th;
          gammaP.buf[o + 12] = g.p.x; gammaP.buf[o + 13] = g.p.y; gammaP.buf[o + 14] = g.p.z;
        }
        gammaP.m.thinInstanceBufferUpdated("matrix");
        // 천천히 보기: 나머지를 흐리게, 다른 이름표 숨김
        if (this.otherTags) this.otherTags.forEach((tg) => (tg.hidden = demo.on));
        demo.fade = (demo.fade ?? 1) + ((demo.on ? 0.1 : 1) - (demo.fade ?? 1)) * Math.min(1, dt * 4);
        for (const m of [oMesh, hMesh, u235, u238, ba, kr]) m.visibility = demo.fade;
        rodMeshes.forEach((m) => (m.visibility = demo.fade));
        fastP.m.visibility = slowP.m.visibility = demo.on ? 0.35 : 1;
        const dev = demo.ev;
        if (demo.on && (dev || demo.nn)) {
          stageTag.hidden = false;
          stageTag.set(dev ? STAGES[dev.stage] : "느린 중성자가 우라늄-235 로 다가간다");
          if (dev && dev.fragPos && dev.stage >= 5) dev.fragPos.forEach((fp, i) => { fragTags[i].hidden = false; fragTags[i].pos.set(C.x + fp.x, C.y + fp.y + 0.6, C.z + fp.z); });
          if (dev && dev.done) demo.on = false;
        } else if (demo.on && !dev && !demo.nn) { demo.on = false; }
        if (!demo.on) { stageTag.hidden = true; fragTags.forEach((f) => (f.hidden = true)); for (const nn of neutrons) if (nn.child) { nn.child = false; nn.v.scaleInPlace(1 / 0.35); } }
        if (demo.nn && !neutrons.includes(demo.nn)) demo.nn = null;
        // 물 분자: 핵분열 열로 더 세게 떨림
        const heat = 0.04 + 0.12 * clamp(this.rate / 6, 0, 1);
        for (let i = 0; i < NWm; i++) {
          const w = wm[i], o = i * 16, h = i * 32;
          w.a += dt * w.w * (1 + 4 * heat); w.b += dt * w.w * 0.7;
          const jx = Math.sin(w.a) * heat, jy = Math.cos(w.a * 1.3) * heat, jz = Math.sin(w.b) * heat;
          const px = w.p.x + jx, py = w.p.y + jy, pz = w.p.z + jz;
          oBuf[o] = oBuf[o + 5] = oBuf[o + 10] = 1; oBuf[o + 12] = px; oBuf[o + 13] = py; oBuf[o + 14] = pz;
          const ca = Math.cos(w.b), sa = Math.sin(w.b);
          for (const [k, sg] of [[0, 1], [16, -1]]) {
            const q = h + k; hBuf[q] = hBuf[q + 5] = hBuf[q + 10] = 1;
            hBuf[q + 12] = px + 0.3 * ca * sg; hBuf[q + 13] = py + 0.22; hBuf[q + 14] = pz + 0.3 * sa * sg;
          }
        }
        oMesh.thinInstanceBufferUpdated("matrix"); hMesh.thinInstanceBufferUpdated("matrix");
        // 그리기
        let nf = 0, ns = 0;
        for (const nn of neutrons) {
          const P2 = nn.fast ? fastP : slowP, j = nn.fast ? nf++ : ns++, o = j * 16;
          const dir = nn.v.clone().normalize(), len = nn.fast ? 0.9 : 0.3, th = P2.size;
          // 진행 방향으로 늘린 알갱이
          const up = Math.abs(dir.y) > 0.95 ? V3(1, 0, 0) : V3(0, 1, 0), s1 = B.Vector3.Cross(dir, up).normalize(), s2 = B.Vector3.Cross(s1, dir);
          P2.buf[o] = dir.x * Math.max(th, len); P2.buf[o + 1] = dir.y * Math.max(th, len); P2.buf[o + 2] = dir.z * Math.max(th, len);
          P2.buf[o + 4] = s2.x * th; P2.buf[o + 5] = s2.y * th; P2.buf[o + 6] = s2.z * th;
          P2.buf[o + 8] = s1.x * th; P2.buf[o + 9] = s1.y * th; P2.buf[o + 10] = s1.z * th;
          P2.buf[o + 12] = nn.p.x; P2.buf[o + 13] = nn.p.y; P2.buf[o + 14] = nn.p.z;
        }
        const clear = (P2, from) => { for (let j = from; j < P2.n; j++) { const o = j * 16; for (const k of [0, 1, 2, 4, 5, 6, 8, 9, 10]) P2.buf[o + k] = 0; } P2.m.thinInstanceBufferUpdated("matrix"); };
        clear(fastP, nf); clear(slowP, ns);
        const drawFx = (list, P2, dur, maxS) => {
          for (let i = list.length - 1; i >= 0; i--) { list[i].t += dt; if (list[i].t > dur) list.splice(i, 1); }
          for (let j = 0; j < P2.n; j++) {
            const o = j * 16, f = list[j];
            if (!f) { P2.buf[o] = P2.buf[o + 5] = P2.buf[o + 10] = 0; continue; }
            const s = maxS * Math.sin(Math.PI * Math.min(1, f.t / dur)) * (0.4 + f.t / dur);
            P2.buf[o] = P2.buf[o + 5] = P2.buf[o + 10] = s; P2.buf[o + 12] = f.p.x; P2.buf[o + 13] = f.p.y; P2.buf[o + 14] = f.p.z;
          }
          P2.m.thinInstanceBufferUpdated("matrix");
        };
        drawFx(flashes, flashP, 0.4, 2.4);
        drawFx(absorbs, absP, 0.35, 0.9);
        rodMat.emissiveColor.set(0.35 * Math.min(1, absorbs.length / 3), 0.15 * Math.min(1, absorbs.length / 3), 0.5 * Math.min(1, absorbs.length / 3));
        // 통계 (최근 3초)
        const win = 3;
        for (const k of ["fissions", "absorbed", "leaked"]) while (stats[k].length && stats[k][0] < t - win) stats[k].shift();
        this.rate = stats.fissions.length / win; this.absRate = stats.absorbed.length / win; this.leakRate = stats.leaked.length / win;
        this.nCount = neutrons.length; this.nFast = nf; this.nSlow = ns;
        const nu = nuclei.find((n) => n.type === 235 && n.alive && n.state === "idle");
        if (nu && this.tagU) this.tagU.pos.set(C.x + nu.p.x, C.y + nu.p.y + 0.8, C.z + nu.p.z);
        this.hist = this.hist || []; this.hist.push([t, this.rate, neutrons.length]);
        while (this.hist.length && this.hist[0][0] < t - 20) this.hist.shift();
      },
    };
    // 이름표
    ctx.label("핵분열 확대 (노심 속)", L(0, HY + 3.2, -HZ), { cls: "big" });
    const tagU = ctx.label("우라늄-235", nuclei[0].p.add(C).add(V3(0, 0.8, 0)), {});
    api.tagU = tagU;
    const tag238 = ctx.label("우라늄-238", nuclei[15].p.add(C).add(V3(0, 0.8, 0)), {});
    const tagW = null;
    api.otherTags = [tagU, tag238];
    ctx.label("제어봉", L(rods[0].x, HY + 0.4, 0), {});
    api.otherTags.push(ctx.label("물 분자 (감속재)", wm[0].p.add(C).add(V3(0, 0.5, 0)), { cls: "cool" }));
    return api;
  };
})();
