/* 조력 발전소 — 밀물 발전(시화호) · 썰물 발전(라 랑스 등) · 양방향 발전. 바다와 호수의 수위 차로 벌브 수차를 돌린다 */
"use strict";
(function () {
  const B = BABYLON, PP = window.PP, V3 = PP.V3, TAU = PP.TAU, clamp = PP.clamp, lerp = PP.lerp;
  PP.plants = PP.plants || [];

  PP.plants.push({
    id: "tidal", name: "조력 발전소", short: "조력", icon: "🌙",
    sub: "밀물·썰물로 생긴 바다와 호수의 수위 차로 방조제 속 수로에 물을 흘려 벌브 수차와 발전기를 돌린다",
    chain: ["달·태양의 인력 (밀물·썰물)", "물의 위치 에너지 (수위 차)", "수차의 회전", "전기 에너지"],
    controls: [
      { id: "op", type: "select", label: "운전 방식", value: "flood", options: [["flood", "밀물 발전 (시화호)"], ["ebb", "썰물 발전 (라 랑스 등)"], ["two", "양방향 발전"]] },
      { id: "range", label: "조차 (밀물과 썰물의 높이 차)", min: 2, max: 9, step: 0.1, value: 6.5, fmt: (v) => v.toFixed(1) + " m", hint: "서해안은 조차가 커서(인천 약 8 m) 조력 발전에 알맞다. 사리(보름·그믐)에 크고 조금에 작다" },
      { id: "head", label: "발전을 시작하는 낙차", min: 0.5, max: 3, step: 0.1, value: 1.2, fmt: (v) => v.toFixed(1) + " m" },
    ],
    explain: `
    <h3>조석과 조력 발전</h3>
    <p>달(과 태양)의 인력 때문에 바닷물이 하루에 두 번씩 밀려왔다 빠져나간다(약 12시간 25분 주기). 바다를 방조제로 막아 호수를 만들면, 바다와 호수 사이에 <b>수위 차</b>(낙차)가 생긴다.</p>
    <span class="eq">P = ρ g Q h η<small>ρ: 물의 밀도 · Q: 1초에 흐르는 물의 부피 · h: 낙차 · η: 효율(약 90 %) — 물의 위치 에너지가 수차의 회전 에너지로</small></span>
    <h3>시화호 조력 발전소 (밀물 발전식)</h3>
    <ol>
      <li><b>밀물</b>: 바다 수위가 호수보다 충분히 높아지면 수문 대신 <b>수차 수로</b>를 열어 바닷물이 호수로 흘러들게 한다.</li>
      <li><b>벌브 수차</b>: 전구(벌브) 모양의 통 속에 발전기가 들어 있고, 그 뒤의 프로펠러 날개(러너)를 물이 밀어 돌린다. 낮은 낙차에서 많은 물을 흘려보내기 알맞다.</li>
      <li><b>발전기</b>: 수차와 같은 축의 회전자가 돌아 <span class="key">전자기 유도</span>로 전기를 만든다. 1분에 약 64 바퀴로 느리게 돌기 때문에 극이 100개가 넘는 발전기로 60 Hz 를 맞춘다(f = 극 수 × rpm / 120).</li>
      <li><b>썰물</b>: 바다 수위가 호수보다 낮아지면 <b>배수 수문</b>을 열어 호수 물을 바다로 내보낸다. 이렇게 바닷물이 드나들며 호수의 물도 깨끗해진다.</li>
    </ol>
    <h3>썰물 발전식</h3>
    <ol>
      <li><b>밀물</b>: 바다 수위가 호수보다 높아지면 <b>수문</b>을 열어 바닷물을 호수에 가득 채운다(발전하지 않음).</li>
      <li><b>만조 뒤 기다림</b>: 수문을 닫고, 바다가 빠져 호수보다 충분히 낮아질 때까지 기다린다.</li>
      <li><b>썰물</b>: 호수의 물을 수차 수로로 바다 쪽에 흘려보내며 발전한다. 물이 반대 방향으로 흐르므로 수차도 <b>반대 방향</b>으로 돈다.</li>
    </ol>
    <p>프랑스 라 랑스 조력 발전소(1966, 240 MW)가 주로 이 방식을 쓴다. 호수를 바다의 만조 높이 가까이 유지하므로 낙차를 크게 얻기 쉽지만, 호수 수위가 높게 유지되어 주변 저지대가 잠길 수 있다. 시화호는 호수 주변 땅이 낮고 호수 수위를 낮게 관리해야 해서 밀물 발전식을 골랐다.</p>
    <h3>양방향 발전식</h3>
    <p>밀물 때는 바다 → 호수, 썰물 때는 호수 → 바다로 흐르는 물로 모두 발전한다. 하루에 발전하는 시간이 길지만, 수차가 양쪽 흐름에서 모두 잘 돌아야 해서 효율이 조금 낮고, 수위가 한쪽으로 치우치지 않아 낙차가 작아진다.</p>
    <p>시화호 조력 발전소(2011)는 수차 10대, 설비 용량 254 MW 로 세계에서 가장 크다. 조석은 달의 운동으로 정해지므로 <b>몇 년 뒤의 발전량도 미리 알 수 있다</b>는 장점이 있지만, 조차가 큰 곳에만 지을 수 있고 갯벌 생태계에 영향을 준다.</p>
    <p class="note">화면은 12시간 25분을 약 1분으로 줄여 보여 준다. 실제 수차는 화면보다 조금 빠르게(약 64 rpm) 돈다.</p>`,
    build(ctx) {
      const { scene, M } = ctx;
      ctx.hemi.intensity = 0.8;
      const Y0 = -14, PY = -6.2; // 바닥, 수로 중심 높이
      const sand = B.MeshBuilder.CreateBox("seabed", { width: 150, height: 1, depth: 70 }, scene);
      sand.position.set(0, Y0 - 0.5, 28); sand.material = M.sand; sand.isPickable = false;
      const shore = B.MeshBuilder.CreateBox("shore", { width: 150, height: 18, depth: 40 }, scene);
      shore.position.set(0, Y0 + 9, 54); shore.material = M.mat("rockT", { color: "#8a8273" });
      const grass = B.MeshBuilder.CreateBox("grassT", { width: 150, height: 0.4, depth: 40 }, scene);
      grass.position.set(0, Y0 + 18.2, 54); grass.material = M.ground; grass.isPickable = false;

      /* 방조제와 발전 구역 */
      const dm = M.mat("damMat", { color: "#bdb7aa", double: true });
      const parts = [];
      const box = (w, h, d, x, y, z) => { const b = B.MeshBuilder.CreateBox("d", { width: w, height: h, depth: d }, scene); b.position.set(x, y, z); parts.push(b); return b; };
      box(10, 11.2, 8, 0, 9 - 5.6, 0);                // 수로 위
      box(10, 4.2, 8, 0, Y0 + 2.1, 0);                 // 수로 아래
      box(10, 7.6, 1.3, 0, PY, 3.35);                   // 먼 쪽 벽
      box(10, 23, 9, 0, Y0 + 11.5, 8.5);               // 방조제 (수문 앞)
      box(10, 23, 13, 0, Y0 + 11.5, 27.5);             // 방조제 (수문 뒤)
      box(10, 5, 8, 0, Y0 + 2.5, 17);                  // 수문 바닥
      box(10, 4, 8, 0, 9 - 2, 17);                     // 수문 위 다리
      const dam = B.Mesh.MergeMeshes(parts, true);
      dam.material = dm;
      const nearWall = B.MeshBuilder.CreateBox("nearDam", { width: 10, height: 7.6, depth: 1.3 }, scene);
      nearWall.position.set(0, PY, -3.35); nearWall.material = dm; nearWall.isVisible = false;
      ctx.shells.push({ shell: dam, cut: nearWall, fullMat: dm });
      PP.info(dam, "방조제 · 발전 구역", "바다와 호수를 가르는 둑. 그 속에 물이 지나는 수로와 수차가 있다. 앞면을 잘라 수로의 단면을 보이게 했다.");

      /* 수로 */
      const passage = PP.makeShell(ctx, "passage", { profile: [[-9, 3.6], [-5.5, 2.6], [5.5, 2.6], [9, 3.2]], thickness: 0.15, gap: [-Math.PI / 2 - 1.1, -Math.PI / 2 + 1.1], mat: M.mat("passMat", { color: "#8f99a3", metal: true, double: true }) });
      passage.node.position.y = PY;
      PP.info(passage.node, "수차 수로", "바닷물이 호수 쪽으로 흐르는 굵은 관. 입구를 넓게 하여 물을 모아 들인다.");
      /* 벌브 + 발전기 */
      const bulb = PP.makeShell(ctx, "bulb", { profile: [[-5.6, 0.15], [-5.0, 0.9], [-4.1, 1.45], [0.2, 1.45], [1.0, 0.95], [1.25, 0.5]], thickness: 0.07, gap: PP.GAP_H, mat: M.mat("bulbMat", { color: "#5f86a8", metal: true, double: true }) });
      bulb.node.position.y = PY;
      PP.info(bulb.node, "벌브 (전구 모양 통)", "물속에 잠긴 물방울 모양의 통. 안에 발전기가 들어 있고, 물이 이 통을 감싸고 매끄럽게 흐른다.");
      const strut = B.MeshBuilder.CreateBox("strut", { width: 2.2, height: 1.3, depth: 0.35 }, scene);
      strut.position.set(-2, PY + 1.95, 0); strut.material = M.mat("bulbMat", {});
      const gen = PP.makeGenerator(ctx, { length: 2.7, radius: 1.25, poles: 8, position: V3(-2.2, PY, 0), turns: 2, shaftLen: 7.6, shaftShift: 2.3 });
      const runner = new B.TransformNode("runner", scene);
      runner.parent = gen.rotor; runner.position.x = 4.3;
      const rhub = B.MeshBuilder.CreateSphere("rhub", { diameter: 1.25, segments: 16 }, scene);
      rhub.scaling.x = 1.3; rhub.material = M.darkSteel; rhub.parent = runner;
      const rbMat = M.mat("runnerMat", { color: "#d9a441", metal: true });
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * TAU;
        const bl = B.MeshBuilder.CreateBox("rb", { width: 0.9, height: 1.8, depth: 0.12 }, scene);
        bl.bakeTransformIntoVertices(B.Matrix.RotationY(0.75).multiply(B.Matrix.Translation(0, 1.45, 0)).multiply(B.Matrix.RotationX(a)));
        bl.material = rbMat; bl.parent = runner;
        PP.info(bl, "러너 (수차 날개)", "선풍기 날개처럼 비스듬한 날개 4장. 흐르는 물이 날개를 밀어 돌린다. 물의 양에 따라 날개 각도를 바꿀 수 있다(카플란 수차).");
      }
      const gv = B.MeshBuilder.CreateBox("gv", { width: 0.7, height: 0.95, depth: 0.06 }, scene);
      gv.material = M.bladeStat;
      for (let k = 0; k < 14; k++) gv.thinInstanceAdd(B.Matrix.RotationY(-0.5).multiply(B.Matrix.Translation(1.0, 1.95, 0)).multiply(B.Matrix.RotationX((k / 14) * TAU)).multiply(B.Matrix.Translation(0, PY, 0)));
      PP.info(gv, "안내 날개", "물이 러너에 알맞은 방향으로 들어가게 비틀어 주고, 열고 닫아 흐르는 물의 양을 조절한다.");

      /* 바다와 호수 (수위가 변하는 물 덩어리) */
      const sea = PP.makeWater(ctx, { x0: -66, x1: -5, z0: -4, z1: 34, nx: 160, nz: 100, deep: "#08385a", shallow: "#1f86aa", alpha: 0.86, crestFoam: 0.6, shore: [-5, 1.4, -5, 0] });
      PP.makeWaterSkirt(ctx, sea, { p0: [-66, -4], p1: [-5, -4], bottom: Y0, n: 220, alpha: 0.6, murk: 0.11 });
      PP.makeWaterSkirt(ctx, sea, { p0: [-66, 34], p1: [-66, -4], bottom: Y0, n: 100, alpha: 0.6, murk: 0.11 });
      const lake = PP.makeWater(ctx, { x0: 5, x1: 66, z0: -4, z1: 34, nx: 160, nz: 100, deep: "#0a4648", shallow: "#27a094", alpha: 0.86, crestFoam: 0.4 });
      PP.makeWaterSkirt(ctx, lake, { p0: [5, -4], p1: [66, -4], bottom: Y0, n: 220, alpha: 0.6, murk: 0.13 });
      PP.makeWaterSkirt(ctx, lake, { p0: [66, -4], p1: [66, 34], bottom: Y0, n: 100, alpha: 0.6, murk: 0.13 });
      sea.setWaves([
        { dir: [1, 0.15], A: 0.32, L: 9, T: 3.2 }, { dir: [0.8, -0.6], A: 0.16, L: 5, T: 2.3, phase: 1 },
        { dir: [0.4, 1], A: 0.1, L: 3, T: 1.7, phase: 2.5 }, { dir: [1, -0.2], A: 0.06, L: 1.9, T: 1.25, phase: 4 },
        { dir: [-0.3, 1], A: 0.04, L: 1.3, T: 1.0, phase: 0.7 },
      ]);
      lake.setWaves([
        { dir: [1, 0.3], A: 0.12, L: 6, T: 2.6 }, { dir: [0.5, -1], A: 0.07, L: 3.2, T: 1.8, phase: 1.5 },
        { dir: [-0.6, 0.8], A: 0.04, L: 1.8, T: 1.3, phase: 3 }, { dir: [1, -0.1], A: 0.03, L: 1.2, T: 1.0, phase: 5 },
      ]);
      for (const w of [sea, lake]) w.mesh.isPickable = true;
      PP.info(sea.mesh, "바다", "밀물과 썰물로 수위가 오르내린다. 앞면은 바다를 잘라 낸 단면이다.");
      PP.info(lake.mesh, "호수", "방조제로 막은 호수. 밀물 발전식은 호수를 낮게 두고 바닷물을 받아들이며 발전하고, 썰물 발전식은 호수를 높게 채워 두었다가 바다로 내보내며 발전한다.");

      /* 배수 수문 */
      const gate = B.MeshBuilder.CreateBox("gate", { width: 0.8, height: 14, depth: 7.6 }, scene);
      gate.material = M.mat("gateMat", { color: "#c0392b", spec: 0.3 });
      PP.info(gate, "수문", "수차를 거치지 않고 물을 빠르게 옮기는 문. 밀물 발전식은 썰물 때 호수 물을 바다로 내보내고(배수), 썰물 발전식은 밀물 때 바닷물을 호수에 채운다.");
      const sluiceFlow = new PP.Flow(ctx, { path: [V3(14, -7.5, 17), V3(-14, -7.5, 17)], count: 90, size: 0.3, color: "#7fe0ff", spread: 2.6, speed: 6 });

      /* 물 알갱이 (수로) */
      const flow = new PP.Flow(ctx, {
        count: 260, size: 0.2, color: "#bff0ff",
        fn: (u, sd, out) => {
          const x = lerp(-16, 16, u);
          const wall = x < -9 ? 3.6 + (-9 - x) * 0.2 : x < -5.5 ? lerp(3.6, 2.6, (x + 9) / 3.5) : x < 5.5 ? 2.6 : x < 9 ? lerp(2.6, 3.2, (x - 5.5) / 3.5) : 3.2 + (x - 9) * 0.3;
          const inner = x > -5.6 && x < 1.25 ? 1.55 : x > 1.25 && x < 3.2 ? 0.75 : 0.1;
          const r = inner + (wall - 0.15 - inner) * (0.1 + 0.85 * sd.a);
          const swirl = x > 2.3 ? (x - 2.3) * 0.35 : 0;
          const f = sd.b * TAU + swirl;
          out.set(x, PY + r * Math.cos(f), r * Math.sin(f));
          return out;
        },
      });
      flow.fnLen = 32;

      ctx.label("바다", V3(-22, 9, -4), { cls: "cool big" });
      ctx.label("호수", V3(22, 9, -4), { cls: "big" });
      const seaTag = ctx.label("", V3(-22, 0, -4), { cls: "val" });
      const lakeTag = ctx.label("", V3(22, 0, -4), { cls: "val" });
      ctx.label("벌브 (속에 발전기)", V3(-3, PY + 1.6, -1.2));
      ctx.label("러너", V3(2.1, PY - 2.2, -1.2), { cls: "val" });
      ctx.label("안내 날개", V3(1.0, PY + 2.4, -1.3));
      ctx.label("수문", V3(0, 10.5, 17));
      const stateTag = ctx.label("", V3(0, 13.5, -4), { cls: "big" });

      const s = { t: 0, hs: 0, hl: -1, mode: "대기", omega: 0, theta: 0, P: 0, gateY: 0, hist: [] };
      const TV = 60; // 화면 속 조석 주기 (초)
      const update = (dt) => {
        const A = ctx.val("range") / 2, Hmin = ctx.val("head");
        s.t += dt;
        s.hs = A * Math.sin((TAU * s.t) / TV);
        const dh = s.hs - s.hl, op = ctx.val("op");
        let dir = 0, sluice = 0; // dir: +1 바다→호수 발전, −1 호수→바다 발전 / sluice: +1 바다→호수 채움, −1 호수→바다 배수
        if (op === "flood") { if (dh > Hmin) dir = 1; else if (dh < -0.25) sluice = -1; }
        else if (op === "ebb") { if (-dh > Hmin) dir = -1; else if (dh > 0.25) sluice = 1; }
        else { if (dh > Hmin) dir = 1; else if (-dh > Hmin) dir = -1; }
        const adh = Math.abs(dh);
        if (dir) s.hl += dir * 0.035 * Math.sqrt(adh) * dt * (8 / Math.max(2, 2 * A)) * 1.4;
        if (sluice) s.hl += sluice * 0.11 * Math.sqrt(adh) * dt * 1.4;
        s.mode = dir > 0 ? "밀물 발전" : dir < 0 ? "썰물 발전" : sluice > 0 ? "밀물 수문 (채우기)" : sluice < 0 ? "썰물 배수" : adh < 0.3 ? "수위가 비슷함" : "낙차 기다림";
        s.dir = dir;
        s.hl = clamp(s.hl, -A - 0.5, A + 0.2);
        const Q = dir ? 4944 * Math.sqrt(adh / 5.82) * (op === "two" ? 0.9 : 1) : 0;
        const Pt = dir ? Math.min(254, (9.81 * Q * adh * (op === "two" ? 0.85 : 0.9)) / 1000) : 0;
        s.P += (Pt - s.P) * Math.min(1, dt * 1.5);
        s.Q = Q;
        const wT = dir * (64.3 / 60) * TAU;
        s.omega += (wT - s.omega) * Math.min(1, dt * 0.8);
        s.theta += s.omega * dt;
        gen.update(s.theta, clamp(s.P / 254, 0, 1), s.omega < 0 ? -1 : 1);
        flow.density = clamp(Math.abs(s.omega) / 6.7, 0, 1);
        flow.update(dt, (s.omega / 6.7) * 9);
        s.gateY += ((sluice ? 12 : 0) - s.gateY) * Math.min(1, dt * 1.5);
        gate.position.set(0, Y0 + 5 + 7 + s.gateY, 17);
        sluiceFlow.density = clamp(s.gateY / 10, 0, 1);
        sluiceFlow.update(dt, sluice < 0 ? 1 : sluice > 0 ? -1 : 0);
        // 수면: 수위, 수차·수문 출구의 소용돌이 거품, 물살 방향
        sea.level = s.hs; lake.level = s.hl;
        const pw = clamp(s.P / 120, 0, 1) + (dir ? 0.25 : 0);
        const sl = clamp(s.gateY / 12, 0, 1);
        sea.setSpot(0, -9, 0, 9, dir < 0 ? pw : 0);          // 썰물 발전: 바다 쪽 출구
        sea.setSpot(1, -9, 17, 9, sluice < 0 ? sl : 0);     // 배수: 바다 쪽
        sea.setSpot(2, -7, 0, 5, dir > 0 ? 0.35 * pw : 0);  // 밀물 발전: 바다 쪽 입구 소용돌이
        lake.setSpot(0, 9, 0, 9, dir > 0 ? pw : 0);
        lake.setSpot(1, 9, 17, 9, sluice > 0 ? sl : 0);
        lake.setSpot(2, 7, 0, 5, dir < 0 ? 0.35 * pw : 0);
        const cur = dir * 0.9 + sluice * 0.6;
        sea.setDrift(cur, 0); lake.setDrift(cur, 0);
        sea.update(dt); lake.update(dt);
        seaTag.pos.y = s.hs + 1.2; lakeTag.pos.y = s.hl + 1.2;
        seaTag.set(`바다 수위 ${s.hs >= 0 ? "+" : ""}${s.hs.toFixed(1)} m`);
        lakeTag.set(`호수 수위 ${s.hl >= 0 ? "+" : ""}${s.hl.toFixed(1)} m`);
        stateTag.set({ "밀물 발전": "⚡ 밀물 발전 중 — 바다 → 호수", "썰물 발전": "⚡ 썰물 발전 중 — 호수 → 바다 (수차 반대로 회전)", "썰물 배수": "↩ 썰물 배수 — 호수 → 바다 (수문 열림)", "밀물 수문 (채우기)": "↪ 밀물 채우기 — 바다 → 호수 (수문 열림)" }[s.mode] || "⏸ " + s.mode);
        s.hist.push([s.t, s.hs, s.hl, s.P]);
        while (s.hist.length && s.hist[0][0] < s.t - TV * 1.25) s.hist.shift();
      };
      update(0);
      return {
        defaultCam: "all",
        graphNote: "파랑: 바다 수위, 청록: 호수 수위, 주황 띠: 발전 출력. 운전 방식에 따라 바다와 호수 중 어느 쪽이 높을 때 발전하는지 비교해 보자.",
        cams: {
          all: { label: "전체", target: [0, -3, 8], alpha: -Math.PI / 2 - 0.5, beta: 1.2, radius: 72 },
          section: { label: "수로 단면", target: [0, PY, 0], alpha: -Math.PI / 2 - 0.12, beta: 1.38, radius: 22 },
          bulb: { label: "벌브 속 발전기", target: [-1.6, PY, 0], alpha: -Math.PI / 2 - 0.55, beta: 1.0, radius: 9 },
          gate: { label: "수문", target: [0, -3, 15], alpha: -Math.PI / 2 - 0.35, beta: 0.72, radius: 42 },
        },
        update,
        readouts() {
          const dh = s.hs - s.hl;
          return [
            ["바다 수위", (s.hs >= 0 ? "+" : "") + s.hs.toFixed(2) + " m"],
            ["호수 수위", (s.hl >= 0 ? "+" : "") + s.hl.toFixed(2) + " m"],
            ["낙차 (바다 − 호수)", dh.toFixed(2) + " m", s.dir ? "good" : ""],
            ["상태", s.mode, s.dir ? "good" : s.mode.includes("수문") || s.mode.includes("배수") ? "warn" : ""],
            ["수차 유량 (10대)", (s.Q || 0).toFixed(0) + " m³/s"],
            ["수차 회전수", Math.abs((s.omega * 60) / TAU).toFixed(1) + " rpm" + (s.omega < -0.05 ? " (반대 방향)" : "")],
            ["전기 출력", s.P.toFixed(0) + " MW", "good"],
            ["설비 용량", "254 MW (시화호)"],
          ];
        },
        draw(g, w, h) {
          g.clearRect(0, 0, w, h);
          const pl = 26, pr = 8, mid = h / 2, Av = ctx.val("range") / 2 + 0.6, sc = (h / 2 - 18) / Av;
          g.font = "12px system-ui, sans-serif"; g.fillStyle = "rgba(230,244,255,.85)";
          g.fillText("수위 (m)", pl, 13);
          g.strokeStyle = "rgba(255,255,255,.18)"; g.beginPath(); g.moveTo(pl, mid); g.lineTo(w - pr, mid); g.stroke();
          if (s.hist.length < 2) return;
          const t1 = s.hist[s.hist.length - 1][0], span = TV * 1.2;
          const X = (t) => pl + (1 - (t1 - t) / span) * (w - pl - pr);
          g.fillStyle = "rgba(255,160,60,.35)";
          for (const q of s.hist) if (q[3] > 2) g.fillRect(X(q[0]), h - 6 - (q[3] / 254) * (h * 0.35), 2, (q[3] / 254) * (h * 0.35));
          const line = (i, col) => { g.strokeStyle = col; g.lineWidth = 2.2; g.beginPath(); s.hist.forEach((q, k) => { const y = mid - q[i] * sc; k ? g.lineTo(X(q[0]), y) : g.moveTo(X(q[0]), y); }); g.stroke(); };
          line(1, "#4ab4ff"); line(2, "#3fe0c5");
          g.fillStyle = "#4ab4ff"; g.fillText("바다", w - 92, 13); g.fillStyle = "#3fe0c5"; g.fillText("호수", w - 62, 13); g.fillStyle = "#ffa24a"; g.fillText("출력", w - 32, 13);
        },
      };
    },
  });
})();
