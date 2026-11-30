/* 조력 발전소 (밀물 발전식, 시화호 방식) — 바다와 호수의 수위 차로 벌브 수차를 돌린다 */
"use strict";
(function () {
  const B = BABYLON, PP = window.PP, V3 = PP.V3, TAU = PP.TAU, clamp = PP.clamp, lerp = PP.lerp;
  PP.plants = PP.plants || [];

  PP.plants.push({
    id: "tidal", name: "조력 발전소 (밀물 발전식)", short: "조력", icon: "🌙",
    sub: "밀물 때 높아진 바닷물이 방조제 속 수로로 호수 쪽으로 흘러들며 벌브 수차와 발전기를 돌린다",
    chain: ["달·태양의 인력 (밀물·썰물)", "물의 위치 에너지 (수위 차)", "수차의 회전", "전기 에너지"],
    controls: [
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
      const seaMat = M.mat("tSea", { color: "#1b6aa3", alpha: 0.62, spec: 0.9, power: 80 });
      const lakeMat = M.mat("tLake", { color: "#1f8f9a", alpha: 0.62, spec: 0.9, power: 80 });
      const sea = B.MeshBuilder.CreateBox("seaW", { width: 60, height: 1, depth: 38 }, scene);
      sea.material = seaMat; sea.metadata = { noShadow: true, noOcclude: true };
      const lake = B.MeshBuilder.CreateBox("lakeW", { width: 60, height: 1, depth: 38 }, scene);
      lake.material = lakeMat; lake.metadata = { noShadow: true, noOcclude: true };
      PP.info(sea, "바다", "밀물과 썰물로 수위가 오르내린다.");
      PP.info(lake, "호수 (시화호)", "방조제로 막은 호수. 밀물 발전 때 바닷물이 들어와 수위가 오르고, 썰물 때 배수 수문으로 물을 내보낸다.");
      const setWater = (m, x0, x1, lvl) => { m.scaling.y = Math.max(0.05, lvl - Y0); m.position.set((x0 + x1) / 2, (lvl + Y0) / 2, 15); m.scaling.x = (x1 - x0) / 60; };

      /* 배수 수문 */
      const gate = B.MeshBuilder.CreateBox("gate", { width: 0.8, height: 14, depth: 7.6 }, scene);
      gate.material = M.mat("gateMat", { color: "#c0392b", spec: 0.3 });
      PP.info(gate, "배수 수문", "썰물 때 호수 수위가 바다보다 높아지면 이 문을 들어 올려 호수 물을 바다로 내보낸다.");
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
      ctx.label("배수 수문", V3(0, 10.5, 17));
      const stateTag = ctx.label("", V3(0, 13.5, -4), { cls: "big" });

      const s = { t: 0, hs: 0, hl: -1, mode: "대기", omega: 0, theta: 0, P: 0, gateY: 0, hist: [] };
      const TV = 60; // 화면 속 조석 주기 (초)
      const update = (dt) => {
        const A = ctx.val("range") / 2, Hmin = ctx.val("head");
        s.t += dt;
        s.hs = A * Math.sin((TAU * s.t) / TV);
        const dh = s.hs - s.hl;
        let target = 0, sluice = false;
        if (dh > Hmin) { s.mode = "밀물 발전"; target = 1; s.hl += 0.035 * Math.sqrt(dh) * dt * (8 / Math.max(2, 2 * A)) * 1.4; }
        else if (dh < -0.25) { s.mode = "썰물 배수"; sluice = true; s.hl -= 0.06 * Math.sqrt(-dh) * dt * 1.4; }
        else s.mode = dh > 0 ? "낙차 기다림" : "수위가 비슷함";
        s.hl = clamp(s.hl, -A - 0.5, A);
        const Q = target ? 4944 * Math.sqrt(dh / 5.82) : 0;
        const Pt = target ? Math.min(254, (9.81 * Q * dh * 0.9) / 1000) : 0;
        s.P += (Pt - s.P) * Math.min(1, dt * 1.5);
        s.Q = Q;
        const wT = target ? (64.3 / 60) * TAU : 0;
        s.omega += (wT - s.omega) * Math.min(1, dt * 0.8);
        s.theta += s.omega * dt;
        gen.update(s.theta, clamp(s.P / 254, 0, 1));
        flow.density = clamp(s.omega / 6.7, 0, 1);
        flow.update(dt, (s.omega / 6.7) * 9);
        s.gateY += ((sluice ? 12 : 0) - s.gateY) * Math.min(1, dt * 1.5);
        gate.position.set(0, Y0 + 5 + 7 + s.gateY, 17);
        sluiceFlow.density = clamp(s.gateY / 10, 0, 1);
        sluiceFlow.update(dt, sluice ? 1 : 0.2);
        setWater(sea, -66, -5, s.hs);
        setWater(lake, 5, 66, s.hl);
        seaTag.pos.y = s.hs + 1.2; lakeTag.pos.y = s.hl + 1.2;
        seaTag.set(`바다 수위 ${s.hs >= 0 ? "+" : ""}${s.hs.toFixed(1)} m`);
        lakeTag.set(`호수 수위 ${s.hl >= 0 ? "+" : ""}${s.hl.toFixed(1)} m`);
        stateTag.set(s.mode === "밀물 발전" ? "⚡ 밀물 발전 중 — 바다 → 호수" : s.mode === "썰물 배수" ? "↩ 썰물 배수 — 호수 → 바다 (수문 열림)" : "⏸ " + s.mode);
        s.hist.push([s.t, s.hs, s.hl, s.P]);
        while (s.hist.length && s.hist[0][0] < s.t - TV * 1.25) s.hist.shift();
      };
      update(0);
      return {
        defaultCam: "all",
        graphNote: "파랑: 바다 수위, 청록: 호수 수위, 주황 띠: 발전 출력. 바다가 호수보다 충분히 높을 때만 발전한다.",
        cams: {
          all: { label: "전체", target: [0, -3, 8], alpha: -Math.PI / 2 - 0.5, beta: 1.2, radius: 72 },
          section: { label: "수로 단면", target: [0, PY, 0], alpha: -Math.PI / 2 - 0.12, beta: 1.38, radius: 22 },
          bulb: { label: "벌브 속 발전기", target: [-1.6, PY, 0], alpha: -Math.PI / 2 - 0.55, beta: 1.0, radius: 9 },
          gate: { label: "배수 수문", target: [0, -3, 15], alpha: -Math.PI / 2 - 0.35, beta: 0.72, radius: 42 },
        },
        update,
        readouts() {
          const dh = s.hs - s.hl;
          return [
            ["바다 수위", (s.hs >= 0 ? "+" : "") + s.hs.toFixed(2) + " m"],
            ["호수 수위", (s.hl >= 0 ? "+" : "") + s.hl.toFixed(2) + " m"],
            ["낙차 (바다 − 호수)", dh.toFixed(2) + " m", dh > ctx.val("head") ? "good" : ""],
            ["상태", s.mode, s.mode === "밀물 발전" ? "good" : s.mode === "썰물 배수" ? "warn" : ""],
            ["수차 유량 (10대)", (s.Q || 0).toFixed(0) + " m³/s"],
            ["수차 회전수", ((s.omega * 60) / TAU).toFixed(1) + " rpm"],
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
