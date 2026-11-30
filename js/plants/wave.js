/* 파력 발전 (진동 수주형, OWC) — 파도가 공기실의 물기둥을 오르내리게 하고, 밀려 나가고 빨려 드는 공기가 웰스 터빈을 돌린다 */
"use strict";
(function () {
  const B = BABYLON, PP = window.PP, V3 = PP.V3, TAU = PP.TAU, clamp = PP.clamp, lerp = PP.lerp;
  PP.plants = PP.plants || [];

  PP.plants.push({
    id: "wave", name: "파력 발전소 (진동 수주형)", short: "파력", icon: "🌊", ssao: true,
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
    <p class="note">파력은 날씨에 따라 들쭉날쭉하고, 태풍처럼 센 파도에 견딜 튼튼한 구조가 필요하다. 다른 방식으로 파도에 뜬 물체의 움직임을 이용하는 '가동 물체형', 파도가 넘친 물의 낙차를 이용하는 '월파형'이 있다.</p>
    <h3>다른 파력 발전 장치 (화면의 바다에 함께 있음)</h3>
    <ul>
      <li><b>점흡수 부이 + 선형 발전기</b>: 파도에 따라 오르내리는 부이가 줄로 바닥의 발전기 속 <b>자석 막대</b>를 끌어올렸다 놓는다. 자석이 고정된 <b>코일 속을 위아래로 지나가며</b> 코일을 지나는 자기 선속이 바뀌어 기전력이 생긴다(ε = −N ΔΦ/Δt). 회전하는 발전기 없이 왕복 운동으로 바로 전기를 만드는 <span class="key">직선 운동형 전자기 유도</span>이다. 자석이 빨리 움직일수록 기전력이 크고, 움직임이 바뀌는 꼭대기·바닥에서는 0 이 된다.</li>
      <li><b>펠라미스(감쇠기형)</b>: 파도 진행 방향으로 길게 이어 띄운 마디 원통. 파도가 지나가며 마디가 서로 꺾일 때 관절 속 유압 실린더가 기름을 밀어 유압 모터와 발전기를 돌린다.</li>
    </ul>`,
    build(ctx) {
      const { scene, M } = ctx;
      ctx.hemi.intensity = 0.8;
      /* 바다 — 게르스트너 파 셰이더, 앞면은 잘라 낸 단면으로 */
      const Z0 = -16, Z1 = 36, BOT = -9;
      const sea = PP.makeWater(ctx, { x0: -110, x1: 10, z0: Z0, z1: Z1, nx: 260, nz: 110, deep: "#08385c", shallow: "#1b8aa8", alpha: 0.93, hole: [-0.2, 10, -6.0, 6.0], shore: [10, 3.0, -1.2, 6.0] });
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

      const DXr = 5;
      /* ── 재질 ── */
      const speck = (name, base, n, dot, sz = 256) => {
        const t = new B.DynamicTexture(name, sz, scene, true), g = t.getContext();
        g.fillStyle = base; g.fillRect(0, 0, sz, sz);
        for (let i = 0; i < n; i++) { const v = Math.random(); g.fillStyle = dot(v); const r = 1 + Math.random() * 2.5; g.fillRect(Math.random() * sz, Math.random() * sz, r, r); }
        t.update(); return t;
      };
      const conTex = speck("wConTex", "#cbc6ba", 4000, (v) => `rgba(${120 + v * 80},${118 + v * 76},${110 + v * 70},.35)`);
      conTex.uScale = conTex.vScale = 0.15;
      const cw = M.mat("chamberMat", { color: "#ffffff", spec: 0.08, double: true }); cw.diffuseTexture = conTex;
      const cutTex = new B.DynamicTexture("wCutTex", 256, scene, true);
      { const g = cutTex.getContext(); g.fillStyle = "#b9b3a6"; g.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 900; i++) { const v = Math.random(); g.fillStyle = `rgba(${90 + v * 70},${88 + v * 66},${80 + v * 60},.7)`; g.beginPath(); g.arc(Math.random() * 256, Math.random() * 256, 1.5 + Math.random() * 4, 0, TAU); g.fill(); }
        cutTex.update(); }
      cutTex.uScale = cutTex.vScale = 0.2;
      const cutMat = M.mat("wCut", { color: "#ffffff", spec: 0.05, double: true }); cutMat.diffuseTexture = cutTex;
      const rockTex = speck("wRockTex", "#7a7268", 6000, (v) => `rgba(${60 + v * 100},${56 + v * 92},${50 + v * 84},.55)`);
      rockTex.uScale = rockTex.vScale = 0.35;

      /* ── 해안 절벽: 바위 높이 지형 (가파른 면 + 풀 덮인 위) ── */
      const CX = 10;                               // 절벽 아래 끝
      const cliffH = (x, z) => {
        const n = 0.8 * Math.sin(z * 0.7) * Math.cos(x * 0.9) + 0.5 * Math.sin(z * 1.9 + x * 1.3) + 0.3 * Math.sin(z * 4.1 - x * 2.7);
        const t = PP.clamp((x - CX + 0.6 * Math.sin(z * 0.35)) / 3.2, 0, 1);
        return lerp(BOT - 0.5, 4.2, Math.pow(t, 0.55)) + n * (t > 0 && t < 1 ? 1 : 0.35) + (x > 30 ? Math.sin(z * 0.15 + x * 0.1) * 1.2 : 0);
      };
      const NXC = 90, NZC = 120, cx0 = CX - 1, cx1 = 70;
      const cliff = B.MeshBuilder.CreateGround("cliff", { width: 1, height: Z1 - Z0, subdivisionsX: NXC, subdivisionsY: NZC, updatable: true }, scene);
      {
        const pos = cliff.getVerticesData(B.VertexBuffer.PositionKind), col = [], uv = [];
        for (let i = 0; i < pos.length; i += 3) {
          const u = pos[i] + 0.5, x = lerp(cx0, cx1, Math.pow(u, 1.8)), z = pos[i + 2] + (Z0 + Z1) / 2, y = cliffH(x, z);
          pos[i] = x; pos[i + 1] = y; pos[i + 2] = z;
          const top = PP.clamp((y - 3.0) / 0.8, 0, 1), wet = PP.clamp((0.8 - y) / 2, 0, 1);
          col.push(lerp(lerp(1, 0.55, wet), 0.62, top), lerp(lerp(1, 0.52, wet), 0.86, top), lerp(lerp(1, 0.5, wet), 0.48, top), 1);
          uv.push(z * 0.5, y * 0.5 + x * 0.2);
        }
        cliff.setVerticesData(B.VertexBuffer.PositionKind, pos);
        cliff.setVerticesData(B.VertexBuffer.ColorKind, col, false, 4);
        cliff.setVerticesData(B.VertexBuffer.UVKind, uv);
        const nr = []; B.VertexData.ComputeNormals(pos, cliff.getIndices(), nr); cliff.setVerticesData(B.VertexBuffer.NormalKind, nr);
        cliff.refreshBoundingInfo();
      }
      const cliffMat = M.mat("cliffMat", { color: "#ffffff", spec: 0.04 }); cliffMat.diffuseTexture = rockTex;
      cliff.material = cliffMat; cliff.useVertexColors = true; cliff.receiveShadows = true;
      PP.info(cliff, "해안 절벽", "파도가 부딪히는 바위 해안. 파력 발전소는 파도 에너지가 큰 바닷가 절벽이나 방파제에 붙여 짓는다.");
      const seaRock = B.MeshBuilder.CreatePolyhedron("seaRock", { type: 2, size: 1 }, scene);
      seaRock.material = M.mat("seaRockMat", { color: "#6c655c", spec: 0.05 });
      for (let k = 0; k < 70; k++) { const sc = 0.5 + Math.random() * 1.6; seaRock.thinInstanceAdd(B.Matrix.Scaling(sc * 1.4, sc * 0.7, sc).multiply(B.Matrix.RotationYawPitchRoll(Math.random() * 6, Math.random() * 6, 0)).multiply(B.Matrix.Translation(lerp(-30, 8, Math.random()), BOT + 0.3, lerp(Z0, Z1, Math.random())))); }
      seaRock.isPickable = false;

      /* ── 테트라포드 소파 블록 (공기실 양옆) ── */
      const tParts = [], dirs = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]];
      for (const d of dirs) {
        const v = V3(...d).normalize();
        const leg = B.MeshBuilder.CreateCylinder("tLeg", { height: 1, diameterTop: 0.5, diameterBottom: 0.9, tessellation: 10 }, scene);
        leg.position = v.scale(0.5);
        const ax = B.Vector3.Cross(B.Axis.Y, v);
        leg.rotationQuaternion = B.Quaternion.RotationAxis(ax.normalize(), Math.acos(v.y));
        tParts.push(leg);
      }
      const tetra = B.Mesh.MergeMeshes(tParts, true);
      tetra.material = M.mat("tetraMat", { color: "#bdb8ad", spec: 0.06 });
      const mound = (x, side) => lerp(BOT + 0.3, 2.6, PP.clamp((x + 6) / 12, 0, 1));
      for (const [za, zb] of [[Z0 + 1, -6.6], [6.6, Z1 - 1]]) {
        for (let k = 0; k < 170; k++) {
          const x = lerp(-6, CX + 1, Math.random()), z = lerp(za, zb, Math.random());
          const y = Math.min(mound(x), cliffH(Math.max(x, CX - 0.5), z) + 1.5) - Math.random() * 1.2;
          tetra.thinInstanceAdd(B.Matrix.Scaling(1.25, 1.25, 1.25).multiply(B.Matrix.RotationYawPitchRoll(Math.random() * 6, Math.random() * 6, Math.random() * 6)).multiply(B.Matrix.Translation(x, y, z)));
        }
      }
      PP.info(tetra, "테트라포드 (소파 블록)", "다리가 넷인 콘크리트 블록. 서로 엇물려 쌓여 파도의 힘을 흩어 절벽과 구조물을 보호한다. 공기실 앞 입구만은 막지 않아 파도가 그대로 들어간다.");

      /* 물보라 (공기실 앞벽 · 테트라포드에 부딪힐 때) */
      const sprayOpt = (emitter, min, max) => ({ emitter, min, max, capacity: 700, rate: 0, minSize: 0.45, maxSize: 1.3, minLife: 0.5, maxLife: 1.1,
        c1: "#ffffffaa", c2: "#e4f6ff88", dead: "#ffffff00", gravity: V3(0, -9.8, 0), d1: V3(-2.2, 4, -0.8), d2: V3(-0.4, 7, 0.8), p0: 0.8, p1: 1.6 });
      const sprayC = PP.particles(ctx, sprayOpt(V3(-1.2, 0, 0), V3(0, 0, -5.6), V3(0, 0.2, 5.6)));
      const sprayL = PP.particles(ctx, sprayOpt(V3(-2, 0, 0), V3(0, 0, Z0 + 1), V3(2, 0.2, -6.6)));
      const sprayR = PP.particles(ctx, sprayOpt(V3(-2, 0, 0), V3(0, 0, 6.6), V3(2, 0.2, Z1 - 1)));

      /* ── 공기실 (케이슨): 기울어진 앞 커튼벽 · 경사 바닥 · 두꺼운 지붕 ── */
      const ROOF = 5.0, RT = 1.0, ZW = 6.0, WT = 0.6;
      const sidePoly = [[-1.7, ROOF + RT], [CX, ROOF + RT], [CX, BOT], [-2.6, BOT], [-1.0, -2.4]];
      const lipPoly = [[-1.7, ROOF + RT], [0.1, ROOF + RT], [0.1, ROOF], [-0.2, -2.2], [-1.0, -2.4]];
      const backPoly = [[CX - 0.6, ROOF + RT], [CX, ROOF + RT], [CX, BOT], [CX - 0.6, BOT]];
      const floorPoly = [[-2.6, BOT], [CX, BOT], [CX, BOT + 2.6], [0.6, BOT + 0.8]];
      const roofPoly = (xa, xb) => [[xa, ROOF + RT], [xb, ROOF + RT], [xb, ROOF], [xa, ROOF]];
      const sides = [], caps = [];
      const addE = (e) => { sides.push(e.side); caps.push(e.cap); };
      const zin0 = -ZW + WT, zin1 = ZW - WT;
      addE(PP.extrudeXY(scene, "lip", lipPoly, zin0, zin1, cw, cutMat));
      addE(PP.extrudeXY(scene, "back", backPoly, zin0, zin1, cw, cutMat));
      addE(PP.extrudeXY(scene, "floor", floorPoly, zin0, zin1, cw, cutMat));
      addE(PP.extrudeXY(scene, "roofA", roofPoly(0.1, DXr - 1.85), zin0, zin1, cw, cutMat));
      addE(PP.extrudeXY(scene, "roofB", roofPoly(DXr + 1.85, CX - 0.6), zin0, zin1, cw, cutMat));
      addE(PP.extrudeXY(scene, "roofC", roofPoly(DXr - 1.85, DXr + 1.85), 1.85, zin1, cw, cutMat));
      addE(PP.extrudeXY(scene, "roofD", roofPoly(DXr - 1.85, DXr + 1.85), zin0, -1.85, cw, cutMat));
      const farSide = PP.extrudeXY(scene, "sideFar", sidePoly, ZW - WT, ZW, cw, cw); sides.push(farSide.side, farSide.cap);
      const walls = B.Mesh.MergeMeshes(sides, true, true); walls.material = cw;
      const wallCaps = B.Mesh.MergeMeshes(caps, true, true); wallCaps.material = cutMat;
      const nearSide = PP.extrudeXY(scene, "sideNear", sidePoly, -ZW, -ZW + WT, cw, cw);
      const near = B.Mesh.MergeMeshes([nearSide.side, nearSide.cap], true, true); near.material = cw; near.isVisible = false;
      ctx.shells.push({ shell: walls, cut: near, fullMat: cw });
      PP.info(walls, "공기실 (케이슨)", "바다 쪽 아래가 뚫린 철근 콘크리트 방. 앞의 커튼벽이 바다 쪽으로 기울어 파도를 안으로 이끈다. 파도가 밀려오면 안쪽 수면이 올라가 공기를 덕트로 밀어내고, 파도가 빠지면 수면이 내려가 공기를 빨아들인다. 가까운 옆벽을 잘라 안을 보이게 했다.");
      PP.info(wallCaps, "공기실 단면", "잘라 낸 콘크리트 면. 앞 커튼벽 · 지붕 · 뒷벽 · 경사진 바닥이 하나로 이어진 상자(케이슨)이다. 지붕은 공기 압력을 견디도록 두껍다.");
      // 지붕 위 난간 · 앞쪽 파도막이
      const para = B.MeshBuilder.CreateBox("parapet", { width: 0.4, height: 1.4, depth: 2 * ZW }, scene);
      para.position.set(-1.5, ROOF + RT + 0.7, 0); para.material = cw;
      PP.info(para, "파도막이 벽", "폭풍 때 지붕 위로 넘치는 파도를 막는 낮은 벽.");
      const railP = [];
      for (const z of [-ZW + 0.2, ZW - 0.2]) { const r = B.MeshBuilder.CreateBox("rl", { width: CX + 1.4, height: 0.06, depth: 0.06 }, scene); r.position.set(CX / 2 - 0.6, ROOF + RT + 1.1, z); railP.push(r);
        for (let x = -1.2; x <= CX; x += 1.5) { const p = B.MeshBuilder.CreateBox("rp", { width: 0.06, height: 1.1, depth: 0.06 }, scene); p.position.set(x, ROOF + RT + 0.55, z); railP.push(p); } }
      const rails = B.Mesh.MergeMeshes(railP, true); rails.material = M.mat("railYellow", { color: "#e8b21c", metal: true }); rails.isPickable = false;
      // 절벽에서 지붕으로 건너는 다리
      const bridge = B.MeshBuilder.CreateBox("bridge", { width: 5, height: 0.35, depth: 2.2 }, scene);
      bridge.position.set(CX + 2.2, ROOF + RT + 0.1, -3.2); bridge.rotation.z = -0.05; bridge.material = M.mat("bridgeMat", { color: "#8f979e", metal: true });
      PP.info(bridge, "점검 다리", "육지에서 공기실 지붕의 기계실로 건너가는 다리.");

      const inner = PP.makeWater(ctx, { x0: 0.0, x1: CX - 0.62, z0: zin0, z1: zin1, nx: 50, nz: 60, deep: "#0a3d5f", shallow: "#1f8fae", alpha: 0.92, crestFoam: 0.35 });
      PP.makeWaterSkirt(ctx, inner, { p0: [0.0, zin0 + 0.01], p1: [CX - 0.62, zin0 + 0.01], bottom: BOT, n: 70 });
      PP.info(inner.mesh, "물기둥 (내부 수면)", "파도를 따라 오르내리는 공기실 안의 물. 피스톤처럼 위쪽 공기를 밀었다 당겼다 한다.");
      inner.mesh.isPickable = true;

      /* ── 기계실 (지붕 위 건물) ── */
      const HB = ROOF + RT, HT = HB + 9.5;     // 기계실 바닥·지붕
      const hx0 = 0.6, hx1 = CX - 0.6, hz = 4.4;
      const panelTex = new B.DynamicTexture("housePanel", { width: 512, height: 256 }, scene, true);
      { const g = panelTex.getContext(); g.fillStyle = "#dde3e8"; g.fillRect(0, 0, 512, 256);
        g.strokeStyle = "#b6c0c9"; g.lineWidth = 2; for (let x = 0; x < 512; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke(); }
        g.fillStyle = "#466b8c"; for (let i = 0; i < 4; i++) g.fillRect(40 + i * 120, 60, 70, 46);
        g.fillStyle = "#2f6fa8"; g.fillRect(0, 230, 512, 26); panelTex.update(); }
      const houseMat = M.mat("houseMat", { color: "#ffffff", spec: 0.25, double: true }); houseMat.diffuseTexture = panelTex;
      const hParts = [];
      const hb = (w, h, d, x, y, z) => { const b = B.MeshBuilder.CreateBox("hw", { width: w, height: h, depth: d }, scene); b.position.set(x, y, z); hParts.push(b); };
      hb(0.25, HT - HB, 2 * hz, hx0, (HB + HT) / 2, 0);      // 바다 쪽 벽
      hb(0.25, HT - HB, 2 * hz, hx1, (HB + HT) / 2, 0);      // 육지 쪽 벽
      hb(hx1 - hx0, HT - HB, 0.25, (hx0 + hx1) / 2, (HB + HT) / 2, hz);  // 먼 벽
      const house = B.Mesh.MergeMeshes(hParts, true); house.material = houseMat;
      const hRoofM = M.mat("hRoof", { color: "#4c6b85", spec: 0.3, double: true });
      const hRoof = B.MeshBuilder.CreateBox("houseRoof", { width: hx1 - hx0 + 0.8, height: 0.35, depth: 2 * hz + 0.8 }, scene);
      hRoof.position.set((hx0 + hx1) / 2, HT + 0.17, 0); hRoof.material = hRoofM;
      const hNear = B.MeshBuilder.CreateBox("houseNear", { width: hx1 - hx0, height: HT - HB, depth: 0.25 }, scene);
      hNear.position.set((hx0 + hx1) / 2, (HB + HT) / 2, -hz); hNear.material = houseMat; hNear.isVisible = false;
      ctx.shells.push({ shell: house, cut: hNear, fullMat: houseMat });
      PP.info(house, "기계실", "웰스 터빈과 발전기, 제어반이 들어 있는 건물. 바닷물과 소음으로부터 기계를 보호한다. 앞벽을 잘라 안을 보이게 했다.");
      const cab = B.MeshBuilder.CreateBox("cabinet", { width: 0.8, height: 2.2, depth: 2.4 }, scene);
      cab.position.set(hx1 - 0.7, HB + 1.1, 2.6); cab.material = M.mat("cabMat", { color: "#d5d9de", spec: 0.3 });
      PP.info(cab, "제어반 · 전력 변환기", "파도에 따라 들쭉날쭉한 발전기 출력을 고른 60 Hz 교류로 바꾸고, 터빈 회전수를 알맞게 조절한다.");
      const ibeam = B.MeshBuilder.CreateBox("craneBeam", { width: hx1 - hx0 - 0.4, height: 0.4, depth: 0.25 }, scene);
      ibeam.position.set((hx0 + hx1) / 2, HT - 0.5, 0); ibeam.material = M.mat("craneYellow", { color: "#e8b21c", metal: true });
      PP.info(ibeam, "천장 크레인 보", "정비할 때 발전기와 터빈을 들어 올리는 레일.");

      /* ── 덕트 · 차단 밸브 · 웰스 터빈 · 발전기 · 배기 소음기 ── */
      const DX = DXr;
      const ductMat = M.mat("ductMat", { color: "#6f8fa8", metal: true, double: true });
      const duct = PP.makeShell(ctx, "duct", { profile: [[ROOF - 0.2, 2.3], [ROOF + 0.4, 1.75], [ROOF + 1.2, 1.7], [HB + 4.8, 1.7], [HB + 5.6, 2.2], [HB + 6.2, 2.2]], thickness: 0.1, gap: PP.GAP_V, mat: ductMat, tess: 64 });
      duct.node.rotation.z = Math.PI / 2; duct.node.position.set(DX, 0, 0);
      PP.info(duct.node, "공기 덕트", "공기실의 공기가 드나드는 굵은 관. 아래 입구를 나팔처럼 넓혀 공기가 매끄럽게 들어가게 했다. 앞을 잘라 안의 터빈이 보인다.");
      for (const fy of [HB + 0.2, HB + 3.6]) { const fl = B.MeshBuilder.CreateTorus("ductFlange", { diameter: 3.55, thickness: 0.18, tessellation: 48 }, scene); fl.position.set(DX, fy, 0); fl.material = M.steel; }
      // 차단 밸브 (나비 밸브)
      const valve = new B.TransformNode("valve", scene); valve.position.set(DX, HB + 0.9, 0);
      const vdisc = B.MeshBuilder.CreateCylinder("valveDisc", { height: 0.08, diameter: 3.2, tessellation: 40 }, scene);
      vdisc.rotation.z = Math.PI / 2; vdisc.material = M.mat("valveMat", { color: "#c0392b", metal: true }); vdisc.parent = valve;
      const vspin = B.MeshBuilder.CreateCylinder("valveSpindle", { height: 3.8, diameter: 0.12 }, scene);
      vspin.rotation.x = Math.PI / 2; vspin.material = M.steel; vspin.parent = valve;
      valve.rotation.x = 0;
      PP.info(vdisc, "차단 밸브 (나비 밸브)", "폭풍 때나 정비할 때 덕트를 막아 터빈을 보호하는 원판 밸브. 평소에는 세워 두어(열림) 공기가 지나간다.");
      // 웰스 터빈: 대칭 날개꼴(NACA0015) 8 장
      const wells = new B.TransformNode("wells", scene);
      wells.position.set(DX, HB + 2.6, 0);
      const hub = B.MeshBuilder.CreateCylinder("whub", { height: 0.7, diameter: 1.1, tessellation: 32 }, scene);
      hub.material = M.darkSteel; hub.parent = wells;
      for (const sy of [-1, 1]) { const nc = B.MeshBuilder.CreateCylinder("wnose", { height: 0.7, diameterTop: sy > 0 ? 0.2 : 1.1, diameterBottom: sy > 0 ? 1.1 : 0.2, tessellation: 32 }, scene); nc.position.y = sy * 0.7; nc.material = M.darkSteel; nc.parent = wells; }
      const bladeMat = M.mat("wellsBlade", { color: "#e9b44c", metal: true, double: true });
      const wPaths = [];
      for (let i = 0; i <= 8; i++) {
        const r = lerp(0.52, 1.62, i / 8), chord = 0.62, tr = 0.15, loop = [];
        for (let k = 0; k < 28; k++) {
          const u = k / 28, up = u < 0.5, beta = up ? TAU * u : TAU * (u - 0.5);
          const xx = up ? (1 + Math.cos(beta)) / 2 : (1 - Math.cos(beta)) / 2;
          const yt = 5 * tr * (0.2969 * Math.sqrt(xx) - 0.126 * xx - 0.3516 * xx * xx + 0.2843 * xx ** 3 - 0.1036 * xx ** 4);
          const tg = (0.35 - xx) * chord, ax = (up ? yt : -yt) * chord;
          const f = tg / r;
          loop.push(V3(r * Math.cos(f), ax, r * Math.sin(f)));
        }
        wPaths.push(loop);
      }
      for (let k = 0; k < 8; k++) {
        const bl = B.MeshBuilder.CreateRibbon("wellsBlade", { pathArray: wPaths, closePath: true, sideOrientation: B.Mesh.DOUBLESIDE }, scene);
        bl.rotation.y = (k / 8) * TAU; bl.material = bladeMat; bl.parent = wells;
        PP.info(bl, "웰스 터빈 날개", "좌우(위아래) 대칭인 날개꼴(NACA0015)이 회전면과 나란히 붙어 있다. 공기가 아래에서 오든 위에서 오든 날개에 생기는 양력의 회전 방향 성분이 같아서, 터빈은 늘 같은 방향으로 돈다.");
      }
      PP.info(hub, "웰스 터빈", "1976년 앨런 웰스가 고안한, 양방향 공기 흐름에서 한 방향으로만 도는 터빈.");
      // 발전기 (덕트 위, 같은 축)
      const gnode = new B.TransformNode("gnode", scene);
      gnode.position.set(DX, HB + 7.6, 0); gnode.rotation.z = Math.PI / 2;
      const gen = PP.makeGenerator(ctx, { parent: gnode, length: 2.8, radius: 1.4, poles: 4, gap: PP.GAP_V, shaftLen: 6.4, shaftShift: -2.6, turns: 3, detail: true });
      const gframe = [];
      for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const leg = B.MeshBuilder.CreateBox("gleg", { width: 0.22, height: 1.6, depth: 0.22 }, scene); leg.position.set(DX + sx * 1.6, HB + 6.15, sz * 1.6); gframe.push(leg); }
      const gplate = B.MeshBuilder.CreateBox("gplate", { width: 3.8, height: 0.22, depth: 3.8 }, scene); gplate.position.set(DX, HB + 6.25, 0); gframe.push(gplate);
      const gf = B.Mesh.MergeMeshes(gframe, true); gf.material = M.darkSteel;
      // 배기 소음기 (덕트 꼭대기 → 육지 쪽 벽 밖)
      const silencer = PP.makeShell(ctx, "silencer", { profile: [[DX + 1.4, 1.0], [hx1 + 0.3, 1.0], [hx1 + 0.5, 1.25], [hx1 + 2.6, 1.25]], thickness: 0.08, gap: PP.GAP_H, mat: M.mat("silMat", { color: "#9aa6b0", metal: true, double: true }) });
      silencer.node.position.set(0, HB + 5.9, 0);
      const louver = B.MeshBuilder.CreateBox("louver", { width: 0.06, height: 2.3, depth: 0.12 }, scene); louver.material = M.darkSteel;
      for (let k = 0; k < 9; k++) louver.thinInstanceAdd(B.Matrix.RotationX(0.6).multiply(B.Matrix.Translation(hx1 + 2.6, HB + 5.9, -1.0 + k * 0.25)));
      PP.info(silencer.node, "배기 소음기", "덕트를 오가는 공기가 바깥으로 나가고 들어오는 통로. 큰 공기 소리를 줄이는 소음기와 비를 막는 루버(비늘창)가 달려 있다.");

      /* ── 육지 쪽 변전 설비 · 전선 ── */
      const sub = B.MeshBuilder.CreateBox("substation", { width: 4, height: 3, depth: 3.4 }, scene);
      sub.position.set(CX + 10, cliffH(CX + 10, 6) + 1.5, 6); sub.material = M.mat("subMat", { color: "#6f8a6a", spec: 0.25 });
      PP.info(sub, "변압기", "발전기에서 나온 전기의 전압을 높여 육지의 전력망으로 보낸다.");
      PP.makePipe(ctx, "cable", [V3(hx1 - 0.7, HB + 2.4, 2.6), V3(hx1 + 0.4, HB + 2.4, 2.6), V3(CX + 2, HB + 0.3, 4.6), V3(CX + 8, cliffH(CX + 8, 6) + 0.4, 6)], 0.09, M.mat("cableMat", { color: "#222222", spec: 0.3 }), 0.8);

      /* 공기 알갱이: 공기실 → 덕트 → 소음기 → 밖 */
      const airPath = [V3(DX, 0.6, 0), V3(DX, ROOF, 0), V3(DX, HB + 5.2, 0), V3(DX + 1.2, HB + 5.9, 0), V3(hx1 + 2.8, HB + 5.9, 0), V3(hx1 + 5, HB + 6.5, 0)];
      const air = new PP.Flow(ctx, { path: PP.roundPath(airPath, 1.0), count: 220, size: 0.15, color: "#e8fbff", spread: 0.9, speed: 1 });
      const air2 = { update() {}, density: 1 };

      ctx.label("파도의 진행 방향 →", V3(-30, 3.2, -10));
      ctx.label("공기실 (케이슨)", V3(4.5, 1.5, -ZW), { cls: "big" });
      const lvlTag = ctx.label("물기둥", V3(4, 0, -ZW + 0.7), { cls: "cool" });
      const airTag = ctx.label("공기", V3(DX - 2.4, HB + 4.2, -1.7), { cls: "val" });
      ctx.label("웰스 터빈", V3(DX + 2.0, HB + 2.6, -1.2));
      ctx.label("발전기", V3(DX, HB + 9.0, -0.8), { cls: "big" });
      ctx.label("덕트", V3(DX - 2.2, HB - 0.6, -1));
      ctx.label("차단 밸브", V3(DX + 1.7, HB + 0.9, -1.4));
      ctx.label("기계실", V3((hx0 + hx1) / 2, HT + 0.6, -hz), { cls: "big" });
      ctx.label("배기 소음기", V3(hx1 + 1.8, HB + 7.2, 0));
      ctx.label("테트라포드", V3(1, 2.5, Z0 + 4));
      ctx.label("앞 커튼벽", V3(-1.0, -1.8, -ZW + 0.4));

      /* ── 물 입자의 원운동: 파도가 지나가도 물은 제자리에서 원을 그린다 (깊을수록 작은 원) ── */
      const ORB_Z = Z0 - 0.35, ox = [], oy = [];
      for (let x = -96; x <= -8; x += 8) for (let y = 0; y >= BOT + 1; y -= 1.6) { ox.push(x); oy.push(y); }
      const NO = ox.length;
      const odot = B.MeshBuilder.CreateSphere("orbitDot", { diameter: 0.46, segments: 8 }, scene);
      odot.material = M.mat("orbitDotMat", { color: "#ffd23f", unlit: true }); odot.isPickable = true; odot.alwaysSelectAsActiveMesh = true; odot.metadata = { noShadow: true, noOcclude: true };
      const ring = B.MeshBuilder.CreateTorus("orbitRing", { diameter: 2, thickness: 0.07, tessellation: 40 }, scene);
      ring.rotation.x = Math.PI / 2; ring.bakeCurrentTransformIntoVertices();
      ring.material = M.mat("orbitRingMat", { color: "#fff2b0", unlit: true }); ring.material.alpha = 0.75; ring.isPickable = false; ring.alwaysSelectAsActiveMesh = true; ring.metadata = { noShadow: true, noOcclude: true };
      if (ctx.glow) { ctx.glow.addExcludedMesh(odot); ctx.glow.addExcludedMesh(ring); }
      const odBuf = new Float32Array(16 * NO), rgBuf = new Float32Array(16 * NO);
      for (let i = 0; i < NO; i++) { odBuf[i * 16 + 15] = rgBuf[i * 16 + 15] = 1; }
      odot.thinInstanceSetBuffer("matrix", odBuf, 16, false); ring.thinInstanceSetBuffer("matrix", rgBuf, 16, false);
      PP.info(odot, "물 입자의 원운동", "파도가 지나갈 때 물은 파도를 따라 앞으로 흘러가지 않고 제자리에서 원을 그리며 돈다. 수면 가까이는 원이 파고만큼 크고, 깊어질수록 원이 빠르게 작아진다(반파장 깊이에서 약 1/23). 에너지만 앞으로 전해지는 것이다. 그래서 파력 발전은 수면 가까이에서 에너지를 얻는다.");
      ctx.label("물 입자의 원운동", V3(-50, 1.5, ORB_Z), { cls: "val" });

      /* ── 공기 압력계 · 안전 밸브 · 배기 안개 · 파랑 관측 부이 ── */
      const relief = B.MeshBuilder.CreateCylinder("reliefValve", { height: 0.8, diameter: 0.9, tessellation: 20 }, scene);
      relief.position.set(2.2, ROOF + RT + 0.4, -2.6); relief.material = M.mat("reliefMat", { color: "#c0392b", metal: true });
      PP.info(relief, "안전 밸브", "폭풍 때 공기실 압력이 너무 높아지면 열려 공기를 내보내 터빈과 구조물을 보호한다.");
      const reliefPuff = PP.particles(ctx, { emitter: V3(2.2, ROOF + RT + 0.9, -2.6), min: V3(-0.2, 0, -0.2), max: V3(0.2, 0, 0.2), tex: ctx.cloud || (ctx.cloud = PP.cloudTexture(scene)), spin: 1,
        minSize: 0.6, maxSize: 1.4, grow: 2, minLife: 0.6, maxLife: 1.2, rate: 0, p0: 3, p1: 5, c1: "#ffffffc0", c2: "#eaf6ffa0", dead: "#ffffff00", d1: V3(-0.3, 1, -0.3), d2: V3(0.3, 1.4, 0.3), capacity: 200 });
      const exhaustMist = PP.particles(ctx, { emitter: V3(hx1 + 2.7, HB + 5.9, 0), min: V3(0, -0.8, -0.9), max: V3(0.2, 0.8, 0.9), tex: ctx.cloud, spin: 0.8,
        minSize: 0.5, maxSize: 1.2, grow: 2.2, minLife: 0.6, maxLife: 1.3, rate: 0, p0: 2, p1: 4, c1: "#ffffffa0", c2: "#e8f6ff80", dead: "#ffffff00", d1: V3(1, 0.2, -0.3), d2: V3(1.6, 0.6, 0.3), capacity: 300 });
      const gaugeT = new B.DynamicTexture("pGauge", { width: 256, height: 256 }, scene, true);
      const drawGauge = (p) => {
        const g = gaugeT.getContext(); g.clearRect(0, 0, 256, 256);
        g.fillStyle = "#f6f1e4"; g.beginPath(); g.arc(128, 128, 120, 0, TAU); g.fill(); g.lineWidth = 8; g.strokeStyle = "#333"; g.stroke();
        g.lineWidth = 4; for (let i = -5; i <= 5; i++) { const a = -Math.PI / 2 + (i / 5) * 2.2; g.beginPath(); g.moveTo(128 + 95 * Math.cos(a), 128 + 95 * Math.sin(a)); g.lineTo(128 + 112 * Math.cos(a), 128 + 112 * Math.sin(a)); g.stroke(); }
        g.fillStyle = "#333"; g.font = "bold 26px sans-serif"; g.textAlign = "center"; g.fillText("0", 128, 60); g.fillText("−", 40, 150); g.fillText("+", 216, 150); g.font = "22px sans-serif"; g.fillText("kPa", 128, 200);
        const a = -Math.PI / 2 + clamp(p / 4, -1, 1) * 2.2; g.strokeStyle = "#d0281b"; g.lineWidth = 7; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + 88 * Math.cos(a), 128 + 88 * Math.sin(a)); g.stroke();
        g.fillStyle = "#111"; g.beginPath(); g.arc(128, 128, 10, 0, TAU); g.fill(); gaugeT.update();
      };
      drawGauge(0);
      const gauge = B.MeshBuilder.CreatePlane("pressureGauge", { size: 1.3 }, scene);
      const gm = new B.StandardMaterial("pGaugeMat", scene); gm.emissiveTexture = gaugeT; gm.opacityTexture = gaugeT; gm.disableLighting = true; gm.diffuseColor = B.Color3.Black(); gm.backFaceCulling = false;
      gauge.material = gm; gauge.position.set(DX - 2.3, HB + 1.6, -1.6); gauge.rotation.y = 0.3;
      if (ctx.glow) ctx.glow.addExcludedMesh(gauge);
      PP.info(gauge, "공기실 압력계", "공기실 공기의 압력이 바깥 공기보다 얼마나 높은지(+) 낮은지(−) 보여 준다. 물기둥이 올라가면 +, 내려가면 − 가 되어 바늘이 좌우로 흔들린다.");
      const pTag = ctx.label("압력 0.0 kPa", V3(DX - 2.3, HB + 2.4, -1.6), { cls: "val" });
      // 파랑 관측 부이
      const buoy = new B.TransformNode("waveBuoy", scene);
      { const bb = B.MeshBuilder.CreateSphere("buoyBody", { diameter: 2.2, segments: 20 }, scene); bb.scaling.y = 0.6; bb.parent = buoy; bb.material = M.mat("buoyMat", { color: "#f2c418", spec: 0.4 });
        const bm = B.MeshBuilder.CreateCylinder("buoyMast", { height: 2.4, diameter: 0.12 }, scene); bm.position.y = 1.4; bm.parent = buoy; bm.material = M.steel;
        const bl = B.MeshBuilder.CreateSphere("buoyLamp", { diameter: 0.32 }, scene); bl.position.y = 2.7; bl.parent = buoy; bl.material = M.mat("buoyLampMat", { color: "#552200", emissive: "#ffb020", unique: true });
        buoy.lamp = bl.material;
        PP.info(bb, "파랑 관측 부이", "바다에 띄워 파도의 높이와 주기를 재는 노란 부이. 그 값으로 공기실에 들어올 파도 에너지를 미리 알고 터빈을 조절한다."); }
      const buoyTag = ctx.label("파랑 관측 부이", V3(-60, 3.5, 14), { cls: "val" });

      /* ── 점흡수 부이 + 바닥의 선형 발전기 (잘라 보기) ── */
      const PA = V3(-36, 0, -10.5);
      const paBuoy = new B.TransformNode("paBuoy", scene);
      { const body = B.MeshBuilder.CreateCylinder("paBody", { height: 1.8, diameter: 4.4, tessellation: 40 }, scene); body.parent = paBuoy; body.material = M.mat("paMat", { color: "#f06a1c", spec: 0.4 });
        const dome = B.MeshBuilder.CreateSphere("paDome", { diameter: 4.4, slice: 0.5, segments: 24 }, scene); dome.scaling.y = 0.35; dome.position.y = 0.9; dome.parent = paBuoy; dome.material = body.material;
        const keel = B.MeshBuilder.CreateCylinder("paKeel", { height: 1.0, diameterTop: 4.4, diameterBottom: 1.2, tessellation: 40 }, scene); keel.position.y = -1.4; keel.parent = paBuoy; keel.material = M.mat("paKeelMat", { color: "#3d4650", spec: 0.3 });
        PP.info(body, "점흡수 부이", "지름 수 m 의 뜨는 통. 파도 마루가 오면 떠오르고 골이 오면 내려가며, 줄로 이어진 바닥 발전기의 자석 막대를 위아래로 움직인다."); }
      const tether = B.MeshBuilder.CreateCylinder("paTether", { height: 1, diameter: 0.12 }, scene); tether.material = M.mat("tetherMat", { color: "#222428", spec: 0.3 });
      // 선형 발전기: 바닥에 고정된 통(잘라 보기) + 코일 + 자석 막대(번역자)
      const LGy0 = BOT + 0.2, LGy1 = BOT + 6.6;
      const lgShell = PP.makeShell(ctx, "linGen", { profile: [[LGy0, 1.55], [LGy1, 1.55], [LGy1 + 0.4, 0.5]], thickness: 0.1, gap: PP.GAP_V, mat: M.mat("lgMat", { color: "#5f7d96", metal: true, double: true }) });
      lgShell.node.rotation.z = Math.PI / 2; lgShell.node.position.set(PA.x, 0, PA.z);
      PP.info(lgShell.node, "선형 발전기", "바다 밑바닥에 고정한 원통. 속에 구리 코일이 층층이 감겨 있고, 가운데로 자석 막대가 오르내린다. 앞을 잘라 속을 보이게 했다.");
      const lgBase = B.MeshBuilder.CreateCylinder("lgBase", { height: 0.6, diameter: 4.2, tessellation: 32 }, scene); lgBase.position.set(PA.x, BOT + 0.1, PA.z); lgBase.material = M.mat("lgBaseMat", { color: "#8a8478" });
      const NCOIL = 9, lgCoils = [];
      for (let i = 0; i < NCOIL; i++) {
        const cm = M.mat("lgCoil" + i, { color: "#c8773a", metal: true, unique: true });
        const c = B.MeshBuilder.CreateTorus("lgCoil", { diameter: 2.15, thickness: 0.36, tessellation: 40 }, scene);
        c.position.set(PA.x, LGy0 + 0.75 + i * 0.62, PA.z); c.material = cm;
        PP.info(c, "고정자 코일", "자석 막대 둘레에 감긴 구리 코일. 막대의 N·S 자석이 번갈아 지나갈 때마다 코일 속 자기 선속이 바뀌어 기전력이 생긴다. 빛나는 정도가 지금 이 코일의 기전력이다.");
        lgCoils.push({ c, cm, y: c.position.y });
      }
      const transl = new B.TransformNode("translator", scene); transl.position.set(PA.x, 0, PA.z);
      const NMAG = 12, magH = 0.52;
      const magN = M.mat("magN", { color: "#e2453c", spec: 0.4, emissive: "#3a0a06" }), magS = M.mat("magS", { color: "#2f6fe0", spec: 0.4, emissive: "#081a3a" });
      for (let i = 0; i < NMAG; i++) {
        const d = B.MeshBuilder.CreateCylinder("magnet", { height: magH * 0.94, diameter: 1.15, tessellation: 28 }, scene);
        d.parent = transl; d.position.y = (i - (NMAG - 1) / 2) * magH; d.material = i % 2 ? magS : magN;
        PP.info(d, i % 2 ? "자석 (S극이 위)" : "자석 (N극이 위)", "자석 막대(번역자)는 극의 방향을 번갈아 쌓은 자석들로 되어 있다. 막대가 코일 속을 지나갈 때 코일을 지나는 자기장의 방향이 N → S → N 으로 계속 바뀐다.");
      }
      const rod = B.MeshBuilder.CreateCylinder("translatorRod", { height: NMAG * magH + 2, diameter: 0.3 }, scene); rod.parent = transl; rod.position.y = 1; rod.material = M.steel;
      const spring = B.MeshBuilder.CreateTube("endStop", { path: Array.from({ length: 60 }, (_, k) => V3(0.55 * Math.cos(k * 0.7), BOT + 0.4 + k * 0.025, 0.55 * Math.sin(k * 0.7))), radius: 0.05 }, scene);
      spring.position.set(PA.x, 0, PA.z); spring.material = M.steel;
      PP.info(spring, "끝 멈춤 용수철", "아주 큰 파도에 막대가 바닥에 세게 부딪히지 않게 받쳐 준다.");
      const paCable = PP.makePipe(ctx, "paCable", [V3(PA.x + 1.6, BOT + 0.4, PA.z), V3(PA.x + 18, BOT + 0.3, PA.z + 2), V3(-2, BOT + 0.3, -8), V3(1, -2, -8)], 0.1, M.mat("seaCable", { color: "#222428", spec: 0.3 }), 1.5);
      void paCable;
      const MDw = { maxDist: 40 };
      ctx.label("점흡수 부이", V3(PA.x, 4, PA.z), { cls: "big", maxDist: 60 });
      ctx.label("선형 발전기 (자석 막대 + 코일)", V3(PA.x + 2.6, LGy1 + 0.6, PA.z - 1), { cls: "val", ...MDw });
      const emfTag = ctx.label("기전력 0", V3(PA.x - 2.8, LGy0 + 3, PA.z - 1.2), { cls: "val", ...MDw });
      ctx.label("자석 N·S 번갈아", V3(PA.x - 2.2, LGy0 + 1.2, PA.z - 1.2), MDw);

      /* ── 펠라미스: 파도 위 마디 원통 ── */
      const PL = { x0: -102, z: 14, n: 5, L: 7 };
      const plSeg = [], plJoint = [];
      const segM = M.mat("plSeg", { color: "#d3392b", spec: 0.4 });
      for (let i = 0; i < PL.n; i++) {
        const seg = B.MeshBuilder.CreateCapsule("plTube", { radius: 0.95, height: PL.L - 0.3, orientation: B.Vector3.Right(), tessellation: 20 }, scene); seg.material = segM;
        PP.info(seg, "펠라미스 마디", "속이 빈 강철 원통. 파도 위에 반쯤 잠겨 떠 있다. 파도 마루와 골이 지나며 이웃 마디와 꺾이는 각이 계속 바뀐다.");
        plSeg.push(seg);
      }
      for (let i = 0; i < PL.n - 1; i++) {
        const jm = M.mat("plJoint" + i, { color: "#e8b21c", metal: true, unique: true });
        const j = B.MeshBuilder.CreateCylinder("plJoint", { height: 1.4, diameter: 2.2, tessellation: 24 }, scene); j.rotation.z = Math.PI / 2; j.material = jm;
        const jn = new B.TransformNode("plJointNode", scene); j.parent = jn;
        PP.info(j, "관절 (유압 발전 모듈)", "마디가 꺾일 때 속의 유압 실린더가 기름을 밀어낸다. 그 기름이 유압 모터와 발전기를 돌린다. 꺾이는 빠르기만큼 빛난다.");
        plJoint.push({ jn, jm, prev: 0 });
      }
      const moor = B.MeshBuilder.CreateCylinder("plMoor", { height: 1, diameter: 0.1 }, scene); moor.material = tether.material;
      ctx.label("펠라미스 (마디 원통)", V3(PL.x0 + 16, 3.6, PL.z), { cls: "big", maxDist: 160 });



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
        // 물 입자 원운동 (주된 너울 성분)
        { const dx = sea.wa[0], A0 = sea.wa[2], k0 = sea.wa[3], w0 = sea.wb[0], Q0 = Math.max(0.6, sea.wb[1]), p0 = sea.wb[2];
          for (let i = 0; i < NO; i++) {
            const r = A0 * Math.exp(k0 * oy[i]), f = k0 * dx * ox[i] - w0 * sea.t + p0, o = i * 16;
            const px = ox[i] + Q0 * r * Math.cos(f), py = sea.level + oy[i] + r * Math.sin(f);
            odBuf[o] = odBuf[o + 5] = odBuf[o + 10] = 1; odBuf[o + 12] = px; odBuf[o + 13] = py; odBuf[o + 14] = ORB_Z;
            rgBuf[o] = Q0 * r; rgBuf[o + 5] = r; rgBuf[o + 10] = 1; rgBuf[o + 12] = ox[i]; rgBuf[o + 13] = sea.level + oy[i]; rgBuf[o + 14] = ORB_Z;
          }
          odot.thinInstanceBufferUpdated("matrix"); ring.thinInstanceBufferUpdated("matrix"); }
        // 부이
        { const bx = -60, bz = 14, h0 = sea.heightAt(bx, bz), hx = sea.heightAt(bx + 1, bz);
          buoy.position.set(bx, h0 + 0.2, bz); buoy.rotation.z = Math.atan2(hx - h0, 1);
          buoyTag.pos.set(bx, h0 + 3.8, bz); buoyTag.set(`파고 ${H.toFixed(1)} m · 주기 ${T.toFixed(1)} s`);
          // 점흡수 부이와 선형 발전기
          { const hb = sea.heightAt(PA.x, PA.z), hbp = sea.heightAt(PA.x, PA.z, sea.t - 0.05), vb = (hb - hbp) / 0.05;
            const hx = sea.heightAt(PA.x + 1.5, PA.z);
            paBuoy.position.set(PA.x, hb - 0.35, PA.z); paBuoy.rotation.z = Math.atan2(hx - hb, 1.5) * 0.6;
            const ty = clamp(LGy0 + 3.4 + (hb - sea.level) * 0.9, LGy0 + 1.6, LGy1 - 1.4);
            transl.position.y = ty;
            const topY = ty + NMAG * magH / 2 + 2, bottomB = hb - 2.2;
            tether.scaling.y = Math.max(0.1, bottomB - topY); tether.position.set(PA.x, (topY + bottomB) / 2, PA.z);
            for (const k of lgCoils) {
              const rel = (k.y - ty) / magH, ph = Math.PI * rel;            // 코일 위치에서의 자기장 = 극 배열의 공간 주기
              const e = -Math.cos(ph) * vb;                                  // ε ∝ −dΦ/dt = −(dΦ/dy)(dy/dt)
              const inside = Math.abs(k.y - ty) < NMAG * magH / 2 ? 1 : 0.15, g = clamp(Math.abs(e) / 2.2, 0, 1) * inside;
              k.cm.emissiveColor.set((e > 0 ? 1 : 0.3) * g, 0.55 * g, (e > 0 ? 0.25 : 1) * g);
            }
            s.paV = vb; s.paP = 18 * vb * vb;
            emfTag.set(`기전력 ∝ 속도 ${vb >= 0 ? "↑" : "↓"} ${Math.abs(vb).toFixed(2)} m/s`); }
          // 펠라미스
          { let px = PL.x0, py = sea.heightAt(px, PL.z) - 0.2, prevA = null;
            for (let i = 0; i < PL.n; i++) {
              const nx = px + PL.L, ny = sea.heightAt(nx, PL.z) - 0.2, a = Math.atan2(ny - py, PL.L);
              plSeg[i].position.set((px + nx) / 2, (py + ny) / 2, PL.z); plSeg[i].rotation.z = a;
              if (i > 0) { const j = plJoint[i - 1], bend = a - prevA, rate = (bend - j.prev) / Math.max(1e-3, dt); j.prev = bend;
                j.jn.position.set(px, py, PL.z); j.jn.rotation.z = (a + prevA) / 2;
                const g = clamp(Math.abs(rate) * 2.5, 0, 1); j.jm.emissiveColor.set(g, 0.65 * g, 0.05); s.plBend = Math.max(s.plBend * 0.98 || 0, Math.abs(bend)); }
              prevA = a; px = nx; py = ny;
            }
            const m0 = V3(PL.x0, sea.heightAt(PL.x0, PL.z) - 0.2, PL.z), m1 = V3(PL.x0 - 9, BOT, PL.z);
            moor.scaling.y = B.Vector3.Distance(m0, m1); moor.position = m0.add(m1).scale(0.5); moor.rotation.z = Math.atan2(m1.x - m0.x, m0.y - m1.y); }
          buoy.lamp.emissiveColor.set(Math.sin(performance.now() / 400) > 0.3 ? 1 : 0.1, 0.7 * (Math.sin(performance.now() / 400) > 0.3 ? 1 : 0.1), 0.1); }
        // 물기둥: 입구(x = 0)의 바다 수위를 조금 늦게, 조금 작게 따라간다
        const lagT = 0.45;
        const yNow = sea.heightAt(-0.4, 0, sea.t - lagT), yPrev = sea.heightAt(-0.4, 0, sea.t - lagT - 0.05);
        s.lvl = 0.92 * yNow;
        const dl = (0.92 * (yNow - yPrev)) / 0.05;
        inner.level = s.lvl;
        inner.update(dt);
        // 물보라: 벽 앞 수면이 빠르게 올라올 때
        const hw = sea.heightAt(-1.3, 0), hwp = sea.heightAt(-1.3, 0, sea.t - 0.05), rise = (hw - hwp) / 0.05;
        const hc = sea.heightAt(-2, 18), hcp = sea.heightAt(-2, 18, sea.t - 0.05), riseC = (hc - hcp) / 0.05;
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
        const pk = Math.sign(s.v) * 0.5 * 1.2 * s.v * s.v * 0.05; s.pk = pk;
        drawGauge(pk); pTag.set(`압력 ${pk >= 0 ? "+" : "−"}${Math.abs(pk).toFixed(1)} kPa`);
        exhaustMist.emitRate = s.v > 0.8 ? 40 * Math.min(1, s.v / 4) : 0;
        reliefPuff.emitRate = Math.abs(pk) > 3 ? 60 : 0;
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
          chamber: { label: "공기실 속", target: [4, 1.0, 0], alpha: -Math.PI / 2 - 0.2, beta: 1.45, radius: 30 },
          house: { label: "기계실", target: [DX, 11, 0], alpha: -Math.PI / 2 - 0.35, beta: 1.2, radius: 20 },
          turbine: { label: "웰스 터빈", target: [DX, 8.6, 0], alpha: -Math.PI / 2 - 0.3, beta: 0.95, radius: 9 },
          gen: { label: "발전기", target: [DX, 13.6, 0], alpha: -Math.PI / 2 - 0.2, beta: 1.05, radius: 9 },
          side: { label: "옆에서 (파도 단면)", target: [-14, -2, -16], alpha: -Math.PI / 2, beta: Math.PI / 2 - 0.04, radius: 44 },
          buoyGen: { label: "부이·선형 발전기", target: [-36, -4.5, -10.5], alpha: -Math.PI / 2 - 0.25, beta: 1.45, radius: 17 },
          pelamis: { label: "펠라미스", target: [-86, 0.5, 14], alpha: -Math.PI / 2 - 0.5, beta: 1.15, radius: 46 },
          orbit: { label: "물 입자 원운동", target: [-40, -4, -16], alpha: -Math.PI / 2, beta: Math.PI / 2 - 0.03, radius: 34 },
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
            ["점흡수 부이 속도", ((s.paV || 0) >= 0 ? "↑ " : "↓ ") + Math.abs(s.paV || 0).toFixed(2) + " m/s"],
            ["선형 발전기 출력", (s.paP || 0).toFixed(0) + " kW"],
            ["공기실 압력", (s.pk >= 0 ? "+" : "−") + Math.abs(s.pk || 0).toFixed(1) + " kPa", Math.abs(s.pk || 0) > 3 ? "warn" : ""],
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
