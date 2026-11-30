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
  function nucleusMesh(scene, name, R, nP, nN, pCol, nCol) {
    const parts = [];
    const pts = [];
    const total = nP + nN;
    for (let i = 0; i < total; i++) {           // 피보나치 구 껍질 여러 겹으로 고르게
      const shell = i < total * 0.25 ? 0.35 : i < total * 0.6 ? 0.7 : 1.0;
      const k = i + 0.5, phi = Math.acos(1 - (2 * k) / total), th = Math.PI * (1 + Math.sqrt(5)) * k;
      pts.push(V3(Math.cos(th) * Math.sin(phi), Math.sin(th) * Math.sin(phi), Math.cos(phi)).scale(R * shell * 0.78));
    }
    pts.forEach((p, i) => {
      const s = B.MeshBuilder.CreateSphere("nuc", { diameter: R * 0.52, segments: 6 }, scene);
      s.position = p;
      const c = (i % Math.round(total / nP) === 0 ? pCol : nCol);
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
    const fireN = (p, fast = true) => {
      if (neutrons.length >= NN) return;
      neutrons.push({ p: p.clone(), v: rdir().scale(fast ? rnd(5.5, 7.5) : rnd(2.4, 3.2)), fast, age: 0 });
    };
    const fragPool = [];
    const getFrag = (type) => { const i = (type === "Ba" ? ba : kr).createInstance("frag"); i.parent = root; i.isPickable = false; return i; };

    function fission(n) {
      n.state = "split"; n.alive = false; n.inst.isVisible = false;
      stats.fissions.push(t);
      const d = rdir();
      for (const [type, sg] of [["Ba", 1], ["Kr", -1]]) {
        const inst = fragPool.find((f) => f.type === type && !f.on) || (() => { const f = { type, inst: getFrag(type), on: false }; fragPool.push(f); return f; })();
        inst.on = true; inst.p = n.p.add(d.scale(sg * 0.35)); inst.v = d.scale(sg * (type === "Ba" ? 6 : 7.5)); inst.life = 1.6; inst.inst.isVisible = true;
        frags.push(inst);
      }
      flashes.push({ p: n.p.clone(), t: 0 });
      const k = Math.random() < 0.45 ? 3 : 2;
      for (let i = 0; i < k; i++) { fireN(n.p.add(rdir().scale(0.4)), true); stats.born++; }
      setTimeout(() => { if (!disposed) respawn(n); }, 2600);
    }
    function respawn(n) {
      n.p = spawnPos(2.2); n.inst.position.copyFrom(n.p); n.alive = true; n.state = "idle"; n.appear = 0; n.inst.isVisible = true;
    }
    let disposed = false;
    scene.onDisposeObservable.addOnce(() => { disposed = true; });

    let t = 0, srcAcc = 0;
    const api = {
      root, stats,
      rate: 0, absRate: 0, nCount: 0, rodFrac: 0,
      update(dt, rodFrac, P) {
        if (dt <= 0) return;
        t += dt;
        dt = Math.min(dt, 0.05);
        this.rodFrac = rodFrac;
        // 제어봉 깊이: 위에서 아래로 (rodFrac = 1 이면 바닥까지)
        const rodBottom = HY - 2 * HY * rodFrac;
        rodMeshes.forEach((m) => { m.scaling.y = Math.max(0.001, rodFrac); m.position.y = HY - HY * rodFrac; });
        // 목표 중성자 수에 맞춰 바깥으로 새어 나가는 비율(누설)과 중성자원을 조절 — 출력 P 와 연쇄 반응의 세기를 맞춘다
        const Nt = 2 + 34 * clamp(P, 0, 1.1);
        const leak = clamp(0.25 + 0.9 * (neutrons.length - Nt) / Math.max(4, Nt), 0.05, 0.98);
        srcAcc += dt * (P > 0.03 ? 0.6 + 2.4 * P : 0) * (neutrons.length < Nt * 0.4 ? 1 : 0);
        while (srcAcc > 1) { srcAcc -= 1; fireN(V3(rnd(-HX + 1, HX - 1), rnd(-HY + 1, HY - 1), rnd(-HZ + 1, HZ - 1)), true); }
        // 중성자 움직임
        for (let i = neutrons.length - 1; i >= 0; i--) {
          const nn = neutrons[i];
          nn.age += dt;
          nn.p.addInPlace(nn.v.scale(dt));
          // 물 분자와 충돌(감속): 빠른 중성자는 부딪힐 때마다 느려지고 방향이 바뀐다
          if (Math.random() < dt * (nn.fast ? 2.6 : 0.9)) {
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
          if (!gone) for (const r of rods) {
            const dx = nn.p.x - r.x, dz = nn.p.z, rr = Math.hypot(dx, dz);
            if (nn.p.y > rodBottom && rr < 2.4 && !nn.fast) { const pull = V3(-dx, 0, -dz).normalize().scale(nn.v.length()); nn.v = B.Vector3.Lerp(nn.v, pull, Math.min(1, dt * 3)); }
            if (nn.p.y > rodBottom && rr < 0.6) { gone = true; absorbs.push({ p: nn.p.clone(), t: 0 }); stats.absorbed.push(t); break; }
          }
          // 원자핵과 만남
          if (!gone) for (const n of nuclei) {
            if (!n.alive || n.state !== "idle" || n.appear < 1) continue;
            // 느린 중성자는 U-235 에 아주 잘 흡수된다(흡수 단면적이 크다) — 가까이 오면 끌려 들어가듯 그린다
            const d2 = B.Vector3.DistanceSquared(n.p, nn.p);
            if (n.type === 235 && !nn.fast && d2 < 2.6 * 2.6) { const pull = n.p.subtract(nn.p).normalize().scale(nn.v.length()); nn.v = B.Vector3.Lerp(nn.v, pull, Math.min(1, dt * 4)); }
            if (d2 < (n.type === 235 && !nn.fast ? 0.9 : 0.75) ** 2) {
              if (n.type === 235 && !nn.fast) { n.state = "excited"; n.t = 0; gone = true; }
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
          if (n.state === "excited") {
            n.t += dt;
            const w = Math.sin(n.t * 30) * 0.18 * (1 + n.t * 3);
            n.inst.scaling.set(1 + 0.35 * n.t + w, 1 - 0.15 * n.t - w * 0.5, 1 - 0.15 * n.t - w * 0.5);
            if (n.t > 0.45) { n.inst.scaling.setAll(1); fission(n); }
          } else n.inst.scaling.setAll(n.appear);
        }
        // 파편: 날아가며 물 분자에 부딪혀 느려짐(운동 에너지 → 열)
        for (let i = frags.length - 1; i >= 0; i--) {
          const f = frags[i];
          f.life -= dt; f.p.addInPlace(f.v.scale(dt)); f.v.scaleInPlace(Math.exp(-dt * 2.6));
          f.inst.position.copyFrom(f.p); f.inst.scaling.setAll(clamp(f.life / 0.5, 0, 1));
          if (f.life <= 0 || Math.abs(f.p.x) > HX || Math.abs(f.p.y) > HY || Math.abs(f.p.z) > HZ) { f.on = false; f.inst.isVisible = false; frags.splice(i, 1); }
        }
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
    ctx.label("우라늄-238", nuclei[15].p.add(C).add(V3(0, 0.8, 0)), {});
    ctx.label("제어봉", L(rods[0].x, HY + 0.4, 0), {});
    ctx.label("물 분자 (감속재)", wm[0].p.add(C).add(V3(0, 0.5, 0)), { cls: "cool" });
    return api;
  };
})();
