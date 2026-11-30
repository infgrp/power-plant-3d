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
    id: "thermal", name: "화력 발전소", short: "화력", icon: "🔥", ssao: true,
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
    <h3>터빈 날개는 어떻게 힘을 받을까? <small>('터빈 날개 확대' 시점)</small></h3>
    <ol>
      <li><b>고정 날개 (노즐)</b>: 날개 사이 통로가 휘면서 좁아진다. 증기가 지나며 <b>압력이 떨어지는 만큼 속도가 빨라져</b> 초속 400 m 넘게 비스듬히 뿜어진다. 열에너지 → 운동 에너지.</li>
      <li><b>회전 날개</b>: 빠른 증기가 오목한 날개에 부딪혀 방향이 거의 반대로 꺾인다. 날개가 증기의 방향을 바꾸어 주었으므로 증기도 날개를 반대쪽으로 민다(<span class="key">작용 반작용</span>, 운동량 변화 = 충격량).</li>
      <li>날개가 움직이고 있으므로 날개가 느끼는 증기의 속도는 <b>뿜어진 증기 속도 − 날개 속도</b>이다(초록·하늘색 화살표). 날개 속도가 증기 속도의 절반쯤일 때 증기가 거의 곧게, 느리게 빠져나가며 가장 많은 에너지를 넘겨준다.</li>
    </ol>
    <p>이런 단이 수십 개 이어져 증기는 조금씩 압력과 온도를 잃는다. 저압 터빈의 마지막 날개는 길이가 1 m 를 넘어 끝이 초속 700 m (소리의 2배)로 돈다.</p>
    <h3>재열과 자연 순환 <small>('재열·자연 순환' 시점)</small></h3>
    <ul>
      <li><b>재열</b>: 고압 터빈에서 나온 증기를 보일러로 되돌려 다시 540 °C 로 데운 뒤 중압 터빈으로 보낸다. 같은 연료로 일을 더 많이 하고, 저압 터빈 끝에서 물방울이 날개를 깎는 것도 막는다.</li>
      <li><b>자연 순환</b>: 드럼의 물은 화로 바깥의 강수관으로 내려가고(차고 무거움), 화로 벽 수관에서 끓어 거품이 섞이면(가벼움) 위로 올라간다. 펌프 없이 밀도 차이만으로 물이 돈다.</li>
    </ul>
    <h3>왜 열을 버려야 할까?</h3>
    <p>열기관은 높은 온도에서 받은 열의 일부만 일로 바꿀 수 있고 나머지는 낮은 온도 쪽(냉각수)에 버려야 한다(열역학 제2법칙). 이론적인 최대 효율(카르노 효율)은</p>
    <span class="eq">η<sub>max</sub> = 1 − T<sub>L</sub> / T<sub>H</sub> ≈ 1 − 313 K / 813 K ≈ 62 %<small>실제 석탄 화력의 효율은 약 35 ~ 42 %, 가스 복합 화력은 약 60 %</small></span>
    <p class="note">석탄 1 kWh 에 이산화 탄소 약 0.8 ~ 0.9 kg 이 나온다. 굴뚝 앞의 집진기와 탈황 설비는 먼지와 황산화물을 걸러 낸다.</p>`,
    build(ctx) {
      const { scene, M } = ctx;
      const speck = (name, base, n, dot, sz = 256) => {
        const t = new B.DynamicTexture(name, sz, scene, true), g = t.getContext();
        g.fillStyle = base; g.fillRect(0, 0, sz, sz);
        for (let i = 0; i < n; i++) { const v = Math.random(); g.fillStyle = dot(v); const r = 1 + Math.random() * 2.5; g.fillRect(Math.random() * sz, Math.random() * sz, r, r); }
        t.update(); return t;
      };
      const grassT = speck("tGrass", "#88a66e", 9000, (v) => `rgba(${95 + v * 60},${125 + v * 60},${62 + v * 30},.35)`, 512); grassT.uScale = grassT.vScale = 34;
      const gMat = M.mat("tGrassMat", { color: "#ffffff", spec: 0.03 }); gMat.diffuseTexture = grassT;
      PP.makeGround(ctx, { radius: 240, mat: gMat });
      const padT = speck("tPad", "#b9b5ac", 5000, (v) => `rgba(${130 + v * 70},${126 + v * 66},${118 + v * 60},.4)`); padT.uScale = padT.vScale = 14;
      const padM = M.mat("tPadMat", { color: "#ffffff", spec: 0.04 }); padM.diffuseTexture = padT;
      const pad = B.MeshBuilder.CreateGround("sitePad", { width: 118, height: 76 }, scene); pad.position.set(-12, 0.03, 8); pad.material = padM; pad.receiveShadows = true; pad.isPickable = false; pad.metadata = { noShadow: true };
      const asT = speck("tAsph", "#3d4044", 3000, (v) => `rgba(${60 + v * 50},${62 + v * 50},${66 + v * 50},.5)`); asT.uScale = 1; asT.vScale = 30;
      const asM = M.mat("tAsphMat", { color: "#ffffff", spec: 0.05 }); asM.diffuseTexture = asT;
      for (const [x, z, w, d] of [[-12, -12, 118, 5], [-37, 8, 5, 76]]) { const r = B.MeshBuilder.CreateGround("road", { width: w, height: d }, scene); r.position.set(x, 0.06, z); r.material = asM; r.receiveShadows = true; r.isPickable = false; r.metadata = { noShadow: true }; }
      const steelBlue = M.mat("tSteelBlue", { color: "#3a6f9e", metal: true });
      const grey = M.mat("tGrey", { color: "#9aa3ab", spec: 0.3 });
      const yellow = M.mat("tYellow", { color: "#e8b21c", metal: true });
      const AX = 9.5;
      const set = PP.makeTurbineSet(ctx, { axis: AX, deckY: 6, x0: -7, x1: 5, r0: 1.1, r1: 3.0, stages: 8, genX: 10.4, genL: 5.6, genR: 2.9, poles: 2, condX0: -0.5, condX1: 7 });

      /* 터빈 건물: 철골 기둥 · 외장 패널 · 천장 크레인 · 탈기기 */
      const TH = { x0: -11, x1: 16, z: 7.5, h: 19 };
      const cladT = new B.DynamicTexture("cladT", { width: 512, height: 256 }, scene, true);
      { const g = cladT.getContext(); g.fillStyle = "#d9dee2"; g.fillRect(0, 0, 512, 256);
        g.strokeStyle = "#b4bdc5"; g.lineWidth = 2; for (let x = 0; x < 512; x += 14) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke(); }
        g.fillStyle = "#3a6f9e"; g.fillRect(0, 0, 512, 34); g.fillStyle = "rgba(70,110,150,.85)"; for (let i = 0; i < 6; i++) g.fillRect(20 + i * 84, 60, 60, 26); cladT.update(); }
      const cladM = M.mat("cladMat", { color: "#ffffff", spec: 0.2, double: true }); cladM.diffuseTexture = cladT;
      const hw = [];
      const hbox = (w, h, d, x, y, z) => { const b = B.MeshBuilder.CreateBox("hall", { width: w, height: h, depth: d }, scene); b.position.set(x, y, z); hw.push(b); };
      hbox(TH.x1 - TH.x0, TH.h, 0.3, (TH.x0 + TH.x1) / 2, TH.h / 2, TH.z);           // 뒤
      hbox(0.3, TH.h, 2 * TH.z, TH.x0, TH.h / 2, 0); hbox(0.3, TH.h, 2 * TH.z, TH.x1, TH.h / 2, 0);   // 옆
      const hall = B.Mesh.MergeMeshes(hw, true); hall.material = cladM;
      const hc = [];
      const hfront = B.MeshBuilder.CreateBox("hallFront", { width: TH.x1 - TH.x0, height: TH.h, depth: 0.3 }, scene); hfront.position.set((TH.x0 + TH.x1) / 2, TH.h / 2, -TH.z); hc.push(hfront);
      const hroof = B.MeshBuilder.CreateBox("hallRoof", { width: TH.x1 - TH.x0 + 1, height: 0.5, depth: 2 * TH.z + 1 }, scene); hroof.position.set((TH.x0 + TH.x1) / 2, TH.h + 0.25, 0); hc.push(hroof);
      const hallCut = B.Mesh.MergeMeshes(hc, true); hallCut.material = cladM; hallCut.isVisible = false;
      ctx.shells.push({ shell: hall, cut: hallCut, fullMat: cladM });
      PP.info(hall, "터빈 건물", "터빈·발전기·복수기가 들어 있는 큰 건물. 앞벽과 지붕을 잘라 내어 안을 보이게 했다('겉모습'을 누르면 닫힌 건물).");
      const colM = M.mat("hallCol", { color: "#6d7b87", metal: true });
      const col = B.MeshBuilder.CreateBox("hallColumn", { width: 0.5, height: TH.h, depth: 0.5 }, scene); col.material = colM;
      for (let x = TH.x0; x <= TH.x1 + 0.1; x += 4.5) col.thinInstanceAdd(B.Matrix.Translation(x, TH.h / 2, TH.z - 0.4));
      // 앞줄 기둥과 지붕 트러스는 '잘라 보기'에서 숨긴다
      const colF = B.MeshBuilder.CreateBox("hallColumnF", { width: 0.5, height: TH.h, depth: 0.5 }, scene); colF.material = colM;
      for (let x = TH.x0; x <= TH.x1 + 0.1; x += 4.5) colF.thinInstanceAdd(B.Matrix.Translation(x, TH.h / 2, -TH.z + 0.4));
      const truss = B.MeshBuilder.CreateBox("roofTruss", { width: 0.3, height: 1.2, depth: 2 * TH.z }, scene); truss.material = colM;
      for (let x = TH.x0; x <= TH.x1 + 0.1; x += 4.5) truss.thinInstanceAdd(B.Matrix.Translation(x, TH.h - 0.6, 0));
      for (const m of [colF, truss]) { const dummy = new B.Mesh("hallDummy", scene); dummy.isVisible = false; m.isVisible = false; ctx.shells.push({ shell: dummy, cut: m, fullMat: colM }); }
      for (const z of [-TH.z + 0.7, TH.z - 0.7]) {
        const r = B.MeshBuilder.CreateBox("craneRail", { width: TH.x1 - TH.x0, height: 0.4, depth: 0.4 }, scene); r.position.set((TH.x0 + TH.x1) / 2, TH.h - 3, z); r.material = colM;
        if (z < 0) { const dummy = new B.Mesh("hallDummy", scene); dummy.isVisible = false; r.isVisible = false; ctx.shells.push({ shell: dummy, cut: r, fullMat: colM }); }
      }
      const crane = B.MeshBuilder.CreateBox("ohCrane", { width: 1.2, height: 1.1, depth: 2 * TH.z - 1 }, scene); crane.position.set(14.6, TH.h - 2.4, 0); crane.material = yellow;
      const trolley = B.MeshBuilder.CreateBox("ohTrolley", { width: 1.8, height: 1.0, depth: 2.2 }, scene); trolley.position.set(14.6, TH.h - 1.6, 2.5); trolley.material = M.mat("trolleyMat", { color: "#c9d0d6", spec: 0.3 });
      PP.info(crane, "천장 크레인", "수백 톤의 터빈 덮개와 회전자를 들어 올려 정비할 수 있는 크레인.");
      const da = B.MeshBuilder.CreateCapsule("deaerator", { radius: 1.3, height: 9, orientation: B.Vector3.Right(), tessellation: 24 }, scene);
      da.position.set(2, 15.2, 5.2); da.material = M.steel;
      const daLeg = B.MeshBuilder.CreateBox("daStand", { width: 7, height: 0.4, depth: 2.6 }, scene); daLeg.position.set(2, 13.7, 5.2); daLeg.material = colM;
      PP.info(da, "탈기기 (급수 가열기)", "급수를 터빈에서 뽑은 증기로 미리 데우면서 물에 녹아 있는 산소를 빼낸다. 산소는 보일러 관을 녹슬게 하기 때문이다. 미리 데우면 보일러에서 쓸 연료도 줄어든다.");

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
      // 보일러를 둘러싼 철골 구조와 층마다의 통로
      const SF = { x0: bx - bw / 2 - 2, x1: bx + bw / 2 + 2, z: bw / 2 + 2, h: bh + 6 };
      const sCol = B.MeshBuilder.CreateBox("bColumn", { width: 0.6, height: SF.h, depth: 0.6 }, scene); sCol.material = steelBlue;
      for (const x of [SF.x0, (SF.x0 + SF.x1) / 2, SF.x1]) for (const z of [-SF.z, 0, SF.z]) if (!(z === 0 && x === (SF.x0 + SF.x1) / 2)) sCol.thinInstanceAdd(B.Matrix.Translation(x, SF.h / 2, z));
      const sBeamX = B.MeshBuilder.CreateBox("bBeamX", { width: SF.x1 - SF.x0, height: 0.4, depth: 0.4 }, scene); sBeamX.material = steelBlue;
      const sBeamZ = B.MeshBuilder.CreateBox("bBeamZ", { width: 0.4, height: 0.4, depth: 2 * SF.z }, scene); sBeamZ.material = steelBlue;
      const grate = B.MeshBuilder.CreateBox("grating", { width: 1.6, height: 0.1, depth: 2 * SF.z }, scene); grate.material = M.mat("grateMat", { color: "#8a96a2", metal: true });
      for (let y = 7; y <= SF.h; y += 7.5) {
        for (const z of [-SF.z, SF.z]) sBeamX.thinInstanceAdd(B.Matrix.Translation((SF.x0 + SF.x1) / 2, y, z));
        for (const x of [SF.x0, SF.x1]) { sBeamZ.thinInstanceAdd(B.Matrix.Translation(x, y, 0)); grate.thinInstanceAdd(B.Matrix.Translation(x + (x < bx ? 0.9 : -0.9), y - 0.25, 0)); }
      }
      const brace = B.MeshBuilder.CreateBox("brace", { width: 0.22, height: 10.5, depth: 0.22 }, scene); brace.material = steelBlue;
      for (const x of [SF.x0, SF.x1]) for (let y = 7; y + 7.5 <= SF.h + 0.01; y += 7.5) for (const sg of [-1, 1]) brace.thinInstanceAdd(B.Matrix.RotationX(sg * 0.78).multiply(B.Matrix.Translation(x, y + 3.75, sg * SF.z / 2)));
      PP.info(sCol, "보일러 철골 구조", "보일러는 높이 수십 m 의 거대한 물 끓이는 통이라 철골 구조물에 위에서 매달아 둔다. 뜨거워지면 아래로 늘어나기 때문이다. 층마다 점검 통로가 있다.");
      const sRoof = B.MeshBuilder.CreateBox("bRoof", { width: SF.x1 - SF.x0 + 1, height: 0.6, depth: 2 * SF.z + 1 }, scene); sRoof.position.set(bx, SF.h, 0); sRoof.material = M.mat("bRoofMat", { color: "#4c6b85", spec: 0.3 });
      // 석탄 저장조(벙커) — 미분기 위
      const bunkM = M.mat("bunkerMat", { color: "#8d969e", metal: true });
      for (const z of [-4.5, -1.5, 1.5, 4.5]) {
        const b = B.MeshBuilder.CreateCylinder("bunker", { height: 6, diameter: 2.6, tessellation: 24 }, scene); b.position.set(-34, 18, z); b.material = bunkM;
        const c = B.MeshBuilder.CreateCylinder("bunkerCone", { height: 2.2, diameterTop: 2.6, diameterBottom: 0.5, tessellation: 24 }, scene); c.position.set(-34, 13.9, z); c.material = bunkM;
        PP.makePipe(ctx, "feeder", [V3(-34, 12.8, z), V3(-34, 4.2, z * 0.2 - 1)], 0.2, M.darkSteel, 0.5);
        PP.info(b, "석탄 저장조 (벙커)", "컨베이어로 올라온 석탄을 담아 두었다가 아래 미분기로 조금씩 내려보낸다.");
      }
      const bkFrame = B.MeshBuilder.CreateBox("bunkerBay", { width: 4, height: 0.5, depth: 12 }, scene); bkFrame.position.set(-34, 21.3, 0); bkFrame.material = steelBlue;
      const bkCol = B.MeshBuilder.CreateBox("bunkerCol", { width: 0.4, height: 21, depth: 0.4 }, scene); bkCol.material = steelBlue;
      for (const x of [-35.8, -32.2]) for (const z of [-5.8, 5.8]) bkCol.thinInstanceAdd(B.Matrix.Translation(x, 10.5, z));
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
      const coalT = speck("coalT", "#202226", 6000, (v) => `rgba(${30 + v * 50},${32 + v * 50},${36 + v * 50},.6)`); coalT.uScale = coalT.vScale = 0.3;
      const coalM = M.mat("coalMat", { color: "#ffffff", spec: 0.2 }); coalM.diffuseTexture = coalT;
      const piles = [];
      for (const px of [-58, -46]) {
        const e = PP.extrudeXY(scene, "coalPile", [[-5.2, 0], [5.2, 0], [1.2, 4.6], [-1.2, 4.6]], -18, 10, coalM, coalM);
        const pm = B.Mesh.MergeMeshes([e.side, e.cap], true); pm.position.x = px; pm.material = coalM; piles.push(pm);
        PP.info(pm, "석탄 야적장", "배로 실어 온 석탄을 길게 쌓아 둔 곳. 석탄에 저장된 화학 에너지(수억 년 전 식물이 받은 햇빛 에너지)가 타면서 열로 나온다. 하루에 수천 톤을 태운다.");
      }
      for (const x of [-53, -51]) { const r = B.MeshBuilder.CreateBox("srRail", { width: 0.25, height: 0.2, depth: 30 }, scene); r.position.set(x, 0.1, -4); r.material = M.darkSteel; }
      const sr = new B.TransformNode("stackerReclaimer", scene); sr.position.set(-52, 0, -2);
      const srBase = B.MeshBuilder.CreateBox("srBase", { width: 3.6, height: 2.2, depth: 4 }, scene); srBase.position.y = 1.4; srBase.material = yellow; srBase.parent = sr;
      const srTower = B.MeshBuilder.CreateBox("srTower", { width: 1.4, height: 5, depth: 1.4 }, scene); srTower.position.y = 5; srTower.material = yellow; srTower.parent = sr;
      const boom = new B.TransformNode("srBoomNode", scene); boom.parent = sr; boom.position.y = 6.5;
      const srBoom = B.MeshBuilder.CreateBox("srBoom", { width: 13, height: 0.9, depth: 1.1 }, scene); srBoom.position.x = -6; srBoom.rotation.z = 0.32; srBoom.material = yellow; srBoom.parent = boom;
      const wheel = new B.TransformNode("bucketWheel", scene); wheel.parent = boom; wheel.position.set(-12.2, -2.1, 0);
      const wr = B.MeshBuilder.CreateTorus("wheelRim", { diameter: 3.2, thickness: 0.3, tessellation: 32 }, scene); wr.rotation.x = Math.PI / 2; wr.material = M.mat("wheelMat", { color: "#d0392b", metal: true }); wr.parent = wheel;
      const bucket = B.MeshBuilder.CreateBox("bucket", { width: 0.7, height: 0.6, depth: 0.9 }, scene); bucket.material = M.darkSteel; bucket.parent = wheel;
      for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU; bucket.thinInstanceAdd(B.Matrix.RotationZ(a).multiply(B.Matrix.Translation(1.7 * Math.cos(a), 1.7 * Math.sin(a), 0))); }
      const cw2 = B.MeshBuilder.CreateBox("counterweight", { width: 2.4, height: 1.6, depth: 1.8 }, scene); cw2.position.set(3.4, 6.5, 0); cw2.material = M.mat("cwMat", { color: "#4b5560", spec: 0.3 }); cw2.parent = sr;
      PP.info(srBoom, "스태커 · 리클레이머", "레일 위를 오가며 석탄을 쌓기도 하고(스태커), 붙은 바퀴의 버킷으로 떠내어 컨베이어에 싣기도 하는(리클레이머) 거대한 기계.");
      PP.info(wr, "버킷 휠", "바퀴에 달린 통(버킷)들이 돌며 석탄을 퍼 올린다.");
      // 지붕 덮인 컨베이어 갤러리: 야적장 → 벙커 꼭대기
      const galA = V3(-52, 1.2, 9), galB = V3(-40, 1.2, 9), galC = V3(-34, 22.4, 7.5);
      const galM = M.mat("galleryMat", { color: "#c7cdd2", spec: 0.2 });
      const mkGal = (a, b) => {
        const d = b.subtract(a), L = d.length();
        const g = B.MeshBuilder.CreateBox("gallery", { width: L, height: 1.8, depth: 1.8 }, scene);
        g.position = a.add(b).scale(0.5); g.rotation.y = -Math.atan2(d.z, d.x); g.rotation.z = Math.atan2(d.y, Math.hypot(d.x, d.z)); g.material = galM;
        PP.info(g, "컨베이어 갤러리", "지붕 덮인 긴 통로 속에서 고무 벨트가 석탄을 벙커 꼭대기까지 실어 올린다. 석탄 가루가 날리지 않게 덮어 두었다.");
        return g;
      };
      mkGal(galA, galB); mkGal(galB, galC);

      /* ── 석탄 부두: 바다 · 석탄선 · 하역기 · 하역 컨베이어 ── */
      const harbor = PP.makeWater(ctx, { x0: -250, x1: -87, z0: -90, z1: 90, nx: 90, nz: 80, level: 0.35, deep: "#0b3f63", shallow: "#1f7fa0", alpha: 0.93,
        waves: [{ dir: [1, 0.2], A: 0.18, L: 10, T: 3.4 }, { dir: [0.6, -0.8], A: 0.09, L: 5, T: 2.4, phase: 1 }, { dir: [-0.3, 1], A: 0.05, L: 2.6, T: 1.7, phase: 2.6 }] });
      harbor.mesh.isPickable = true;
      PP.info(harbor.mesh, "바다", "큰 화력 발전소는 석탄을 배로 들여오기 쉽고 냉각수를 얻기 쉬운 바닷가에 짓는다.");
      const quay = B.MeshBuilder.CreateBox("quay", { width: 9, height: 3, depth: 60 }, scene); quay.position.set(-82.5, 0.3, -4); quay.material = M.mat("quayMat", { color: "#b9b4a8" });
      PP.info(quay, "부두 (안벽)", "석탄선이 대어 석탄을 내리는 콘크리트 부두.");
      for (let z = -30; z <= 22; z += 6) { const b = B.MeshBuilder.CreateCylinder("bollard", { height: 0.6, diameter: 0.4 }, scene); b.position.set(-86.6, 2.1, z); b.material = M.darkSteel; }
      // 석탄선
      const ship = new B.TransformNode("coalShip", scene); ship.position.set(-95, -1.2, -4);
      { const hullP = [];
        const prof = [[-21, 0], [-19, 1.6], [18, 1.6], [22, 0.4]];
        const hull = B.MeshBuilder.CreateBox("shipHull", { width: 10, height: 6, depth: 42 }, scene); hull.position.y = 0.6; hull.material = M.mat("hullMat2", { color: "#7a2b25", spec: 0.25 }); hull.parent = ship;
        const top = B.MeshBuilder.CreateBox("shipTopside", { width: 10.1, height: 2.2, depth: 42.1 }, scene); top.position.y = 4.4; top.material = M.mat("topsideMat", { color: "#2f3e4e", spec: 0.3 }); top.parent = ship;
        const bow = B.MeshBuilder.CreateCylinder("shipBow", { height: 8.2, diameter: 10, tessellation: 3 }, scene); bow.rotation.y = Math.PI / 6; bow.scaling.z = 0.8; bow.position.set(0, 1.5, 23.4); bow.material = top.material; bow.parent = ship;
        const house = B.MeshBuilder.CreateBox("shipHouse", { width: 8, height: 7, depth: 5 }, scene); house.position.set(0, 9, -17); house.material = M.white; house.parent = ship;
        const funnel = B.MeshBuilder.CreateCylinder("shipFunnel", { height: 3, diameter: 1.8 }, scene); funnel.position.set(0, 14, -18.5); funnel.material = M.mat("funnelMat", { color: "#c0392b" }); funnel.parent = ship;
        for (let i = 0; i < 5; i++) { const hatch = B.MeshBuilder.CreateBox("hold", { width: 7, height: 0.6, depth: 5.4 }, scene); hatch.position.set(0, 5.7, -9 + i * 7); hatch.material = M.mat("holdMat", { color: "#6b7a59", spec: 0.2 }); hatch.parent = ship;
          const coal = B.MeshBuilder.CreateCylinder("holdCoal", { height: 1.2, diameterTop: 1.5, diameterBottom: 5.2, tessellation: 4 }, scene); coal.rotation.y = Math.PI / 4; coal.position.set(0, 6.3, -9 + i * 7); coal.material = coalM; coal.parent = ship; }
        PP.info(hull, "석탄선 (벌크선)", "외국에서 석탄을 실어 오는 큰 배. 한 척에 석탄 10 ~ 15 만 톤을 싣는다 — 100 만 kW 발전소가 열흘 남짓 태울 양이다."); }
      // 하역기 (부두 레일 위 갠트리)
      const unl = new B.TransformNode("unloader", scene); unl.position.set(-84, 1.8, 4);
      { const up = [];
        for (const dx of [-3, 3]) for (const dz of [-3, 3]) { const l = B.MeshBuilder.CreateBox("ul", { width: 0.6, height: 12, depth: 0.6 }, scene); l.position.set(dx, 6, dz); up.push(l); }
        const beam = B.MeshBuilder.CreateBox("ub", { width: 30, height: 1.4, depth: 1.8 }, scene); beam.position.set(-8, 13, 0); up.push(beam);
        const mh = B.MeshBuilder.CreateBox("umh", { width: 5, height: 3.4, depth: 4 }, scene); mh.position.set(2, 15, 0); up.push(mh);
        const hop = B.MeshBuilder.CreateCylinder("uhop", { height: 3, diameterTop: 4, diameterBottom: 1, tessellation: 4 }, scene); hop.position.set(-1, 9, 0); up.push(hop);
        const u = B.Mesh.MergeMeshes(up, true); u.material = M.mat("unlMat", { color: "#3a6f9e", metal: true }); u.parent = unl;
        PP.info(u, "석탄 하역기", "배 위로 팔을 뻗어 집게(그랩)로 석탄을 퍼 올려 부두의 깔때기에 쏟는다. 시간당 수천 톤을 내린다."); }
      const grabT = new B.TransformNode("grabTrolley", scene); grabT.parent = unl; grabT.position.set(-16, 12, 0);
      const grabLine = B.MeshBuilder.CreateBox("grabLine", { width: 0.06, height: 1, depth: 0.06 }, scene); grabLine.parent = grabT; grabLine.material = M.darkSteel;
      const grab = B.MeshBuilder.CreateSphere("grab", { diameter: 2.2, slice: 0.5 }, scene); grab.rotation.x = Math.PI; grab.parent = grabT; grab.material = yellow;
      PP.info(grab, "그랩 (집게 바가지)", "입을 벌려 석탄 더미에 박힌 뒤 오므려 한 번에 수십 톤을 집어 올린다.");
      const unloadPath = [V3(-84.5, 3.2, 4), V3(-70, 3.2, 12), V3(-52, 1.4, 12)];
      mkGal(V3(-84, 1.8, 6), V3(-70, 1.8, 12)); mkGal(V3(-70, 1.8, 12), V3(-53, 1.2, 10));
      const unloadBelt = new PP.Flow(ctx, { path: unloadPath, count: 50, size: 0.32, color: "#2a2a2a", speed: 3 });
      ctx.label("석탄선", V3(-95, 16, 4), { cls: "big" });
      ctx.label("석탄 하역기", V3(-90, 17, 4));

      const trestle = B.MeshBuilder.CreateBox("trestle", { width: 0.35, height: 1, depth: 1.4 }, scene); trestle.material = steelBlue;
      for (let k = 1; k < 5; k++) { const p = B.Vector3.Lerp(galB, galC, k / 5); trestle.thinInstanceAdd(B.Matrix.Scaling(1, p.y - 0.9, 1).multiply(B.Matrix.Translation(p.x, (p.y - 0.9) / 2, p.z))); }
      const coalBelt = new PP.Flow(ctx, { path: [galA.add(V3(0, 0.3, 0)), galB.add(V3(0, 0.3, 0)), galC.add(V3(0, 0.3, 0))], count: 70, size: 0.32, color: "#2a2a2a", speed: 3 });
      ctx.label("석탄 야적장", V3(-58, 5.4, -14));
      ctx.label("스태커·리클레이머", V3(-52, 8.6, -2));
      ctx.label("컨베이어", V3(-38, 13, 8));
      ctx.label("석탄 저장조", V3(-34, 21.8, -6));
      const mill = B.MeshBuilder.CreateCylinder("mill", { height: 4, diameter: 3, tessellation: 20 }, scene);
      mill.position.set(-34, 2, -1); mill.material = M.mat("millMat", { color: "#6a7f8f", spec: 0.3 });
      PP.info(mill, "미분기", "석탄을 밀가루처럼 곱게 갈아 공기에 실어 버너로 보낸다. 가루가 고울수록 빨리, 완전히 탄다.");
      const coalPath = [V3(-34, 4, -1), V3(-34, 6, -1), V3(-30.5, 6, -1), V3(-30.5, 5.5, 0), V3(bx - bw / 2 - 1, 5.5, 0)];
      PP.makePipe(ctx, "coalPipe", coalPath, 0.35, M.mat("pipeGlassGrey", { color: "#c8d2da", alpha: 0.35 }));
      const coalFlow = new PP.Flow(ctx, { path: PP.roundPath(coalPath, 1.2), count: 40, size: 0.2, color: "#3a3a3a", speed: 3 });
      ctx.label("미분기", V3(-34, 4.6, -1));
      // 배연 처리: 보일러 → 공기 예열기 → 전기 집진기 → 유인 송풍기 → 탈황 흡수탑 → 굴뚝
      const SX = bx - 1, SZ = 30, SHH = 58;
      const sprof = [];
      for (let i = 0; i <= 12; i++) { const t = i / 12; sprof.push(V3(lerp(3.6, 2.0, Math.pow(t, 0.8)) + (t < 0.05 ? 0.7 * (1 - t / 0.05) : 0), t * SHH, 0)); }
      const stack = B.MeshBuilder.CreateLathe("stack", { shape: sprof, tessellation: 48, cap: B.Mesh.NO_CAP }, scene);
      stack.position.set(SX, 0, SZ); stack.material = M.mat("stackMat", { color: "#d9d4cc", spec: 0.1 });
      const bandM = M.mat("bandMat", { color: "#c0392b", spec: 0.2 }), whiteM = M.mat("bandWhite", { color: "#f3f3f3", spec: 0.2 });
      for (let k = 0; k < 4; k++) { const y0 = SHH - 2 - k * 2.4, r = lerp(3.6, 2.0, Math.pow(y0 / SHH, 0.8)) + 0.05; const b = B.MeshBuilder.CreateCylinder("band", { height: 2.4, diameter: 2 * r, tessellation: 48 }, scene); b.position.set(SX, y0 - 1.2, SZ); b.material = k % 2 ? whiteM : bandM; }
      for (const py of [24, 42]) { const r = lerp(3.6, 2.0, Math.pow(py / SHH, 0.8)); const pl = B.MeshBuilder.CreateTorus("stackPlatform", { diameter: 2 * r + 1.2, thickness: 0.5, tessellation: 48 }, scene); pl.position.set(SX, py, SZ); pl.material = M.darkSteel; }
      const aviM = M.mat("stackAvi", { color: "#550000", emissive: "#ff2010", unique: true });
      for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU; const l = B.MeshBuilder.CreateSphere("stackLamp", { diameter: 0.5, segments: 8 }, scene); l.position.set(SX + 2.15 * Math.cos(a), SHH - 0.4, SZ + 2.15 * Math.sin(a)); l.material = aviM; }
      PP.info(stack, "굴뚝", "높이 150 m 가 넘는 콘크리트 굴뚝. 걸러 낸 연소 가스를 높이 내보내 넓게 퍼지게 한다. 이 기체에는 이산화 탄소가 많이 들어 있다 — 화력 발전의 가장 큰 단점.");
      // 공기 예열기
      const aph = B.MeshBuilder.CreateCylinder("airHeater", { height: 3.2, diameter: 4.6, tessellation: 32 }, scene); aph.position.set(bx, 15, 9.5); aph.material = M.mat("aphMat", { color: "#8f8577", metal: true });
      PP.info(aph, "공기 예열기", "굴뚝으로 나가는 뜨거운 연소 가스의 열로 버너에 넣을 공기를 미리 데운다. 천천히 도는 열교환 원판이 가스 쪽에서 열을 받아 공기 쪽에 넘겨준다.");
      // 전기 집진기 (호퍼 · 정류기 집)
      const espM = M.mat("espMat", { color: "#8ea0ad", spec: 0.3 });
      const esp = B.MeshBuilder.CreateBox("esp", { width: 10, height: 8, depth: 7 }, scene); esp.position.set(bx - 1, 9.5, 18); esp.material = espM;
      const hop = B.MeshBuilder.CreateCylinder("espHopper", { height: 3.4, diameterTop: 3.2, diameterBottom: 0.6, tessellation: 4 }, scene); hop.material = espM;
      for (const dx of [-3.4, 0, 3.4]) for (const dz of [-1.7, 1.7]) hop.thinInstanceAdd(B.Matrix.RotationY(Math.PI / 4).multiply(B.Matrix.Translation(bx - 1 + dx, 3.8, 18 + dz)));
      const espLeg = B.MeshBuilder.CreateBox("espLeg", { width: 0.4, height: 5.5, depth: 0.4 }, scene); espLeg.material = steelBlue;
      for (const dx of [-4.8, 0, 4.8]) for (const dz of [-3.3, 3.3]) espLeg.thinInstanceAdd(B.Matrix.Translation(bx - 1 + dx, 2.75, 18 + dz));
      const tr = B.MeshBuilder.CreateBox("espTR", { width: 1.4, height: 1, depth: 1.4 }, scene); tr.material = M.mat("trMat", { color: "#d5d9de", spec: 0.3 });
      for (const dx of [-3.4, 0, 3.4]) tr.thinInstanceAdd(B.Matrix.Translation(bx - 1 + dx, 14, 18));
      PP.info(esp, "전기 집진기", "연소 가스가 높은 전압의 전극 사이를 지날 때 먼지 알갱이가 전하를 띠어 판에 달라붙는다. 판을 두드려 떨어진 재(비산재)는 아래 깔때기(호퍼)로 모아 시멘트 원료로 쓴다. 먼지를 99.9 % 이상 걸러 낸다.");
      // 유인 송풍기
      const fan = B.MeshBuilder.CreateCylinder("idFan", { height: 1.6, diameter: 4, tessellation: 32 }, scene); fan.rotation.x = Math.PI / 2; fan.position.set(bx + 6.5, 2.6, 22.5); fan.material = M.mat("fanMat", { color: "#3d6e9a", spec: 0.4 });
      const fanMotor = B.MeshBuilder.CreateBox("idFanMotor", { width: 2, height: 1.8, depth: 1.8 }, scene); fanMotor.position.set(bx + 6.5, 1.4, 20.4); fanMotor.material = M.mat("fanMat", {});
      PP.info(fan, "유인 송풍기", "보일러 안을 대기압보다 조금 낮게 유지하도록 연소 가스를 빨아내어 탈황 설비와 굴뚝으로 보낸다.");
      // 탈황 흡수탑
      const fgd = B.MeshBuilder.CreateCylinder("fgd", { height: 22, diameter: 7.2, tessellation: 40 }, scene); fgd.position.set(bx + 12, 11, 28); fgd.material = M.mat("fgdMat", { color: "#cfd6dc", spec: 0.3 });
      const fgdTop = B.MeshBuilder.CreateCylinder("fgdTop", { height: 2, diameterTop: 2, diameterBottom: 7.2, tessellation: 40 }, scene); fgdTop.position.set(bx + 12, 23, 28); fgdTop.material = fgd.material;
      for (const y of [8, 12, 16]) { const r = B.MeshBuilder.CreateTorus("sprayHeader", { diameter: 7.6, thickness: 0.3, tessellation: 40 }, scene); r.position.set(bx + 12, y, 28); r.material = M.darkSteel; }
      const lime = B.MeshBuilder.CreateCylinder("limeTank", { height: 6, diameter: 3.4, tessellation: 24 }, scene); lime.position.set(bx + 18, 3, 22); lime.material = M.mat("limeMat", { color: "#e9ece6", spec: 0.2 });
      PP.info(fgd, "탈황 흡수탑", "연소 가스에 석회석을 푼 물(석회석 슬러리)을 비처럼 뿌려 황산화물(SO₂)을 붙잡는다. 산성비의 원인을 없애는 설비이며, 부산물로 석고(석고 보드 원료)가 나온다.");
      PP.info(lime, "석회석 슬러리 탱크", "탈황에 쓰는 석회석 가루를 물에 푼 것을 담아 둔다.");
      // 연소 가스 덕트 (흐르는 연기 무늬)
      const flue1 = PP.makeFluidPipe(ctx, "flue1", [V3(bx, bh + 0.5, 3), V3(bx, bh + 3, 3), V3(bx, bh + 3, 9.5), V3(bx, 16.6, 9.5)], { radius: 1.3, steam: true, color: "#8c8c8c", glass: "#7d8790", speed: 2.4, round: 1.6 });
      const flue2 = PP.makeFluidPipe(ctx, "flue2", [V3(bx, 13.4, 9.5), V3(bx, 11, 11.5), V3(bx - 1, 11, 14.5)], { radius: 1.2, steam: true, color: "#8c8c8c", glass: "#7d8790", speed: 2.4, round: 1.2 });
      const flue3 = PP.makeFluidPipe(ctx, "flue3", [V3(bx + 4, 9.5, 18), V3(bx + 6.5, 6, 20), V3(bx + 6.5, 3.4, 21.7)], { radius: 1.0, steam: true, color: "#9a9a9a", glass: "#7d8790", speed: 2.4, round: 1.0 });
      const flue4 = PP.makeFluidPipe(ctx, "flue4", [V3(bx + 6.5, 2.6, 23.3), V3(bx + 6.5, 2.6, 26), V3(bx + 8.4, 4, 28)], { radius: 1.0, steam: true, color: "#a9a9a9", glass: "#7d8790", speed: 2.4, round: 1.0 });
      const flue5 = PP.makeFluidPipe(ctx, "flue5", [V3(bx + 12, 24, 28), V3(bx + 12, 27, 28), V3(SX + 2.6, 27, SZ), V3(SX + 1.6, 22, SZ)], { radius: 1.0, steam: true, color: "#d8dde2", glass: "#7d8790", speed: 2.4, round: 1.4 });
      const flues = [flue1, flue2, flue3, flue4, flue5];
      const smoke = PP.particles(ctx, {
        emitter: V3(SX, SHH + 0.3, SZ), min: V3(-1, 0, -1), max: V3(1, 0, 1), capacity: 600, rate: 30, tex: ctx.cloud || (ctx.cloud = PP.cloudTexture(scene)), spin: 0.3,
        minSize: 2, maxSize: 3.6, grow: 2.6, minLife: 3, maxLife: 6, c1: "#eef1f4b0", c2: "#d8dde2a0", dead: "#d0d5da00",
        d1: V3(0.2, 1, -0.1), d2: V3(0.8, 1.5, 0.3), p0: 1.5, p1: 2.5,
      });
      ctx.label("굴뚝", V3(SX, SHH + 1.5, SZ));
      ctx.label("공기 예열기", V3(bx - 2.6, 16.6, 9.5));
      ctx.label("전기 집진기", V3(bx - 1, 15.4, 14.5));
      ctx.label("유인 송풍기", V3(bx + 6.5, 4.8, 22.5));
      ctx.label("탈황 흡수탑", V3(bx + 12, 24.5, 28));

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

      /* ── 탈질 설비(SCR) · 암모니아 탱크 ── */
      { const scr = B.MeshBuilder.CreateBox("scr", { width: 6.4, height: 6.4, depth: 4.4 }, scene); scr.position.set(bx, 21.4, 9.5);
        scr.material = M.mat("scrMat", { color: "#c6ced6", alpha: 0.35, spec: 0.4 }); scr.metadata = { noShadow: true, noOcclude: true };
        const cat = B.MeshBuilder.CreateBox("catalyst", { width: 6, height: 0.7, depth: 4 }, scene); cat.material = M.mat("catMat", { color: "#4f5d52", spec: 0.1 });
        for (const y of [19.4, 21.4, 23.4]) cat.thinInstanceAdd(B.Matrix.Translation(bx, y, 9.5));
        PP.info(scr, "탈질 설비 (SCR)", "연소 가스에 암모니아를 뿌린 뒤 벌집 모양 촉매층을 지나게 하여 질소 산화물(NOx)을 질소와 물로 바꾼다. 미세 먼지와 산성비의 원인을 줄인다.");
        PP.info(cat, "촉매층", "벌집처럼 작은 구멍이 수없이 뚫린 판. 넓은 표면에서 질소 산화물과 암모니아가 반응한다.");
        const nh3 = B.MeshBuilder.CreateCapsule("nh3Tank", { radius: 1.5, height: 8, orientation: B.Vector3.Right(), tessellation: 20 }, scene); nh3.position.set(bx - 10, 2, 22); nh3.material = M.white;
        PP.info(nh3, "암모니아 탱크", "탈질 설비에 뿌릴 암모니아(또는 요소수)를 저장한다.");
        PP.makePipe(ctx, "nh3Pipe", [V3(bx - 10, 3.6, 22), V3(bx - 10, 21.4, 22), V3(bx - 3.2, 21.4, 11)], 0.12, M.mat("nh3PipeMat", { color: "#d6c34a", metal: true }), 1);
        ctx.label("탈질 설비 (SCR)", V3(bx - 3.6, 25, 9.5)); }

      /* ── 회(재) 저장소 · 트럭 ── */
      { const silo = B.MeshBuilder.CreateCylinder("ashSilo", { height: 12, diameter: 5, tessellation: 32 }, scene); silo.position.set(bx - 10, 9, 13); silo.material = M.mat("siloMat", { color: "#d9d4cc", spec: 0.2 });
        const cone = B.MeshBuilder.CreateCylinder("ashCone", { height: 2.4, diameterTop: 5, diameterBottom: 1, tessellation: 32 }, scene); cone.position.set(bx - 10, 1.8, 13); cone.material = silo.material;
        const legs = B.MeshBuilder.CreateBox("ashLeg", { width: 0.4, height: 3, depth: 0.4 }, scene); legs.material = steelBlue;
        for (const [dx, dz] of [[-2, -2], [2, -2], [2, 2], [-2, 2]]) legs.thinInstanceAdd(B.Matrix.Translation(bx - 10 + dx, 1.5, 13 + dz));
        PP.info(silo, "비산재 저장소", "전기 집진기가 모은 재(비산재)를 모아 둔다. 시멘트·콘크리트 원료로 팔려 다시 쓰인다.");
        PP.makePipe(ctx, "ashPipe", [V3(bx - 1, 2.2, 18), V3(bx - 6, 2.2, 18), V3(bx - 6, 15.5, 15), V3(bx - 9, 15.5, 13)], 0.14, M.darkSteel, 0.8);
        const truck = new B.TransformNode("ashTruck", scene); truck.position.set(bx - 10, 0, 13);
        const tk = B.MeshBuilder.CreateCylinder("truckTank", { height: 5, diameter: 2 }, scene); tk.rotation.x = Math.PI / 2; tk.position.set(0, 1.9, 0); tk.parent = truck; tk.material = M.mat("truckTankMat", { color: "#e6e9ec", metal: true });
        const cab = B.MeshBuilder.CreateBox("truckCab", { width: 2.2, height: 2, depth: 1.8 }, scene); cab.position.set(0, 1.6, 3.4); cab.parent = truck; cab.material = M.mat("truckCabMat", { color: "#2f6fb0", spec: 0.4 });
        for (const z of [-1.8, 1.4, 3.6]) for (const x of [-1, 1]) { const w = B.MeshBuilder.CreateCylinder("wheel", { height: 0.4, diameter: 0.9 }, scene); w.rotation.z = Math.PI / 2; w.position.set(x, 0.45, z); w.parent = truck; w.material = M.mat("tireMat", { color: "#1a1a1a" }); }
        ctx.label("비산재 저장소", V3(bx - 10, 16, 13)); }

      let burnerFlames = [];
      /* ── 고압 급수 가열기 · 주증기 밸브 · 버너 불꽃 ── */
      { const fwh = B.MeshBuilder.CreateCapsule("fwHeater", { radius: 0.85, height: 6.5, orientation: B.Vector3.Forward(), tessellation: 20 }, scene); fwh.material = M.steel;
        for (let i = 0; i < 3; i++) { const c = i ? fwh.createInstance("fwh" + i) : fwh; c.position.set(-15, 1.6 + i * 2.1, -2); }
        PP.info(fwh, "고압 급수 가열기", "터빈 중간에서 뽑아낸 증기로 보일러에 들어갈 물을 미리 데운다. 이미 일을 한 증기의 남은 열을 다시 쓰므로 연료가 덜 든다(재생 사이클).");
        const ext = PP.makePipe(ctx, "extSteam", [V3(-3, AX + 1.8, -1.5), V3(-3, AX + 1.8, -4.5), V3(-15, AX + 1.8, -4.5), V3(-15, 6.6, -4.5), V3(-15, 6.4, -2)], 0.18, M.mat("extMat", { color: "#c98a6a", metal: true }), 0.6);
        void ext;
        ctx.label("급수 가열기", V3(-15, 7.6, -2));
        for (const dz of [-0.9, 0.9]) {
          const vb = B.MeshBuilder.CreateCylinder("msValve", { height: 1.6, diameter: 1.4, tessellation: 20 }, scene); vb.position.set(-6.4 + dz * 1.5, AX + 4.6, 0); vb.material = M.mat("valveBody", { color: "#5d6873", metal: true });
          const act = B.MeshBuilder.CreateBox("msAct", { width: 0.9, height: 1.4, depth: 0.9 }, scene); act.position.set(-6.4 + dz * 1.5, AX + 6.1, 0); act.material = M.mat("valveAct", { color: "#3d6e9a", spec: 0.4 });
          PP.info(vb, dz < 0 ? "주증기 정지 밸브" : "주증기 조절 밸브", dz < 0 ? "비상시 순식간에 닫혀 터빈으로 가는 증기를 끊는다(과속 방지)." : "열고 닫는 정도로 터빈에 들어가는 증기량을 조절해 출력과 회전수(3600 rpm)를 맞춘다.");
        }
        ctx.label("주증기 밸브", V3(-6.4, AX + 7.4, 0));
        const turb = set.turb;
        const secM = [M.mat("hpBand", { color: "#c0392b", spec: 0.3 }), M.mat("ipBand", { color: "#e6a23c", spec: 0.3 }), M.mat("lpBand", { color: "#2f6fb0", spec: 0.3 })];
        [[-6.4, -3.2, 0], [-3.2, 0.6, 1], [0.6, 5.3, 2]].forEach(([xa, xb, k]) => {
          const xm = (xa + xb) / 2, r = turb.rOut(xm) + 0.5;
          const band = B.MeshBuilder.CreateTorus("secBand", { diameter: 2 * r, thickness: 0.18, tessellation: 48 }, scene); band.rotation.z = Math.PI / 2; band.position.set(xa + 0.15, AX, 0); band.material = secM[k];
          ctx.label(["고압 (HP)", "중압 (IP)", "저압 (LP)"][k], V3(xm, AX + r + 0.6, -0.8), { cls: ["hot", "val", "cool"][k] });
        });
        // 버너마다 뿜어 나오는 불꽃
        burnerFlames = [[4, -2], [4, 2], [7, -2], [7, 2]].map(([y, z]) => PP.particles(ctx, { emitter: V3(bx - bw / 2 + 0.4, y, z), min: V3(0, -0.2, -0.2), max: V3(0.2, 0.2, 0.2), capacity: 500, rate: 0,
          minSize: 0.5, maxSize: 1.3, minLife: 0.25, maxLife: 0.6, add: true, c1: "#fff1a8ff", c2: "#ff7a2acc", dead: "#40100000", d1: V3(1, -0.1, -0.15), d2: V3(1, 0.25, 0.15), p0: 7, p1: 11 })); }

      /* ── 개폐소: 차단기 · 단로기 · 철골 가대 ── */
      { const sx = 27, sz = -3, por = M.mat("porcelain", { color: "#7a4a32", spec: 0.6 });
        const gp = [];
        for (const x of [sx - 4, sx + 4]) for (const z of [sz - 5, sz + 5]) { const c = B.MeshBuilder.CreateBox("swCol", { width: 0.35, height: 11, depth: 0.35 }, scene); c.position.set(x, 5.5, z); gp.push(c); }
        for (const x of [sx - 4, sx + 4]) { const b = B.MeshBuilder.CreateBox("swBeam", { width: 0.35, height: 0.35, depth: 10.4 }, scene); b.position.set(x, 11, sz); gp.push(b); }
        const gantry = B.Mesh.MergeMeshes(gp, true); gantry.material = M.steel;
        PP.info(gantry, "개폐소", "변압기에서 나온 높은 전압의 전기를 송전선에 잇거나 끊는 곳. 사고가 나면 차단기가 순식간에 전류를 끊는다.");
        for (let i = 0; i < 3; i++) {
          const z = sz - 2.4 + i * 2.4;
          const cb = B.MeshBuilder.CreateCylinder("breaker", { height: 3, diameter: 0.6 }, scene); cb.position.set(sx, 2.2, z); cb.material = por;
          const tank = B.MeshBuilder.CreateBox("breakerBase", { width: 1.2, height: 0.7, depth: 0.9 }, scene); tank.position.set(sx, 0.35, z); tank.material = M.mat("breakerBaseMat", { color: "#8a96a2", metal: true });
          PP.info(cb, "차단기", "사고로 큰 전류가 흐르면 0.05 초 안에 회로를 끊어 설비를 지킨다. 속에 SF₆ 가스를 넣어 불꽃(아크)을 끈다.");
          for (const dx of [-2.2, 2.2]) { const ds = B.MeshBuilder.CreateCylinder("disconnector", { height: 2.4, diameter: 0.3 }, scene); ds.position.set(sx + dx, 1.9, z); ds.material = por; }
        }
        ctx.label("개폐소 (차단기)", V3(sx, 12, sz)); }

      /* ── 재열기: 고압 터빈 → 보일러(재열기) → 중압 터빈 ── */
      let rhCold, rhHot;
      { const rx = bx + bw / 2;
        const rh = [V3(rx - 0.3, 15.6, -3), V3(bx + 3.9, 15.6, -3)];
        for (let i = 0; i < 9; i++) {
          const x = bx + 3.6 - i * 0.85, zA = i % 2 ? 2.5 : -2.5;
          rh.push(V3(x, 15.0, zA), V3(x, 12.2, zA), V3(x - 0.42, 12.2, -zA), V3(x - 0.42, 15.0, -zA));
        }
        rh.push(V3(bx - 4.1, 15.6, 3), V3(rx - 0.3, 15.6, 3));
        const rhm = B.MeshBuilder.CreateTube("reheater", { path: PP.roundPath(rh, 0.3, 3), radius: 0.13, tessellation: 8 }, scene);
        rhm.material = shMat;
        PP.info(rhm, "재열기", "고압 터빈에서 일을 하고 식어 나온 증기(약 350 °C)를 보일러로 다시 데려와 약 540 °C 로 한 번 더 데운다. 다시 뜨거워진 증기가 중압·저압 터빈에서 일을 하므로 효율이 높아지고, 저압 터빈 끝에서 증기가 물방울로 너무 많이 맺히는 것도 막는다.");
        rhCold = PP.makeFluidPipe(ctx, "coldReheat", [V3(-4.0, AX + 1.0, -1.2), V3(-4.0, AX + 1.0, -3.0), V3(-4.0, 17.5, -3.0), V3(rx + 1.5, 17.5, -3.0), V3(rx + 1.5, 15.6, -3.0), V3(rx - 0.3, 15.6, -3.0)],
          { radius: 0.45, steam: true, color: "#e9e4dc", glass: "#a7b3bd", speed: 2.6, round: 0.9 });
        rhHot = PP.makeFluidPipe(ctx, "hotReheat", [V3(rx - 0.3, 15.6, 3.0), V3(rx + 1.5, 15.6, 3.0), V3(rx + 1.5, 18.2, 3.0), V3(-2.2, 18.2, 3.0), V3(-2.2, AX + 1.0, 3.0), V3(-2.2, AX + 1.0, 1.2)],
          { radius: 0.45, steam: true, color: "#ffffff", glass: "#c99d8c", speed: 3.0, round: 0.9 });
        PP.info(rhCold.mesh, "저온 재열관", "고압 터빈에서 나온 증기(약 350 °C, 4 MPa)를 보일러의 재열기로 되돌려 보내는 관.");
        PP.info(rhHot.mesh, "고온 재열관", "재열기에서 다시 540 °C 로 데운 증기를 중압 터빈 입구로 보내는 관.");
        ctx.label("재열기", V3(bx + 2.6, 12.4, -3.2), { cls: "hot", maxDist: 70 });
        ctx.label("고압 터빈에서 나온 증기 → 재열기", V3(-9, 18.4, -3), { maxDist: 60 });
        ctx.label("다시 데운 증기 → 중압 터빈", V3(-9, 19.1, 3), { cls: "hot", maxDist: 60 }); }

      /* ── 자연 순환: 드럼 → 강수관(물이 내려감) → 아래 헤더 → 수관(끓으며 올라감) → 드럼 ── */
      const downcomers = [], riseFx = [];
      { for (const sx of [-3, 3]) {
          const d = PP.makeFluidPipe(ctx, "downcomer", [V3(bx + sx, dY - 0.4, dZ + 1.0), V3(bx + sx, dY - 0.4, bw / 2 + 0.9), V3(bx + sx, 0.9, bw / 2 + 0.9), V3(bx + sx, 0.9, bw / 2 - 0.5)],
            { radius: 0.32, color: "#2a86d8", glass: "#8fa3b3", speed: 1.8, round: 0.8 });
          PP.info(d.mesh, "강수관", "증기 드럼의 물이 화로 바깥의 굵은 관으로 내려간다. 바깥 관 속 물은 차고 무겁고, 화로 벽 수관 속은 끓어서 거품이 섞여 가볍다. 이 무게 차이만으로 물이 저절로 돈다 — 자연 순환.");
          downcomers.push(d);
        }
        const hdr = B.MeshBuilder.CreateTube("lowerHeader", { path: [V3(bx - bw / 2 + 0.5, 0.9, -bw / 2 + 0.5), V3(bx - bw / 2 + 0.5, 0.9, bw / 2 - 0.5), V3(bx + bw / 2 - 0.5, 0.9, bw / 2 - 0.5), V3(bx + bw / 2 - 0.5, 0.9, -bw / 2 + 0.5)], radius: 0.3, tessellation: 12, cap: B.Mesh.CAP_ALL }, scene);
        hdr.material = M.darkSteel;
        PP.info(hdr, "아래 헤더", "강수관으로 내려온 물을 화로 벽의 수많은 수관에 고루 나누어 주는 굵은 관.");
        const wallFx = [[V3(bx, 1.4, bw / 2 - 0.75), V3(-bw / 2 + 0.6, 0, -0.05), V3(bw / 2 - 0.6, 0, 0.05)],
          [V3(bx - bw / 2 + 0.75, 1.4, 0), V3(-0.05, 0, -bw / 2 + 0.6), V3(0.05, 0, bw / 2 - 0.6)],
          [V3(bx + bw / 2 - 0.75, 1.4, 0), V3(-0.05, 0, -bw / 2 + 0.6), V3(0.05, 0, bw / 2 - 0.6)]];
        for (const [em, mn, mx] of wallFx) riseFx.push(PP.particles(ctx, { emitter: em, min: mn, max: mx, capacity: 360, rate: 0, minSize: 0.08, maxSize: 0.2, minLife: 2.4, maxLife: 3.6,
          c1: "#ffffffd0", c2: "#cfeeffb0", dead: "#ffffff00", d1: V3(0, 1, 0), d2: V3(0, 1, 0), p0: 4.5, p1: 6.5 }));
        ctx.label("강수관 (물이 내려감)", V3(bx + 3, 9, bw / 2 + 1.2), { cls: "cool", maxDist: 70 }); }

      /* ── 터빈 날개 확대 모형: 고정 날개(노즐) + 회전 날개 한 단을 펼쳐 본 단면 ── */
      const bladeLab = (() => {
        const L0 = V3(40, 11.2, 16);
        const node = new B.TransformNode("bladeLab", scene); node.position.copyFrom(L0);
        const NX0 = -4.2, NX1 = -1.2, RX0 = 0, RX1 = 2.6, XIN = -7.6, XOUT = 5.2, YB = 3.3;
        const PN = (2 * YB) / 5, PR = (2 * YB) / 7;
        const aN0 = 0, aN1 = -1.15, aR0 = -0.84, aR1 = 0.84;
        // 날개 단면 만들기: 꺾인 중심선 + 두께
        const camber = (c, a0, a1, N = 40) => {
          const pts = [[0, 0]]; let x = 0, y = 0;
          for (let k = 1; k <= N; k++) { const t = (k - 0.5) / N, a = lerp(a0, a1, t); x += Math.cos(a); y += Math.sin(a); pts.push([x, y]); }
          const sc = c / x; return pts.map(([px, py], k) => ({ x: px * sc, y: py * sc, t: k / N, a: lerp(a0, a1, k / N) }));
        };
        const bladePoly = (cl, tMax) => {
          const up = [], lo = [];
          for (const p of cl) {
            const th = Math.max(0.035, tMax * Math.sin(Math.PI * Math.min(1, Math.pow(p.t, 0.55) * 0.98 + 0.01)));
            const nx = -Math.sin(p.a), ny = Math.cos(p.a);
            up.push([p.x + nx * th / 2, p.y + ny * th / 2]); lo.push([p.x - nx * th / 2, p.y - ny * th / 2]);
          }
          return up.concat(lo.reverse());
        };
        const clN = camber(NX1 - NX0, aN0, aN1), clR = camber(RX1 - RX0, aR0, aR1);
        const table = (cl) => (x) => { // x(0..c) → [중심선 y, 각도, 0..1]
          if (x <= 0) return [0, cl[0].a, 0]; for (let k = 1; k < cl.length; k++) if (cl[k].x >= x) { const u = (x - cl[k - 1].x) / (cl[k].x - cl[k - 1].x); return [lerp(cl[k - 1].y, cl[k].y, u), lerp(cl[k - 1].a, cl[k].a, u), lerp(cl[k - 1].t, cl[k].t, u)]; }
          const e = cl[cl.length - 1]; return [e.y, e.a, 1]; };
        const tabN = table(clN), tabR = table(clR);
        const capN = M.mat("nozCap", { color: "#9fb4c6", spec: 0.4, emissive: "#18222c" }), sideN = M.mat("nozSide", { color: "#8a9aa8", metal: true });
        const capR = M.mat("rotCap", { color: "#f0c060", spec: 0.5, emissive: "#3a2808" }), sideR = M.mat("rotSide", { color: "#c9a24a", metal: true });
        const mkBlade = (nm, poly, sideM, capM) => { const e = PP.extrudeXY(scene, nm, poly, -1.0, 1.0, sideM, capM); return [e.side, e.cap]; };
        // 고정 날개(노즐) — 움직이지 않는다
        const nozPoly = bladePoly(clN, 0.42).map(([x, y]) => [x + NX0, y]);
        const nozRow = new B.TransformNode("nozRow", scene); nozRow.parent = node;
        const yOffN = -clN[clN.length - 1].y / 2;
        const nozMeshes = mkBlade("nozBlade", nozPoly, sideN, capN);
        for (const m of nozMeshes) { m.parent = nozRow; m.position.y = yOffN; for (let k = -2; k <= 2; k++) if (k) m.thinInstanceAdd(B.Matrix.Translation(0, k * PN, 0)); m.thinInstanceAdd(B.Matrix.Identity()); }
        // 회전 날개 — 아래(−y)쪽으로 움직인다 (실제로는 축 둘레를 도는 날개를 평평하게 펼친 것)
        const rotPoly = bladePoly(clR, 0.5).map(([x, y]) => [x + RX0, y]);
        const rotRow = new B.TransformNode("rotRow", scene); rotRow.parent = node;
        const rotMeshes = mkBlade("rotBlade", rotPoly, sideR, capR), NRB = 9;
        const rotBuf = new Float32Array(16 * NRB);
        for (const m of rotMeshes) { m.parent = rotRow; m.thinInstanceSetBuffer("matrix", rotBuf, 16, false); m.alwaysSelectAsActiveMesh = true; }
        PP.info(nozMeshes[1], "고정 날개 (노즐)", "케이스에 붙어 움직이지 않는 날개. 날개 사이 통로가 휘면서 좁아져, 증기가 지나며 압력이 떨어지는 대신 속도가 매우 빨라지고(초속 수백 m) 회전 날개 쪽으로 비스듬히 뿜어진다. 열에너지 → 증기의 운동 에너지.");
        PP.info(nozMeshes[0], "고정 날개 (노즐)", "증기의 압력을 속도로 바꾸어 회전 날개 쪽으로 비스듬히 뿜어 준다.");
        PP.info(rotMeshes[1], "회전 날개 (버킷)", "축에 붙어 도는 날개. 빠른 증기가 오목한 면에 부딪혀 방향이 거의 반대로 꺾이면서 날개를 민다(작용 반작용). 증기는 속도를 잃고, 그 운동 에너지가 축을 돌리는 일이 된다.");
        PP.info(rotMeshes[0], "회전 날개 (버킷)", "증기의 방향이 꺾일 때 생기는 힘으로 날개가 밀려 축이 돈다.");
        // 위아래 덮개(케이스·축 쪽 링을 펼친 것)
        const shroudM = M.mat("labShroud", { color: "#4a5866", metal: true });
        for (const sy of [-1, 1]) {
          const b = B.MeshBuilder.CreateBox("labShroud", { width: XOUT - XIN, height: 1.3, depth: 2.6 }, scene); b.parent = node; b.position.set((XIN + XOUT) / 2, sy * (YB + 0.65), 0); b.material = shroudM;
          PP.info(b, sy > 0 ? "터빈 케이스 (펼친 것)" : "회전축 쪽 (펼친 것)", "실제 터빈에서는 날개들이 축 둘레에 빙 둘러 붙어 있다. 그 고리를 잘라 평평하게 펼쳐 놓은 모형이라, 회전 날개가 위아래로 미끄러지듯 움직인다.");
        }
        const back = B.MeshBuilder.CreatePlane("labBack", { width: XOUT - XIN + 0.4, height: 2 * YB + 2.6 }, scene); back.parent = node; back.position.set((XIN + XOUT) / 2, 0, 1.25); back.material = M.mat("labBackMat", { color: "#16324b", spec: 0 }); back.isPickable = false;
        const ped = B.MeshBuilder.CreateBox("labPed", { width: XOUT - XIN + 8, height: 1.6, depth: 5 }, scene); ped.position.set(L0.x + 3, 0.8, L0.z); ped.material = M.mat("afPedMat2", { color: "#2c3a48", spec: 0.3 });
        for (const sx of [XIN + 0.6, XOUT - 0.6]) { const p = B.MeshBuilder.CreateBox("labPost", { width: 0.5, height: L0.y - YB - 1.3 - 1.6, depth: 0.5 }, scene); p.position.set(L0.x + sx, 1.6 + (L0.y - YB - 1.3 - 1.6) / 2, L0.z); p.material = shroudM; }
        PP.info(ped, "터빈 날개 확대 모형", "고압 터빈의 한 단(고정 날개 한 줄 + 회전 날개 한 줄)을 크게 키워 펼친 모형. 알갱이 색은 증기의 빠르기(파랑 → 느림, 주황 → 빠름).");
        // 압력·속도 그래프 판 (축 방향 위치를 모형과 맞춤)
        const GW = XOUT - XIN, GH = 2.6, gT = new B.DynamicTexture("labGraph", { width: 1300, height: 260 }, scene, true);
        { const g = gT.getContext(), W = 1300, H = 260, X = (x) => ((x - XIN) / GW) * W;
          g.fillStyle = "#0e1e2c"; g.fillRect(0, 0, W, H);
          g.fillStyle = "rgba(140,170,200,.16)"; g.fillRect(X(NX0), 0, X(NX1) - X(NX0), H); g.fillStyle = "rgba(240,190,90,.16)"; g.fillRect(X(RX0), 0, X(RX1) - X(RX0), H);
          g.font = "bold 26px sans-serif"; g.fillStyle = "#b8cde0"; g.textAlign = "center"; g.fillText("고정 날개", X((NX0 + NX1) / 2), 32); g.fillStyle = "#f0c060"; g.fillText("회전 날개", X((RX0 + RX1) / 2), 32);
          const sm = (t) => t * t * (3 - 2 * t);
          const pF = (x) => x < NX0 ? 1 : x < NX1 ? 1 - 0.62 * sm((x - NX0) / (NX1 - NX0)) : 0.38;
          const cF = (x) => x < NX0 ? 0.24 : x < NX1 ? lerp(0.24, 1, sm((x - NX0) / (NX1 - NX0))) : x < RX0 ? 1 : x < RX1 ? lerp(1, 0.4, sm((x - RX0) / (RX1 - RX0))) : 0.4;
          const plot = (f, col) => { g.strokeStyle = col; g.lineWidth = 7; g.beginPath(); for (let i = 0; i <= 200; i++) { const x = XIN + (GW * i) / 200, y = H - 30 - f(x) * (H - 80); i ? g.lineTo(X(x), y) : g.moveTo(X(x), y); } g.stroke(); };
          plot(pF, "#ff6b5a"); plot(cF, "#ffb347");
          g.textAlign = "left"; g.font = "bold 25px sans-serif";
          g.fillStyle = "#ff6b5a"; g.fillText("압력", 14, H - 30 - (H - 80) + 26);
          g.fillStyle = "#ffb347"; g.fillText("증기 속도", 14, H - 30 - 0.24 * (H - 80) - 12);
          g.textAlign = "right"; g.fillStyle = "#ffb347"; g.fillText("속도를 잃음 = 날개에 일을 줌", W - 14, H - 30 - 0.4 * (H - 80) - 14);
          g.fillStyle = "#ff6b5a"; g.fillText("압력 ↓ 속도 ↑", X(NX1) + 160, H - 30 - 0.38 * (H - 80) + 34);
          gT.update(); }
        const gm = new B.StandardMaterial("labGraphMat", scene); gm.emissiveTexture = gT; gm.disableLighting = true; gm.diffuseColor = B.Color3.Black(); gm.backFaceCulling = false;
        const gp = B.MeshBuilder.CreatePlane("labGraphPlane", { width: GW, height: GH }, scene); gp.material = gm; gp.parent = node; gp.position.set((XIN + XOUT) / 2, -YB - 1.3 - GH / 2 - 0.5, -1.35);
        gp.metadata = { noShadow: true }; if (ctx.glow) ctx.glow.addExcludedMesh(gp);
        PP.info(gp, "압력과 증기 속도", "고정 날개를 지나며 압력(빨강)이 떨어지고 그만큼 속도(주황)가 빨라진다. 회전 날개를 지나며 증기는 압력은 그대로인 채 속도를 잃는다 — 잃은 운동 에너지가 날개를 미는 일로 바뀐 것이다(충동 터빈).");
        // 증기 알갱이 (색 = 빠르기)
        const NP = 560, dot = B.MeshBuilder.CreateSphere("labSteam", { diameter: 0.13, segments: 6 }, scene);
        dot.material = M.mat("labSteamMat", { color: "#ffffff", unlit: true }); dot.parent = node; dot.isPickable = false; dot.alwaysSelectAsActiveMesh = true; dot.metadata = { noShadow: true };
        if (ctx.glow) ctx.glow.addExcludedMesh(dot);
        const dBuf = new Float32Array(16 * NP), cBuf = new Float32Array(4 * NP), P = [];
        for (let i = 0; i < NP; i++) { P.push({ x: lerp(XIN, XOUT, Math.random()), y: lerp(-YB, YB, Math.random()), z: lerp(-0.85, 0.85, Math.random()) }); dBuf[i * 16 + 15] = 1; cBuf[i * 4 + 3] = 1; }
        dot.thinInstanceSetBuffer("matrix", dBuf, 16, false); dot.thinInstanceSetBuffer("color", cBuf, 4, false);
        // 속도 삼각형 화살표
        const arrow = (name, col) => {
          const n = new B.TransformNode(name, scene), m = M.mat(name + "M", { color: col, unlit: true });
          const sh = B.MeshBuilder.CreateCylinder(name + "S", { height: 1, diameter: 0.12 }, scene); sh.parent = n; sh.material = m;
          const hd = B.MeshBuilder.CreateCylinder(name + "H", { height: 0.4, diameterTop: 0, diameterBottom: 0.36 }, scene); hd.parent = n; hd.material = m;
          for (const q of [sh, hd]) { q.isPickable = false; q.metadata = { noShadow: true }; }
          return { set(from, vec) {
            const Ln = vec.length(); n.setEnabled(Ln > 0.05); if (Ln <= 0.05) return;
            const d = vec.scale(1 / Ln), ax = B.Vector3.Cross(B.Axis.Y, d), ang = Math.acos(clamp(d.y, -1, 1));
            n.position.copyFrom(from); n.rotationQuaternion = ax.length() > 1e-6 ? B.Quaternion.RotationAxis(ax.normalize(), ang) : (d.y > 0 ? B.Quaternion.Identity() : B.Quaternion.RotationAxis(B.Axis.X, Math.PI));
            const sl = Math.max(0.01, Ln - 0.4); sh.scaling.y = sl; sh.position.y = sl / 2; hd.position.y = sl + 0.2; } };
        };
        const aC1 = arrow("vC1", "#ffb347"), aU = arrow("vU", "#5dff8a"), aW1 = arrow("vW1", "#7fe3ff"), aF = arrow("vF", "#ffd23f"), aC2 = arrow("vC2", "#8fc4ff"), aMv = arrow("vMove", "#5dff8a");
        const MD = { maxDist: 42 };
        const tC1 = ctx.label("뿜어진 증기 속도", V3(0, 0, 0), { cls: "val", ...MD }), tU = ctx.label("날개 속도", V3(0, 0, 0), MD), tW1 = ctx.label("날개가 느끼는 증기", V3(0, 0, 0), { cls: "cool", ...MD });
        const tF = ctx.label("증기가 날개를 미는 힘", V3(0, 0, 0), { cls: "val", ...MD }), tC2 = ctx.label("느려져 곧게 나감", V3(0, 0, 0), { cls: "cool", ...MD });
        const tIn = ctx.label("고온·고압 증기 (느림)", L0.add(V3(XIN + 1.2, YB + 1.9, -1.4)), { cls: "hot", ...MD });
        ctx.label("고정 날개 (노즐)", L0.add(V3((NX0 + NX1) / 2, YB + 1.9, -1.4)), MD);
        ctx.label("회전 날개", L0.add(V3((RX0 + RX1) / 2 + 0.2, YB + 1.9, -1.4)), { cls: "val", ...MD });
        const tMv = ctx.label("날개가 움직이는 쪽", V3(0, 0, 0), MD);
        ctx.label("터빈 날개 확대 — 증기가 날개를 미는 원리", L0.add(V3(-1, YB + 3.4, 0)), { cls: "big", maxDist: 90 });
        void tIn;
        const st = { shift: 0, u: 0, c1: 0 };
        const wrapY = (y) => { const H2 = 2 * YB; y = ((y + YB) % H2 + H2) % H2 - YB; return y; };
        const keep = (yRel, p, th) => { // 날개 몸통 안으로 들어가지 않게 통로 안쪽으로
          let ph = ((yRel % p) + p) % p; const m = th / 2 + 0.05; if (ph < m) ph = m; else if (ph > p - m) ph = p - m; return ph; };
        const thAt = (tMax, t) => Math.max(0.035, tMax * Math.sin(Math.PI * Math.min(1, Math.pow(t, 0.55) * 0.98 + 0.01)));
        return {
          st,
          update(dt, flow, rpm) {
            const kf = clamp(flow / 0.12, 0, 1), C1 = 5.0 * kf, VAX = C1 * Math.cos(aN1), V0 = 0.55 * VAX;
            const u = 2.28 * (rpm / 3600);
            st.u = u; st.c1 = C1;
            st.shift = (st.shift + u * dt) % PR;
            for (let k = 0; k < NRB; k++) { const y = (k - (NRB - 1) / 2) * PR - st.shift - clR[clR.length - 1].y / 2 + PR / 2;
              const vis = Math.abs(y + clR[clR.length - 1].y / 2) < YB - 0.05; const o = k * 16;
              rotBuf.fill(0, o, o + 16); rotBuf[o] = rotBuf[o + 5] = rotBuf[o + 10] = vis ? 1 : 0; rotBuf[o + 15] = 1; rotBuf[o + 13] = y; }
            for (const m of rotMeshes) m.thinInstanceBufferUpdated("matrix");
            const rotOff = -st.shift - clR[clR.length - 1].y / 2 + PR / 2;
            const step = Math.min(dt, 0.05);
            for (let i = 0; i < NP; i++) {
              const q = P[i]; let vx, vy;
              if (q.x < NX0) { vx = V0; vy = 0; }
              else if (q.x < NX1) { const [yc, a, t] = tabN(q.x - NX0); vx = lerp(V0, VAX, t * t * (3 - 2 * t)); vy = vx * Math.tan(a);
                const ph = keep(q.y - (yc + yOffN), PN, thAt(0.42, t)); q.y = yc + yOffN + ph + Math.floor((q.y - (yc + yOffN)) / PN) * PN; }
              else if (q.x < RX0) { vx = VAX; vy = VAX * Math.tan(aN1); }
              else if (q.x < RX1) { const [yc, a, t] = tabR(q.x - RX0); vx = VAX; vy = VAX * Math.tan(a) - u;
                const base = yc + rotOff; const ph = keep(q.y - base, PR, thAt(0.5, t)); q.y = base + ph + Math.floor((q.y - base) / PR) * PR; }
              else { vx = VAX; vy = VAX * Math.tan(aR1) - u; }
              q.x += vx * step; q.y = wrapY(q.y + vy * step);
              if (q.x > XOUT || (kf < 0.02 && Math.random() < 0.002)) { q.x = XIN + Math.random() * 0.3; q.y = lerp(-YB, YB, Math.random()); }
              const sp = Math.hypot(vx, vy) / 5.0, o = i * 16, c = i * 4, on = kf > 0.02 ? 1 : 0;
              dBuf[o] = dBuf[o + 5] = dBuf[o + 10] = on; dBuf[o + 12] = q.x; dBuf[o + 13] = q.y; dBuf[o + 14] = q.z;
              const s2 = clamp(sp, 0, 1); cBuf[c] = lerp(0.35, 1.0, s2); cBuf[c + 1] = lerp(0.7, 0.62, s2); cBuf[c + 2] = lerp(1.0, 0.2, s2);
            }
            dot.thinInstanceBufferUpdated("matrix"); dot.thinInstanceBufferUpdated("color");
            // 화살표 (속도 삼각형: 뿜어진 증기 = 날개 속도 + 날개가 느끼는 증기)
            const SC = 0.62, F = -1.35;
            const O1 = L0.add(V3(-0.6, 0.9, F)), c1v = V3(Math.cos(aN1), Math.sin(aN1), 0).scale(C1 * SC), uv = V3(0, -u * SC, 0);
            aC1.set(O1, c1v); aU.set(O1, uv); aW1.set(O1.add(uv), c1v.subtract(uv));
            tC1.pos.copyFrom(O1.add(c1v.scale(0.55)).add(V3(0.9, 0.1, 0))); tU.pos.copyFrom(O1.add(uv.scale(0.5)).add(V3(-0.6, 0, 0))); tW1.pos.copyFrom(O1.add(uv).add(c1v.subtract(uv).scale(0.6)).add(V3(0.9, 0, 0)));
            const fm = clamp(C1 * kf * 0.42, 0, 2.2);
            aF.set(L0.add(V3((RX0 + RX1) / 2, -0.1, F)), V3(0, -fm, 0)); tF.pos.copyFrom(L0.add(V3((RX0 + RX1) / 2 + 0.3, -fm - 0.4, F))); tF.hidden = fm < 0.2;
            const c2v = V3(VAX, VAX * Math.tan(aR1) - u, 0).scale(SC);
            aC2.set(L0.add(V3(RX1 + 0.4, -1.6, F)), c2v); tC2.pos.copyFrom(L0.add(V3(RX1 + 0.6, -1.1, F)).add(c2v.scale(0.6))); tC2.hidden = kf < 0.05;
            aMv.set(L0.add(V3(RX1 + 0.3, YB - 0.2, F)), V3(0, -1.5 * (rpm / 3600), 0)); tMv.pos.copyFrom(L0.add(V3(RX1 + 1.6, YB - 0.6, F)));
          },
        };
      })();

      ctx.label("증기 드럼", V3(bx, bh - 0.6, 1.5));
      ctx.label("불꽃 (연소)", V3(bx - 1, 11, -3), { cls: "hot" });
      ctx.label("수관 벽", V3(bx + bw / 2 - 0.5, 15, -4));

      const s = { flow: 0.6, rpm: 3600, P: 0, Q: 0 };
      const rated = { Q: 2400, P: 900 };
      return {
        defaultCam: "all",
        graphNote: "발전기 세 코일(A·B·C)의 기전력. 3600 rpm(1초에 60바퀴)이라 실제로는 1초에 60번 진동한다. 화면의 회전은 1/120 속도.",
        cams: {
          all: { label: "전체", target: [-14, 12, 8], alpha: -Math.PI / 2 - 0.42, beta: 1.08, radius: 118 },
          boiler: { label: "보일러 속", target: [bx, 12, 0], alpha: -Math.PI / 2 - 0.2, beta: 1.32, radius: 36 },
          turbine: { label: "터빈 속", target: [-1, AX, 0], alpha: -Math.PI / 2 - 0.38, beta: 0.95, radius: 17 },
          gen: { label: "발전기 속", target: [10.4, AX, 0], alpha: -Math.PI / 2 + 0.35, beta: 0.95, radius: 13 },
          cond: { label: "복수기", target: [3, 3.5, 0], alpha: -Math.PI / 2 - 0.15, beta: 1.3, radius: 16 },
          yard: { label: "석탄 야적장", target: [-46, 6, -2], alpha: -Math.PI / 2 - 0.7, beta: 1.05, radius: 48 },
          harbor: { label: "석탄 부두", target: [-84, 6, 0], alpha: -Math.PI / 2 - 0.7, beta: 1.1, radius: 60 },
          flue: { label: "배연 처리", target: [-20, 14, 22], alpha: -Math.PI / 2 - 1.1, beta: 1.15, radius: 55 },
          tower: { label: "냉각탑", target: [14, 12, 28], alpha: -Math.PI / 2 - 0.3, beta: 1.2, radius: 60 },
          blades: { label: "터빈 날개 확대", target: [39.4, 9.6, 16], alpha: -Math.PI / 2 - 0.12, beta: 1.42, radius: 19 },
          reheat: { label: "재열·자연 순환", target: [-14, 13, 0], alpha: -Math.PI / 2 - 0.55, beta: 1.2, radius: 44 },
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
          for (const fl of flues) fl.update(dt, 0.2 + f, clamp(f * 1.4, 0, 1));
          wheel.rotation.z += dt * 0.8; coalBelt.update(dt, 0.4 + f);
          for (const ps of burnerFlames) ps.emitRate = 420 * f;
          unloadBelt.update(dt, 0.4 + f); harbor.update(dt);
          { const ph = (performance.now() / 1000) % 8, go = ph < 4 ? ph / 4 : 1 - (ph - 4) / 4;
            grabT.position.x = lerp(-16, -2, go); const drop = Math.max(0, Math.sin(Math.PI * Math.min(1, ph < 4 ? 0 : (ph - 4) / 4)) * 0) + (go < 0.12 ? (0.12 - go) / 0.12 : 0);
            const L = 3 + 6 * drop; grab.position.y = -L; grabLine.scaling.y = L; grabLine.position.y = -L / 2; }
          sr.position.z = -4 + 8 * Math.sin(performance.now() / 9000);
          aviM.emissiveColor.set(Math.sin(performance.now() / 300) > 0.2 ? 1 : 0.15, 0.08, 0.04);
          ct.update(dt, s.flow);
          for (const fl of [steamFlow, fwFlow, warmFlow, coolFlow]) fl.update(dt, 0.2 + s.flow, clamp(s.flow * 1.4, 0, 1));
          drumWater.update(dt);
          for (const fl of [rhCold, rhHot, ...downcomers]) fl.update(dt, 0.2 + s.flow, clamp(s.flow * 1.4, 0, 1));
          for (const ps of riseFx) ps.emitRate = 160 * s.flow;
          bladeLab.update(dt, s.flow, s.rpm);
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
            ["노즐 출구 증기 속도", (455 * bladeLab.st.c1 / 5).toFixed(0) + " m/s", "val"],
            ["고압 날개 속도 (r = 0.55 m)", ((TAU * 0.55 * s.rpm) / 60).toFixed(0) + " m/s"],
            ["저압 마지막 날개 끝 속도", ((TAU * 1.9 * s.rpm) / 60).toFixed(0) + " m/s", "warn"],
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
