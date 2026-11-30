/* 파력 발전 (진동 수주형, OWC) — 파도가 공기실의 물기둥을 오르내리게 하고, 밀려 나가고 빨려 드는 공기가 웰스 터빈을 돌린다 */
"use strict";
(function () {
  const B = BABYLON, PP = window.PP, V3 = PP.V3, TAU = PP.TAU, clamp = PP.clamp;
  PP.plants = PP.plants || [];

  PP.plants.push({
    id: "wave", name: "파력 발전소 (진동 수주형)", short: "파력", icon: "🌊",
    sub: "파도가 공기실 안의 물기둥을 오르내리게 하면, 공기가 덕트로 밀려 나갔다 빨려 들며 터빈을 돌린다",
    chain: ["파도의 에너지", "물기둥의 오르내림", "공기의 흐름 (웰스 터빈)", "전기 에너지"],
    controls: [
      { id: "H", label: "파고 (파도의 높이)", min: 0.5, max: 4, step: 0.1, value: 2, fmt: (v) => v.toFixed(1) + " m" },
      { id: "T", label: "파도의 주기", min: 5, max: 12, step: 0.5, value: 8, fmt: (v) => v.toFixed(1) + " s", hint: "주기가 길수록 파장이 길고 에너지가 많다" },
    ],
    explain: `
    <h3>진동 수주형(OWC) 파력 발전</h3>
    <ol>
      <li>바다 쪽 아래가 뚫린 <b>공기실</b>(챔버)에 파도가 들어오면 안쪽 물기둥이 오르내린다.</li>
      <li>물기둥이 올라가면 위쪽 공기가 압축되어 <b>덕트로 밀려 나가고</b>, 내려가면 바깥 공기가 <b>빨려 들어온다</b>. 공기가 피스톤 역할을 하는 물에 밀려 왕복한다.</li>
      <li>덕트 속의 <b>웰스 터빈</b>은 날개가 좌우 대칭인 날개꼴이고 회전면과 나란히 붙어 있다. 그래서 공기가 위로 흐르든 아래로 흐르든 날개에 생기는 양력의 회전 방향 성분이 같아 <span class="key">늘 같은 방향으로 돈다</span>. 그래프에서 공기의 방향은 바뀌어도 회전수는 0 아래로 내려가지 않는 것을 확인하자.</li>
      <li>터빈 축에 이어진 <b>발전기</b>가 <span class="key">전자기 유도</span>로 전기를 만든다. 회전자의 관성(무거운 회전체)이 공기 흐름이 멈추는 순간에도 회전을 이어 준다.</li>
    </ol>
    <h3>파도가 가진 에너지</h3>
    <span class="eq">P ≈ ρg²H²T / (64π) ≈ 0.49 H² T  (kW / m)<small>파도 마루 1 m 당 일률. 파고가 2배면 4배, 주기가 길수록 크다</small></span>
    <p>물기둥은 바닷물이 공기를 직접 밀기 때문에 움직이는 부품이 물에 닿지 않는다 — 고장이 적고 바닷물에 덜 상한다. 우리나라 제주 용수리 앞바다의 시험 파력 발전소(500 kW)도 이 방식이다.</p>
    <p class="note">파력은 날씨에 따라 들쭉날쭉하고, 태풍처럼 센 파도에 견딜 튼튼한 구조가 필요하다. 다른 방식으로 파도에 뜬 물체의 움직임을 이용하는 '가동 물체형', 파도가 넘친 물의 낙차를 이용하는 '월파형'이 있다.</p>`,
    build(ctx) {
      const { scene, M } = ctx;
      ctx.hemi.intensity = 0.8;
      /* 바다 — 게르스트너 파 셰이더, 앞면은 잘라 낸 단면으로 */
      const Z0 = -16, Z1 = 36, BOT = -9;
      const sea = PP.makeWater(ctx, { x0: -110, x1: 10, z0: Z0, z1: Z1, nx: 260, nz: 110, deep: "#08385c", shallow: "#1b8aa8", alpha: 0.93, hole: [0, 10, -6.0, 6.0], shore: [10, 3.4, 0, 6.0] });
      PP.makeWaterSkirt(ctx, sea, { p0: [-110, Z0], p1: [10, Z0], bottom: BOT, n: 520 });
      PP.makeWaterSkirt(ctx, sea, { p0: [-110, Z1], p1: [-110, Z0], bottom: BOT, n: 80 });
      PP.info(sea.mesh, "파도", "바람이 바다 위를 불며 물에 넘겨 준 에너지가 파도로 멀리 전해진다. 물 알갱이는 제자리에서 원을 그리며 오르내리고, 에너지만 앞으로 나아간다. 그래서 파도는 마루가 뾰족하고 골이 넓고 둥글다. 앞면은 바다를 잘라 낸 단면이다.");
      sea.mesh.isPickable = true;
      const bed = B.MeshBuilder.CreateBox("bed", { width: 170, height: 1, depth: Z1 - Z0 }, scene);
      bed.position.set(-25, BOT - 0.5, (Z0 + Z1) / 2); bed.material = M.sand; bed.isPickable = false;
      const sandTex = new B.DynamicTexture("sandTex", 256, scene, true);
      { const g = sandTex.getContext(); g.fillStyle = "#cdb98a"; g.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 2600; i++) { const v = 150 + Math.random() * 80; g.fillStyle = `rgba(${v},${v * 0.9},${v * 0.65},.5)`; g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); } sandTex.update(); }
      sandTex.uScale = 20; sandTex.vScale = 6;
      const sandMat = M.mat("sandRipple", { color: "#ffffff", spec: 0.02 }); sandMat.diffuseTexture = sandTex; bed.material = sandMat;

      /* 해안 절벽 */
      const rock = M.mat("rock", { color: "#7d7466", spec: 0.05 });
      const land = B.MeshBuilder.CreateBox("land", { width: 50, height: 13, depth: Z1 - Z0 }, scene);
      land.position.set(10 + 25, -3.5, (Z0 + Z1) / 2); land.material = rock;
      const top = B.MeshBuilder.CreateBox("landTop", { width: 50, height: 0.4, depth: Z1 - Z0 }, scene);
      top.position.set(35, 3.2, (Z0 + Z1) / 2); top.material = M.ground; top.isPickable = false;

      /* 물보라 (절벽·공기실 앞벽에 부딪힐 때) */
      const sprayOpt = (emitter, min, max) => ({ emitter, min, max, capacity: 700, rate: 0, minSize: 0.45, maxSize: 1.3, minLife: 0.5, maxLife: 1.1,
        c1: "#ffffffaa", c2: "#e4f6ff88", dead: "#ffffff00", gravity: V3(0, -9.8, 0), d1: V3(-2.2, 4, -0.8), d2: V3(-0.4, 7, 0.8), p0: 0.8, p1: 1.6 });
      const sprayC = PP.particles(ctx, sprayOpt(V3(-0.1, 0, 0), V3(0, 0, -5.8), V3(0, 0.2, 5.8)));
      const sprayL = PP.particles(ctx, sprayOpt(V3(9.8, 0, 0), V3(0, 0, Z0 + 0.5), V3(0, 0.2, -6.3)));
      const sprayR = PP.particles(ctx, sprayOpt(V3(9.8, 0, 0), V3(0, 0, 6.3), V3(0, 0.2, Z1 - 0.5)));

      /* 공기실 (챔버) */
      const cw = M.mat("chamberMat", { color: "#c9c5bb", double: true });
      const parts = [];
      const add = (w, h, d, x, y, z) => { const b = B.MeshBuilder.CreateBox("cb", { width: w, height: h, depth: d }, scene); b.position.set(x, y, z); parts.push(b); return b; };
      add(0.6, 14, 12, 9.7, -2, 0);                 // 뒤 벽
      add(10, 14, 0.6, 5, -2, 5.7);                 // 먼 옆 벽
      add(0.6, 7.2, 12, 0.3, 1.6, 0);               // 앞 벽 (아래가 뚫림)
      add(10.6, 0.6, 3.9, 5, 5.3, -4.05); add(10.6, 0.6, 3.9, 5, 5.3, 4.05);   // 지붕 (가운데 구멍)
      add(3.5, 0.6, 4.2, 1.75, 5.3, 0); add(3.5, 0.6, 4.2, 8.25, 5.3, 0);
      const walls = B.Mesh.MergeMeshes(parts, true);
      walls.material = cw;
      const near = B.MeshBuilder.CreateBox("nearWall", { width: 10, height: 14, depth: 0.6 }, scene);
      near.position.set(5, -2, -5.7); near.material = cw; near.isVisible = false;
      ctx.shells.push({ shell: walls, cut: near, fullMat: cw });
      PP.info(walls, "공기실 (챔버)", "바다 쪽 아래가 뚫린 콘크리트 방. 파도가 밀려오면 안쪽 수면이 올라가 공기를 덕트로 밀어내고, 파도가 빠지면 수면이 내려가 공기를 빨아들인다. 가까운 옆벽을 잘라 내어 안을 보이게 했다.");
      const inner = PP.makeWater(ctx, { x0: 0.6, x1: 9.4, z0: -5.4, z1: 5.4, nx: 50, nz: 60, deep: "#0a3d5f", shallow: "#1f8fae", alpha: 0.92, crestFoam: 0.35 });
      PP.makeWaterSkirt(ctx, inner, { p0: [0.6, -5.4], p1: [9.4, -5.4], bottom: BOT, n: 70 });
      PP.info(inner.mesh, "물기둥 (내부 수면)", "파도를 따라 오르내리는 공기실 안의 물. 피스톤처럼 위쪽 공기를 밀었다 당겼다 한다.");
      inner.mesh.isPickable = true;

      /* 덕트, 웰스 터빈, 발전기 */
      const DX = 5;
      const duct = PP.makeShell(ctx, "duct", { profile: [[5.6, 1.7], [12.6, 1.7]], thickness: 0.1, gap: PP.GAP_V, mat: M.mat("ductMat", { color: "#6f8fa8", metal: true, double: true }) });
      duct.node.rotation.z = Math.PI / 2; duct.node.position.set(DX, 0, 0);
      PP.info(duct.node, "공기 덕트", "공기실의 공기가 드나드는 굵은 관. 좁은 관을 지나며 공기가 빨라진다. 앞을 잘라 내어 안의 터빈이 보인다.");
      const wells = new B.TransformNode("wells", scene);
      wells.position.set(DX, 8.6, 0);
      const hub = B.MeshBuilder.CreateCylinder("whub", { height: 0.9, diameter: 1.1, tessellation: 24 }, scene);
      hub.material = M.darkSteel; hub.parent = wells;
      const bladeMat = M.mat("wellsBlade", { color: "#e9b44c", metal: true });
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * TAU;
        const bl = B.MeshBuilder.CreateCylinder("wb", { height: 1.05, diameter: 0.7, tessellation: 16 }, scene);
        bl.scaling.set(1, 1, 0.2);
        bl.bakeCurrentTransformIntoVertices();
        // 회전면과 나란한 대칭 날개: 길이는 반지름 방향, 시위는 회전 방향, 두께는 축 방향
        bl.rotation.set(Math.PI / 2, 0, 0);
        bl.bakeCurrentTransformIntoVertices();
        bl.rotation.y = Math.PI / 2; bl.bakeCurrentTransformIntoVertices();
        bl.position.set(1.1 * Math.cos(a), 0, 1.1 * Math.sin(a)); bl.rotation.y = -a;
        bl.material = bladeMat; bl.parent = wells;
        PP.info(bl, "웰스 터빈 날개", "좌우 대칭인 날개꼴이 회전면과 나란히 붙어 있다. 공기가 아래에서 오든 위에서 오든 날개에 생기는 힘의 회전 방향 성분이 같아서, 터빈은 늘 같은 방향으로 돈다.");
      }
      PP.info(hub, "웰스 터빈", "1976년 앨런 웰스가 고안한, 양방향 공기 흐름에서 한 방향으로만 도는 터빈.");
      const gnode = new B.TransformNode("gnode", scene);
      gnode.position.set(DX, 14.6, 0); gnode.rotation.z = Math.PI / 2;
      const gen = PP.makeGenerator(ctx, { parent: gnode, length: 3, radius: 1.55, poles: 4, gap: PP.GAP_V, shaftLen: 7.4, shaftShift: -2.3, turns: 2 });
      for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const leg = B.MeshBuilder.CreateCylinder("gleg", { height: 7.6, diameter: 0.22 }, scene);
        leg.position.set(DX + sx * 1.9, 9.4, sz * 1.9); leg.material = M.steel;
      }
      const plate = B.MeshBuilder.CreateBox("gplate", { width: 4.2, height: 0.25, depth: 4.2 }, scene);
      plate.position.set(DX, 13.0, 0); plate.material = M.darkSteel;

      /* 공기 알갱이 */
      const airPath = [V3(DX, 1.2, 0), V3(DX, 5.6, 0), V3(DX, 12.4, 0), V3(DX, 12.85, -3.2)];
      const air = new PP.Flow(ctx, { path: airPath, count: 150, size: 0.16, color: "#e8fbff", spread: 1.2, speed: 1 });
      const air2 = new PP.Flow(ctx, { path: [V3(DX, 12.4, 0), V3(DX, 12.85, 3.2)], count: 30, size: 0.16, color: "#e8fbff", spread: 0.5, speed: 1 });

      ctx.label("파도의 진행 방향 →", V3(-30, 3.2, -10));
      ctx.label("공기실", V3(5, 6.3, -6), { cls: "big" });
      const lvlTag = ctx.label("물기둥", V3(5, 0, -5.4), { cls: "cool" });
      const airTag = ctx.label("공기", V3(DX - 2.4, 10.5, -1.7), { cls: "val" });
      ctx.label("웰스 터빈", V3(DX + 2.3, 8.6, -1.4));
      ctx.label("발전기", V3(DX, 16.9, 0), { cls: "big" });
      ctx.label("덕트", V3(DX - 2, 6.6, -1));

      const s = { t: 0, omega: 60, theta: 0, lvl: 0, v: 0, P: 0, hist: [] };
      const g = 9.81;
      const update = (dt) => {
        const H = ctx.val("H"), T = ctx.val("T");
        s.t += dt;
        const w = TAU / T, lam = ((g * T * T) / TAU) * 0.35, k = TAU / lam, A = H / 2;
        // 바다: 파고·주기가 바뀌면 파도 성분을 다시 만든다
        if (H !== s.H || T !== s.T) {
          s.H = H; s.T = T;
          const Tof = (L) => Math.sqrt((L * TAU) / (0.35 * g));
          sea.setWaves([
            { dir: [1, 0], A: A * 0.84, L: lam, T },
            { dir: [1, 0.33], A: A * 0.15, L: lam * 0.62, T: Tof(lam * 0.62), phase: 1.3 },
            { dir: [1, -0.48], A: A * 0.1, L: lam * 0.41, T: Tof(lam * 0.41), phase: 4.1 },
            { dir: [0.85, 0.5], A: 0.07 + A * 0.02, L: 4.8, T: Tof(4.8), phase: 2.2 },
            { dir: [0.7, -0.7], A: 0.05 + A * 0.015, L: 3.1, T: Tof(3.1), phase: 0.6 },
          ]);
          inner.setWaves([
            { dir: [1, 0], A: 0.06 + 0.04 * H, L: 8.8, T },
            { dir: [0.25, 1], A: 0.05, L: 3.6, T: 1.6 },
            { dir: [1, -0.5], A: 0.035, L: 2.3, T: 1.2, phase: 2 },
          ]);
        }
        sea.update(dt);
        // 물기둥: 입구(x = 0)의 바다 수위를 조금 늦게, 조금 작게 따라간다
        const lagT = 0.45;
        const yNow = sea.heightAt(-0.4, 0, sea.t - lagT), yPrev = sea.heightAt(-0.4, 0, sea.t - lagT - 0.05);
        s.lvl = 0.92 * yNow;
        const dl = (0.92 * (yNow - yPrev)) / 0.05;
        inner.level = s.lvl;
        inner.update(dt);
        // 물보라: 벽 앞 수면이 빠르게 올라올 때
        const hw = sea.heightAt(-0.3, 0), hwp = sea.heightAt(-0.3, 0, sea.t - 0.05), rise = (hw - hwp) / 0.05;
        const hc = sea.heightAt(9.6, 18), hcp = sea.heightAt(9.6, 18, sea.t - 0.05), riseC = (hc - hcp) / 0.05;
        sprayC.emitter.y = hw + 0.1; sprayC.emitRate = Math.max(0, rise - 0.3) * 160 * H;
        sprayL.emitter.y = sprayR.emitter.y = hc + 0.1; sprayL.emitRate = sprayR.emitRate = Math.max(0, riseC - 0.4) * 110 * H;
        sprayC.minEmitPower = sprayL.minEmitPower = sprayR.minEmitPower = 0.5 + 0.35 * H;
        sprayC.maxEmitPower = sprayL.maxEmitPower = sprayR.maxEmitPower = 1 + 0.6 * H;
        // 공기와 터빈
        const Ac = 9.1 * 10.8, Ad = Math.PI * 1.6 * 1.6;
        s.v = (Ac * dl) / Ad;
        const vAmp = (Ac * 0.92 * A * 0.84 * w) / Ad;
        const c1 = 1.5, c2 = 0.25;
        s.omega += (c1 * s.v * s.v - c2 * s.omega) * dt;
        const omegaBar = (c1 / c2) * 0.5 * vAmp * vAmp;
        const flux = 0.49 * H * H * T; // kW/m
        s.Pbar = 0.35 * flux * 10.8;
        s.P = s.Pbar * (omegaBar > 1 ? (s.omega / omegaBar) ** 2 : 0);
        const visW = s.omega / 25;
        s.theta += visW * dt;
        wells.rotation.y = -s.theta;
        gen.update(s.theta, clamp(s.P / 250, 0, 1));
        air.update(dt, s.v * 0.55); air2.update(dt, s.v * 0.55);
        air.density = air2.density = clamp(Math.abs(s.v) / 3, 0.25, 1);
        lvlTag.pos.y = s.lvl + 0.6;
        airTag.set(Math.abs(s.v) < 0.6 ? "공기 멈춤 (흐름이 바뀌는 순간)" : s.v > 0 ? "공기 ↑ 밀려 나감" : "공기 ↓ 빨려 들어옴");
        s.hist.push([s.t, s.lvl / Math.max(0.5, A), s.v / Math.max(1, vAmp), s.omega]);
        while (s.hist.length && s.hist[0][0] < s.t - 2.2 * T) s.hist.shift();
        s.flux = flux; s.vAmp = vAmp;
      };
      update(0);
      return {
        defaultCam: "all",
        graphNote: "파랑: 공기실 수면, 흰색: 덕트 속 공기 속도(+ 위, − 아래), 주황: 웰스 터빈 회전수. 공기 방향이 바뀌어도 회전 방향은 그대로이다.",
        cams: {
          all: { label: "전체", target: [-6, 1, 0], alpha: -Math.PI / 2 - 0.55, beta: 1.15, radius: 70 },
          chamber: { label: "공기실 속", target: [4, 1.5, 0], alpha: -Math.PI / 2 - 0.25, beta: 1.42, radius: 27 },
          turbine: { label: "웰스 터빈", target: [DX, 9.4, 0], alpha: -Math.PI / 2 - 0.3, beta: 1.0, radius: 10 },
          gen: { label: "발전기", target: [DX, 14.4, 0], alpha: -Math.PI / 2 - 0.2, beta: 1.05, radius: 9 },
          side: { label: "옆에서 (파도 단면)", target: [-14, -2, -16], alpha: -Math.PI / 2, beta: Math.PI / 2 - 0.04, radius: 44 },
          surface: { label: "수면 가까이", target: [-12, 0.5, 4], alpha: -Math.PI / 2 - 0.9, beta: 1.36, radius: 26 },
        },
        update,
        readouts() {
          return [
            ["파도 에너지 (마루 1 m당)", s.flux.toFixed(1) + " kW/m"],
            ["공기실 수면", (s.lvl >= 0 ? "+" : "") + s.lvl.toFixed(2) + " m"],
            ["덕트 공기 속도", (s.v >= 0 ? "↑ " : "↓ ") + Math.abs(s.v).toFixed(1) + " m/s"],
            ["터빈 회전수", ((s.omega * 60) / TAU).toFixed(0) + " rpm", "good"],
            ["순간 전기 출력", s.P.toFixed(0) + " kW"],
            ["평균 전기 출력", s.Pbar.toFixed(0) + " kW", "good"],
          ];
        },
        draw(gc, w, h) {
          gc.clearRect(0, 0, w, h);
          const pl = 10, pr = 10, mid = h / 2 + 4, A = h / 2 - 22;
          gc.strokeStyle = "rgba(255,255,255,.18)"; gc.beginPath(); gc.moveTo(pl, mid); gc.lineTo(w - pr, mid); gc.stroke();
          gc.font = "12px system-ui, sans-serif"; gc.fillStyle = "rgba(230,244,255,.85)";
          gc.fillText("최근 두 주기", pl + 2, 13);
          if (s.hist.length < 2) return;
          const t1 = s.hist[s.hist.length - 1][0], span = 2.2 * ctx.val("T");
          const X = (t) => pl + (1 - (t1 - t) / span) * (w - pl - pr);
          const om = Math.max(...s.hist.map((q) => q[3]), 1);
          const line = (idx, col, f) => {
            gc.strokeStyle = col; gc.lineWidth = 2; gc.beginPath();
            s.hist.forEach((q, i) => { const y = mid - A * f(q[idx]); i ? gc.lineTo(X(q[0]), y) : gc.moveTo(X(q[0]), y); });
            gc.stroke();
          };
          line(1, "#4ab4ff", (v) => v * 0.9);
          line(2, "#ffffff", (v) => v * 0.9);
          line(3, "#ffa24a", (v) => (v / om) * 0.95);
          gc.fillStyle = "#4ab4ff"; gc.fillText("수면", w - 110, 13);
          gc.fillStyle = "#fff"; gc.fillText("공기", w - 78, 13);
          gc.fillStyle = "#ffa24a"; gc.fillText("회전수", w - 46, 13);
        },
      };
    },
  });
})();
