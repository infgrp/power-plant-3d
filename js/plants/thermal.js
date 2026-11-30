/* 화력 발전소 — 보일러 → 증기 터빈 → 발전기 → 복수기 → 급수 펌프 (랭킨 사이클) */
"use strict";
(function () {
  const B = BABYLON, PP = window.PP, V3 = PP.V3, TAU = PP.TAU, clamp = PP.clamp, lerp = PP.lerp;
  PP.plants = PP.plants || [];

  /* 터빈·발전기·복수기 한 벌 (화력·원자력 공용) */
  PP.makeTurbineSet = function (ctx, o) {
    const { scene, M } = ctx;
    const AX = o.axis, x0 = o.x0, x1 = o.x1;
    // 터빈 받침대(데크)
    const deck = B.MeshBuilder.CreateBox("deck", { width: o.genX + o.genL / 2 - x0 + 4, height: 0.6, depth: 9 }, scene);
    deck.position.set((x0 - 2 + o.genX + o.genL / 2 + 2) / 2, o.deckY - 0.3, 0);
    deck.material = M.mat("deckMat", { color: "#b9b4a8" });
    PP.info(deck, "터빈 받침대", "수백 톤의 터빈과 발전기를 흔들림 없이 받치는 두꺼운 콘크리트 받침대. 축이 1초에 수십 번 돌기 때문에 아주 작은 떨림도 위험하다.");
    for (const x of [x0 - 1, (x0 + o.genX) / 2, o.genX + o.genL / 2])
      for (const z of [-3.6, 3.6]) {
        const col = B.MeshBuilder.CreateBox("col", { width: 1, height: o.deckY - 0.6, depth: 1 }, scene);
        col.position.set(x, (o.deckY - 0.6) / 2, z); col.material = M.concrete;
      }
    const tnode = new B.TransformNode("tnode", scene);
    tnode.position.y = AX;
    const turb = PP.makeSteamTurbine(ctx, { parent: tnode, x0, x1, r0: o.r0, r1: o.r1, stages: o.stages || 7, steamCount: 200 });
    const gen = PP.makeGenerator(ctx, { length: o.genL, radius: o.genR, poles: o.poles, position: V3(o.genX, AX, 0), turns: 3 });
    const coupling = B.MeshBuilder.CreateCylinder("coupling", { height: 0.4, diameter: 1.4, tessellation: 24 }, scene);
    coupling.rotation.z = Math.PI / 2; coupling.position.x = x1 + 1.05; coupling.material = M.darkSteel; coupling.parent = turb.rotor;
    PP.info(coupling, "축 이음", "터빈 축과 발전기 축을 단단히 잇는 부분. 터빈이 돌면 발전기 회전자도 같은 속도로 돈다.");
    // 복수기
    const cx0 = o.condX0, cx1 = o.condX1, cy1 = o.deckY - 0.6;
    const cond = B.MeshBuilder.CreateBox("condShell", { width: cx1 - cx0, height: cy1 - 0.3, depth: 6.4 }, scene);
    cond.position.set((cx0 + cx1) / 2, (cy1 + 0.3) / 2, 0);
    cond.material = M.mat("condGlass", { color: "#cfe8f5", alpha: 0.2, spec: 0.8 });
    cond.metadata = { noShadow: true };
    PP.info(cond, "복수기 (응축기)", "터빈에서 일을 마친 증기를 차가운 냉각수 관에 닿게 하여 물로 되돌린다. 증기가 물이 되면 부피가 수천 분의 1로 줄어 복수기 안이 거의 진공이 된다. 그래서 터빈 출구의 압력이 아주 낮아지고, 증기가 터빈에서 더 많은 일을 할 수 있다.");
    const tube = B.MeshBuilder.CreateCylinder("ctube", { height: 6.2, diameter: 0.16, tessellation: 8 }, scene);
    tube.rotation.x = Math.PI / 2;
    tube.material = M.mat("ctubeMat", { color: "#5fb2e6", spec: 0.6 });
    for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) {
      const x = lerp(cx0 + 0.6, cx1 - 0.6, i / 8), y = 1.6 + j * 0.55;
      tube.thinInstanceAdd(B.Matrix.Translation(x, y, 0));
    }
    tube.rotation.x = 0;
    tube.bakeTransformIntoVertices(B.Matrix.RotationX(Math.PI / 2));
    PP.info(tube, "냉각수 관", "강물·바닷물이나 냉각탑에서 식힌 물이 흐르는 수천 개의 가는 관. 관 바깥에 닿은 증기가 열을 빼앗기고 물방울로 맺힌다.");
    const neck = B.MeshBuilder.CreateBox("neck", { width: x1 - (x1 - 3.4), height: 1.6, depth: 4.6 }, scene);
    neck.position.set(x1 - 1.4, o.deckY + 0.3, 0); neck.material = M.mat("neckGlass", { color: "#d8e6ef", alpha: 0.22 });
    neck.metadata = { noShadow: true };
    if (!ctx.cloud) ctx.cloud = PP.cloudTexture(scene);
    // 터빈에서 내려오는 증기 안개 → 냉각수 관에 닿아 물방울 → 바닥 물웅덩이(핫웰)
    const haze = PP.particles(ctx, { emitter: V3(x1 - 1.4, o.deckY + 0.6, 0), min: V3(-1.6, 0, -2), max: V3(1.6, 0.4, 2), tex: ctx.cloud, spin: 0.6,
      minSize: 0.9, maxSize: 1.9, grow: 1.6, minLife: 0.9, maxLife: 1.5, rate: 0, p0: 1.4, p1: 2.4, gravity: V3(0, -0.8, 0),
      c1: "#ffffffb0", c2: "#e6f2ff90", dead: "#d8ecff00", d1: V3(-0.6, -1, -0.5), d2: V3(0.6, -1.4, 0.5), capacity: 500 });
    const dropDown = new PP.Flow(ctx, { path: [V3((cx0 + cx1) / 2, 3.2, 0), V3((cx0 + cx1) / 2, 1.0, 0)], count: 90, size: 0.09, color: "#8fd0ff", spread: 2.8, speed: 2.6, alpha: 0.8 });
    const pool = PP.makeWater(ctx, { x0: cx0 + 0.15, x1: cx1 - 0.15, z0: -3.05, z1: 3.05, nx: 40, nz: 30, level: 1.0, deep: "#0b4870", shallow: "#2a96c0", alpha: 0.9, crestFoam: 0.4,
      waves: [{ dir: [1, 0.3], A: 0.03, L: 1.2, T: 0.7 }, { dir: [-0.4, 1], A: 0.025, L: 0.9, T: 0.6, phase: 2 }, { dir: [0.6, -1], A: 0.02, L: 0.6, T: 0.5, phase: 4 }] });
    PP.makeWaterSkirt(ctx, pool, { p0: [cx0 + 0.15, -3.05], p1: [cx1 - 0.15, -3.05], bottom: 0.35, n: 40, alpha: 0.7, murk: 0.5 });
    pool.mesh.isPickable = true;
    PP.info(pool.mesh, "핫웰 (응축수)", "복수기 바닥에 모인 물. 증기가 냉각수 관에 닿아 물방울로 맺혀 떨어진 것으로, 급수 펌프가 다시 보일러로 보낸다.");
    ctx.label("복수기", V3(cx0 + 0.6, cy1 - 0.4, -3.4));
    ctx.label("터빈", V3((x0 + x1) / 2, AX + o.r1 + 1.6, -0.5), { cls: "big" });
    ctx.label("발전기", V3(o.genX, AX + o.genR + 1.2, 0), { cls: "big" });
    const api = {
      turb, gen, haze, dropDown, pool, theta: 0,
      update(dt, omegaVis, flow, drive) {
        this.theta += omegaVis * dt;
        turb.rotor.rotation.x = this.theta;
        gen.update(this.theta, drive);
        turb.steam.density = clamp(flow * 1.2, 0, 1);
        turb.steam.update(dt, 0.3 + flow);
        haze.emitRate = 170 * flow;
        dropDown.density = clamp(flow * 1.2, 0, 1); dropDown.update(dt, 0.3 + flow);
        pool.update(dt);
      },
    };
    return api;
  };

  PP.plants.push({
    id: "thermal", name: "화력 발전소", short: "화력", icon: "🔥",
    sub: "석탄·천연가스를 태운 열로 물을 끓여 고온·고압 증기를 만들고, 그 증기로 터빈과 발전기를 돌린다",
    chain: ["화학 에너지 (연료)", "열에너지 (증기)", "운동 에너지 (터빈)", "전기 에너지"],
    controls: [
      { id: "fuel", label: "연료 공급량", min: 0, max: 100, step: 1, value: 70, unit: " %", hint: "연료를 늘리면 불꽃이 커지고 증기가 많아져 전기 출력이 늘어난다. 회전 속도는 60 Hz 를 맞추려고 3600 rpm 으로 일정하게 유지된다" },
    ],
    explain: `
    <h3>화력 발전의 순서 (랭킨 사이클)</h3>
    <ol>
      <li><b>보일러</b>: 연료를 태워 벽을 이루는 수관 속의 물을 끓인다. 과열기를 지나며 약 540 °C, 16 MPa(대기압의 약 160배)의 증기가 된다.</li>
      <li><b>터빈</b>: 증기가 고정 날개(노즐)에서 빠르게 뿜어져 나와 회전 날개를 민다. 단을 지날수록 압력과 온도가 낮아지고 부피가 커지므로 날개가 점점 길어진다.</li>
      <li><b>발전기</b>: 터빈과 같은 축으로 이어진 회전자(전자석)가 돌아 고정자 코일에 <span class="key">전자기 유도</span>로 기전력이 생긴다. 2극 발전기는 3600 rpm 으로 돌아 60 Hz 교류를 만든다.</li>
      <li><b>복수기</b>: 일을 마친 증기를 냉각수로 식혀 물로 되돌린다. 증기가 물로 바뀌며 부피가 크게 줄어 터빈 출구가 진공에 가까워진다.</li>
      <li><b>급수 펌프</b>: 물을 다시 높은 압력으로 보일러에 보낸다. 물은 이렇게 닫힌 고리를 돈다.</li>
    </ol>
    <h3>왜 열을 버려야 할까?</h3>
    <p>열기관은 높은 온도에서 받은 열의 일부만 일로 바꿀 수 있고 나머지는 낮은 온도 쪽(냉각수)에 버려야 한다(열역학 제2법칙). 이론적인 최대 효율(카르노 효율)은</p>
    <span class="eq">η<sub>max</sub> = 1 − T<sub>L</sub> / T<sub>H</sub> ≈ 1 − 313 K / 813 K ≈ 62 %<small>실제 석탄 화력의 효율은 약 35 ~ 42 %, 가스 복합 화력은 약 60 %</small></span>
    <p class="note">석탄 1 kWh 에 이산화 탄소 약 0.8 ~ 0.9 kg 이 나온다. 굴뚝 앞의 집진기와 탈황 설비는 먼지와 황산화물을 걸러 낸다.</p>`,
    build(ctx) {
      const { scene, M } = ctx;
      PP.makeGround(ctx);
      const AX = 9.5;
      const set = PP.makeTurbineSet(ctx, { axis: AX, deckY: 6, x0: -7, x1: 5, r0: 1.1, r1: 3.0, stages: 8, genX: 10.4, genL: 5.6, genR: 2.9, poles: 2, condX0: -0.5, condX1: 7 });

      /* 보일러 건물 */
      const bx = -24, bw = 10, bh = 24;
      const wallMat = M.mat("boilerSkin", { color: "#c96f3b", spec: 0.15, double: true });
      const parts = [];
      const back = B.MeshBuilder.CreateBox("bb", { width: bw, height: bh, depth: 0.3 }, scene); back.position.set(bx, bh / 2, bw / 2); parts.push(back);
      const left = B.MeshBuilder.CreateBox("bl", { width: 0.3, height: bh, depth: bw }, scene); left.position.set(bx - bw / 2, bh / 2, 0); parts.push(left);
      const right = B.MeshBuilder.CreateBox("br", { width: 0.3, height: bh, depth: bw }, scene); right.position.set(bx + bw / 2, bh / 2, 0); parts.push(right);
      const roof = B.MeshBuilder.CreateBox("broof", { width: bw + 0.6, height: 0.4, depth: bw + 0.6 }, scene); roof.position.set(bx, bh + 0.2, 0); parts.push(roof);
      const walls = B.Mesh.MergeMeshes(parts, true);
      walls.material = wallMat;
      const front = B.MeshBuilder.CreateBox("bfront", { width: bw, height: bh, depth: 0.3 }, scene);
      front.position.set(bx, bh / 2, -bw / 2); front.material = wallMat; front.isVisible = false;
      ctx.shells.push({ shell: walls, cut: front, fullMat: wallMat });
      PP.info(walls, "보일러", "연료를 태우는 화로와, 그 벽을 이루는 수많은 수관으로 된 거대한 '물 끓이는 통'. 높이가 수십 m 에 이른다. 앞면을 잘라 내어 안쪽 불꽃과 수관을 볼 수 있다.");
      // 수관 (화로 벽)
      const wt = B.MeshBuilder.CreateCylinder("wtube", { height: bh - 4, diameter: 0.24, tessellation: 8 }, scene);
      const wtMat = M.mat("wtubeMat", { color: "#7d8790", metal: true, unique: true });
      wt.material = wtMat;
      for (let i = 0; i <= 14; i++) {
        const t = i / 14;
        wt.thinInstanceAdd(B.Matrix.Translation(bx - bw / 2 + 0.5 + t * (bw - 1), bh / 2 - 1, bw / 2 - 0.5));
        wt.thinInstanceAdd(B.Matrix.Translation(bx - bw / 2 + 0.5, bh / 2 - 1, -bw / 2 + 0.5 + t * (bw - 1)));
        wt.thinInstanceAdd(B.Matrix.Translation(bx + bw / 2 - 0.5, bh / 2 - 1, -bw / 2 + 0.5 + t * (bw - 1)));
      }
      PP.info(wt, "수관 (물 벽)", "화로의 벽을 촘촘히 두른 관. 관 속의 물이 불꽃의 복사열을 받아 끓는다. 끓은 물과 증기는 위쪽 증기 드럼으로 올라간다.");
      // 증기 드럼, 과열기
      const dY = bh - 2.2, dZ = 1.5;
      const drumS = PP.makeShell(ctx, "drum", { profile: [[-4, 0.9], [-3.8, 1.2], [3.8, 1.2], [4, 0.9]], thickness: 0.1, gap: PP.GAP_H, mat: M.steel });
      drumS.node.position.set(bx, dY, dZ);
      const drum = drumS.node;
      const drumWater = PP.makeWater(ctx, { x0: bx - 3.7, x1: bx + 3.7, z0: dZ - 0.95, z1: dZ + 0.95, nx: 60, nz: 16, level: dY + 0.1, deep: "#0b4a72", shallow: "#3aa4cc", alpha: 0.92, crestFoam: 1.2,
        waves: [{ dir: [1, 0.2], A: 0.05, L: 0.9, T: 0.45 }, { dir: [-0.3, 1], A: 0.04, L: 0.6, T: 0.38, phase: 1 }, { dir: [0.7, -1], A: 0.035, L: 0.45, T: 0.33, phase: 3 }, { dir: [-1, -0.2], A: 0.03, L: 0.7, T: 0.4, phase: 5 }] });
      PP.makeWaterSkirt(ctx, drumWater, { p0: [bx - 3.7, dZ - 0.95], p1: [bx + 3.7, dZ - 0.95], bottom: dY - 0.6, n: 60, alpha: 0.75, murk: 0.6 });
      const bubbles = PP.particles(ctx, { emitter: V3(bx, dY - 0.7, dZ), min: V3(-3.5, 0, -0.7), max: V3(3.5, 0.3, 0.7), minSize: 0.06, maxSize: 0.16, minLife: 0.4, maxLife: 0.8,
        rate: 0, p0: 1, p1: 1.8, c1: "#ffffffee", c2: "#d6f0ffcc", dead: "#ffffff00", d1: V3(-0.1, 1, -0.1), d2: V3(0.1, 1, 0.1), capacity: 400 });
      const drumSteam = PP.particles(ctx, { emitter: V3(bx, dY + 0.3, dZ), min: V3(-3.4, 0, -0.6), max: V3(3.4, 0.3, 0.6), tex: ctx.cloud || (ctx.cloud = PP.cloudTexture(scene)), spin: 0.8,
        minSize: 0.4, maxSize: 0.9, minLife: 0.5, maxLife: 0.9, rate: 0, p0: 0.6, p1: 1.2, c1: "#ffffffa0", c2: "#eef6ff80", dead: "#ffffff00",
        d1: V3(0.3, 1, -0.2), d2: V3(1.2, 1.4, 0.2), capacity: 300 });
      PP.info(drumWater.mesh, "증기 드럼 속 끓는 물", "수관에서 올라온 끓는 물과 증기가 드럼에서 나뉜다. 물은 다시 수관으로 내려가고, 위쪽에 모인 증기만 과열기와 터빈으로 간다.");
      drumWater.mesh.isPickable = true;
      PP.info(drum, "증기 드럼", "끓는 물에서 증기만 분리하는 큰 원통. 물은 다시 수관으로 내려가고 증기는 과열기로 간다.");
      const sh = [];
      for (let i = 0; i < 9; i++) {
        const x = bx - 3.6 + i * 0.9;
        sh.push(V3(x, bh - 7.5, i % 2 ? -2.5 : 2.5), V3(x, bh - 4.6, i % 2 ? -2.5 : 2.5), V3(x + 0.45, bh - 4.6, i % 2 ? 2.5 : -2.5), V3(x + 0.45, bh - 7.5, i % 2 ? 2.5 : -2.5));
      }
      const shMat = M.mat("shMat", { color: "#8a5a48", metal: true, unique: true });
      const shm = B.MeshBuilder.CreateTube("superheater", { path: PP.roundPath(sh, 0.3, 3), radius: 0.15, tessellation: 8 }, scene);
      shm.material = shMat;
      PP.info(shm, "과열기", "드럼에서 나온 포화 증기를 뜨거운 연소 가스 속에서 한 번 더 데워 약 540 °C 의 '과열 증기'로 만든다. 온도가 높을수록 효율이 좋아지고, 증기에 물방울이 없어야 터빈 날개가 깎이지 않는다.");
      // 버너와 불꽃
      for (const [y, z] of [[4, -2], [4, 2], [7, -2], [7, 2]]) {
        const bn = B.MeshBuilder.CreateCylinder("burner", { height: 1.6, diameter: 0.7 }, scene);
        bn.rotation.z = Math.PI / 2; bn.position.set(bx - bw / 2 - 0.2, y, z); bn.material = M.darkSteel;
        PP.info(bn, "버너", "곱게 간 석탄 가루(또는 천연가스)를 공기와 함께 화로에 뿜어 태운다. 연료의 화학 에너지가 열에너지로 바뀌는 곳.");
      }
      const flameEm = new B.TransformNode("flameEm", scene); flameEm.position.set(bx - 1.2, 2.2, 0);
      const flame = PP.particles(ctx, {
        emitter: flameEm.position.clone(), min: V3(-3.2, 0, -3), max: V3(2.6, 5, 3), capacity: 2500, rate: 600,
        minSize: 0.8, maxSize: 2.2, minLife: 0.5, maxLife: 1.3, add: true,
        c1: "#ffb347ff", c2: "#ff5a1fcc", dead: "#40100000", d1: V3(-0.3, 1, -0.3), d2: V3(0.6, 2.2, 0.3), p0: 2, p1: 4,
      });
      const fireLight = new B.PointLight("fire", V3(bx, 7, 0), scene);
      fireLight.diffuse = B.Color3.FromHexString("#ff8a3d"); fireLight.range = 22;
      // 석탄 야적장 → 미분기
      const pile = B.MeshBuilder.CreateCylinder("coal", { height: 5, diameterTop: 0, diameterBottom: 12, tessellation: 24 }, scene);
      pile.position.set(-44, 2.5, -4); pile.material = M.mat("coalMat", { color: "#222428", spec: 0.25 });
      PP.info(pile, "석탄 야적장", "발전소 연료. 석탄에 저장된 화학 에너지(수억 년 전 식물이 받은 햇빛 에너지)가 타면서 열로 나온다.");
      const mill = B.MeshBuilder.CreateCylinder("mill", { height: 4, diameter: 3, tessellation: 20 }, scene);
      mill.position.set(-34, 2, -1); mill.material = M.mat("millMat", { color: "#6a7f8f", spec: 0.3 });
      PP.info(mill, "미분기", "석탄을 밀가루처럼 곱게 갈아 공기에 실어 버너로 보낸다. 가루가 고울수록 빨리, 완전히 탄다.");
      PP.makePipe(ctx, "conv", [V3(-40, 4.5, -3), V3(-35, 4.6, -1.5)], 0.35, M.darkSteel);
      const coalPath = [V3(-34, 4, -1), V3(-34, 6, -1), V3(-30.5, 6, -1), V3(-30.5, 5.5, 0), V3(bx - bw / 2 - 1, 5.5, 0)];
      PP.makePipe(ctx, "coalPipe", coalPath, 0.35, M.mat("pipeGlassGrey", { color: "#c8d2da", alpha: 0.35 }));
      const coalFlow = new PP.Flow(ctx, { path: PP.roundPath(coalPath, 1.2), count: 40, size: 0.2, color: "#3a3a3a", speed: 3 });
      ctx.label("미분기", V3(-34, 4.6, -1));
      ctx.label("석탄", V3(-44, 5.6, -4));
      // 굴뚝 + 집진·탈황
      const stack = B.MeshBuilder.CreateCylinder("stack", { height: 46, diameterTop: 3, diameterBottom: 5, tessellation: 24 }, scene);
      stack.position.set(bx, 23, 18); stack.material = M.mat("stackMat", { color: "#d9d4cc" });
      const band = B.MeshBuilder.CreateCylinder("band", { height: 2, diameter: 3.4, tessellation: 24 }, scene);
      band.position.set(bx, 43, 18); band.material = M.mat("bandMat", { color: "#c0392b" });
      PP.info(stack, "굴뚝", "타고 남은 연소 가스를 높이 내보낸다. 이 기체에는 이산화 탄소가 많이 들어 있다 — 화력 발전의 가장 큰 단점.");
      const esp = B.MeshBuilder.CreateBox("esp", { width: 7, height: 7, depth: 6 }, scene);
      esp.position.set(bx, 3.5, 10.5); esp.material = M.mat("espMat", { color: "#8ea0ad", spec: 0.3 });
      PP.info(esp, "집진기 · 탈황 설비", "연소 가스 속 먼지를 전기로 붙잡아 걸러 내고(전기 집진기), 석회석 물을 뿌려 황산화물을 없앤다(탈황).");
      const duct = PP.makePipe(ctx, "duct", [V3(bx, bh, 4), V3(bx, bh + 2, 6), V3(bx, bh + 2, 8.5), V3(bx, 7.4, 8.5), V3(bx, 7.4, 10)], 1.1, M.mat("ductMat", { color: "#9aa3ab" }));
      void duct;
      const smoke = PP.particles(ctx, {
        emitter: V3(bx, 46.5, 18), min: V3(-0.8, 0, -0.8), max: V3(0.8, 0, 0.8), capacity: 600, rate: 30,
        minSize: 1.5, maxSize: 3, grow: 2.5, minLife: 3, maxLife: 6, c1: "#a9a9a9aa", c2: "#8a8a8a88", dead: "#80808000",
        d1: V3(0.2, 1, -0.1), d2: V3(0.8, 1.5, 0.3), p0: 1.5, p1: 2.5,
      });
      ctx.label("굴뚝", V3(bx, 47.5, 18));
      ctx.label("집진·탈황", V3(bx, 7.8, 10.5));

      /* 주 증기관: 드럼 → 터빈 입구 */
      const steamPath = [V3(bx + 3, bh - 1, 1.5), V3(bx + 3, bh + 2.2, 1.5), V3(-6.4, bh + 2.2, 0), V3(-6.4, AX + 1.6, 0)];
      const steamFlow = PP.makeFluidPipe(ctx, "steamPipe", steamPath, { radius: 0.6, steam: true, color: "#ffffff", glass: "#c99d8c", speed: 3.2 });
      ctx.label("고온·고압 증기 540 °C", V3(-14, bh + 3.3, 0.8), { cls: "hot" });
      /* 급수관: 복수기 → 급수 펌프 → 보일러 */
      const fwPath = [V3(1, 0.8, 3.2), V3(1, 0.8, 6), V3(-6, 0.8, 6), V3(-15, 0.8, 6), V3(bx + bw / 2 + 0.2, 1.8, 3)];
      const fwFlow = PP.makeFluidPipe(ctx, "fwPipe", fwPath, { radius: 0.42, color: "#2a86d8", speed: 1.6 });
      const pump = B.MeshBuilder.CreateCylinder("pump", { height: 1.2, diameter: 1.8, tessellation: 20 }, scene);
      pump.position.set(-6, 0.9, 6); pump.material = M.mat("pumpMat", { color: "#2f6fb0", spec: 0.4 });
      const pmotor = B.MeshBuilder.CreateBox("pmotor", { width: 1.6, height: 1.2, depth: 1.2 }, scene);
      pmotor.position.set(-6, 2.0, 6); pmotor.material = M.mat("pumpMat", {});
      PP.info(pump, "급수 펌프", "복수기에서 물이 된 응축수를 보일러의 높은 압력보다 더 세게 밀어 넣는다. 물은 압축이 거의 안 되므로 증기를 압축하는 것보다 훨씬 적은 일로 압력을 높일 수 있다.");
      ctx.label("급수 펌프", V3(-6, 3, 6));
      ctx.label("물 (급수)", V3(-14, 1.8, 6), { cls: "cool" });

      /* 냉각탑과 냉각수 */
      const ct = PP.makeCoolingTower(ctx, V3(14, 0, 30), { height: 28, r0: 10, rm: 6.4, r1: 7.2 });
      ctx.label("냉각탑", ct.top.add(V3(0, 1.5, 0)), { cls: "big" });
      const warm = [V3(7, 2.4, 2.5), V3(9, 2.4, 2.5), V3(9, 2.4, 22), V3(14, 5.6, 26)];
      const cool = [V3(14, 0.8, 22), V3(5, 0.8, 22), V3(5, 0.8, 3.2)];
      const warmFlow = PP.makeFluidPipe(ctx, "warmPipe", warm, { radius: 0.45, color: "#c9784a", speed: 1.6 });
      const coolFlow = PP.makeFluidPipe(ctx, "coolPipe", cool, { radius: 0.45, color: "#2a90d8", speed: 1.6 });
      ctx.label("데워진 냉각수", V3(9, 3.6, 14), { cls: "hot" });
      ctx.label("식은 냉각수", V3(5, 2, 14), { cls: "cool" });

      /* 송전 */
      const grid = PP.makeGrid(ctx, V3(20, 0, -3), 24);
      PP.makePipe(ctx, "busbar", [V3(12.2, AX + 2.9, 0), V3(12.2, AX + 4.2, 0), V3(19.1, AX + 4.2, -3), V3(19.1, 4.6, -3)], 0.18, M.mat("bus", { color: "#7f8c99", metal: true }));
      ctx.label("변압기 → 송전선", V3(20, 6.5, -3));
      ctx.label("보일러", V3(bx, bh + 1.8, -bw / 2), { cls: "big" });
      ctx.label("과열기", V3(bx - 4.2, bh - 6, -2.6));
      ctx.label("증기 드럼", V3(bx, bh - 0.6, 1.5));
      ctx.label("불꽃 (연소)", V3(bx - 1, 11, -3), { cls: "hot" });
      ctx.label("수관 벽", V3(bx + bw / 2 - 0.5, 15, -4));

      const s = { flow: 0.6, rpm: 3600, P: 0, Q: 0 };
      const rated = { Q: 2400, P: 900 };
      return {
        defaultCam: "all",
        graphNote: "발전기 세 코일(A·B·C)의 기전력. 3600 rpm(1초에 60바퀴)이라 실제로는 1초에 60번 진동한다. 화면의 회전은 1/120 속도.",
        cams: {
          all: { label: "전체", target: [-6, 9, 4], alpha: -Math.PI / 2 - 0.42, beta: 1.08, radius: 92 },
          boiler: { label: "보일러 속", target: [bx, 12, 0], alpha: -Math.PI / 2 - 0.2, beta: 1.32, radius: 36 },
          turbine: { label: "터빈 속", target: [-1, AX, 0], alpha: -Math.PI / 2 - 0.38, beta: 0.95, radius: 17 },
          gen: { label: "발전기 속", target: [10.4, AX, 0], alpha: -Math.PI / 2 + 0.35, beta: 0.95, radius: 13 },
          cond: { label: "복수기", target: [3, 3.5, 0], alpha: -Math.PI / 2 - 0.15, beta: 1.3, radius: 16 },
          tower: { label: "냉각탑", target: [14, 12, 28], alpha: -Math.PI / 2 - 0.3, beta: 1.2, radius: 60 },
        },
        update(dt) {
          const f = ctx.val("fuel") / 100;
          s.flow += (f - s.flow) * Math.min(1, dt / 3.5);
          const rpmT = s.flow > 0.08 ? 3600 : (3600 * s.flow) / 0.08;
          s.rpm += (rpmT - s.rpm) * Math.min(1, dt / 2);
          s.Q = rated.Q * f;
          s.P = rated.P * clamp((s.flow - 0.06) / 0.94, 0, 1) * (s.rpm / 3600);
          const omegaVis = ((s.rpm / 60) * TAU) / 120;
          set.update(dt, omegaVis, s.flow, clamp(s.P / rated.P, 0, 1));
          flame.emitRate = 1100 * f;
          fireLight.intensity = 2.2 * f;
          wtMat.emissiveColor.set(0.5 * s.flow, 0.12 * s.flow, 0.02);
          shMat.emissiveColor.set(0.7 * s.flow, 0.18 * s.flow, 0.05 * s.flow);
          smoke.emitRate = 45 * f;
          ct.update(dt, s.flow);
          for (const fl of [steamFlow, fwFlow, warmFlow, coolFlow]) fl.update(dt, 0.2 + s.flow, clamp(s.flow * 1.4, 0, 1));
          drumWater.update(dt);
          bubbles.emitRate = 420 * f; drumSteam.emitRate = 90 * s.flow;
          coalFlow.density = f; coalFlow.update(dt, 0.3 + f);
          const pd = s.P / rated.P;
          for (const fl of grid.flows) { fl.density = pd; fl.update(dt, 1.5 * pd); }
        },
        readouts() {
          return [
            ["연료 열 입력", s.Q.toFixed(0) + " MW"],
            ["증기량 (정격 대비)", (s.flow * 100).toFixed(0) + " %"],
            ["터빈 회전수", s.rpm.toFixed(0) + " rpm"],
            ["주파수 (2극)", ((s.rpm / 60) * 1).toFixed(1) + " Hz", Math.abs(s.rpm - 3600) < 20 ? "good" : "warn"],
            ["전기 출력", s.P.toFixed(0) + " MW", "good"],
            ["효율", s.Q > 1 ? ((100 * s.P) / s.Q).toFixed(0) + " %" : "—"],
            ["냉각수로 버리는 열", Math.max(0, s.Q - s.P).toFixed(0) + " MW", "warn"],
            ["CO₂ 배출 (시간당)", ((s.P * 0.85)).toFixed(0) + " 톤", "bad"],
          ];
        },
        draw(g, w, h) { PP.drawPhases(g, w, h, set.theta, 2, s.P / rated.P); },
      };
    },
  });
})();
