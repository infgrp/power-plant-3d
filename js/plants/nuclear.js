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
    <h3>핵연료 다발 ('핵연료 다발 확대' 시점)</h3>
    <ul>
      <li><b>펠릿</b>: 이산화 우라늄 가루를 구운 지름 8 mm 의 알갱이. 한 알이 석탄 약 1 톤만큼의 열을 낸다.</li>
      <li><b>연료봉</b>: 펠릿 수백 개를 지르코늄 합금 피복관에 넣고 위에 기체 공간과 용수철을 둔 길이 약 4 m 의 봉.</li>
      <li><b>다발</b>: 17 × 17 칸에 연료봉 264 개와 안내관 24 개, 계측관 1 개. 지지 격자가 봉들을 붙잡는다. 노심에는 이런 다발이 약 200 개 들어간다.</li>
      <li><b>제어봉 집합체</b>: 제어봉 24 개가 안내관으로 함께 들어간다. '제어봉 삽입'을 움직이면 모형의 제어봉도 오르내린다.</li>
    </ul>
    <h3>5중 방호벽과 안전 설비 ('안전 설비' 시점)</h3>
    <p>① 펠릿 → ② 피복관 → ③ 원자로 용기 → ④ 격납 건물 강철판 → ⑤ 격납 건물 콘크리트의 다섯 겹이 방사성 물질을 가둔다.</p>
    <ul>
      <li><b>안전 주입 탱크</b>: 배관이 터져 압력이 떨어지면 전기 없이도 붕산수를 원자로에 쏟아 넣는다.</li>
      <li><b>재장전수 탱크</b>: 비상 냉각 펌프가 쓸 붕산수 수천 톤을 담아 둔다.</li>
      <li><b>비상 디젤 발전기</b>: 바깥 전기가 끊기면 10 초 안에 켜져 냉각 펌프를 돌린다.</li>
      <li><b>사용후핵연료 저장조</b>: 꺼낸 핵연료를 깊은 물속에 두어 방사선을 막고 붕괴열을 식힌다. 파란 빛은 체렌코프 빛이다.</li>
    </ul>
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

      /* ── 핵연료 건물 (잘라 보기) + 사용후핵연료 저장조 ── */
      let poolWater, poolGlowM;
      { const FB = { x0: -50, x1: -40, z0: -8, z1: 8, h: 18 };
        const fw = [];
        const fbx = (w, h, d, x, y, z) => { const b = B.MeshBuilder.CreateBox("fbWall", { width: w, height: h, depth: d }, scene); b.position.set(x, y, z); return b; };
        fw.push(fbx(FB.x1 - FB.x0, FB.h, 0.3, (FB.x0 + FB.x1) / 2, FB.h / 2, FB.z1), fbx(0.3, FB.h, FB.z1 - FB.z0, FB.x0, FB.h / 2, 0), fbx(0.3, FB.h, FB.z1 - FB.z0, FB.x1, FB.h / 2, 0));
        const fbm = B.Mesh.MergeMeshes(fw, true); fbm.material = cladM;
        const fcut = B.Mesh.MergeMeshes([fbx(FB.x1 - FB.x0, FB.h, 0.3, (FB.x0 + FB.x1) / 2, FB.h / 2, FB.z0), fbx(FB.x1 - FB.x0 + 0.6, 0.5, FB.z1 - FB.z0 + 0.6, (FB.x0 + FB.x1) / 2, FB.h + 0.25, 0)], true);
        fcut.material = cladM; fcut.isVisible = false;
        ctx.shells.push({ shell: fbm, cut: fcut, fullMat: cladM });
        PP.info(fbm, "핵연료 건물", "새 핵연료를 받아 두고, 원자로에서 꺼낸 사용후핵연료를 깊은 물속에 보관하는 건물. 앞벽과 지붕을 잘라 안을 보이게 했다.");
        // 저장조 (콘크리트 수조, 앞벽은 잘라 보기에서 숨김)
        const PX0 = -48.6, PX1 = -41.4, PZ0 = -6.6, PZ1 = 6.6, PB = 0.3, PT = 9.6, LV = 8.9;
        const bm = M.mat("poolConc", { color: "#c9c4b8", spec: 0.05 }), lin = M.mat("poolLiner", { color: "#b8c4cc", metal: true });
        const pw = [];
        pw.push(fbx(PX1 - PX0 + 0.8, PB, PZ1 - PZ0 + 0.8, (PX0 + PX1) / 2, PB / 2, 0), fbx(PX1 - PX0 + 0.8, PT, 0.4, (PX0 + PX1) / 2, PT / 2, PZ1 + 0.2), fbx(0.4, PT, PZ1 - PZ0, PX0 - 0.2, PT / 2, 0), fbx(0.4, PT, PZ1 - PZ0, PX1 + 0.2, PT / 2, 0));
        const basin = B.Mesh.MergeMeshes(pw, true); basin.material = lin;
        const pfront = fbx(PX1 - PX0 + 0.8, PT, 0.4, (PX0 + PX1) / 2, PT / 2, PZ0 - 0.2); pfront.material = bm; pfront.isVisible = false;
        const dmy = new B.Mesh("poolDummy", scene); dmy.isVisible = false; ctx.shells.push({ shell: dmy, cut: pfront, fullMat: bm });
        PP.info(basin, "사용후핵연료 저장조", "원자로에서 꺼낸 핵연료는 여전히 방사선과 붕괴열을 낸다. 깊이 약 12 m 의 물속(연료 위로 물이 7 m 넘게)에 넣어 두면 물이 방사선을 막고 열을 식힌다. 붕산을 녹여 중성자도 흡수한다. 수년 ~ 수십 년 식힌 뒤 건식 저장 용기로 옮긴다.");
        const rack = B.MeshBuilder.CreateBox("spentRack", { width: 0.42, height: 3.2, depth: 0.42 }, scene);
        rack.material = M.mat("rackMat", { color: "#55606b", spec: 0.3, emissive: "#0b2a66" });
        for (let i = 0; i < 13; i++) for (let j = 0; j < 25; j++) rack.thinInstanceAdd(B.Matrix.Translation(PX0 + 0.6 + i * 0.5, PB + 1.6, PZ0 + 0.6 + j * 0.5));
        PP.info(rack, "저장대 속 사용후핵연료", "칸칸이 나뉜 저장대에 핵연료 다발을 하나씩 세워 둔다. 칸 사이 붕소 판이 중성자를 흡수해 연쇄 반응이 일어나지 않게 한다. 둘레의 파란 빛은 체렌코프 빛 — 빠른 전자가 물속에서 빛보다 빨리 달리며 내는 빛이다.");
        const glow = B.MeshBuilder.CreateBox("poolGlow", { width: PX1 - PX0 - 0.4, height: 4.2, depth: PZ1 - PZ0 - 0.4 }, scene); glow.position.set((PX0 + PX1) / 2, PB + 2.0, 0);
        poolGlowM = M.mat("poolGlowMat", { color: "#3a8cff", unlit: true, unique: true }); poolGlowM.alpha = 0.22; poolGlowM.disableDepthWrite = true; poolGlowM.backFaceCulling = false;
        glow.material = poolGlowM; glow.isPickable = false; glow.metadata = { noShadow: true, noOcclude: true };
        poolWater = PP.makeWater(ctx, { x0: PX0, x1: PX1, z0: PZ0, z1: PZ1, nx: 40, nz: 60, level: LV, deep: "#0a5a9a", shallow: "#47b3e6", alpha: 0.72, crestFoam: 0,
          waves: [{ dir: [1, 0.3], A: 0.025, L: 2.4, T: 2.2 }, { dir: [-0.4, 1], A: 0.02, L: 1.6, T: 1.8, phase: 2 }] });
        PP.makeWaterSkirt(ctx, poolWater, { p0: [PX0, PZ0], p1: [PX1, PZ0], bottom: PB, n: 40, alpha: 0.35, murk: 0.25 });
        poolWater.mesh.isPickable = true;
        PP.info(poolWater.mesh, "저장조의 물", "물이 방사선을 막는 방패이자 냉각수이다. 펌프와 열교환기로 물을 계속 돌려 40 °C 아래로 식힌다. 물 위에 서 있어도 안전할 만큼 방사선이 줄어든다.");
        const brg = B.MeshBuilder.CreateBox("fhBridge", { width: PX1 - PX0 + 1.2, height: 0.6, depth: 1.0 }, scene); brg.position.set((PX0 + PX1) / 2, 12.2, -1.5); brg.material = M.mat("nYellow", {});
        const mast = B.MeshBuilder.CreateBox("fhMast", { width: 0.35, height: 7.6, depth: 0.35 }, scene); mast.position.set(-44.6, 8.2, -1.5); mast.material = M.steel;
        PP.info(brg, "연료 취급기", "물속에서 핵연료 다발을 집어 옮기는 크레인. 핵연료는 언제나 물에 잠긴 채로 옮긴다.");
        ctx.label("사용후핵연료 저장조", V3(-45, PT + 1.4, PZ0), { cls: "cool", maxDist: 80 }); }

      /* ── 안전 설비: 안전 주입 탱크 · 재장전수 탱크 · 비상 디젤 발전기 ── */
      { const sitM = M.mat("sitMat", { color: "#d9dde0", metal: true });
        for (const [x, z, to] of [[-36.4, -5.2, V3(rx - 2.9, 7.6, -1.0)], [-20.6, -6.8, V3(rx + 2.9, 7.4, -1.0)]]) {
          const t = B.MeshBuilder.CreateCapsule("sit", { radius: 1.1, height: 6, tessellation: 20 }, scene); t.position.set(x, 3.4, z); t.material = sitM;
          PP.info(t, "안전 주입 탱크", "붕산수를 담고 질소 가스로 압력을 걸어 둔 탱크. 1차 계통 배관이 터져 압력이 떨어지면 전기나 펌프 없이 저절로 밸브가 열려 원자로에 물을 쏟아 넣는다(피동 안전).");
          PP.makePipe(ctx, "sitPipe", [V3(x, 0.8, z), V3(x, 0.8, to.z), V3(to.x, 0.8, to.z), to], 0.16, M.steel, 0.6);
        }
        ctx.label("안전 주입 탱크", V3(-36.4, 7.6, -5.2), { maxDist: 70 });
        const rw = B.MeshBuilder.CreateCylinder("rwst", { height: 11, diameter: 8, tessellation: 40 }, scene); rw.position.set(-58, 5.5, 18); rw.material = M.mat("rwstMat", { color: "#e6e9ea", spec: 0.2 });
        const rwTop = B.MeshBuilder.CreateCylinder("rwstTop", { height: 0.8, diameterTop: 2, diameterBottom: 8, tessellation: 40 }, scene); rwTop.position.set(-58, 11.4, 18); rwTop.material = rw.material;
        PP.info(rw, "재장전수 탱크", "붕산을 녹인 물 수천 톤을 담아 둔 탱크. 핵연료를 갈 때 원자로 위 공간을 채우고, 사고 때는 비상 냉각 펌프가 이 물을 원자로와 격납 건물에 뿌린다.");
        PP.makePipe(ctx, "rwstPipe", [V3(-54, 0.8, 18), V3(-46, 0.8, 18), V3(-42, 0.8, 18)], 0.3, M.steel, 1);
        ctx.label("재장전수 탱크", V3(-58, 13, 18), { maxDist: 90 });
        const eg = B.MeshBuilder.CreateBox("edgBld", { width: 12, height: 6, depth: 6 }, scene); eg.position.set(-6, 3, -22); eg.material = M.mat("edgMat", { color: "#d3cfc4", spec: 0.1 });
        PP.info(eg, "비상 디젤 발전기", "바깥 전기가 모두 끊겨도 10 초 안에 시동이 걸려 원자로 비상 냉각 펌프에 전기를 준다. 서로 떨어진 곳에 두 대 이상 둔다. 후쿠시마에서는 해일에 이 발전기가 잠겨 냉각이 끊겼다 — 그 뒤 높은 곳에 이동형 발전기를 더 갖추었다.");
        for (const dx of [-3, 3]) { const st = B.MeshBuilder.CreateCylinder("edgStack", { height: 4, diameter: 0.6 }, scene); st.position.set(-6 + dx, 8, -21); st.material = M.darkSteel; }
        const dt2 = B.MeshBuilder.CreateCapsule("dayTank", { radius: 0.9, height: 5, orientation: B.Vector3.Right(), tessellation: 16 }, scene); dt2.position.set(-6, 0.9, -26.2); dt2.material = M.mat("dayTankMat", { color: "#d9a43a", spec: 0.3 });
        PP.info(dt2, "경유 탱크", "비상 디젤 발전기가 며칠 동안 돌 수 있는 연료를 담아 둔다.");
        ctx.label("비상 디젤 발전기", V3(-6, 10.6, -22), { maxDist: 90 }); }

      /* ── 핵연료 다발 확대 모형: 17×17 다발 · 제어봉 집합체 · 연료봉 단면 · 펠릿 · 5중 방호벽 ── */
      const faLab = (() => {
        const FA = V3(-79, 0, -44), MD = { maxDist: 45 };
        const ped = B.MeshBuilder.CreateBox("faPed", { width: 23, height: 1, depth: 9 }, scene); ped.position.set(-70.5, 0.5, FA.z); ped.material = M.mat("faPedMat", { color: "#2c3a48", spec: 0.3 });
        PP.info(ped, "핵연료 확대 모형", "원자로 노심에 들어가는 핵연료 다발 하나와, 그 속 연료봉·펠릿을 크게 보이도록 만든 모형.");
        const P = 0.13, Y0 = 2.1, HR = 9.0;
        const guide = [[2, 5], [2, 8], [2, 11], [3, 3], [3, 13], [5, 2], [5, 5], [5, 8], [5, 11], [5, 14], [8, 2], [8, 5], [8, 11], [8, 14], [11, 2], [11, 5], [11, 8], [11, 11], [11, 14], [13, 3], [13, 13], [14, 5], [14, 8], [14, 11]];
        const isG = (i, j) => guide.some(([a, b]) => a === i && b === j) || (i === 8 && j === 8);
        const fMat = M.mat("faFuel", { color: "#7c858c", metal: true, unique: true });
        const fr = B.MeshBuilder.CreateCylinder("faRod", { height: HR, diameter: 0.095, tessellation: 8 }, scene); fr.material = fMat;
        const gt = B.MeshBuilder.CreateCylinder("faGuide", { height: HR + 0.6, diameter: 0.118, tessellation: 8 }, scene); gt.material = M.mat("faGuideMat", { color: "#c9d2d8", metal: true });
        for (let i = 0; i < 17; i++) for (let j = 0; j < 17; j++) {
          const x = FA.x + (i - 8) * P, z = FA.z + (j - 8) * P;
          if (isG(i, j)) gt.thinInstanceAdd(B.Matrix.Translation(x, Y0 + HR / 2, z)); else fr.thinInstanceAdd(B.Matrix.Translation(x, Y0 + HR / 2, z));
        }
        PP.info(fr, "연료봉 (264 개)", "한 다발에는 17 × 17 칸 가운데 연료봉 264 개가 들어간다. 길이 약 4 m, 굵기 약 9.5 mm. 빛나는 정도가 지금의 핵분열 출력이다.");
        PP.info(gt, "안내관 (24 개) · 계측관", "연료봉 대신 빈 관이 24 개 있어 제어봉이 이 관 속으로 미끄러져 들어간다. 가운데 관에는 중성자 측정기가 들어간다.");
        const W = 17 * P + 0.06, band = M.mat("faGrid", { color: "#d8dde0", metal: true });
        const gx = B.MeshBuilder.CreateBox("faGridX", { width: W, height: 0.2, depth: 0.03 }, scene), gz = B.MeshBuilder.CreateBox("faGridZ", { width: 0.03, height: 0.2, depth: W }, scene);
        const sx = B.MeshBuilder.CreateBox("faStrapX", { width: W, height: 0.16, depth: 0.01 }, scene), sz = B.MeshBuilder.CreateBox("faStrapZ", { width: 0.01, height: 0.16, depth: W }, scene);
        for (const m of [gx, gz, sx, sz]) m.material = band;
        for (let k = 0; k < 7; k++) { const y = Y0 + 0.5 + k * 1.33;
          for (const s2 of [-1, 1]) { gx.thinInstanceAdd(B.Matrix.Translation(FA.x, y, FA.z + s2 * W / 2)); gz.thinInstanceAdd(B.Matrix.Translation(FA.x + s2 * W / 2, y, FA.z)); }
          for (let q = 1; q < 17; q++) { sx.thinInstanceAdd(B.Matrix.Translation(FA.x, y, FA.z + (q - 8.5) * P)); sz.thinInstanceAdd(B.Matrix.Translation(FA.x + (q - 8.5) * P, y, FA.z)); } }
        PP.info(gx, "지지 격자", "얇은 금속 띠를 우물 정(井) 자로 엮은 격자. 연료봉을 일정한 간격으로 붙잡고, 날개 모양 날개(혼합 날개)로 냉각수를 휘저어 열을 잘 가져가게 한다.");
        const nz = M.mat("faNozzle", { color: "#aab3ba", metal: true });
        const bn = B.MeshBuilder.CreateBox("faBottom", { width: W + 0.1, height: 0.5, depth: W + 0.1 }, scene); bn.position.set(FA.x, 1.55, FA.z); bn.material = nz;
        PP.info(bn, "아래 노즐", "다발을 원자로 바닥판에 세우는 받침. 구멍으로 냉각수가 들어오고, 이물질 거름망이 있다.");
        const tn = []; for (const [w, d, x, z] of [[W + 0.1, 0.1, 0, -W / 2], [W + 0.1, 0.1, 0, W / 2], [0.1, W + 0.1, -W / 2, 0], [0.1, W + 0.1, W / 2, 0]]) { const b = B.MeshBuilder.CreateBox("faTopSide", { width: w, height: 0.5, depth: d }, scene); b.position.set(FA.x + x, Y0 + HR + 0.55, FA.z + z); tn.push(b); }
        const tnm = B.Mesh.MergeMeshes(tn, true); tnm.material = nz;
        PP.info(tnm, "위 노즐", "다발 꼭대기의 틀. 누름 용수철이 있어 냉각수가 세게 흘러도 다발이 떠오르지 않게 한다.");
        // 제어봉 집합체 (거미발 + 제어봉 24 개)
        const rcca = new B.TransformNode("rcca", scene); rcca.position.set(FA.x, 19, FA.z);
        const hub = B.MeshBuilder.CreateCylinder("rccaHub", { height: 0.5, diameter: 0.32, tessellation: 16 }, scene); hub.parent = rcca; hub.material = M.steel;
        const vane = B.MeshBuilder.CreateBox("rccaVane", { width: 1.3, height: 0.1, depth: 0.05 }, scene); vane.parent = rcca; vane.material = M.steel;
        for (let k = 0; k < 4; k++) vane.thinInstanceAdd(B.Matrix.RotationY((k * Math.PI) / 4 + Math.PI / 8));
        const RL = 9.8, rl = B.MeshBuilder.CreateCylinder("rccaRod", { height: RL, diameter: 0.085, tessellation: 8 }, scene); rl.parent = rcca; rl.material = M.mat("rccaRodMat", { color: "#2a2f35", spec: 0.6 });
        for (const [i, j] of guide) rl.thinInstanceAdd(B.Matrix.Translation((i - 8) * P, -RL / 2 - 0.2, (j - 8) * P));
        const shaft = B.MeshBuilder.CreateCylinder("rccaShaft", { height: 7, diameter: 0.14 }, scene); shaft.parent = rcca; shaft.position.y = 3.6; shaft.material = M.steel;
        PP.info(hub, "제어봉 집합체", "거미발 모양 머리에 제어봉 24 개가 매달려 있어, 한 번에 안내관 24 개로 들어간다. 위의 구동축을 올리고 내려 출력을 조절한다('제어봉 삽입' 조절기와 함께 움직인다).");
        PP.info(rl, "제어봉 (은-인듐-카드뮴 · 붕소)", "중성자를 잘 흡수하는 물질을 넣은 봉. 연료봉 사이에 깊이 들어갈수록 분열을 일으킬 중성자를 빼앗아 연쇄 반응이 약해진다.");
        const rodLbl = ctx.label("제어봉 집합체", V3(0, 0, 0), { cls: "val", ...MD });
        // 물 (체렌코프 빛)
        const tank = B.MeshBuilder.CreateBox("faTank", { width: 3.2, height: 11.8, depth: 3.2 }, scene); tank.position.set(FA.x, 1 + 5.9, FA.z);
        const tankM = M.mat("faTankMat", { color: "#4aa6e8", alpha: 0.1, unique: true }); tank.material = tankM; tank.isPickable = false; tank.metadata = { noShadow: true, noOcclude: true };
        ctx.label("핵연료 다발 (17 × 17)", V3(FA.x - 0.4, 13.4, FA.z - 1.8), { cls: "big", ...MD, maxDist: 70 });
        ctx.label("지지 격자", V3(FA.x - 1.2, Y0 + 0.5 + 4 * 1.33, FA.z - 1.3), MD);
        // 연료봉 한 개를 잘라 키운 것 (가로로 눕힘)
        const RX0 = -76.2, RY = 2.4, RZ = -46.6, RR = 0.3, NPEL = 12, PL = 0.6;
        const clad = B.MeshBuilder.CreateCylinder("rodClad", { height: 0.2 + NPEL * PL + 1.4, diameter: 2 * RR, tessellation: 32, sideOrientation: B.Mesh.DOUBLESIDE, cap: B.Mesh.NO_CAP }, scene);
        clad.rotation.z = Math.PI / 2; clad.position.set(RX0 + (0.2 + NPEL * PL + 1.4) / 2, RY, RZ); clad.material = M.mat("cladMat", { color: "#c9d2d8", alpha: 0.28, metal: true }); clad.metadata = { noShadow: true, noOcclude: true };
        PP.info(clad, "피복관 (지르코늄 합금)", "펠릿을 담는 두께 0.6 mm 의 관. 중성자를 거의 흡수하지 않고 녹슬지 않는 지르코늄 합금이다. 펠릿에서 나온 방사성 기체를 가두는 두 번째 방벽.");
        const pelM = M.mat("pelMat", { color: "#3b3631", spec: 0.25, unique: true });
        const pel = B.MeshBuilder.CreateCylinder("pellet", { height: PL - 0.04, diameter: 2 * RR - 0.06, tessellation: 24 }, scene); pel.material = pelM; pel.rotation.z = Math.PI / 2;
        pel.bakeCurrentTransformIntoVertices();
        for (let k = 0; k < NPEL; k++) pel.thinInstanceAdd(B.Matrix.Translation(RX0 + 0.2 + PL / 2 + k * PL, RY, RZ));
        PP.info(pel, "핵연료 펠릿 (이산화 우라늄)", "우라늄-235 를 3 ~ 5 % 로 농축한 이산화 우라늄 가루를 구워 만든 도자기 같은 알갱이. 지름 약 8 mm, 높이 약 1 cm. 핵분열에서 생긴 물질 대부분이 이 알갱이 속에 갇힌다 — 첫 번째 방벽.");
        const sp = []; for (let s3 = 0; s3 <= 120; s3++) { const t = s3 / 120, a = t * 14 * TAU; sp.push(V3(RX0 + 0.2 + NPEL * PL + 0.1 + t * 1.1, RY + 0.2 * Math.cos(a), RZ + 0.2 * Math.sin(a))); }
        const spring = B.MeshBuilder.CreateTube("plenumSpring", { path: sp, radius: 0.03, tessellation: 6 }, scene); spring.material = M.steel;
        PP.info(spring, "기체 공간과 용수철", "펠릿 위쪽의 빈 공간. 핵분열에서 생긴 기체(크립톤·제논)가 모이는 곳이고, 용수철이 펠릿을 눌러 흔들리지 않게 한다.");
        for (const x of [RX0 + 0.1, RX0 + 0.2 + NPEL * PL + 1.3]) { const e = B.MeshBuilder.CreateCylinder("endPlug", { height: 0.2, diameter: 2 * RR + 0.02, tessellation: 24 }, scene); e.rotation.z = Math.PI / 2; e.position.set(x, RY, RZ); e.material = M.mat("faGuideMat", {}); }
        for (const x of [RX0 + 1.2, RX0 + 7.6]) { const st = B.MeshBuilder.CreateBox("rodStand", { width: 0.2, height: RY - 1 - RR + 0.05, depth: 0.5 }, scene); st.position.set(x, 1 + (RY - 1 - RR) / 2, RZ); st.material = M.darkSteel; }
        ctx.label("연료봉 한 개 (잘라 키움)", V3(RX0 + 4.4, RY + 1.3, RZ - 0.4), { cls: "val", ...MD });
        ctx.label("펠릿", V3(RX0 + 1.4, RY - 0.9, RZ - 0.5), MD);
        ctx.label("피복관", V3(RX0 + 5.6, RY - 0.9, RZ - 0.5), MD);
        ctx.label("기체 공간·용수철", V3(RX0 + 8.0, RY + 0.9, RZ - 0.5), MD);
        // 펠릿 하나 (아주 크게)
        const big = B.MeshBuilder.CreateCylinder("bigPellet", { height: 1.9, diameter: 1.6, tessellation: 40 }, scene); big.position.set(-72, 1.95, -42.2); big.material = pelM;
        PP.info(big, "펠릿 한 알", "새끼손가락 끝마디만 한 펠릿 한 알(약 7 g)이 원자로에서 내는 열은 석탄 약 1 톤, 석유 약 600 L 를 태운 열과 맞먹는다 — 핵분열 한 번이 화학 반응(연소) 한 번보다 수천만 배 큰 에너지를 내기 때문이다.");
        ctx.label("펠릿 한 알 ≈ 석탄 1 톤", V3(-72, 3.4, -42.2), { cls: "hot", ...MD });
        // 5중 방호벽 (안쪽부터 잘라 겹친 원통)
        const DX = -63.6, DZ = -43.4, base = 1.0, gap = [-Math.PI / 2 - 0.95, -Math.PI / 2 + 0.95];
        const layer = (nm, r, th, h, mat) => { const sh = PP.makeShell(ctx, nm, { profile: [[0, r], [h, r]], thickness: th, gap, mat, tess: 48 }); sh.node.rotation.z = Math.PI / 2; sh.node.position.set(DX, base, DZ); return sh.node; };
        const core = B.MeshBuilder.CreateCylinder("dCore", { height: 4.2, diameter: 0.84, tessellation: 32 }, scene); core.position.set(DX, base + 2.1, DZ); core.material = pelM;
        const L2 = layer("dClad", 0.56, 0.08, 3.8, M.mat("dCladMat", { color: "#c9d2d8", metal: true, double: true }));
        const L3 = layer("dVessel", 1.3, 0.42, 3.2, M.mat("vesselMat", {}));
        const L4 = layer("dLiner", 1.86, 0.08, 2.6, M.mat("dLinerMat", { color: "#7f8c99", metal: true, double: true }));
        const L5 = layer("dConc", 2.6, 0.62, 2.0, M.concrete);
        PP.info(core, "① 핵연료 펠릿", "방사성 물질 대부분이 단단한 도자기 같은 펠릿 속에 갇힌다.");
        PP.info(L2, "② 피복관", "펠릿에서 새어 나온 기체까지 가두는 지르코늄 합금 관.");
        PP.info(L3, "③ 원자로 용기 · 1차 계통", "두께 약 25 cm 강철 용기와 굵은 배관이 1차 냉각수를 가둔다.");
        PP.info(L4, "④ 격납 건물 강철판", "격납 건물 안쪽을 빈틈없이 두른 강철판(라이너) — 기체도 새지 않게 막는다.");
        PP.info(L5, "⑤ 격납 건물 콘크리트", "두께 1.2 m 넘는 철근 콘크리트. 비행기 충돌·지진도 견디도록 설계한다.");
        const lp = (t, y, r) => ctx.label(t, V3(DX - 0.15, base + y, DZ - r - 0.25), MD);
        lp("① 펠릿", 4.45, 0.42); lp("② 피복관", 3.95, 0.58); lp("③ 원자로 용기", 3.35, 1.35); lp("④ 강철판", 2.75, 1.9); lp("⑤ 콘크리트", 2.15, 2.6);
        ctx.label("방사성 물질을 가두는 5중 방호벽", V3(DX, 6.8, DZ), { cls: "big", ...MD, maxDist: 70 });
        return {
          update(rod01, heat) {
            rcca.position.y = lerp(19.4, 12.4, rod01);
            rodLbl.pos.set(FA.x + 0.4, rcca.position.y + 0.6, FA.z - 1.4);
            fMat.emissiveColor.set(0.22 * heat, 0.09 * heat, 0.02 * heat);
            pelM.emissiveColor.set(0.32 * heat, 0.09 * heat, 0.01 * heat);
            tankM.emissiveColor.set(0.03 * heat, 0.16 * heat, 0.5 * heat); tankM.alpha = 0.06 + 0.08 * clamp(heat, 0, 1);
          },
        };
      })();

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
          fuelAsm: { label: "핵연료 다발 확대", target: [-71, 8.6, -44], alpha: -Math.PI / 2 - 0.12, beta: 1.26, radius: 31 },
          pool: { label: "사용후핵연료 저장조", target: [-45, 4, -1], alpha: -Math.PI / 2 + 0.05, beta: 0.72, radius: 30 },
          safety: { label: "안전 설비", target: [-30, 6, -6], alpha: -Math.PI / 2 + 0.12, beta: 1.08, radius: 50 },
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
          faLab.update(s.rodPos / 100, heat);
          poolWater.update(dt); poolGlowM.alpha = 0.16 + 0.05 * Math.sin(performance.now() / 900);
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
            ["연료 펠릿 중심 온도", (300 + 1000 * clamp(heat, 0, 1.1)).toFixed(0) + " °C", heat > 0.5 ? "warn" : ""],
            ["피복관 겉면 온도", (290 + 50 * clamp(heat, 0, 1.1)).toFixed(0) + " °C"],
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
