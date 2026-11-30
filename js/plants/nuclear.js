/* 원자력 발전소 (가압 경수로) — 원자로 → 증기 발생기 → 터빈 → 발전기, 바닷물로 복수기 냉각 */
"use strict";
(function () {
  const B = BABYLON, PP = window.PP, V3 = PP.V3, TAU = PP.TAU, clamp = PP.clamp, lerp = PP.lerp;
  PP.plants = PP.plants || [];

  PP.plants.push({
    id: "nuclear", name: "원자력 발전소 (가압 경수로)", short: "원자력", icon: "⚛", ssao: true,
    sub: "우라늄-235 의 핵분열에서 나온 열로 물을 데워 증기를 만들고, 그 증기로 터빈과 발전기를 돌린다",
    chain: ["핵에너지 (핵분열)", "열에너지 (1차 냉각수 → 증기)", "운동 에너지 (터빈)", "전기 에너지"],
    controls: [
      { id: "rod", label: "제어봉 삽입", min: 0, max: 100, step: 1, value: 38, unit: " %", hint: "제어봉은 중성자를 흡수한다. 깊이 넣으면 연쇄 반응이 줄어 출력이 내려가고, 빼면 올라간다" },
      { type: "button", label: "⚠ 긴급 정지 (SCRAM) — 제어봉 모두 떨어뜨리기", action: "scram", cls: "danger" },
      { type: "button", label: "🔬 핵분열 한 번 천천히 보기", action: "fissionDemo" },
    ],
    explain: `
    <h3>핵분열과 연쇄 반응</h3>
    <p>느린 중성자가 우라늄-235 원자핵에 흡수되면 핵이 둘로 쪼개지며 중성자 2 ~ 3 개와 약 200 MeV 의 에너지를 낸다.</p>
    <span class="eq">²³⁵U + n → ¹⁴¹Ba + ⁹²Kr + 3n + 약 200 MeV<small>반응 전후 질량의 차이(질량 결손) Δm 이 에너지 E = Δmc² 로 나온다</small></span>
    <p>나온 중성자가 다른 우라늄을 쪼개는 <b>연쇄 반응</b>이 일어난다. 우라늄 1 g 이 모두 분열하면 석탄 약 3 톤을 태운 만큼의 열이 나온다.</p>
    <ul>
      <li><b>감속재</b>(물): 빠른 중성자를 느리게 만들어 우라늄-235 에 잘 흡수되게 한다.</li>
      <li><b>제어봉</b>(붕소·은-인듐-카드뮴): 중성자를 흡수해 연쇄 반응의 빠르기를 조절한다. 한 번의 분열이 평균 정확히 한 번의 분열을 일으키면(증배 계수 k = 1) 출력이 일정한 <b>임계</b> 상태이다.</li>
    </ul>
    <h3>핵분열 확대 모형 보는 법 ('핵분열 확대' 시점)</h3>
    <ol>
      <li><b>빠른 중성자</b>(주황 줄)가 물 분자와 여러 번 부딪히며 느려져 <b>느린 중성자</b>(하늘색)가 된다 — 물이 <b>감속재</b>인 까닭.</li>
      <li>느린 중성자가 <b>우라늄-235</b> 원자핵(빨강 양성자·회색 중성자 덩어리)에 흡수되면 원자핵이 출렁이다가 <b>둘로 쪼개진다</b>(흰 섬광).</li>
      <li>두 조각(바륨·크립톤 원자핵)이 빠르게 날아가다 물 분자에 부딪혀 멈추며 <b>운동 에너지가 열</b>이 된다 — 물 분자가 더 세게 떨린다.</li>
      <li>쪼개질 때 새 빠른 중성자가 <b>2 ~ 3 개</b> 나와 다음 핵분열을 일으킨다(연쇄 반응). <b>우라늄-238</b> 은 느린 중성자로는 쪼개지지 않고 가끔 중성자를 삼킨다.</li>
      <li><b>제어봉</b>을 깊이 넣으면 중성자가 붕소에 흡수되어(보라색 빛) 핵분열이 줄고, 긴급 정지를 누르면 연쇄 반응이 거의 멈춘다.</li>
    </ol>
    <h3>가압 경수로의 두 고리</h3>
    <ol>
      <li><b>1차 계통</b>: 원자로를 지나는 물에 약 15.5 MPa 의 압력을 걸어(가압기) 320 °C 가 되어도 끓지 않게 한다. 이 물은 방사성 물질과 닿으므로 격납 건물 밖으로 나가지 않는다.</li>
      <li><b>증기 발생기</b>: 뜨거운 1차 냉각수가 지나는 U자 관 바깥의 2차 계통 물이 끓어 증기가 된다. 두 물은 섞이지 않고 열만 전해진다.</li>
      <li><b>2차 계통</b>: 그 증기로 터빈과 발전기를 돌린다 — 여기부터는 화력 발전과 같다. 4극 발전기라 1800 rpm 으로 돌아 60 Hz 를 만든다.</li>
    </ol>
    <p class="note">우리나라 원전은 모두 바닷가에 있어 복수기를 바닷물로 식힌다(냉각탑이 없다). 원자로를 멈춰도 핵분열 생성물이 내는 <b>붕괴열</b>(처음에 정격의 약 6 ~ 7 %)이 남아 있어 냉각을 계속해야 한다 — 후쿠시마 사고는 이 냉각이 끊겨 일어났다.</p>`,
    build(ctx) {
      const { scene, M } = ctx;
      // 땅과 바다
      const speck = (name, base, n, dot, sz = 256) => {
        const t = new B.DynamicTexture(name, sz, scene, true), g = t.getContext();
        g.fillStyle = base; g.fillRect(0, 0, sz, sz);
        for (let i = 0; i < n; i++) { const v = Math.random(); g.fillStyle = dot(v); const r = 1 + Math.random() * 2.5; g.fillRect(Math.random() * sz, Math.random() * sz, r, r); }
        t.update(); return t;
      };
      const grassT = speck("nGrass", "#88a66e", 9000, (v) => `rgba(${95 + v * 60},${125 + v * 60},${62 + v * 30},.35)`, 512); grassT.uScale = 40; grassT.vScale = 20;
      const gMat = M.mat("nGrassMat", { color: "#ffffff", spec: 0.03 }); gMat.diffuseTexture = grassT;
      const land = B.MeshBuilder.CreateGround("land", { width: 260, height: 130 }, scene);
      land.position.set(0, 0, -39); land.material = gMat; land.receiveShadows = true; land.isPickable = false; land.metadata = { noShadow: true };
      const padT = speck("nPad", "#bdb9b0", 5000, (v) => `rgba(${130 + v * 70},${126 + v * 66},${118 + v * 60},.4)`); padT.uScale = 16; padT.vScale = 8;
      const padM = M.mat("nPadMat", { color: "#ffffff", spec: 0.04 }); padM.diffuseTexture = padT;
      const pad = B.MeshBuilder.CreateGround("sitePad", { width: 140, height: 60 }, scene); pad.position.set(-22, 0.03, -2); pad.material = padM; pad.receiveShadows = true; pad.isPickable = false; pad.metadata = { noShadow: true };
      const asT = speck("nAsph", "#3d4044", 3000, (v) => `rgba(${60 + v * 50},${62 + v * 50},${66 + v * 50},.5)`); asT.uScale = 30; asT.vScale = 1;
      const asM = M.mat("nAsphMat", { color: "#ffffff", spec: 0.05 }); asM.diffuseTexture = asT;
      const road = B.MeshBuilder.CreateGround("road", { width: 140, height: 5 }, scene); road.position.set(-22, 0.06, -31); road.material = asM; road.isPickable = false; road.metadata = { noShadow: true };
      const seawall = B.MeshBuilder.CreateBox("seawall", { width: 260, height: 3.2, depth: 2.2 }, scene); seawall.position.set(0, 0.6, 27.6); seawall.material = M.mat("seawallMat", { color: "#c7c2b6", spec: 0.05 });
      PP.info(seawall, "호안 (방파벽)", "부지를 해일과 높은 파도로부터 지키는 콘크리트 벽. 후쿠시마 사고 뒤 우리나라 원전들은 이 벽을 더 높였다.");
      const cladT = new B.DynamicTexture("nClad", { width: 512, height: 256 }, scene, true);
      { const g = cladT.getContext(); g.fillStyle = "#dde2e6"; g.fillRect(0, 0, 512, 256);
        g.strokeStyle = "#b8c1c8"; g.lineWidth = 2; for (let x = 0; x < 512; x += 14) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke(); }
        g.fillStyle = "#2e6f9e"; g.fillRect(0, 0, 512, 30); g.fillStyle = "rgba(70,110,150,.85)"; for (let i = 0; i < 6; i++) g.fillRect(20 + i * 84, 60, 60, 26); cladT.update(); }
      const cladM = M.mat("nCladMat", { color: "#ffffff", spec: 0.2, double: true }); cladM.diffuseTexture = cladT;
      const bld = (name, w, h, d, x, z, info) => { const b = B.MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, scene); b.position.set(x, h / 2, z); b.material = cladM; if (info) PP.info(b, info[0], info[1]); return b; };
      const sea = PP.makeWater(ctx, { x0: -130, x1: 130, z0: 28.5, z1: 150, nx: 200, nz: 110, level: -0.5, deep: "#08385c", shallow: "#1c88a8", alpha: 0.94,
        shore: [-28.5, 3.2, 0, 0], shoreAxis: [0, -1],
        waves: [{ dir: [0.12, -1], A: 0.42, L: 20, T: 6 }, { dir: [0.45, -1], A: 0.16, L: 11, T: 4.2, phase: 1.4 }, { dir: [-0.4, -1], A: 0.1, L: 6.5, T: 3.1, phase: 3 },
          { dir: [1, -0.3], A: 0.06, L: 3.6, T: 2.2, phase: 0.5 }, { dir: [-0.8, -0.6], A: 0.04, L: 2.2, T: 1.7, phase: 2.2 }] });
      sea.mesh.isPickable = true;
      const beach = B.MeshBuilder.CreateBox("beach", { width: 260, height: 1.6, depth: 4 }, scene);
      beach.position.set(0, -0.6, 27); beach.material = M.sand; beach.isPickable = false;
      PP.info(sea.mesh, "바다", "복수기를 식히는 바닷물을 끌어오고 데워진 물을 내보낸다. 배수구 앞의 흰 소용돌이가 데워진 물이 쏟아져 나오는 곳이다.");

      const AX = 9.6;
      const set = PP.makeTurbineSet(ctx, { axis: AX, deckY: 6, x0: -7, x1: 6, r0: 1.2, r1: 3.2, stages: 8, genX: 12.2, genL: 6, genR: 3.0, poles: 4, condX0: -0.5, condX1: 8 });

      /* 터빈 건물 (앞벽·지붕·앞 기둥은 잘라 보기에서 숨김) */
      const TH = { x0: -10, x1: 19, z: 7.5, h: 19 };
      { const hw = [];
        const hb = (w, h, d, x, y, z) => { const b = B.MeshBuilder.CreateBox("hall", { width: w, height: h, depth: d }, scene); b.position.set(x, y, z); hw.push(b); };
        hb(TH.x1 - TH.x0, TH.h, 0.3, (TH.x0 + TH.x1) / 2, TH.h / 2, TH.z); hb(0.3, TH.h, 2 * TH.z, TH.x0, TH.h / 2, 0); hb(0.3, TH.h, 2 * TH.z, TH.x1, TH.h / 2, 0);
        const hall = B.Mesh.MergeMeshes(hw, true); hall.material = cladM;
        const hf = B.MeshBuilder.CreateBox("hallFront", { width: TH.x1 - TH.x0, height: TH.h, depth: 0.3 }, scene); hf.position.set((TH.x0 + TH.x1) / 2, TH.h / 2, -TH.z);
        const hr = B.MeshBuilder.CreateBox("hallRoof", { width: TH.x1 - TH.x0 + 1, height: 0.5, depth: 2 * TH.z + 1 }, scene); hr.position.set((TH.x0 + TH.x1) / 2, TH.h + 0.25, 0);
        const hallCut = B.Mesh.MergeMeshes([hf, hr], true); hallCut.material = cladM; hallCut.isVisible = false;
        ctx.shells.push({ shell: hall, cut: hallCut, fullMat: cladM });
        PP.info(hall, "터빈 건물", "2차 계통의 터빈·발전기·복수기가 들어 있는 건물. 방사성 물질이 없는 '깨끗한' 쪽이다. 앞벽과 지붕을 잘라 안을 보이게 했다.");
        const colM = M.mat("nHallCol", { color: "#6d7b87", metal: true });
        const col = B.MeshBuilder.CreateBox("hallColumn", { width: 0.5, height: TH.h, depth: 0.5 }, scene); col.material = colM;
        for (let x = TH.x0; x <= TH.x1 + 0.1; x += 4.8) col.thinInstanceAdd(B.Matrix.Translation(x, TH.h / 2, TH.z - 0.4));
        const crane = B.MeshBuilder.CreateBox("ohCrane", { width: 1.2, height: 1.1, depth: 2 * TH.z - 1 }, scene); crane.position.set(17, TH.h - 2.4, 0); crane.material = M.mat("nYellow", { color: "#e8b21c", metal: true });
        PP.info(crane, "천장 크레인", "터빈과 발전기를 정비할 때 무거운 부품을 들어 올린다."); }
      bld("auxBuilding", 24, 16, 10, -30, 19.5, ["보조 건물", "원자로 냉각재의 화학 성분을 조절하고, 방사성 폐기물을 처리하며, 비상 냉각 펌프 등 안전 설비가 들어 있다."]);
      bld("fuelBuilding", 10, 18, 16, -45, 0, ["핵연료 건물", "새 핵연료를 받아 두고, 다 쓴 핵연료를 물이 가득 찬 저장조 속에 보관한다. 물이 방사선을 막고 남은 열을 식힌다."]);
      bld("controlBuilding", 14, 12, 10, -44, -18, ["주제어실 건물", "운전원이 원자로·터빈·발전기를 24 시간 감시하고 조종하는 곳."]);
      ctx.label("보조 건물", V3(-30, 16.8, 14.5));
      ctx.label("핵연료 건물", V3(-45, 18.8, -8));
      ctx.label("주제어실", V3(-44, 12.8, -23));
      const lab = PP.makeFissionLab(ctx, { center: V3(-74, 8.6, -6), hx: 9, hy: 5.5, hz: 4.6 });

      /* 격납 건물 */
      const cx = -27, Rc = 12.5, Hc = 22;
      const prof = [[0, Rc], [Hc, Rc]];
      for (let i = 1; i <= 10; i++) { const a = (i / 10) * (Math.PI / 2 - 0.03); prof.push([Hc + Rc * Math.sin(a), Rc * Math.cos(a)]); }
      const cont = PP.makeShell(ctx, "containment", { profile: prof, thickness: 1.0, gap: [-Math.PI / 2 - 1.05, -Math.PI / 2 + 1.05], mat: M.concrete, cutMat: M.concreteGlass, tess: 72 });
      cont.node.rotation.z = Math.PI / 2; cont.node.position.set(cx, 0, 0);
      PP.info(cont.node, "격납 건물", "두께 1.2 m 이상의 철근 콘크리트와 안쪽 강철판으로 원자로와 1차 계통을 감싼다. 사고가 나도 방사성 물질이 밖으로 새지 않게 하는 마지막 방벽이다.");
      ctx.label("격납 건물", V3(cx, Hc + Rc + 1.5, 0), { cls: "big" });

      { const ring = B.MeshBuilder.CreateTorus("polarRail", { diameter: 2 * 11.3, thickness: 0.5, tessellation: 96 }, scene); ring.position.set(cx, 21, 0); ring.material = M.darkSteel;
        const br = B.MeshBuilder.CreateBox("polarBridge", { width: 22.4, height: 1.2, depth: 1.6 }, scene); br.position.set(cx, 21.6, 1.8); br.rotation.y = 0.5; br.material = M.mat("nYellow", {});
        const tr = B.MeshBuilder.CreateBox("polarTrolley", { width: 2.4, height: 1.2, depth: 2.6 }, scene); tr.position.set(cx - 2, 22.5, 0.7); tr.rotation.y = 0.5; tr.material = M.mat("trolleyMat", { color: "#c9d0d6", spec: 0.3 });
        PP.info(br, "원형 크레인 (폴라 크레인)", "격납 건물 꼭대기의 둥근 레일을 따라 도는 크레인. 핵연료를 갈아 넣을 때 원자로 뚜껑을 들어 올린다.");
        const floorS = PP.makeShell(ctx, "opFloor", { profile: [[12.4, 11.6], [13.0, 11.6]], thickness: 6.5, gap: [-Math.PI / 2 - 1.05, -Math.PI / 2 + 1.05], mat: M.mat("opFloorMat", { color: "#b5b0a5", double: true }) });
        floorS.node.rotation.z = Math.PI / 2; floorS.node.position.set(cx, 0, 0);
        PP.info(floorS.node, "운전층", "원자로 뚜껑 높이의 넓은 바닥. 정비할 때 이 층에서 일한다."); }

      /* 원자로 용기 */
      const rx = -30;
      const vProf = [[1.0, 0.4], [1.3, 1.6], [2.1, 2.5], [2.6, 2.7], [12.6, 2.7], [13.2, 2.3], [13.7, 1.5], [13.95, 0.4]];
      const vessel = PP.makeShell(ctx, "vessel", { profile: vProf, thickness: 0.28, gap: [-Math.PI / 2 - 1.0, -Math.PI / 2 + 1.0], mat: M.mat("vesselMat", { color: "#8d969f", metal: true, double: true }) });
      vessel.node.rotation.z = Math.PI / 2; vessel.node.position.set(rx, 0, 0);
      PP.info(vessel.node, "원자로 용기", "두께 약 25 cm 의 강철 압력 용기. 안에 핵연료 다발과 제어봉이 있고, 1차 냉각수(물)가 가득 차 아래에서 위로 흐르며 열을 가져간다.");
      const barrel = B.MeshBuilder.CreateCylinder("coreBarrel", { height: 10.2, diameter: 4.5, tessellation: 48, sideOrientation: B.Mesh.DOUBLESIDE }, scene);
      barrel.position.set(rx, 7.2, 0); barrel.material = M.mat("barrelMat", { color: "#9aa6b0", alpha: 0.28, metal: true }); barrel.metadata = { noShadow: true, noOcclude: true };
      PP.info(barrel, "노심 배럴", "핵연료 다발을 둘러싼 원통. 차가운 1차 냉각수는 배럴 바깥(원자로 벽 쪽)으로 내려갔다가 아래에서 돌아 노심을 지나 올라오며 데워진다.");
      const downFlow = new PP.Flow(ctx, { fn: (u, sd, out) => { const a = sd.b * TAU, r = 2.42; out.set(-30 + r * Math.cos(a), lerp(11.5, 2.2, u), r * Math.sin(a)); return out; }, count: 60, size: 0.12, color: "#ffc08a" });
      downFlow.fnLen = 9;
      const water = B.MeshBuilder.CreateCylinder("rwater", { height: 10.5, diameter: 4.9, tessellation: 40 }, scene);
      water.position.set(rx, 7.4, 0); water.material = M.mat("rwaterMat", { color: "#3a9be0", alpha: 0.13 }); water.isPickable = false; water.metadata = { noShadow: true, noOcclude: true };
      // 핵연료
      const coreY0 = 3.4, coreH = 5;
      const fuel = B.MeshBuilder.CreateCylinder("fuel", { height: coreH, diameter: 0.15, tessellation: 6 }, scene);
      const fuelMat = M.mat("fuelMat", { color: "#6b5a3a", metal: true, unique: true });
      fuel.material = fuelMat;
      const step = 0.33;
      for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) {
        const x = i * step, z = j * step;
        if (x * x + z * z > 1.95 * 1.95) continue;
        if (Math.abs(i) % 3 === 1 && Math.abs(j) % 3 === 1) continue; // 제어봉 자리
        fuel.thinInstanceAdd(B.Matrix.Translation(rx + x, coreY0 + coreH / 2, z));
      }
      PP.info(fuel, "핵연료봉", "농축 우라늄(우라늄-235 약 3 ~ 5 %)을 구운 작은 원기둥(펠릿)을 지르코늄 합금 관에 넣은 봉. 수백 개씩 묶은 다발 수백 개가 노심을 이룬다. 빛나는 정도가 지금의 핵분열 출력이다.");
      const cher = B.MeshBuilder.CreateCylinder("cher", { height: coreH + 0.6, diameter: 4.4, tessellation: 40 }, scene);
      cher.position.set(rx, coreY0 + coreH / 2, 0);
      const cherMat = M.mat("cherMat", { color: "#3aa0ff", unlit: true, unique: true });
      cherMat.alpha = 0.2; cherMat.backFaceCulling = false; cherMat.disableDepthWrite = true;
      cher.material = cherMat; cher.isPickable = false; cher.metadata = { noShadow: true, noOcclude: true };
      // 제어봉
      const rodNode = new B.TransformNode("rods", scene);
      rodNode.position.set(rx, coreY0, 0);
      const rod = B.MeshBuilder.CreateCylinder("rod", { height: coreH + 0.2, diameter: 0.2, tessellation: 8 }, scene);
      rod.material = M.mat("rodMat", { color: "#1e2328", spec: 0.5 }); rod.parent = rodNode;
      for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) {
        const x = i * step, z = j * step;
        if (x * x + z * z > 1.95 * 1.95) continue;
        if (Math.abs(i) % 3 === 1 && Math.abs(j) % 3 === 1) rod.thinInstanceAdd(B.Matrix.Translation(x, coreH / 2 + 0.1, z));
      }
      const spider = B.MeshBuilder.CreateCylinder("spider", { height: 0.25, diameter: 3.6, tessellation: 24 }, scene);
      spider.position.y = coreH + 0.25; spider.material = M.darkSteel; spider.parent = rodNode;
      const drive = B.MeshBuilder.CreateCylinder("drive", { height: 4.6, diameter: 0.3 }, scene);
      drive.position.y = coreH + 2.55; drive.material = M.steel; drive.parent = rodNode;
      PP.info(rod, "제어봉", "중성자를 잘 흡수하는 물질(붕소, 은-인듐-카드뮴)로 만든 봉. 노심에 깊이 넣을수록 분열을 일으킬 중성자가 줄어 출력이 낮아진다. 정전 등 비상시에는 전자석이 풀리며 중력으로 떨어져 몇 초 만에 반응을 멈춘다.");
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU, r = i ? 1.1 : 0;
        const crdm = B.MeshBuilder.CreateCylinder("crdm", { height: 3.4, diameter: 0.42 }, scene);
        crdm.position.set(rx + r * Math.cos(a), 15.5, r * Math.sin(a)); crdm.material = M.steel;
        PP.info(crdm, "제어봉 구동 장치", "제어봉을 오르내리는 장치. 전원이 끊기면 제어봉을 놓아 떨어뜨린다.");
      }
      ctx.label("원자로", V3(rx, 18, 0), { cls: "big" });
      ctx.label("핵연료 (노심)", V3(rx - 2.6, coreY0 + 1.2, -2.2), { cls: "hot" });
      const rodTag = ctx.label("제어봉", V3(0, coreH + 0.7, -1.7), { node: rodNode });
      void rodTag;

      // 중성자
      const NN = 90;
      const nMesh = B.MeshBuilder.CreateSphere("neutron", { diameter: 0.1, segments: 4 }, scene);
      nMesh.material = M.mat("nMat", { color: "#d8ffd0", unlit: true });
      nMesh.isPickable = false; nMesh.alwaysSelectAsActiveMesh = true; nMesh.metadata = { noShadow: true };
      const nBuf = new Float32Array(16 * NN), nState = [];
      for (let i = 0; i < NN; i++) {
        nState.push({ p: V3(rx + (Math.random() - 0.5) * 3, coreY0 + Math.random() * coreH, (Math.random() - 0.5) * 3), v: V3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().scale(3 + Math.random() * 4) });
        nBuf[i * 16 + 15] = 1;
      }
      nMesh.thinInstanceSetBuffer("matrix", nBuf, 16, false);

      /* 증기 발생기, 가압기, 냉각재 펌프 */
      const sgx = -17.8, sgz = 0;
      const sgProf = [[1.2, 0.4], [1.6, 1.4], [2.4, 1.85], [12, 1.85], [13.2, 2.5], [18.2, 2.5], [19.2, 1.6], [19.6, 0.4]];
      const sg = PP.makeShell(ctx, "sg", { profile: sgProf, thickness: 0.2, gap: [-Math.PI / 2 - 1.0, -Math.PI / 2 + 1.0], mat: M.mat("sgMat", { color: "#b9c2ca", metal: true, double: true }) });
      sg.node.rotation.z = Math.PI / 2; sg.node.position.set(sgx, 0, sgz);
      PP.info(sg.node, "증기 발생기", "원자로에서 데워진 1차 냉각수(320 °C)가 수천 개의 U자 관 속을 지나고, 관 바깥의 2차 계통 물이 그 열을 받아 끓어 증기가 된다. 두 계통의 물은 섞이지 않는다 — 터빈 쪽으로는 방사성 물질이 가지 않는다.");
      const uMat = M.mat("uMat", { color: "#a2553a", metal: true, unique: true });
      for (let k = 0; k < 5; k++) {
        const w = 0.35 + k * 0.28, top = 11 + k * 0.35;
        const path = [];
        for (let s = 0; s <= 24; s++) {
          const t = s / 24;
          if (t < 0.4) path.push(V3(sgx - w, lerp(2.6, top, t / 0.4), sgz));
          else if (t < 0.6) { const a = ((t - 0.4) / 0.2) * Math.PI; path.push(V3(sgx - w * Math.cos(a), top + w * Math.sin(a), sgz)); }
          else path.push(V3(sgx + w, lerp(top, 2.6, (t - 0.6) / 0.4), sgz));
        }
        const u = B.MeshBuilder.CreateTube("utube", { path, radius: 0.08, tessellation: 8 }, scene);
        u.material = uMat;
        PP.info(u, "U자 관", "뜨거운 1차 냉각수가 지나는 관. 관 벽을 통해 열만 2차 계통 물로 전해진다.");
      }
      const sgWater = B.MeshBuilder.CreateCylinder("sgw", { height: 10.5, diameter: 3.5, tessellation: 32 }, scene);
      sgWater.position.set(sgx, 7.6, sgz); sgWater.material = M.mat("sgWaterMat", { color: "#4aa6e8", alpha: 0.2 }); sgWater.isPickable = false; sgWater.metadata = { noShadow: true, noOcclude: true };
      // 2차 계통 물의 끓는 수면과 그 위의 증기
      const sgSurf = PP.makeWater(ctx, { x0: sgx - 1.22, x1: sgx + 1.22, z0: sgz - 1.22, z1: sgz + 1.22, nx: 24, nz: 24, level: 12.85, deep: "#0b4a72", shallow: "#3aa4cc", alpha: 0.9, crestFoam: 1.3,
        waves: [{ dir: [1, 0.2], A: 0.06, L: 0.8, T: 0.42 }, { dir: [-0.3, 1], A: 0.05, L: 0.55, T: 0.36, phase: 1 }, { dir: [0.7, -1], A: 0.04, L: 0.42, T: 0.32, phase: 3 }] });
      const boil = PP.particles(ctx, { emitter: V3(sgx, 3, sgz), min: V3(-1.3, 0, -1.3), max: V3(1.3, 9.5, 1.3), capacity: 600, rate: 80, minSize: 0.07, maxSize: 0.18, minLife: 0.5, maxLife: 1.1, c1: "#ffffffee", c2: "#d6f0ffcc", dead: "#ffffff00", d1: V3(0, 1, 0), d2: V3(0, 2, 0), p0: 1.5, p1: 3 });
      if (!ctx.cloud) ctx.cloud = PP.cloudTexture(scene);
      const sgSteam = PP.particles(ctx, { emitter: V3(sgx, 13.1, sgz), min: V3(-1.2, 0, -1.2), max: V3(1.2, 0.3, 1.2), tex: ctx.cloud, spin: 0.7, capacity: 400, rate: 0,
        minSize: 0.7, maxSize: 1.4, grow: 1.5, minLife: 0.8, maxLife: 1.4, c1: "#ffffffb0", c2: "#eef6ff90", dead: "#ffffff00", d1: V3(-0.2, 1, -0.2), d2: V3(0.2, 1.5, 0.2), p0: 2, p1: 3.5 });
      ctx.label("증기 발생기", V3(sgx, 21, 0), { cls: "big" });
      const pz = B.MeshBuilder.CreateCapsule("pressurizer", { radius: 1.0, height: 9, tessellation: 20 }, scene);
      pz.position.set(-25, 8.5, 6.5); pz.material = M.mat("pzMat", { color: "#c4ccd3", metal: true });
      PP.info(pz, "가압기", "1차 계통에 약 15.5 MPa(대기압의 약 150배)의 압력을 유지한다. 압력이 높으면 물의 끓는점이 올라가 320 °C 에서도 끓지 않는다 — 그래서 '가압' 경수로이다.");
      ctx.label("가압기", V3(-25, 14, 6.5));
      const rcp = B.MeshBuilder.CreateCylinder("rcp", { height: 2.6, diameter: 1.6, tessellation: 20 }, scene);
      rcp.position.set(-22.5, 2.6, 4.2); rcp.material = M.mat("rcpMat", { color: "#2f6fb0", spec: 0.4 });
      PP.info(rcp, "원자로 냉각재 펌프", "1차 냉각수를 원자로와 증기 발생기 사이로 쉬지 않고 돌린다. 1초에 수십 톤의 물을 보낸다.");
      ctx.label("냉각재 펌프", V3(-22.5, 4.6, 4.2));
      // 1차 계통 관
      const hot = [V3(rx + 2.6, 10.2, -0.8), V3(-23.5, 10.2, -0.8), V3(-21.2, 2.2, -0.8), V3(sgx - 0.9, 2.2, -0.4), V3(sgx - 0.6, 2.4, 0)];
      const cold = [V3(sgx + 0.6, 2.4, 0), V3(sgx + 0.4, 1.6, 2.5), V3(-22.5, 1.6, 4.2), V3(-26, 2.8, 4.2), V3(rx + 2.5, 8.6, 1.0)];
      const hotFlow = PP.makeFluidPipe(ctx, "hotLeg", hot, { radius: 0.5, color: "#d8452e", glass: "#c48a80", bubbles: 0, speed: 2.4 });
      const coldFlow = PP.makeFluidPipe(ctx, "coldLeg", cold, { radius: 0.5, color: "#d27a45", glass: "#c49a80", bubbles: 0, speed: 2.4 });
      PP.makePipe(ctx, "surge", [V3(-24.2, 10.2, -0.8), V3(-24.2, 10.2, 2), V3(-25, 4.5, 6.5)], 0.22, M.steel, 0.8);

      ctx.label("1차 냉각수 320 °C (끓지 않음)", V3(-24, 11.6, -1), { cls: "hot" });
      // 원자로 안의 냉각수 흐름 (아래 → 위)
      const coreFlow = new PP.Flow(ctx, { path: [V3(rx, 1.8, 0), V3(rx, 12, 0)], count: 70, size: 0.14, color: "#ff8a5a", spread: 1.8, speed: 3 });

      /* 2차 계통: 증기 → 터빈, 급수 → 증기 발생기 */
      const steamPath = [V3(sgx, 19.4, 0), V3(sgx, 23, 0), V3(-10, 23, 0), V3(-6.4, 23, 0), V3(-6.4, AX + 1.7, 0)];
      const steamFlow = PP.makeFluidPipe(ctx, "steamPipe", steamPath, { radius: 0.6, steam: true, glass: "#b9a49a", speed: 3.2 });
      ctx.label("증기 (2차 계통, 약 285 °C)", V3(-10, 24.2, 0));
      const fw = [V3(1, 0.8, 3.2), V3(1, 0.8, 7), V3(-12, 0.8, 7), V3(-15.4, 1.2, 3.5), V3(-15.4, 12.8, 1.2), V3(sgx + 1.8, 12.8, 0.6)];
      const fwFlow = PP.makeFluidPipe(ctx, "fwPipe", fw, { radius: 0.4, color: "#2a86d8", speed: 1.6 });
      const pump = B.MeshBuilder.CreateCylinder("fpump", { height: 1.2, diameter: 1.8, tessellation: 20 }, scene);
      pump.position.set(-6, 0.9, 7); pump.material = M.mat("rcpMat", {});
      PP.info(pump, "급수 펌프", "복수기에서 물로 돌아온 2차 계통 물을 증기 발생기로 다시 보낸다.");
      ctx.label("급수 펌프", V3(-6, 2.4, 7));

      /* 바닷물 냉각 */
      const warm = [V3(8.2, 2.4, 2.5), V3(10, 2.4, 2.5), V3(10, 2.4, 24), V3(10, -0.4, 33)];
      const coolP = [V3(4, -0.4, 33), V3(4, 0.8, 24), V3(4, 0.8, 3.2)];
      const warmFlow = PP.makeFluidPipe(ctx, "warmPipe", warm, { radius: 0.5, color: "#c9784a", speed: 1.6 });
      const coolFlow = PP.makeFluidPipe(ctx, "coolPipe", coolP, { radius: 0.5, color: "#2a90d8", speed: 1.6 });
      ctx.label("바닷물 배수 (약 7 °C 따뜻해짐)", V3(10, 3.6, 20), { cls: "hot" });
      ctx.label("바닷물 취수", V3(4, 2, 22), { cls: "cool" });

      const grid = PP.makeGrid(ctx, V3(22, 0, -4), 24);
      PP.makePipe(ctx, "busbar", [V3(14.5, AX + 3, 0), V3(14.5, AX + 4.4, 0), V3(21.1, AX + 4.4, -4), V3(21.1, 4.6, -4)], 0.18, M.mat("bus", { color: "#7f8c99", metal: true }));

      const s = { P: 0.82, rodPos: 38, decay: 0, rpm: 1800, k: "임계" };
      const rated = { Q: 4000, P: 1400 };
      return {
        defaultCam: "all",
        graphNote: "4극 발전기 세 코일의 기전력. 1800 rpm 에서 회전 한 번에 전기 2주기 → 60 Hz. 화면의 회전은 1/60 속도.",
        cams: {
          all: { label: "전체", target: [-22, 10, 0], alpha: -Math.PI / 2 - 0.45, beta: 1.1, radius: 118 },
          fission: { label: "핵분열 확대", target: [-74, 8.6, -6], alpha: -Math.PI / 2 - 0.22, beta: 1.32, radius: 27 },
          reactor: { label: "원자로 속", target: [rx, 8, 0], alpha: -Math.PI / 2 - 0.15, beta: 1.32, radius: 19 },
          loop: { label: "1차 계통", target: [-24, 9, 0], alpha: -Math.PI / 2 - 0.3, beta: 1.25, radius: 36 },
          sg: { label: "증기 발생기", target: [sgx, 10.5, 0], alpha: -Math.PI / 2 - 0.12, beta: 1.22, radius: 17 },
          turbine: { label: "터빈 속", target: [-0.5, AX, 0], alpha: -Math.PI / 2 - 0.38, beta: 0.95, radius: 18 },
          gen: { label: "발전기 속", target: [12.2, AX, 0], alpha: -Math.PI / 2 + 0.35, beta: 0.95, radius: 13.5 },
        },
        action(a) {
          if (a === "scram") { ctx.set("rod", 100); s.scram = true; }
          if (a === "fissionDemo") {
            const cam = ctx.scene.activeCamera; cam.target.set(-73.2, 8.9, -6.6); cam.alpha = -Math.PI / 2 - 0.15; cam.beta = 1.35; cam.radius = 7.5;
            lab.demo();
          }
        },
        update(dt) {
          const target = ctx.val("rod");
          const speed = s.scram ? 120 : 14;
          s.rodPos += clamp(target - s.rodPos, -speed * dt, speed * dt);
          if (Math.abs(target - s.rodPos) < 0.5) s.scram = false;
          rodNode.position.y = lerp(coreY0 + coreH + 0.1, coreY0, s.rodPos / 100);
          const Pt = clamp((82 - s.rodPos) / 54, 0, 1);
          const prevP = s.P;
          s.P += (Pt - s.P) * Math.min(1, dt / (Pt > s.P ? 5 : 1.6));
          const drop = Math.max(0, prevP - s.P);
          s.decay = s.decay * Math.exp(-dt / 25) + 0.066 * drop;
          s.decay = Math.max(s.decay, 0.066 * s.P * 0);
          s.k = Pt > s.P + 0.01 ? "초임계 k > 1 (출력 증가)" : Pt < s.P - 0.01 ? "미임계 k < 1 (출력 감소)" : "임계 k = 1 (출력 일정)";
          const heat = clamp(s.P + s.decay, 0, 1.1);
          const flow = clamp(s.P, 0, 1);
          const rpmT = flow > 0.06 ? 1800 : (1800 * flow) / 0.06;
          s.rpm += (rpmT - s.rpm) * Math.min(1, dt / 2.5);
          s.Pe = rated.P * clamp((flow - 0.05) / 0.95, 0, 1) * (s.rpm / 1800);
          const omegaVis = ((s.rpm / 60) * TAU) / 60;
          set.update(dt, omegaVis, flow, clamp(s.Pe / rated.P, 0, 1));
          fuelMat.emissiveColor.set(0.8 * heat, 0.33 * heat, 0.06 * heat);
          cherMat.alpha = 0.04 + 0.2 * s.P;
          uMat.emissiveColor.set(0.5 * heat, 0.12 * heat, 0.03 * heat);
          boil.emitRate = 320 * flow; sgSteam.emitRate = 70 * flow;
          coreFlow.density = 1; coreFlow.update(dt, 1);
          hotFlow.update(dt, 1, 1); coldFlow.update(dt, 1, 1);
          hotFlow.mat.setColor3("color", B.Color3.FromHexString("#7a8fa0").scale(1 - clamp(heat, 0, 1)).add(B.Color3.FromHexString("#d8452e").scale(clamp(heat, 0, 1))));
          for (const fl of [steamFlow, fwFlow, warmFlow, coolFlow]) fl.update(dt, 0.2 + flow, clamp(flow * 1.4, 0, 1));
          sgSurf.update(dt);
          sea.setSpot(0, 10, 33, 6, 0.25 + 0.75 * flow); sea.setSpot(1, 4, 33, 3.5, 0.3 * flow);
          sea.update(dt);
          const pd = s.Pe / rated.P;
          for (const fl of grid.flows) { fl.density = pd; fl.update(dt, 1.5 * pd); }
          // 중성자: 노심 안을 튀어 다님, 출력만큼 보임
          const vis = Math.round(NN * clamp(s.P * 1.1, 0, 1));
          for (let i = 0; i < NN; i++) {
            const n = nState[i], o = i * 16;
            n.p.addInPlace(n.v.scale(dt));
            const dx = n.p.x - rx, dz = n.p.z;
            if (dx * dx + dz * dz > 2.0 * 2.0) { n.v.x *= -1; n.v.z *= -1; n.p.x = rx + dx * 0.98; n.p.z = dz * 0.98; }
            if (n.p.y < coreY0 || n.p.y > coreY0 + coreH) { n.v.y *= -1; n.p.y = clamp(n.p.y, coreY0, coreY0 + coreH); }
            if (Math.random() < dt * 0.8) n.v = V3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().scale(3 + Math.random() * 4);
            const sc = i < vis ? 1 : 0;
            nBuf[o] = nBuf[o + 5] = nBuf[o + 10] = sc;
            nBuf[o + 12] = n.p.x; nBuf[o + 13] = n.p.y; nBuf[o + 14] = n.p.z;
          }
          nMesh.thinInstanceBufferUpdated("matrix");
          downFlow.update(dt, 1);
          lab.update(dt, s.rodPos / 100, s.P + s.decay * 0.3);
        },
        readouts() {
          const heat = s.P + s.decay;
          return [
            ["제어봉 위치", s.rodPos.toFixed(0) + " % 삽입"],
            ["연쇄 반응", s.k, s.k.startsWith("임계") ? "good" : s.k.startsWith("초") ? "warn" : "bad"],
            ["원자로 열출력", (rated.Q * heat).toFixed(0) + " MW"],
            ["붕괴열", (rated.Q * s.decay).toFixed(0) + " MW", s.decay > 0.005 ? "warn" : ""],
            ["터빈 회전수 (4극)", s.rpm.toFixed(0) + " rpm"],
            ["주파수", ((4 * s.rpm) / 120).toFixed(1) + " Hz", Math.abs(s.rpm - 1800) < 10 ? "good" : "warn"],
            ["전기 출력", (s.Pe || 0).toFixed(0) + " MW", "good"],
            ["CO₂ 배출 (발전 중)", "0 톤", "good"],
            ["확대 모형: 핵분열", (lab.rate || 0).toFixed(1) + " 회/초", lab.rate > 0.3 ? "good" : ""],
            ["확대 모형: 중성자", `${lab.nCount || 0} 개 (빠른 ${lab.nFast || 0} · 느린 ${lab.nSlow || 0})`],
            ["제어봉에 흡수", (lab.absRate || 0).toFixed(1) + " 개/초", lab.absRate > 1 ? "warn" : ""],
          ];
        },
        draw(g, w, h) { PP.drawPhases(g, w, h, set.theta, 4, (s.Pe || 0) / rated.P); },
      };
    },
  });
})();
