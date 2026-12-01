/* 조력 발전소 — 밀물 발전(시화호) · 썰물 발전(라 랑스 등) · 양방향 발전. 바다와 호수의 수위 차로 벌브 수차를 돌린다 */
"use strict";
(function () {
  const B = BABYLON, PP = window.PP, V3 = PP.V3, TAU = PP.TAU, clamp = PP.clamp, lerp = PP.lerp;
  PP.plants = PP.plants || [];

  PP.plants.push({
    id: "tidal", name: "조력 발전소 (시화호형)", ssao: true, short: "조력", icon: "🌙",
    sub: "밀물·썰물로 생긴 바다와 호수의 수위 차로 방조제 속 수로에 물을 흘려 벌브 수차와 발전기를 돌린다",
    chain: ["달·태양의 인력 (밀물·썰물)", "물의 위치 에너지 (수위 차)", "수차의 회전", "전기 에너지"],
    controls: [
      { id: "op", type: "select", label: "운전 방식", value: "flood", options: [["flood", "밀물 발전 (시화호)"], ["ebb", "썰물 발전 (라 랑스 등)"], ["two", "양방향 발전"]] },
      { id: "range", label: "조차 (밀물과 썰물의 높이 차)", min: 2, max: 9, step: 0.1, value: 6.5, fmt: (v) => v.toFixed(1) + " m", hint: "서해안은 조차가 커서(인천 약 8 m) 조력 발전에 알맞다. 사리(보름·그믐)에 크고 조금에 작다" },
      { id: "autoRange", type: "check", label: "사리·조금에 따라 조차 자동으로 ('사리와 조금' 모형의 날짜)", value: false },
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
    <h3>사리와 조금 ('사리와 조금' 시점)</h3>
    <p>해도 바닷물을 당기지만 그 효과는 달의 약 46 % 이다. 보름·그믐에는 해·지구·달이 한 줄로 서 두 부풂이 겹쳐 조차가 가장 크고(<b>사리</b>), 상현·하현에는 직각이 되어 서로 깎아 가장 작다(<b>조금</b>). 그래서 조력 발전소의 발전량은 약 15 일 간격으로 늘었다 줄었다 한다. '사리·조금에 따라 조차 자동으로'를 켜면 모형의 날짜에 맞춰 조차가 바뀐다.</p>
    <h3>조류 발전 ('조류 발전' 시점)</h3>
    <p>둑으로 바다를 막는 대신, 좁은 물길에서 빠르게 흐르는 물살로 물속 풍차를 돌린다. 물살의 일률은 P = ½ ρ A v³ 로 풍력과 같은 꼴이지만, 바닷물의 밀도(1025 kg/m³)가 공기의 약 840 배라 느린 물살로도 큰 힘을 얻는다. 물살은 밀물과 썰물 사이에 가장 빠르고, 만조·간조 때(정조) 잠깐 멈춘 뒤 방향이 바뀐다.</p>
    <p class="note">화면은 12시간 25분을 약 1분으로 줄여 보여 준다. 실제 수차는 화면보다 조금 빠르게(약 64 rpm) 돈다.</p>`,
    build(ctx) {
      const { scene, M } = ctx;
      ctx.hemi.intensity = 0.8;
      const Y0 = -18, PY = -9, DECK = 8;           // 바닥, 수로 중심, 상판 높이
      const XS = -12, XL = 12;                     // 발전동 바다 쪽 면, 호수 쪽 면
      const BW = 5.6, PT = 0.8, NU = 10;          // 호기 한 칸 폭, 칸막이 두께, 호기 수
      const ZF = -BW / 2 - PT / 2;                 // 앞(잘린) 칸막이 중심
      const bayZ = (i) => i * BW;                  // i 호기 중심 z
      const PH_Z1 = bayZ(NU - 1) + BW / 2 + PT / 2;
      const SL_Z0 = PH_Z1 + 9, NS = 8, SW = 7.2, SPT = 1.6;
      const slZ = (i) => SL_Z0 + SPT / 2 + i * (SW + SPT) + SW / 2;
      const SL_Z1 = SL_Z0 + NS * (SW + SPT) + SPT;
      const WALL_Z1 = 420;

      /* ── 재질: 콘크리트(겉면 · 자른 면), 바위 ── */
      const speck = (name, base, n, dot, sz = 256) => {
        const t = new B.DynamicTexture(name, sz, scene, true), g = t.getContext();
        g.fillStyle = base; g.fillRect(0, 0, sz, sz);
        for (let i = 0; i < n; i++) { const v = Math.random(); g.fillStyle = dot(v); const r = 1 + Math.random() * 2.5; g.fillRect(Math.random() * sz, Math.random() * sz, r, r); }
        t.update(); return t;
      };
      const conTex = speck("conTex", "#c9c4b8", 4000, (v) => `rgba(${120 + v * 80},${118 + v * 76},${110 + v * 70},.35)`);
      conTex.uScale = conTex.vScale = 0.12;
      const conMat = M.mat("phConcrete", { color: "#ffffff", spec: 0.08, double: true }); conMat.diffuseTexture = conTex;
      const cutTex = new B.DynamicTexture("cutTex", 256, scene, true);
      { const g = cutTex.getContext(); g.fillStyle = "#b9b3a6"; g.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 900; i++) { const v = Math.random(); g.fillStyle = `rgba(${90 + v * 70},${88 + v * 66},${80 + v * 60},.7)`; g.beginPath(); g.arc(Math.random() * 256, Math.random() * 256, 1.5 + Math.random() * 4, 0, TAU); g.fill(); }
        g.strokeStyle = "rgba(120,70,50,.18)"; g.lineWidth = 1.5;   // 철근
        for (let y = 16; y < 256; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); }
        cutTex.update(); }
      cutTex.uScale = cutTex.vScale = 0.16;
      const cutMat = M.mat("phCut", { color: "#ffffff", spec: 0.05, double: true }); cutMat.diffuseTexture = cutTex;
      const rockTex = speck("rockTex", "#7c766c", 5000, (v) => `rgba(${70 + v * 90},${66 + v * 84},${58 + v * 76},.6)`);
      rockTex.uScale = rockTex.vScale = 0.08;
      const rockMat = M.mat("armorRock", { color: "#ffffff", spec: 0.04 }); rockMat.diffuseTexture = rockTex;
      const asphalt = speck("asphalt", "#3d4044", 3000, (v) => `rgba(${60 + v * 50},${62 + v * 50},${66 + v * 50},.5)`);
      asphalt.uScale = 1; asphalt.vScale = 40;
      const roadMat = M.mat("roadMat", { color: "#ffffff", spec: 0.06 }); roadMat.diffuseTexture = asphalt;
      const steelBlue = M.mat("steelBlue", { color: "#2f6fa8", metal: true });
      const yellow = M.mat("craneYellow", { color: "#e8b21c", metal: true });

      /* ── 단면(xy 다각형)을 z 로 밀어 만드는 도우미 (귀 자르기 삼각 분할) ── */
      function earclip(poly) {
        const idx = poly.map((_, i) => i), out = [];
        const area = poly.reduce((a, p, i) => { const q = poly[(i + 1) % poly.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0);
        const ccw = area > 0;
        const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
        const inside = (p, a, b, c) => { const d1 = cross(a, b, p), d2 = cross(b, c, p), d3 = cross(c, a, p); return ccw ? d1 >= 0 && d2 >= 0 && d3 >= 0 : d1 <= 0 && d2 <= 0 && d3 <= 0; };
        let guard = 0;
        while (idx.length > 3 && guard++ < 5000) {
          let cut = false;
          for (let i = 0; i < idx.length; i++) {
            const ia = idx[(i + idx.length - 1) % idx.length], ib = idx[i], ic = idx[(i + 1) % idx.length];
            const a = poly[ia], b = poly[ib], c = poly[ic];
            const cr = cross(a, b, c);
            if (ccw ? cr <= 1e-9 : cr >= -1e-9) continue;
            if (idx.some((j) => j !== ia && j !== ib && j !== ic && inside(poly[j], a, b, c))) continue;
            out.push(ia, ib, ic); idx.splice(i, 1); cut = true; break;
          }
          if (!cut) break;
        }
        if (idx.length === 3) out.push(idx[0], idx[1], idx[2]);
        return out;
      }
      function extrude(name, poly, z0, z1, mat, capMat) {
        const pos = [], ind = [], uv = [], cap = [], ci = [], cuv = [];
        const n = poly.length;
        for (let i = 0; i < n; i++) {           // 옆면
          const [x0, y0] = poly[i], [x1, y1] = poly[(i + 1) % n], b = pos.length / 3, L = Math.hypot(x1 - x0, y1 - y0);
          pos.push(x0, y0, z0, x1, y1, z0, x1, y1, z1, x0, y0, z1);
          uv.push(0, z0, L, z0, L, z1, 0, z1);
          ind.push(b, b + 1, b + 2, b, b + 2, b + 3);
        }
        const tri = earclip(poly);
        for (const [zz, flip] of [[z0, false], [z1, true]]) {  // 양 끝 단면
          const b = cap.length / 3;
          for (const [x, y] of poly) { cap.push(x, y, zz); cuv.push(x, y); }
          for (let k = 0; k < tri.length; k += 3) flip ? ci.push(b + tri[k], b + tri[k + 2], b + tri[k + 1]) : ci.push(b + tri[k], b + tri[k + 1], b + tri[k + 2]);
        }
        const mk = (nm, P, I, U, m) => { const me = new B.Mesh(nm, scene), vd = new B.VertexData(); vd.positions = P; vd.indices = I; vd.uvs = U; const nr = []; B.VertexData.ComputeNormals(P, I, nr); vd.normals = nr; vd.applyToMesh(me); me.material = m; return me; };
        return { side: mk(name, pos, ind, uv, mat), cap: mk(name + "Cap", cap, ci, cuv, capMat || mat) };
      }

      /* ── 수로 모양: 반높이 h(x) — 바다 쪽 넓은 취수구 → 벌브 → 러너 목 → 흡출관 ── */
      const prof = [[XS - 0.01, 4.4], [-8, 3.6], [-5, 3.0], [-1, 2.9], [1.6, 2.45], [3.6, 2.45], [7, 3.2], [XL + 0.01, 4.1]];
      const hAt = (x) => { for (let i = 1; i < prof.length; i++) if (x <= prof[i][0]) { const [x0, h0] = prof[i - 1], [x1, h1] = prof[i]; return lerp(h0, h1, (x - x0) / (x1 - x0)); } return prof[prof.length - 1][1]; };
      const xs = []; for (let x = XS; x <= XL + 1e-6; x += 0.5) xs.push(x);
      const SHAFT = [-6.1, -4.3];                 // 0 호기 점검 수직갱 자리
      const topPoly = (xa, xb) => { const p = [[xb, DECK]]; p.push([xa, DECK]); for (const x of xs) if (x >= xa - 1e-6 && x <= xb + 1e-6) p.push([x, PY + hAt(x)]); return p; };
      const outline = () => {
        const p = [[XS, Y0 - 3], [XL, Y0 - 3], [XL, DECK], [XS, DECK]];
        return p;
      };
      const botPoly = () => { const p = [[XS, Y0 - 3], [XL, Y0 - 3]]; for (let i = xs.length - 1; i >= 0; i--) p.push([xs[i], PY - hAt(xs[i])]); return p; };

      /* ── 발전동 콘크리트 ── */
      const sideParts = [], capParts = [];
      const add = (e) => { sideParts.push(e.side); capParts.push(e.cap); };
      let frontPier;
      for (let i = 0; i <= NU; i++) {
        const zc = bayZ(i) - BW / 2;            // 칸막이 중심
        const e = extrude("pier", outline(), zc - PT / 2, zc + PT / 2, conMat, conMat);
        if (i === 0) frontPier = e; else add(e);
      }
      for (let i = 0; i < NU; i++) {
        const z0 = bayZ(i) - BW / 2 + PT / 2, z1 = bayZ(i) + BW / 2 - PT / 2;
        if (i === 0) {
          add(extrude("top", topPoly(XS, SHAFT[0]), z0, z1, conMat, cutMat));
          add(extrude("top", topPoly(SHAFT[1], XL), z0, z1, conMat, cutMat));
        } else add(extrude("top", topPoly(XS, XL), z0, z1, conMat, cutMat));
        add(extrude("bot", botPoly(), z0, z1, conMat, cutMat));
      }
      const phSide = B.Mesh.MergeMeshes(sideParts, true, true);
      const phCap = B.Mesh.MergeMeshes(capParts, true, true);
      phSide.material = conMat; phCap.material = cutMat;
      const frontMesh = B.Mesh.MergeMeshes([frontPier.side, frontPier.cap], true, true);
      frontMesh.material = conMat; frontMesh.isVisible = false;
      ctx.shells.push({ shell: phSide, cut: frontMesh, fullMat: conMat });
      PP.info(phSide, "발전동", "수차·발전기 10 대가 나란히 들어 있는 철근 콘크리트 구조물. 바다 쪽(왼쪽)에서 호수 쪽(오른쪽)으로 물이 지나는 수로가 호기마다 하나씩 뚫려 있다. 맨 앞 1 호기의 옆벽을 잘라 수로의 단면을 보이게 했다.");
      PP.info(phCap, "발전동 단면 (콘크리트)", "잘라 낸 면. 두꺼운 철근 콘크리트가 수로를 감싸고, 위로는 차가 다니는 상판까지 이어진다. 수로 위아래의 콘크리트 무게가 물의 압력과 부력을 버틴다.");

      /* ── 0 호기 상세: 벌브 · 발전기 · 수직갱 · 안내 날개 · 러너 · 흡출관 ── */
      const bulbMat = M.mat("bulbMat", { color: "#5f86a8", metal: true, double: true });
      const bulbProf = [[-10.2, 0.12], [-9.8, 0.85], [-9.1, 1.4], [-8, 1.75], [-1.2, 1.75], [0.3, 1.35], [1.3, 0.75]];
      const bulb = PP.makeShell(ctx, "bulb", { profile: bulbProf, thickness: 0.08, gap: PP.GAP_H, mat: bulbMat, tess: 64 });
      bulb.node.position.set(0, PY, 0);
      PP.info(bulb.node, "벌브 (전구 모양 통)", "물속에 잠긴 지름 8 m 남짓의 강철 통. 안에 발전기가 들어 있고, 물이 이 통을 감싸고 매끄럽게 흘러 뒤쪽 러너로 간다. 앞을 잘라 발전기를 보이게 했다.");
      const gen = PP.makeGenerator(ctx, { length: 3.4, radius: 1.45, poles: 8, position: V3(-4.6, PY, 0), turns: 3, shaftLen: 9.6, shaftShift: 3.4, detail: true });
      // 수직갱(점검 통로) + 사다리
      const shaft = PP.makeShell(ctx, "accessShaft", { profile: [[PY + 1.6, 0.85], [DECK + 0.4, 0.85]], thickness: 0.06, gap: PP.GAP_V, mat: M.mat("shaftMat", { color: "#8fa3b5", metal: true, double: true }) });
      shaft.node.rotation.z = Math.PI / 2; shaft.node.position.set(-5.2, 0, 0);
      const ladder = [];
      for (const dz of [-0.28, 0.28]) { const r = B.MeshBuilder.CreateBox("lr", { width: 0.05, height: DECK - PY - 1.6, depth: 0.05 }, scene); r.position.set(-5.75, (DECK + PY + 1.6) / 2, dz); ladder.push(r); }
      for (let y = PY + 2; y < DECK; y += 0.45) { const r = B.MeshBuilder.CreateBox("rung", { width: 0.05, height: 0.04, depth: 0.56 }, scene); r.position.set(-5.75, y, 0); ladder.push(r); }
      const lad = B.Mesh.MergeMeshes(ladder, true); lad.material = M.mat("ladderMat", { color: "#e8b21c", metal: true });
      PP.info(shaft.node, "점검 수직갱", "상판에서 벌브 안까지 내려가는 통로. 정비하는 사람이 사다리로 내려가 발전기를 살핀다. 벌브를 받치는 기둥 역할도 한다.");
      PP.info(lad, "점검 수직갱", "상판에서 벌브 안까지 내려가는 통로. 정비하는 사람이 사다리로 내려가 발전기를 살핀다.");
      const strutB = B.MeshBuilder.CreateBox("strutBot", { width: 3.6, height: hAt(-4) - 1.7, depth: 0.5 }, scene);
      strutB.position.set(-4.6, PY - 1.7 - (hAt(-4) - 1.7) / 2, 0); strutB.material = bulbMat;
      PP.info(strutB, "벌브 받침", "벌브를 아래 바닥에 고정하는 유선형 기둥.");
      // 안내 날개(원뿔 모양으로 둘러선 16 장)
      const gv = B.MeshBuilder.CreateBox("wicket", { width: 0.75, height: 0.9, depth: 0.05 }, scene);
      gv.material = M.bladeStat;
      for (let k = 0; k < 16; k++) gv.thinInstanceAdd(B.Matrix.RotationY(-0.55).multiply(B.Matrix.RotationZ(-0.45)).multiply(B.Matrix.Translation(0.9, 1.75, 0)).multiply(B.Matrix.RotationX((k / 16) * TAU)).multiply(B.Matrix.Translation(0, PY, 0)));
      const gvRing = B.MeshBuilder.CreateTorus("gvRing", { diameter: 5.2, thickness: 0.14, tessellation: 48 }, scene);
      gvRing.rotation.z = Math.PI / 2; gvRing.position.set(1.0, PY, 0); gvRing.material = M.darkSteel;
      PP.info(gv, "안내 날개 (위킷 게이트)", "러너 앞에서 원뿔 모양으로 둘러선 16 장의 날개. 각도를 바꿔 물이 러너에 비스듬히 들어가게 하고, 닫으면 물을 막아 수차를 세운다.");
      // 러너: 비틀린 카플란 날개 4 장 + 허브
      const runner = new B.TransformNode("runner", scene);
      runner.parent = gen.rotor; runner.position.x = 2.6 - -4.6;
      const rhub = B.MeshBuilder.CreateSphere("rhub", { diameter: 1.45, segments: 24 }, scene);
      rhub.scaling.x = 1.25; rhub.material = M.darkSteel; rhub.parent = runner;
      const cone = B.MeshBuilder.CreateCylinder("rcone", { height: 1.6, diameterTop: 0, diameterBottom: 1.3, tessellation: 24 }, scene);
      cone.rotation.z = -Math.PI / 2; cone.position.x = 1.2; cone.material = M.darkSteel; cone.parent = runner;
      const rbMat = M.mat("runnerMat", { color: "#d9a441", metal: true, double: true });
      const bladePaths = [];
      for (let i = 0; i <= 10; i++) {
        const r = lerp(0.68, 2.3, i / 10), chord = lerp(1.15, 1.6, i / 10), beta = lerp(0.95, 0.5, i / 10), th = lerp(0.12, 0.04, i / 10);
        const loop = [];
        for (let k = 0; k < 24; k++) {
          const u = (k / 24) * TAU, sC = Math.cos(u), sT = Math.sin(u) * th * (1 - 0.6 * sC * sC);
          const ax = -sC * (chord / 2) * Math.sin(beta) + sT * Math.cos(beta), tg = sC * (chord / 2) * Math.cos(beta) + sT * Math.sin(beta);
          const f = tg / r;
          loop.push(V3(ax, r * Math.cos(f), r * Math.sin(f)));
        }
        bladePaths.push(loop);
      }
      for (let k = 0; k < 4; k++) {
        const bl = B.MeshBuilder.CreateRibbon("kaplan", { pathArray: bladePaths, closePath: true, sideOrientation: B.Mesh.DOUBLESIDE }, scene);
        bl.rotation.x = (k / 4) * TAU; bl.material = rbMat; bl.parent = runner;
        PP.info(bl, "러너 (카플란 수차 날개)", "선풍기 날개처럼 비틀린 날개 4 장. 물의 흐름이 날개를 밀어 돌린다. 물의 양과 낙차에 따라 날개 각도를 바꿀 수 있어 효율이 높다. 실제 지름은 7.5 m.");
      }
      // 수로 속 물 (0 호기): 반투명 물 덩어리 + 흐르는 알갱이
      const waterPoly = []; for (const x of xs) waterPoly.push([x, PY + hAt(x) - 0.02]); for (let i = xs.length - 1; i >= 0; i--) waterPoly.push([xs[i], PY - hAt(xs[i]) + 0.02]);
      const pw = extrude("passWater", waterPoly, -BW / 2 + PT / 2 + 0.02, BW / 2 - PT / 2 - 0.02, M.mat("passWaterMat", { color: "#2f8fc8", alpha: 0.2 }), M.mat("passWaterCap", { color: "#3aa0d8", alpha: 0.22 }));
      for (const m of [pw.side, pw.cap]) { m.isPickable = false; m.metadata = { noShadow: true, noOcclude: true }; }
      let flowSign = 1;
      const flow = new PP.Flow(ctx, {
        count: 320, size: 0.17, color: "#c9f2ff",
        fn: (u, sd, out) => {
          const x = lerp(XS - 4, XL + 4, u), h = hAt(clamp(x, XS, XL)) - 0.25;
          let y = PY + (sd.a * 2 - 1) * h, z = (sd.c * 2 - 1) * (BW / 2 - PT / 2 - 0.25);
          const dx = x - -4.6; if (Math.abs(dx) < 5.8 && Math.hypot(y - PY, z) < 1.9) { const k = 1.95 / Math.max(0.01, Math.hypot(y - PY, z)); y = PY + (y - PY) * k; z *= k; }
          if (x > 2.4) { const sw = (x - 2.4) * 0.5 * flowSign, yy = y - PY; y = PY + yy * Math.cos(sw) - z * Math.sin(sw); z = yy * Math.sin(sw) + z * Math.cos(sw); }
          out.set(x, y, clamp(z, -2.3, 2.3)); return out;
        },
      });
      flow.fnLen = XL - XS + 8;
      // 다른 호기: 같은 벌브 · 러너를 단순하게 (반투명 보기에서 보임)
      const simpleBulb = B.MeshBuilder.CreateLathe("sBulb", { shape: bulbProf.map(([x, r]) => V3(r, x, 0)), tessellation: 24 }, scene);
      simpleBulb.rotation.z = -Math.PI / 2; simpleBulb.bakeCurrentTransformIntoVertices(); simpleBulb.material = bulbMat;
      const otherRunners = [];
      for (let i = 1; i < NU; i++) {
        const b = simpleBulb.createInstance("bulb" + i); b.position.set(0, PY, bayZ(i));
        const r = new B.TransformNode("runner" + i, scene); r.position.set(2.6, PY, bayZ(i));
        const h = rhub.clone("rh" + i); h.parent = r; h.position.set(0, 0, 0);
        otherRunners.push(r);
      }
      simpleBulb.position.set(0, -200, 0);

      /* ── 취수구 스크린 · 수문 홈 · 흡출관 출구 ── */
      const rack = B.MeshBuilder.CreateBox("rackBar", { width: 0.12, height: 2 * hAt(XS) + 0.6, depth: 0.07 }, scene);
      rack.material = M.mat("rackMat", { color: "#4a5560", metal: true });
      for (let i = 0; i < NU; i++) for (let k = 0; k < 13; k++) rack.thinInstanceAdd(B.Matrix.Translation(XS - 0.6, PY, bayZ(i) - BW / 2 + PT / 2 + 0.2 + k * 0.36));
      const rackH = B.MeshBuilder.CreateBox("rackRail", { width: 0.16, height: 0.16, depth: NU * BW }, scene);
      rackH.material = rack.material;
      for (const dy of [-3, 0, 3]) rackH.thinInstanceAdd(B.Matrix.Translation(XS - 0.62, PY + dy, bayZ(NU - 1) / 2));
      PP.info(rack, "취수구 스크린", "바다 쪽 입구에 세운 쇠창살. 떠다니는 쓰레기나 해초, 물고기가 수차로 빨려 들어가지 않게 막는다.");
      const slot = B.MeshBuilder.CreateBox("slot", { width: 0.5, height: DECK - Y0 + 1, depth: 0.45 }, scene);
      slot.material = M.darkSteel;
      for (let i = 0; i <= NU; i++) for (const x of [XS + 0.6, XL - 0.6]) slot.thinInstanceAdd(B.Matrix.Translation(x, (DECK + Y0) / 2, bayZ(i) - BW / 2));
      PP.info(slot, "수문 홈", "정비할 때 수로 앞뒤를 막는 강철 문(스톱로그)을 끼워 내리는 홈.");

      /* ── 상판: 도로 · 난간 · 정비용 갠트리 크레인 · 변압기 · 점검 해치 ── */
      const deckTop = B.MeshBuilder.CreateBox("deckRoad", { width: XL - XS - 2, height: 0.08, depth: PH_Z1 - ZF }, scene);
      deckTop.position.set(4, DECK + 0.04, (ZF + PH_Z1) / 2); deckTop.material = roadMat; deckTop.isPickable = false;
      const rail = [];
      for (const x of [XS + 0.2, XL - 0.2]) {
        const r = B.MeshBuilder.CreateBox("rail", { width: 0.06, height: 0.06, depth: PH_Z1 - ZF }, scene); r.position.set(x, DECK + 1.1, (ZF + PH_Z1) / 2); rail.push(r);
        for (let z = ZF; z <= PH_Z1; z += 2) { const p = B.MeshBuilder.CreateBox("post", { width: 0.06, height: 1.1, depth: 0.06 }, scene); p.position.set(x, DECK + 0.55, z); rail.push(p); }
      }
      const rails = B.Mesh.MergeMeshes(rail, true); rails.material = M.steel; rails.isPickable = false;
      for (let i = 0; i < NU; i++) {
        const hc = B.MeshBuilder.CreateBox("hatch", { width: 3.2, height: 0.14, depth: BW - 1.6 }, scene);
        hc.position.set(-5.2 + (i === 0 ? 100 : 0), DECK + 0.07, bayZ(i)); hc.material = steelBlue;
        if (i === 0) hc.dispose(); else PP.info(hc, "점검 해치", "아래 수직갱과 벌브로 내려가는 덮개.");
      }
      // 갠트리 크레인 (스톱로그·발전기 부품을 들어 올림)
      const gz = bayZ(3);
      const gp = [];
      for (const x of [XS + 1.2, XL - 1.2]) for (const dz of [-1.6, 1.6]) { const l = B.MeshBuilder.CreateBox("gLeg", { width: 0.5, height: 9, depth: 0.5 }, scene); l.position.set(x, DECK + 4.5, gz + dz); gp.push(l); }
      for (const dz of [-1.6, 1.6]) { const b = B.MeshBuilder.CreateBox("gBeam", { width: XL - XS - 1.4, height: 0.9, depth: 0.6 }, scene); b.position.set(0, DECK + 9.2, gz + dz); gp.push(b); }
      for (const x of [XS + 1.2, XL - 1.2]) { const b = B.MeshBuilder.CreateBox("gTie", { width: 0.4, height: 0.4, depth: 3.6 }, scene); b.position.set(x, DECK + 1.2, gz); gp.push(b); }
      const gantry = B.Mesh.MergeMeshes(gp, true); gantry.material = yellow;
      const trolley = B.MeshBuilder.CreateBox("trolley", { width: 2.2, height: 1.2, depth: 3.8 }, scene); trolley.position.set(-3, DECK + 10.2, gz); trolley.material = M.mat("trolleyMat", { color: "#c9d0d6", spec: 0.3 });
      const hook = B.MeshBuilder.CreateBox("hookLine", { width: 0.05, height: 4, depth: 0.05 }, scene); hook.position.set(-3, DECK + 7.6, gz); hook.material = M.darkSteel;
      for (const x of [XS + 1.2, XL - 1.2]) { const cr = B.MeshBuilder.CreateBox("craneRail", { width: 0.25, height: 0.15, depth: PH_Z1 - ZF }, scene); cr.position.set(x, DECK + 0.08, (ZF + PH_Z1) / 2); cr.material = M.darkSteel; }
      PP.info(gantry, "갠트리 크레인", "상판 위 레일을 따라 움직이는 대형 크레인. 수로를 막는 스톱로그를 내리거나, 수직갱으로 발전기 부품을 들어 올려 정비한다.");
      // 변압기 (호수 쪽 상판)
      const trMat = M.mat("trafoMat", { color: "#6f8a6a", spec: 0.25 });
      for (let i = 0; i < NU; i += 2) {
        const tr = B.MeshBuilder.CreateBox("unitTrafo", { width: 2.2, height: 2.4, depth: 2.6 }, scene);
        tr.position.set(XL - 3, DECK + 1.2, bayZ(i) + BW / 2); tr.material = trMat;
        for (let k = 0; k < 3; k++) { const bu = B.MeshBuilder.CreateCylinder("bush", { height: 0.9, diameterTop: 0.1, diameterBottom: 0.22 }, scene); bu.position.set(XL - 3, DECK + 2.85, bayZ(i) + BW / 2 - 0.8 + k * 0.8); bu.material = M.mat("porcelain", { color: "#7a4a32", spec: 0.6 }); }
        PP.info(tr, "주변압기", "발전기 두 대씩의 전기를 높은 전압으로 올려 송전선으로 보낸다.");
      }

      /* ── 제어동 (발전동과 수문 사이) ── */
      const winTex = new B.DynamicTexture("winTex", { width: 512, height: 256 }, scene, true);
      { const g = winTex.getContext(); g.fillStyle = "#e6e8ea"; g.fillRect(0, 0, 512, 256);
        for (let r = 0; r < 3; r++) for (let c = 0; c < 10; c++) { const gr = g.createLinearGradient(0, 20 + r * 80, 0, 70 + r * 80); gr.addColorStop(0, "#5c86a8"); gr.addColorStop(1, "#28465f"); g.fillStyle = gr; g.fillRect(14 + c * 50, 20 + r * 80, 38, 50); }
        winTex.update(); }
      const bldM = M.mat("bldMat", { color: "#ffffff", spec: 0.2 }); bldM.diffuseTexture = winTex;
      const bld = B.MeshBuilder.CreateBox("control", { width: 16, height: 10, depth: 8 }, scene);
      bld.position.set(2, DECK + 5, PH_Z1 + 4.5); bld.material = bldM;
      const roof = B.MeshBuilder.CreateBox("ctrlRoof", { width: 16.6, height: 0.5, depth: 8.6 }, scene); roof.position.set(2, DECK + 10.25, PH_Z1 + 4.5); roof.material = M.mat("roofMat", { color: "#4c6b85", spec: 0.3 });
      const below = B.MeshBuilder.CreateBox("ctrlBase", { width: XL - XS, height: DECK - Y0, depth: 9 }, scene); below.position.set(0, (DECK + Y0) / 2, PH_Z1 + 4.5); below.material = conMat;
      PP.info(bld, "제어동", "밀물·썰물의 높이를 예측해 수차와 수문을 언제 열고 닫을지 정하고, 발전기 10 대를 감시·조종하는 건물.");

      /* ── 배수 수문 8 문: 교각 · 권양탑 · 강철 수문 · 다리 ── */
      const spParts = [];
      for (let i = 0; i <= NS; i++) {
        const zc = SL_Z0 + i * (SW + SPT) + SPT / 2;
        const p = B.MeshBuilder.CreateBox("slPier", { width: 15, height: DECK + 9 - Y0, depth: SPT }, scene); p.position.set(0, (DECK + 9 + Y0) / 2, zc); spParts.push(p);
        const nose = B.MeshBuilder.CreateCylinder("pierNose", { height: DECK - Y0, diameter: SPT, tessellation: 20 }, scene); nose.position.set(-7.5, (DECK + Y0) / 2, zc); spParts.push(nose);
      }
      const sill = B.MeshBuilder.CreateBox("slSill", { width: 15, height: 4, depth: SL_Z1 - SL_Z0 }, scene); sill.position.set(0, Y0 + 2, (SL_Z0 + SL_Z1) / 2); spParts.push(sill);
      const slab = B.MeshBuilder.CreateBox("slDeck", { width: 6, height: 0.9, depth: SL_Z1 - SL_Z0 }, scene); slab.position.set(4.5, DECK - 0.45, (SL_Z0 + SL_Z1) / 2); spParts.push(slab);
      const hoistBridge = B.MeshBuilder.CreateBox("hoistBridge", { width: 3.4, height: 1.4, depth: SL_Z1 - SL_Z0 }, scene); hoistBridge.position.set(-2.5, DECK + 9.4, (SL_Z0 + SL_Z1) / 2); spParts.push(hoistBridge);
      const sluiceCon = B.Mesh.MergeMeshes(spParts, true); sluiceCon.material = conMat;
      PP.info(sluiceCon, "배수 수문 (8 문)", "수차를 거치지 않고 많은 물을 빠르게 옮기는 문. 시화호에는 폭 15 m 짜리 수문 8 개가 있다. 위의 권양기가 무거운 강철 문을 들어 올린다.");
      const gateM = M.mat("gateMat", { color: "#2f6fa8", metal: true });
      const gateBase = B.MeshBuilder.CreateBox("gate", { width: 0.9, height: DECK - Y0 - 3.5, depth: SW + 0.4 }, scene); gateBase.material = gateM;
      const ribs = B.MeshBuilder.CreateBox("gateRib", { width: 1.2, height: 0.25, depth: SW + 0.4 }, scene); ribs.material = M.darkSteel;
      const gates = [];
      for (let i = 0; i < NS; i++) {
        const g = new B.TransformNode("gateNode" + i, scene); g.position.set(-2.5, 0, slZ(i));
        const gi = gateBase.createInstance("g" + i); gi.parent = g; gi.position.y = (DECK - Y0 - 3.5) / 2 + Y0 + 4;
        for (let k = 0; k < 6; k++) { const ri = ribs.createInstance("r" + i + k); ri.parent = g; ri.position.y = Y0 + 5 + k * 3.6; }
        const hh = B.MeshBuilder.CreateBox("hoistHouse", { width: 3, height: 2.2, depth: SW * 0.7 }, scene); hh.position.set(-2.5, DECK + 11.2, slZ(i)); hh.material = M.mat("hoistMat", { color: "#d9dde1", spec: 0.3 });
        PP.info(hh, "권양기", "강철 수문을 쇠줄로 감아 올리고 내리는 기계실.");
        gates.push({ g });
      }
      gateBase.position.y = -300; ribs.position.y = -300;
      PP.info(gateBase, "강철 수문", "높이 십수 m 의 강철 문. 평소에는 닫혀 있다가 수문을 열 때 위로 들어 올려진다.");
      const slFlows = [];
      for (let i = 0; i < NS; i++) slFlows.push(new PP.Flow(ctx, { path: [V3(-16, Y0 + 7, slZ(i)), V3(16, Y0 + 7, slZ(i))], count: 46, size: 0.3, color: "#c9f2ff", spread: 2.8, speed: 7 }));

      /* ── 방조제: 사석 경사면 + 도로 ── */
      const embPoly = [[-30, Y0 - 1], [30, Y0 - 1], [7, DECK - 0.5], [-7, DECK - 0.5]];
      const emb1 = extrude("embankment", embPoly, PH_Z1 + 9, SL_Z0, rockMat, rockMat);
      const emb2 = extrude("embankment", embPoly, SL_Z1, WALL_Z1, rockMat, rockMat);
      const emb = B.Mesh.MergeMeshes([emb1.side, emb1.cap, emb2.side, emb2.cap], true, true); emb.material = rockMat;
      PP.info(emb, "방조제", "바다와 호수를 가르는 길이 12.7 km 의 둑. 큰 돌(사석)을 쌓고 겉을 무거운 돌로 덮어 파도를 견딘다. 위로는 도로가 지난다.");
      const armor = B.MeshBuilder.CreatePolyhedron("armor", { type: 2, size: 1 }, scene); armor.material = rockMat;
      for (let k = 0; k < 900; k++) {
        const z = lerp(SL_Z1 + 2, WALL_Z1 - 2, Math.random()), side = Math.random() < 0.6 ? -1 : 1, t = Math.random();
        const y = lerp(Y0, DECK - 1.2, t), x = side * lerp(30, 7, t) + side * 0.3, sc = 0.8 + Math.random() * 1.3;
        armor.thinInstanceAdd(B.Matrix.Scaling(sc * 1.3, sc * 0.8, sc).multiply(B.Matrix.RotationYawPitchRoll(Math.random() * 6, Math.random() * 6, Math.random() * 6)).multiply(B.Matrix.Translation(x, y, z)));
      }
      armor.isPickable = false;
      const road = B.MeshBuilder.CreateBox("road", { width: 12, height: 0.12, depth: WALL_Z1 - SL_Z1 }, scene);
      road.position.set(0, DECK - 0.44, (SL_Z1 + WALL_Z1) / 2); road.material = roadMat; road.isPickable = false;
      const lineM = M.mat("laneMat", { color: "#f2f2f2", spec: 0.1 });
      const lane = B.MeshBuilder.CreateBox("lane", { width: 0.15, height: 0.02, depth: 3 }, scene); lane.material = lineM; lane.isPickable = false;
      for (let z = SL_Z1 + 2; z < WALL_Z1; z += 7) lane.thinInstanceAdd(B.Matrix.Translation(0, DECK - 0.37, z));
      const lamp = B.MeshBuilder.CreateCylinder("lampPost", { height: 6, diameter: 0.14 }, scene); lamp.material = M.steel; lamp.isPickable = false;
      for (let z = SL_Z1 + 6; z < WALL_Z1; z += 24) for (const x of [-5.6, 5.6]) lamp.thinInstanceAdd(B.Matrix.Translation(x, DECK + 2.5, z));
      // 먼 섬과 호숫가 언덕 (둥근 언덕 + 풀밭 무늬)
      const hillTex = speck("hillTex", "#7f9a66", 6000, (v) => `rgba(${80 + v * 60},${110 + v * 60},${55 + v * 35},.45)`);
      hillTex.uScale = hillTex.vScale = 6;
      const land = M.mat("farLand", { color: "#ffffff", spec: 0.02 }); land.diffuseTexture = hillTex;
      for (const [x, z, w, d, h] of [[-170, 330, 150, 90, 26], [-110, 470, 120, 80, 18], [190, 300, 170, 140, 20], [150, 470, 220, 120, 14], [-230, 160, 70, 70, 30], [230, 120, 90, 220, 12]]) {
        const hl = B.MeshBuilder.CreateSphere("hill", { segments: 24, diameterX: w, diameterY: (h - Y0) * 2, diameterZ: d }, scene);
        hl.position.set(x, Y0, z); hl.material = land; hl.isPickable = false;
      }
      /* ── 바다와 호수 ── */
      const SEA_X0 = -230, LAKE_X1 = 230, WZ1 = WALL_Z1;
      const sea = PP.makeWater(ctx, { x0: SEA_X0, x1: XS, z0: ZF - PT / 2, z1: WZ1, nx: 220, nz: 260, deep: "#08385a", shallow: "#1f86aa", alpha: 0.9, crestFoam: 0.6, shore: [XS - 0.2, 1.6, XS - 0.2, 0] });
      PP.makeWaterSkirt(ctx, sea, { p0: [SEA_X0, ZF - PT / 2], p1: [XS, ZF - PT / 2], bottom: Y0, n: 260, alpha: 0.62, murk: 0.1 });
      const lake = PP.makeWater(ctx, { x0: XL, x1: LAKE_X1, z0: ZF - PT / 2, z1: WZ1, nx: 220, nz: 260, deep: "#0a4648", shallow: "#27a094", alpha: 0.9, crestFoam: 0.4, shore: [-XL - 0.2, 1.4, -XL - 0.2, 0], shoreAxis: [-1, 0] });
      PP.makeWaterSkirt(ctx, lake, { p0: [XL, ZF - PT / 2], p1: [LAKE_X1, ZF - PT / 2], bottom: Y0, n: 260, alpha: 0.62, murk: 0.12 });
      sea.setWaves([
        { dir: [1, 0.15], A: 0.42, L: 14, T: 4.2 }, { dir: [0.8, -0.6], A: 0.2, L: 7, T: 2.9, phase: 1 },
        { dir: [0.4, 1], A: 0.12, L: 4, T: 2.1, phase: 2.5 }, { dir: [1, -0.2], A: 0.07, L: 2.4, T: 1.5, phase: 4 },
        { dir: [-0.3, 1], A: 0.04, L: 1.5, T: 1.1, phase: 0.7 },
      ]);
      lake.setWaves([
        { dir: [1, 0.3], A: 0.14, L: 8, T: 3 }, { dir: [0.5, -1], A: 0.08, L: 4, T: 2.1, phase: 1.5 },
        { dir: [-0.6, 0.8], A: 0.05, L: 2.2, T: 1.5, phase: 3 }, { dir: [1, -0.1], A: 0.03, L: 1.3, T: 1.05, phase: 5 },
      ]);
      for (const w of [sea, lake]) w.mesh.isPickable = true;
      PP.info(sea.mesh, "바다 (서해)", "하루에 두 번 밀물과 썰물로 수위가 크게 오르내린다. 시화호 앞바다의 조차는 평균 5.6 m, 사리 때는 7.8 m 에 이른다.");
      PP.info(lake.mesh, "호수 (시화호)", "방조제로 막은 호수. 밀물 발전식은 호수를 낮게 두고 바닷물을 받아들이며 발전하고, 썰물 발전식은 호수를 높게 채워 두었다가 바다로 내보내며 발전한다.");
      const bed = B.MeshBuilder.CreateBox("seabed", { width: LAKE_X1 - SEA_X0, height: 2, depth: WZ1 - ZF + 4 }, scene);
      bed.position.set(0, Y0 - 1, (ZF + WZ1) / 2); bed.material = M.sand; bed.isPickable = false;

      /* ── 달: 밀물·썰물을 일으키는 천체 ── */
      const moon = B.MeshBuilder.CreateSphere("moon", { diameter: 16, segments: 32 }, scene);
      const moonTex = speck("moonTex", "#e9e6dc", 400, (v) => `rgba(${150 + v * 60},${148 + v * 58},${140 + v * 55},.6)`);
      const mm = M.mat("moonMat", { color: "#ffffff", spec: 0.02 }); mm.diffuseTexture = moonTex; mm.emissiveColor = new B.Color3(0.55, 0.55, 0.52);
      moon.material = mm; moon.isPickable = true;
      PP.info(moon, "달", "달의 인력이 지구의 바닷물을 끌어당겨 달 쪽과 그 반대쪽 바다가 부풀어 오른다. 지구가 하루에 한 바퀴 도는 동안 두 번 밀물, 두 번 썰물이 된다. 화면에서는 달이 높이 뜰 때 밀물이 되도록 단순하게 보였다.");

      /* ── 이름표 ── */
      ctx.label("바다 (서해)", V3(-60, 6, ZF), { cls: "cool big" });
      ctx.label("호수 (시화호)", V3(60, 6, ZF), { cls: "big" });
      const seaTag = ctx.label("", V3(-30, 0, ZF), { cls: "val" });
      const lakeTag = ctx.label("", V3(30, 0, ZF), { cls: "val" });
      ctx.label("벌브 (속에 발전기)", V3(-8.4, PY + 1.6, -1.2));
      ctx.label("러너 (카플란 수차)", V3(2.6, PY - 2.4, -1.0), { cls: "val" });
      ctx.label("안내 날개", V3(0.8, PY + 2.6, -1.0));
      ctx.label("흡출관", V3(8.5, PY - 2.8, -1.0));
      ctx.label("취수구 스크린", V3(XS - 0.6, PY + 4.5, -1.6));
      ctx.label("점검 수직갱", V3(-5.2, DECK - 2, -0.9));
      ctx.label("발전동 (수차 10 대)", V3(0, DECK + 1.5, bayZ(6)), { cls: "big" });
      ctx.label("갠트리 크레인", V3(XS + 1.2, DECK + 9.8, gz));
      ctx.label("제어동", V3(2, DECK + 10.8, PH_Z1 + 4.5));
      ctx.label("배수 수문 (8 문)", V3(-2.5, DECK + 12.6, (SL_Z0 + SL_Z1) / 2), { cls: "big" });
      ctx.label("방조제", V3(0, DECK + 1, SL_Z1 + 40), { cls: "big" });
      ctx.label("달", V3(0, 0, 0), { node: moon });

      /* ── 갯벌: 썰물 때 드러나는 바다 쪽 진흙 벌판 ── */
      const mudT = new B.DynamicTexture("mudTex", 512, scene, true);
      { const g = mudT.getContext(); g.fillStyle = "#7a6a52"; g.fillRect(0, 0, 512, 512);
        for (let y = 0; y < 512; y += 6) { g.strokeStyle = `rgba(${90 + Math.random() * 30},${80 + Math.random() * 25},${62 + Math.random() * 20},.55)`; g.lineWidth = 2; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= 512; x += 16) g.lineTo(x, y + 2.5 * Math.sin(x * 0.08 + y)); g.stroke(); }
        for (let i = 0; i < 2500; i++) { const v = Math.random(); g.fillStyle = `rgba(${60 + v * 60},${55 + v * 50},${45 + v * 40},.5)`; g.fillRect(Math.random() * 512, Math.random() * 512, 2, 2); }
        g.strokeStyle = "rgba(40,90,120,.5)"; g.lineWidth = 5; for (let k = 0; k < 6; k++) { g.beginPath(); let x = Math.random() * 512; g.moveTo(x, 0); for (let y = 0; y <= 512; y += 20) { x += (Math.random() - 0.5) * 30; g.lineTo(x, y); } g.stroke(); }
        mudT.update(); }
      mudT.uScale = 18; mudT.vScale = 36;
      const mudM = M.mat("mudMat", { color: "#ffffff", spec: 0.5, power: 40 }); mudM.ambientColor = new B.Color3(0.5, 0.45, 0.38); mudM.diffuseTexture = mudT;
      const mud = B.MeshBuilder.CreateGround("mudflat", { width: 150, height: 300, subdivisions: 50, updatable: true }, scene);
      { const pos = mud.getVerticesData(B.VertexBuffer.PositionKind);
        for (let i = 0; i < pos.length; i += 3) { const u = (pos[i] + 75) / 150; pos[i + 1] = lerp(3.2, -5, Math.pow(u, 1.2)) + 0.35 * Math.sin(pos[i + 2] * 0.15) * Math.cos(pos[i] * 0.2); }
        mud.updateVerticesData(B.VertexBuffer.PositionKind, pos); const nr = []; B.VertexData.ComputeNormals(pos, mud.getIndices(), nr); mud.updateVerticesData(B.VertexBuffer.NormalKind, nr); }
      mud.position.set(-155, 0, 220); mud.material = mudM; mud.receiveShadows = true; mud.metadata = { noShadow: true };
      PP.info(mud, "갯벌", "밀물 때 잠기고 썰물 때 드러나는 진흙 벌판. 조차가 큰 서해안에 넓게 펼쳐져 있다. 조개·게·갯지렁이와 철새가 사는 생태계의 보물이라, 조력 발전소를 지을 때 갯벌을 지키는 일이 큰 과제가 된다.");
      ctx.label("갯벌 (썰물 때 드러남)", V3(-175, 3, 120), { cls: "big" });

      /* ── 수위표: 바다와 호수의 물 높이 눈금 ── */
      const gaugeW = B.MeshBuilder.CreateCylinder("gaugeW", { height: 0.5, diameter: 0.5, tessellation: 12 }, scene); gaugeW.material = M.white;
      const gaugeR = B.MeshBuilder.CreateCylinder("gaugeR", { height: 0.5, diameter: 0.5, tessellation: 12 }, scene); gaugeR.material = M.mat("gaugeRed", { color: "#d0392b", spec: 0.2 });
      for (const gx of [XS - 7, XL + 7]) for (let y = -6; y < 6; y += 0.5) (Math.round(y * 2) % 2 ? gaugeR : gaugeW).thinInstanceAdd(B.Matrix.Translation(gx, y + 0.25, ZF + 4));
      PP.info(gaugeW, "수위표", "0.5 m 마다 빨강·흰색을 번갈아 칠한 눈금 기둥. 바다와 호수의 물 높이 차(낙차)를 한눈에 읽을 수 있다.");
      PP.info(gaugeR, "수위표", "0.5 m 마다 빨강·흰색을 번갈아 칠한 눈금 기둥.");

      /* ── 물살 화살표: 바다의 흐름(밀물 때 둑 쪽으로, 썰물 때 바다 쪽으로) ── */
      const chev = B.MeshBuilder.CreateDisc("chevron", { radius: 1, tessellation: 3 }, scene);
      chev.rotation.x = Math.PI / 2; chev.bakeCurrentTransformIntoVertices();
      chev.material = M.mat("chevMat", { color: "#e9f8ff", unlit: true }); chev.material.alpha = 0.7; chev.isPickable = false; chev.alwaysSelectAsActiveMesh = true; chev.metadata = { noShadow: true };
      const NCH = 48, chBuf = new Float32Array(16 * NCH), chs = [];
      for (let i = 0; i < NCH; i++) { chs.push({ x: lerp(-90, -16, Math.random()), z: lerp(4, 110, Math.random()) }); chBuf[i * 16 + 15] = 1; }
      chev.thinInstanceSetBuffer("matrix", chBuf, 16, false);
      if (ctx.glow) ctx.glow.addExcludedMesh(chev);

      /* ── 배: 파도에 따라 흔들림 ── */
      const boat = new B.TransformNode("boat", scene);
      { const hull = B.MeshBuilder.CreateCapsule("hull", { radius: 1.3, height: 9, orientation: B.Vector3.Right(), tessellation: 16 }, scene); hull.scaling.y = 0.55; hull.parent = boat; hull.material = M.mat("hullMat", { color: "#c0392b", spec: 0.3 });
        const deck = B.MeshBuilder.CreateBox("boatDeck", { width: 8, height: 0.2, depth: 2.2 }, scene); deck.position.y = 0.6; deck.parent = boat; deck.material = M.white;
        const cab = B.MeshBuilder.CreateBox("boatCabin", { width: 2.6, height: 1.6, depth: 1.8 }, scene); cab.position.set(-1.2, 1.5, 0); cab.parent = boat; cab.material = M.mat("cabinMat", { color: "#f2f2f2", spec: 0.3 });
        const mastB = B.MeshBuilder.CreateCylinder("boatMast", { height: 3, diameter: 0.1 }, scene); mastB.position.set(0.8, 2.2, 0); mastB.parent = boat; mastB.material = M.steel;
        PP.info(hull, "어선", "조력 발전소 앞바다는 고기잡이배가 다니는 곳이기도 하다. 밀물과 썰물에 따라 배도 함께 오르내린다."); }

      /* ── 송전탑: 둑 위로 육지까지 ── */
      const pyl = [];
      for (const [lx, lz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) pyl.push(B.MeshBuilder.CreateTube("pl", { path: [V3(lx * 1.3, 0, lz * 1.3), V3(lx * 0.3, 18, lz * 0.3)], radius: 0.08 }, scene));
      for (const y of [6, 11, 15]) { const k = 1.3 - 1.0 * (y / 18); pyl.push(B.MeshBuilder.CreateTube("pr", { path: [V3(-k, y, -k), V3(k, y, -k), V3(k, y, k), V3(-k, y, k), V3(-k, y, -k)], radius: 0.05 }, scene)); }
      for (const y of [13, 16.5]) { const a = B.MeshBuilder.CreateBox("pa", { width: 6, height: 0.2, depth: 0.2 }, scene); a.position.y = y; pyl.push(a); }
      const pylon = B.Mesh.MergeMeshes(pyl, true); pylon.material = M.steel; pylon.position.set(8.5, DECK - 0.5, SL_Z1 + 30);
      PP.info(pylon, "송전탑", "발전소에서 높인 전압의 전기를 둑을 따라 육지의 전력망으로 보낸다.");
      const pylZ = [SL_Z1 + 30];
      for (let z = SL_Z1 + 90; z < WALL_Z1 - 10; z += 60) { const pi = pylon.createInstance("pylon"); pi.position.set(8.5, DECK - 0.5, z); pylZ.push(z); }
      const wireM = M.mat("hvwire", { color: "#3a3a3a", spec: 0.3 });
      for (const [dx, y] of [[-2.8, 13], [2.8, 13], [-2.8, 16.5], [2.8, 16.5]]) {
        const pts = [];
        for (let i = 0; i < pylZ.length - 1; i++) for (let k = 0; k <= 10; k++) { const t = k / 10; pts.push(V3(8.5 + dx, DECK - 0.5 + y - 2.2 * Math.sin(Math.PI * t), lerp(pylZ[i], pylZ[i + 1], t))); }
        const w = B.MeshBuilder.CreateTube("hv", { path: pts, radius: 0.05 }, scene); w.material = wireM; w.isPickable = false;
      }

      /* ── 조석의 원리 모형: 지구·달·바다의 부풂 ── */
      const ED = V3(-130, 46, 250);
      const tideRoot = new B.TransformNode("tideModel", scene); tideRoot.position = ED;
      const earthT = new B.DynamicTexture("earthTex", { width: 512, height: 256 }, scene, true);
      { const g = earthT.getContext(); g.fillStyle = "#1d5fa8"; g.fillRect(0, 0, 512, 256); g.fillStyle = "#5f9a4e";
        for (const [x, y, rx, ry] of [[120, 80, 50, 40], [140, 150, 30, 50], [300, 90, 80, 45], [330, 160, 25, 35], [430, 170, 35, 22], [260, 60, 30, 18]]) { g.beginPath(); g.ellipse(x, y, rx, ry, 0.3, 0, TAU); g.fill(); }
        g.fillStyle = "#f2f2f2"; g.fillRect(0, 0, 512, 14); g.fillRect(0, 242, 512, 14); earthT.update(); }
      const earth = B.MeshBuilder.CreateSphere("earth", { diameter: 8, segments: 32 }, scene); earth.parent = tideRoot;
      const em = M.mat("earthMat", { color: "#ffffff", spec: 0.3 }); em.diffuseTexture = earthT; em.emissiveColor = new B.Color3(0.25, 0.25, 0.28); earth.material = em;
      const site = B.MeshBuilder.CreateSphere("site", { diameter: 0.7, segments: 10 }, scene); site.parent = earth; site.position.set(4.05, 0, 0); site.material = M.mat("siteMat", { color: "#ffd23f", emissive: "#ffd23f", glow: 0.8 });
      const bulge = B.MeshBuilder.CreateSphere("bulge", { diameter: 8.6, segments: 32 }, scene); bulge.parent = tideRoot; bulge.scaling.set(1.22, 0.92, 0.92);
      bulge.material = M.mat("bulgeMat", { color: "#4ab4ff", alpha: 0.32, spec: 0.9 }); bulge.metadata = { noShadow: true, noOcclude: true };
      const mini = B.MeshBuilder.CreateSphere("miniMoon", { diameter: 2.4, segments: 20 }, scene); mini.parent = tideRoot; mini.material = moon.material;
      const orbit = B.MeshBuilder.CreateTorus("moonOrbit", { diameter: 28, thickness: 0.08, tessellation: 96 }, scene); orbit.parent = tideRoot; orbit.material = M.mat("orbitMat", { color: "#c9d6e2", unlit: true });
      PP.info(earth, "조석의 원리", "달이 당기는 힘은 달에 가까운 쪽 바다에 더 세고 먼 쪽에는 약하다. 그 차이(기조력) 때문에 바다가 달 쪽과 반대쪽 두 곳에서 부풀어 오른다(파란 껍질). 지구가 하루 한 바퀴 도는 동안 노란 점(시화호)은 부푼 곳을 두 번 지나므로 하루에 밀물이 두 번 온다(약 12시간 25분마다).");
      PP.info(bulge, "부푼 바다", "달 쪽과 그 반대쪽으로 바닷물이 부풀어 오른 모습(크게 과장했다). 이 부푼 곳을 지날 때가 밀물이다.");
      ctx.label("조석의 원리 (지구·달)", ED.add(V3(0, 8, 0)), { cls: "big" });
      ctx.label("시화호", V3(4.4, 0.4, 0), { node: earth, cls: "val" });

      /* ── 3차 정밀화: 사리와 조금(태양·지구·달) · 조류 발전(울돌목형) ── */
      const MD4 = { maxDist: 60 };
      const boardMat4 = (name, tex) => { const m = new B.StandardMaterial(name, scene); m.emissiveTexture = tex; m.disableLighting = true; m.diffuseColor = B.Color3.Black(); m.backFaceCulling = false; return m; };

      // (1) 사리·조금: 달과 해가 한 줄이면 두 부풂이 겹쳐 조차가 크고(사리), 직각이면 서로 깎아 작다(조금)
      const spring = (() => {
        const C = V3(-52, 46, 250), RM = 13, TMONTH = 120;   // 모형의 한 달 = 120 초
        const root = new B.TransformNode("snRoot", scene); root.position.copyFrom(C);
        const e = B.MeshBuilder.CreateSphere("snEarth", { diameter: 6, segments: 28 }, scene); e.parent = root; e.material = earth.material;
        const bl = B.MeshBuilder.CreateSphere("snBulge", { diameter: 6.5, segments: 32 }, scene); bl.parent = root;
        bl.material = M.mat("snBulgeMat", { color: "#4ab4ff", alpha: 0.34, spec: 0.9 }); bl.metadata = { noShadow: true, noOcclude: true };
        const mn = B.MeshBuilder.CreateSphere("snMoon", { diameter: 2.0, segments: 20 }, scene); mn.parent = root; mn.material = moon.material;
        const shadeM = M.mat("snMoonDark", { color: "#0a0d12", alpha: 0.82 });
        const dark = B.MeshBuilder.CreateSphere("snMoonDark", { diameter: 2.04, segments: 20, slice: 0.5 }, scene); dark.parent = mn; dark.material = shadeM; dark.isPickable = false;
        const orb = B.MeshBuilder.CreateTorus("snOrbit", { diameter: 2 * RM, thickness: 0.07, tessellation: 96 }, scene); orb.parent = root; orb.material = M.mat("orbitMat", {});
        const sun = B.MeshBuilder.CreateSphere("snSun", { diameter: 7, segments: 24 }, scene); sun.position.copyFrom(C.add(V3(-36, 0, 0)));
        sun.material = M.mat("snSunMat", { color: "#ffcf4a", unlit: true });
        PP.info(sun, "해", "해도 바닷물을 당겨 부풀게 하지만, 아주 멀리 있어서 그 효과(기조력)는 달의 약 46 % 이다.");
        PP.info(e, "사리와 조금", "달이 지구를 한 바퀴 도는 약 29.5 일 동안, 해·지구·달이 한 줄로 설 때(보름·그믐) 달과 해가 만드는 부풂이 겹쳐 조차가 가장 크다 — 사리. 해와 달이 직각일 때(상현·하현) 서로 깎아 조차가 가장 작다 — 조금. 사리와 조금은 약 15 일마다 번갈아 온다.");
        PP.info(bl, "달과 해가 함께 만든 부풂", "달 쪽 부풂과 해 쪽 부풂을 더한 모양. 한 줄일 때 길쭉하고, 직각일 때 둥글어진다(크게 과장했다).");
        for (const dz of [-2.4, 0, 2.4]) { const r = B.MeshBuilder.CreateCylinder("snRay", { height: 22, diameter: 0.08 }, scene); r.rotation.z = Math.PI / 2; r.position.copyFrom(C.add(V3(-20, 0.3, dz))); r.material = M.mat("snRayMat", { color: "#ffe9a0", unlit: true }); r.isPickable = false; }
        const gT = new B.DynamicTexture("snGraph", { width: 1000, height: 300 }, scene, true);
        const gp = B.MeshBuilder.CreatePlane("snBoard", { width: 20, height: 6 }, scene); gp.position.copyFrom(C.add(V3(0, -11, 0))); gp.material = boardMat4("snBoardMat", gT); gp.metadata = { noShadow: true };
        if (ctx.glow) ctx.glow.addExcludedMesh(gp);
        PP.info(gp, "한 달 동안의 조차", "가로: 날짜(음력), 세로: 조차. 보름과 그믐 무렵 크고(사리) 상현·하현 무렵 작다(조금). 노란 점이 모형의 지금 날짜이다.");
        const amp = (psi) => Math.hypot(1 + 0.46 * Math.cos(2 * psi), 0.46 * Math.sin(2 * psi)); // psi: 해와 달 사이 각
        const rangeOf = (a) => 3.4 + ((a - 0.54) / 0.92) * 4.6;    // 조금 약 3.4 m ~ 사리 약 8 m
        const phaseName = (d) => (d < 1.5 || d > 28 ? "그믐 (사리)" : d < 6 ? "초승" : d < 9.5 ? "상현 (조금)" : d < 13.5 ? "차오르는 달" : d < 16.5 ? "보름 (사리)" : d < 21 ? "기우는 달" : d < 24.5 ? "하현 (조금)" : "그믐달");
        const tPh = ctx.label("", C.add(V3(0, 6.5, 0)), { cls: "val", maxDist: 140 });
        ctx.label("사리와 조금 (해·지구·달)", C.add(V3(0, 9.5, 0)), { cls: "big", maxDist: 160 });
        ctx.label("해", sun.position.add(V3(0, 5, 0)), { cls: "hot", maxDist: 160 });
        const st = { t: 30, day: 0, range: 6, name: "" };
        let drawT = 0;
        const draw = () => { const g = gT.getContext(), W = 1000, H = 300, L = 60, R = 980, X = (d) => L + (d / 29.5) * (R - L), Y = (r) => H - 40 - ((r - 2.5) / 6.5) * (H - 80);
          g.fillStyle = "#0e1e2c"; g.fillRect(0, 0, W, H);
          g.strokeStyle = "rgba(255,255,255,.15)"; g.lineWidth = 2; for (const d of [0, 7.4, 14.8, 22.1, 29.5]) { g.beginPath(); g.moveTo(X(d), 20); g.lineTo(X(d), H - 40); g.stroke(); }
          g.strokeStyle = "#4ab4ff"; g.lineWidth = 6; g.beginPath(); for (let i = 0; i <= 200; i++) { const d = (29.5 * i) / 200, r = rangeOf(amp((TAU * d) / 29.5)); i ? g.lineTo(X(d), Y(r)) : g.moveTo(X(d), Y(r)); } g.stroke();
          g.font = "bold 24px sans-serif"; g.fillStyle = "#cfd8e0"; g.textAlign = "center";
          [["그믐", 0], ["상현", 7.4], ["보름", 14.8], ["하현", 22.1], ["그믐", 29.5]].forEach(([t, d]) => g.fillText(t, X(d), H - 10));
          g.fillStyle = "#ff9f5a"; g.fillText("사리", X(0.6) + 30, Y(8) - 8); g.fillText("사리", X(14.8), Y(8) - 8); g.fillStyle = "#9fd2ff"; g.fillText("조금", X(7.4), Y(3.4) + 34); g.fillText("조금", X(22.1), Y(3.4) + 34);
          g.textAlign = "left"; g.fillStyle = "#4ab4ff"; g.fillText("조차 (m)", 8, 26);
          g.fillStyle = "#ffe14a"; g.strokeStyle = "#000"; g.lineWidth = 3; g.beginPath(); g.arc(X(st.day), Y(st.range), 13, 0, TAU); g.fill(); g.stroke();
          gT.update(); };
        return {
          C, st,
          update(dt) {
            st.t += dt; const psi = (TAU * st.t) / TMONTH; st.day = (((st.t / TMONTH) % 1) + 1) % 1 * 29.5;
            // 해는 −x 쪽. psi = 0: 달이 해 쪽(그믐), π: 반대(보름)
            mn.position.set(-RM * Math.cos(psi), 0, -RM * Math.sin(psi));
            dark.rotation.set(0, 0, -Math.PI / 2); dark.position.set(0, 0, 0); // 해 반대쪽 반구를 어둡게
            const c = Math.cos(2 * psi) * 1 + 0.46, s2 = Math.sin(2 * psi);
            const a = amp(psi), dirA = Math.atan2(-s2, c) / 2;
            bl.scaling.set(1 + 0.16 * a, 1 - 0.07 * a, 1 - 0.07 * a); bl.rotation.y = dirA + Math.PI; e.rotation.y += dt * 0.6;
            st.range = rangeOf(a); st.name = phaseName(st.day);
            tPh.el.textContent = `음력 약 ${Math.floor(st.day) + 1}일 · ${st.name} · 조차 약 ${st.range.toFixed(1)} m`;
            drawT -= dt; if (drawT <= 0 && B.Vector3.Distance(scene.activeCamera.position, gp.position) < 200) { drawT = 0.2; draw(); }
          },
        };
      })();

      // (2) 조류 발전(울돌목형): 둑 없이 빠른 바닷물 흐름으로 물속 풍차를 돌린다
      const stream = (() => {
        const C = V3(-52, 40, 318), HX = 14, HZ = 5, HY = 6;
        const tank = B.MeshBuilder.CreateBox("tsTank", { width: 2 * HX, height: 2 * HY, depth: 2 * HZ }, scene); tank.position.copyFrom(C);
        tank.material = M.mat("tsWater", { color: "#2a86c8", alpha: 0.2, spec: 0.8, double: true }); tank.metadata = { noShadow: true, noOcclude: true }; tank.isPickable = false;
        const bed = B.MeshBuilder.CreateBox("tsBed", { width: 2 * HX + 0.4, height: 1.2, depth: 2 * HZ + 0.4 }, scene); bed.position.copyFrom(C.add(V3(0, -HY - 0.6, 0))); bed.material = M.sand;
        const surf = B.MeshBuilder.CreatePlane("tsSurf", { width: 2 * HX, height: 2 * HZ }, scene); surf.rotation.x = Math.PI / 2; surf.position.copyFrom(C.add(V3(0, HY, 0))); surf.material = M.mat("tsSurfMat", { color: "#7fd0ff", alpha: 0.35, double: true }); surf.isPickable = false;
        PP.info(bed, "조류 발전 모형 (울돌목형)", "둑을 쌓지 않고, 좁은 물길에서 빠르게 흐르는 바닷물(조류)로 물속의 풍차를 돌리는 방식. 진도 울돌목은 물살이 초속 5 m 넘게 빨라 우리나라 첫 조류 발전 시험 설비(1 MW 급)가 세워졌다.");
        const pile = B.MeshBuilder.CreateCylinder("tsPile", { height: HY + 0.2, diameter: 0.9 }, scene); pile.position.copyFrom(C.add(V3(0, -HY / 2, 0))); pile.material = M.mat("tsPileMat", { color: "#d9b13a", metal: true });
        const yawN = new B.TransformNode("tsYaw", scene); yawN.position.copyFrom(C.add(V3(0, 0.4, 0)));
        const nac = B.MeshBuilder.CreateCapsule("tsNacelle", { radius: 0.75, height: 4.2, orientation: B.Vector3.Right(), tessellation: 20 }, scene); nac.parent = yawN; nac.material = M.mat("tsNacMat", { color: "#e8ecef", spec: 0.4 });
        const rot = new B.TransformNode("tsRotor", scene); rot.parent = yawN; rot.position.x = -2.3;
        const hub = B.MeshBuilder.CreateSphere("tsHub", { diameter: 1.3, segments: 16 }, scene); hub.parent = rot; hub.material = M.mat("tsHubMat", { color: "#f0c040", spec: 0.4 });
        const blade = B.MeshBuilder.CreateBox("tsBlade", { width: 0.16, height: 4.4, depth: 0.7 }, scene); blade.parent = rot; blade.material = M.mat("tsBladeMat", { color: "#f4f6f8", spec: 0.5 });
        for (let k = 0; k < 3; k++) blade.thinInstanceAdd(B.Matrix.RotationY(0.35).multiply(B.Matrix.Translation(0, 2.6, 0)).multiply(B.Matrix.RotationX((k * TAU) / 3)));
        PP.info(blade, "물속 날개", "풍력 날개와 같은 원리(양력)로 돈다. 물은 공기보다 약 840 배 무거워(밀도), 같은 넓이·같은 빠르기라면 훨씬 큰 에너지를 얻는다. 그래서 날개가 짧고 튼튼하다.");
        PP.info(nac, "나셀 (발전기)", "날개 축이 증속기를 거쳐 발전기를 돌린다. 밀물과 썰물 때 흐름 방향이 반대로 바뀌면 나셀을 돌리거나 날개 피치를 뒤집어 양쪽 흐름에서 모두 발전한다.");
        const cable = B.MeshBuilder.CreateTube("tsCable", { path: [C.add(V3(0, -HY + 0.1, 0.5)), C.add(V3(6, -HY + 0.1, 3)), C.add(V3(HX, -HY + 0.1, 4))], radius: 0.12 }, scene); cable.material = M.darkSteel;
        const NP = 340, dot = B.MeshBuilder.CreateSphere("tsDot", { diameter: 0.14, segments: 5 }, scene);
        dot.material = M.mat("tsDotMat", { color: "#e9f6ff", unlit: true }); dot.isPickable = false; dot.alwaysSelectAsActiveMesh = true; dot.metadata = { noShadow: true };
        if (ctx.glow) ctx.glow.addExcludedMesh(dot);
        const dB = new Float32Array(16 * NP), Q = [];
        for (let i = 0; i < NP; i++) { Q.push({ x: lerp(-HX, HX, Math.random()), y: lerp(-HY + 0.5, HY - 0.4, Math.random()), z: lerp(-HZ + 0.3, HZ - 0.3, Math.random()) }); dB[i * 16 + 15] = 1; }
        dot.thinInstanceSetBuffer("matrix", dB, 16, false);
        const tFlow = ctx.label("", C.add(V3(0, HY + 1.6, -HZ)), { cls: "val", ...MD4 });
        ctx.label("조류 발전 (울돌목형) — 둑 없이 물살로", C.add(V3(0, HY + 4.2, 0)), { cls: "big", maxDist: 160 });
        ctx.label("물속 날개", C.add(V3(-2.3, 3.6, -HZ)), MD4);
        const st = { u: 0, P: 0, yaw: 0 };
        let theta = 0;
        return {
          C, st,
          update(dt, cosPh, range) {
            const u = 5.0 * cosPh * clamp(range / 8, 0.3, 1.2); st.u = u;   // 밀물·썰물 중간에 가장 빠르고, 만조·간조 때 멈춘다(정조)
            const au = Math.abs(u), Pr = 0.5 * 1025 * Math.PI * 8 * 8 * au ** 3 * 0.4 / 1e6; st.P = Math.min(1.0, au > 1 ? Pr : 0);
            const tY = u >= 0 ? 0 : Math.PI; let d = tY - st.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
            if (au > 0.2) st.yaw += clamp(d, -0.9 * dt, 0.9 * dt); yawN.rotation.y = st.yaw;
            theta += dt * (au > 1 ? 0.5 + 0.45 * Math.min(au, 4) : au * 0.25); rot.rotation.x = theta;
            const vv = u * 1.1, step = Math.min(dt, 0.05);
            for (let i = 0; i < NP; i++) { const q = Q[i]; q.x += vv * step;
              if (q.x > HX) q.x -= 2 * HX; if (q.x < -HX) q.x += 2 * HX;
              const o = i * 16; dB[o] = dB[o + 5] = dB[o + 10] = 1; dB[o + 12] = C.x + q.x; dB[o + 13] = C.y + q.y; dB[o + 14] = C.z + q.z; }
            dot.thinInstanceBufferUpdated("matrix");
            tFlow.el.textContent = au < 0.4 ? "정조 — 물살이 멈춤 (나셀을 돌려 반대 흐름을 기다림)" : `물살 ${au.toFixed(1)} m/s ${u > 0 ? "→ (밀물)" : "← (썰물)"} · 출력 ${(st.P * 1000).toFixed(0)} kW`;
          },
        };
      })();

      const stateTag = ctx.label("", V3(0, DECK + 14, ZF), { cls: "big" });

      const s = { t: 0, hs: 0, hl: -1, mode: "대기", omega: 0, theta: 0, P: 0, gateY: 0, hist: [] };
      const TV = 60;
      const update = (dt) => {
        spring.update(dt);
        if (ctx.val("autoRange")) { const rr = Math.round(spring.st.range * 10) / 10; if (Math.abs(rr - ctx.val("range")) > 0.05) ctx.set("range", rr); }
        const A = ctx.val("range") / 2, Hmin = ctx.val("head");
        s.t += dt;
        const ph = (TAU * s.t) / TV;
        stream.update(dt, Math.cos(ph), ctx.val("range"));
        s.hs = A * Math.sin(ph);
        const dh = s.hs - s.hl, op = ctx.val("op");
        let dir = 0, sluice = 0;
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
        for (const r of otherRunners) r.rotation.x = s.theta;
        flowSign = s.omega < 0 ? -1 : 1;
        flow.density = clamp(Math.abs(s.omega) / 6.7, 0, 1);
        flow.update(dt, (s.omega / 6.7) * 9);
        // 수문
        s.gateY += ((sluice ? DECK - Y0 - 6 : 0) - s.gateY) * Math.min(1, dt * 1.2);
        for (const g of gates) g.g.position.y = s.gateY;
        const open = clamp(s.gateY / (DECK - Y0 - 6), 0, 1);
        for (const f of slFlows) { f.density = open; f.update(dt, sluice < 0 ? 1 : sluice > 0 ? -1 : 0); }
        // 수면
        sea.level = s.hs; lake.level = s.hl;
        const pw = clamp(s.P / 120, 0, 1) + (dir ? 0.25 : 0);
        const zPH = bayZ(NU - 1) / 2, zSL = (SL_Z0 + SL_Z1) / 2;
        sea.setSpot(0, XS - 10, zPH, 26, dir < 0 ? pw : 0.3 * (dir > 0 ? pw : 0));
        sea.setSpot(1, XS - 12, zSL, 30, sluice < 0 ? open : 0);
        sea.setSpot(2, XS - 4, zSL, 14, sluice > 0 ? 0.4 * open : 0);
        lake.setSpot(0, XL + 10, zPH, 26, dir > 0 ? pw : 0.3 * (dir < 0 ? pw : 0));
        lake.setSpot(1, XL + 12, zSL, 30, sluice > 0 ? open : 0);
        lake.setSpot(2, XL + 4, zSL, 14, sluice < 0 ? 0.4 * open : 0);
        const cur = dir * 0.9 + sluice * 0.6;
        sea.setDrift(cur, 0); lake.setDrift(cur, 0);
        sea.update(dt); lake.update(dt);
        // 물살 화살표
        const cflow = dir > 0 || sluice > 0 ? 1 : dir < 0 || sluice < 0 ? -1 : 0, cmag = Math.abs(cur) + (cflow ? 0.3 : 0);
        for (let i = 0; i < NCH; i++) {
          const c = chs[i], o = i * 16;
          c.x += cflow * (2 + 6 * cmag) * dt * (1 - (c.x + 90) / 160 * 0.3);
          if (c.x > -15) c.x = -90; if (c.x < -90) c.x = -15;
          const y = sea.heightAt(c.x, c.z) + 0.25, sc = cflow ? 1.1 : 0, ang = cflow > 0 ? 0 : Math.PI;
          chBuf[o] = Math.cos(ang) * sc; chBuf[o + 2] = -Math.sin(ang) * sc; chBuf[o + 5] = sc; chBuf[o + 8] = Math.sin(ang) * sc * 0.55; chBuf[o + 10] = Math.cos(ang) * sc * 0.55;
          chBuf[o + 12] = c.x; chBuf[o + 13] = y; chBuf[o + 14] = c.z;
        }
        chev.thinInstanceBufferUpdated("matrix");
        // 배
        { const bx = -70 + 14 * Math.sin(s.t * 0.05), bz = 70, h0 = sea.heightAt(bx, bz), hx = sea.heightAt(bx + 3, bz), hz = sea.heightAt(bx, bz + 1.5);
          boat.position.set(bx, h0 + 0.1, bz); boat.rotation.z = Math.atan2(hx - h0, 3); boat.rotation.x = -Math.atan2(hz - h0, 1.5); }
        // 조석 모형: 지구는 돌고, 부푼 바다는 늘 달 쪽을 향한다
        { const mA = s.t * 0.15, sA = mA + ph / 2 - Math.PI / 4;
          mini.position.set(14 * Math.cos(mA), 0, 14 * Math.sin(mA)); bulge.rotation.y = -mA; earth.rotation.y = -sA; }
        // 달: 밀물(수위 최고) 때 높이 뜸
        const ma = ph - Math.PI / 2;
        moon.position.set(-160 * Math.sin(ma) * 0.6, 60 + 120 * Math.cos(ma), 280);
        seaTag.pos.y = s.hs + 1.4; lakeTag.pos.y = s.hl + 1.4;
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
          all: { label: "전체", target: [0, -2, 50], alpha: -Math.PI / 2 - 0.62, beta: 1.12, radius: 150 },
          section: { label: "1 호기 단면", target: [-1, PY + 2, 0], alpha: -Math.PI / 2 - 0.08, beta: 1.42, radius: 34 },
          bulb: { label: "벌브 속 발전기", target: [-4.2, PY, 0], alpha: -Math.PI / 2 - 0.5, beta: 1.05, radius: 11 },
          runner: { label: "러너·안내 날개", target: [2.2, PY, 0], alpha: -Math.PI / 2 + 0.55, beta: 1.15, radius: 10 },
          deck: { label: "상판·크레인", target: [0, DECK + 3, bayZ(4)], alpha: -Math.PI / 2 - 0.9, beta: 0.95, radius: 48 },
          tide: { label: "조석의 원리", target: [-130, 46, 250], alpha: -Math.PI / 2 - 0.3, beta: 1.15, radius: 46 },
          spring: { label: "사리와 조금", target: [spring.C.x - 8, spring.C.y - 3, spring.C.z], alpha: -Math.PI / 2 - 0.1, beta: 1.25, radius: 62 },
          stream: { label: "조류 발전", target: [stream.C.x, stream.C.y, stream.C.z], alpha: -Math.PI / 2 - 0.3, beta: 1.3, radius: 36 },
          mudflat: { label: "갯벌·바다", target: [-160, 0, 150], alpha: -Math.PI / 2 + 0.25, beta: 1.12, radius: 120 },
          gate: { label: "배수 수문", target: [-2, 0, (SL_Z0 + SL_Z1) / 2], alpha: -Math.PI + 0.35, beta: 1.15, radius: 70 },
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
            ["사리·조금 모형", `${spring.st.name} · 조차 약 ${spring.st.range.toFixed(1)} m`],
            ["조류 발전: 물살", Math.abs(stream.st.u).toFixed(1) + " m/s" + (Math.abs(stream.st.u) < 0.4 ? " (정조)" : stream.st.u > 0 ? " (밀물)" : " (썰물)")],
            ["조류 발전 출력 (날개 지름 16 m)", (stream.st.P * 1000).toFixed(0) + " kW", "good"],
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
