/* 태양광 발전 — 실리콘 p-n 접합 태양 전지: 광자 흡수 → 전자-양공 쌍 → 내부 전기장이 분리 → 외부 회로에 전류 */
"use strict";
(function () {
  const B = BABYLON, PP = window.PP, V3 = PP.V3, TAU = PP.TAU, clamp = PP.clamp, lerp = PP.lerp;
  PP.plants = PP.plants || [];
  const EG = 1.12; // 실리콘 띠 간격 (eV)

  /* 파장(nm) → 화면 색 */
  function waveColor(l) {
    let r = 0, g = 0, b = 0;
    if (l < 380) { r = 0.55; g = 0.3; b = 1; }
    else if (l < 440) { r = (440 - l) / 60; b = 1; }
    else if (l < 490) { g = (l - 440) / 50; b = 1; }
    else if (l < 510) { g = 1; b = (510 - l) / 20; }
    else if (l < 580) { r = (l - 510) / 70; g = 1; }
    else if (l < 645) { r = 1; g = (645 - l) / 65; }
    else if (l <= 780) { r = 1; }
    else { r = 0.75; g = 0.18; b = 0.12; } // 적외선은 짙은 붉은색으로 표시
    return [r, g, b];
  }
  /* 실리콘 흡수 길이 (화면 단위, 대략) — 짧은 파장은 표면 가까이, 긴 파장은 깊이 */
  const absorbLen = (l) => (l < 450 ? 0.15 : l < 550 ? lerp(0.15, 0.9, (l - 450) / 100) : l < 700 ? lerp(0.9, 2.6, (l - 550) / 150) : l < 900 ? lerp(2.6, 6, (l - 700) / 200) : lerp(6, 16, (l - 900) / 210));
  /* 햇빛 스펙트럼에서 파장 뽑기 (대략) */
  function sunLambda() {
    for (;;) {
      const l = 320 + Math.random() * 1180;
      const p = l < 500 ? (l - 300) / 200 : Math.exp(-(((l - 500) / 650) ** 2)) * 1.0;
      if (Math.random() < p) return l;
    }
  }

  PP.plants.push({
    id: "solar", name: "태양광 발전 (태양 전지)", short: "태양광", icon: "☀", generator: false,
    sub: "회전하는 발전기 없이, 반도체(p-n 접합)가 빛 에너지를 바로 전기 에너지로 바꾼다",
    chain: ["빛 에너지 (광자)", "전자-양공 쌍 생성", "내부 전기장이 분리", "전기 에너지 (직류)"],
    controls: [
      { id: "I", label: "빛의 세기", min: 0, max: 100, step: 1, value: 80, unit: " %" },
      { id: "elev", label: "태양의 고도", min: 5, max: 90, step: 1, value: 50, unit: "°", hint: "태양이 패널과 수직에 가까울수록 같은 넓이에 더 많은 빛이 들어온다" },
      { id: "tilt", label: "패널 기울기", min: 0, max: 70, step: 1, value: 35, unit: "°" },
      { id: "mode", type: "select", label: "빛의 종류", value: "sun", options: [["sun", "햇빛 (여러 파장)"], ["mono", "단색광 (파장 고르기)"]] },
      { id: "lambda", label: "단색광의 파장", min: 350, max: 1300, step: 10, value: 550, unit: " nm", hint: "1110 nm 보다 긴 적외선은 광자 에너지가 실리콘의 띠 간격(1.12 eV)보다 작아 흡수되지 않는다" },
      { id: "closed", type: "check", label: "외부 회로 연결 (전구)", value: true },
    ],
    explain: `
    <h3>태양 전지는 발전기가 아니다</h3>
    <p>다른 발전소는 모두 무언가를 돌려 <b>전자기 유도</b>로 전기를 만들지만, 태양 전지는 움직이는 부품 없이 <b>빛의 에너지로 반도체 속 전자를 직접 떼어 내어</b> 전류를 만든다(광기전력 효과).</p>
    <h3>p-n 접합</h3>
    <ul>
      <li><b>n형 반도체</b>(위): 실리콘에 인(P)을 조금 넣어 움직일 수 있는 <b>전자</b>가 많다.</li>
      <li><b>p형 반도체</b>(아래): 붕소(B)를 넣어 전자가 빈 자리인 <b>양공</b>이 많다.</li>
      <li>둘을 붙이면 경계에서 전자와 양공이 만나 사라지고 움직이는 전하가 없는 <b>공핍층</b>이 생긴다. 남은 이온(n 쪽 +, p 쪽 −) 때문에 공핍층에는 n → p 방향의 <b>내부 전기장</b>이 생긴다.</li>
    </ul>
    <h3>빛이 전기가 되기까지</h3>
    <ol>
      <li>광자 에너지 E = hf = hc/λ 가 실리콘의 <b>띠 간격</b>(1.12 eV)보다 크면, 원자가 띠의 전자가 전도 띠로 올라가 <b>전자-양공 쌍</b>이 생긴다.</li>
      <li>공핍층(또는 그 근처)에서 생긴 쌍은 내부 전기장에 의해 <b>전자는 n 쪽(위)</b>으로, <b>양공은 p 쪽(아래)</b>으로 갈라진다.</li>
      <li>위 전극에 전자가, 아래 전극에 양공이 모여 약 0.6 V 의 전압이 생긴다. 외부 회로를 이으면 전자가 위 전극 → 전구 → 아래 전극으로 흘러 양공과 다시 만난다. 전류의 방향은 전자의 반대이다.</li>
    </ol>
    <span class="eq">E = hc / λ ≈ 1240 / λ(nm)  eV<small>λ &gt; 1110 nm 이면 E &lt; 1.12 eV — 흡수되지 않고 통과한다. 파장이 짧아 E 가 띠 간격보다 크면 남는 에너지는 열로 사라진다</small></span>
    <p class="note">그래서 실리콘 태양 전지의 효율은 이론적으로도 약 33 % 를 넘기 어렵고, 실제 상용 모듈은 약 20 ~ 23 % 이다. 셀 하나의 전압이 작아 수십 개를 직렬로 이어 모듈을 만들고, 나오는 직류는 인버터로 교류로 바꾸어 보낸다. 표면의 파란 반사 방지막은 빛이 반사되어 빠져나가는 것을 줄인다.</p>`,
    build(ctx) {
      const { scene, M } = ctx;
      PP.makeGround(ctx, { radius: 220 });
      ctx.hemi.intensity = 0.7;
      /* 태양 */
      const sunMesh = B.MeshBuilder.CreateSphere("sunBall", { diameter: 14, segments: 24 }, scene);
      const sm = M.mat("sunMat", { color: "#fff3b0", unlit: true }); sunMesh.material = sm; sunMesh.isPickable = false; sunMesh.metadata = { noShadow: true };
      const sunDir = new B.Vector3();
      const setSun = (e) => { const a = (e * Math.PI) / 180; sunDir.set(-Math.cos(a), Math.sin(a), -0.18).normalize(); sunMesh.position.copyFrom(sunDir.scale(95)); ctx.sun.direction = sunDir.scale(-1); ctx.sun.position = sunDir.scale(140); };

      /* 태양광 패널 */
      const tex = new B.DynamicTexture("cells", { width: 512, height: 320 }, scene, true);
      {
        const g = tex.getContext();
        g.fillStyle = "#0b1d3f"; g.fillRect(0, 0, 512, 320);
        for (let i = 0; i < 10; i++) for (let j = 0; j < 6; j++) {
          const x = 6 + i * 50.6, y = 6 + j * 51.4;
          g.fillStyle = "#16346e"; g.fillRect(x, y, 46, 47);
          g.fillStyle = "rgba(200,210,230,.85)";
          g.fillRect(x + 14, y, 2, 47); g.fillRect(x + 30, y, 2, 47);
          g.fillStyle = "rgba(160,175,200,.45)"; for (let k = 4; k < 47; k += 5) g.fillRect(x, y + k, 46, 0.7);
        }
        tex.update();
      }
      const pm = new B.StandardMaterial("panelMat", scene);
      pm.diffuseTexture = tex; pm.specularColor = new B.Color3(0.9, 0.9, 1); pm.specularPower = 120;
      const panels = [];
      for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) {
        const piv = new B.TransformNode("piv", scene);
        piv.position.set(-46 + r * 10, 2.2, -14 + c * 6.2);
        const p = B.MeshBuilder.CreateBox("panel", { width: 5.2, height: 0.12, depth: 5.8, faceUV: [new B.Vector4(0, 0, 0, 0), new B.Vector4(0, 0, 0, 0), new B.Vector4(0, 0, 0, 0), new B.Vector4(0, 0, 0, 0), new B.Vector4(0, 0, 1, 1), new B.Vector4(0, 0, 0, 0)] }, scene);
        p.material = pm; p.parent = piv;
        const leg = B.MeshBuilder.CreateCylinder("pleg", { height: 2.2, diameter: 0.18 }, scene);
        leg.position.set(-46 + r * 10, 1.1, -14 + c * 6.2); leg.material = M.steel;
        PP.info(p, "태양광 모듈", "태양 전지(셀) 60 ~ 72 개를 직렬로 이은 판. 셀 하나는 약 0.6 V 이므로 이어서 30 ~ 40 V 를 얻는다. 태양 쪽으로 기울여 빛을 수직에 가깝게 받게 한다.");
        panels.push(piv);
      }
      const inv = B.MeshBuilder.CreateBox("inverter", { width: 2, height: 2.6, depth: 1.4 }, scene);
      inv.position.set(-24, 1.3, -18); inv.material = M.mat("invMat", { color: "#d8dde2", spec: 0.3 });
      PP.info(inv, "인버터", "태양 전지가 만든 직류를 가정과 전력망에서 쓰는 60 Hz 교류로 바꾼다.");
      ctx.label("태양광 모듈", V3(-36, 6.5, -14));
      ctx.label("인버터 (직류 → 교류)", V3(-24, 3.4, -18));

      /* 확대한 태양 전지 단면 */
      const X0 = 0, X1 = 18, Z = 3, y0 = 3;
      const L = { al: [y0, y0 + 0.5], p: [y0 + 0.5, y0 + 6], dep: [y0 + 6, y0 + 6.9], n: [y0 + 6.9, y0 + 7.9], ar: [y0 + 7.9, y0 + 8.1] };
      const layer = (name, [a, b], mat, info) => {
        const m = B.MeshBuilder.CreateBox(name, { width: X1 - X0, height: b - a, depth: 2 * Z }, scene);
        m.position.set((X0 + X1) / 2, (a + b) / 2, 0); m.material = mat; m.metadata = { noShadow: true, noOcclude: true };
        PP.info(m, info[0], info[1]);
        return m;
      };
      layer("al", L.al, M.mat("alMat", { color: "#b9c0c8", metal: true }), ["뒷면 전극 (알루미늄)", "p형 쪽에 모인 양공이 이 금속에서 외부 회로를 돌아온 전자와 만나 사라진다."]);
      layer("pLayer", L.p, M.mat("pMat", { color: "#e48f8f", alpha: 0.22 }), ["p형 실리콘", "붕소를 조금 넣은 실리콘. 전자가 빈 자리(양공, +)가 많다. 두께의 대부분을 차지하며 빛의 대부분이 이곳에서 흡수된다."]);
      layer("dep", L.dep, M.mat("depMat", { color: "#f4f0ff", alpha: 0.32 }), ["공핍층 (p-n 접합)", "p형과 n형의 경계. 움직이는 전하가 없고 고정된 이온만 남아 n → p 방향의 내부 전기장이 있다. 여기서 전자는 위(n 쪽)로, 양공은 아래(p 쪽)로 갈라진다."]);
      layer("nLayer", L.n, M.mat("nMat", { color: "#7fb2ef", alpha: 0.26 }), ["n형 실리콘", "인을 조금 넣은 실리콘. 움직일 수 있는 전자(−)가 많다. 얇게 만들어 빛이 아래까지 들어가게 한다."]);
      layer("ar", L.ar, M.mat("arMat", { color: "#203a9a", alpha: 0.55 }), ["반사 방지막", "질화 규소 얇은 막. 빛이 표면에서 반사되어 빠져나가는 것을 줄인다. 태양 전지가 파랗게 보이는 까닭."]);
      const stand = B.MeshBuilder.CreateBox("stand", { width: X1 - X0 + 1, height: y0, depth: 2 * Z + 1 }, scene);
      stand.position.set((X0 + X1) / 2, y0 / 2, 0); stand.material = M.mat("standMat", { color: "#3a4652", spec: 0.2 });
      const fingersX = [3, 9, 15];
      const fMat = M.mat("fingerMat", { color: "#e6e9ee", metal: true });
      for (const fx of fingersX) {
        const f = B.MeshBuilder.CreateBox("finger", { width: 0.55, height: 0.45, depth: 2 * Z }, scene);
        f.position.set(fx, L.ar[1] + 0.22, 0); f.material = fMat;
        PP.info(f, "앞면 전극 (은)", "n형 쪽으로 모인 전자를 모아 외부 회로로 내보내는 가는 은 선. 빛을 가리지 않게 가늘게 만든다.");
      }
      // 고정 이온 (공핍층)과 내부 전기장 화살표
      const ionP = B.MeshBuilder.CreateSphere("ionPlus", { diameter: 0.2, segments: 6 }, scene);
      ionP.material = M.mat("ionPMat", { color: "#ffb04a", unlit: true }); ionP.isPickable = false;
      const ionN = B.MeshBuilder.CreateSphere("ionMinus", { diameter: 0.2, segments: 6 }, scene);
      ionN.material = M.mat("ionNMat", { color: "#b77bff", unlit: true }); ionN.isPickable = false;
      for (let i = 0; i < 70; i++) {
        ionP.thinInstanceAdd(B.Matrix.Translation(lerp(X0 + 0.3, X1 - 0.3, Math.random()), lerp(L.dep[0] + 0.5, L.dep[1] - 0.08, Math.random()), lerp(-Z + 0.2, Z - 0.2, Math.random())));
        ionN.thinInstanceAdd(B.Matrix.Translation(lerp(X0 + 0.3, X1 - 0.3, Math.random()), lerp(L.dep[0] + 0.08, L.dep[0] + 0.4, Math.random()), lerp(-Z + 0.2, Z - 0.2, Math.random())));
      }
      const eMat = M.mat("eFieldMat", { color: "#d7ff5a", unlit: true });
      for (let i = 0; i < 6; i++) {
        const x = 1.5 + i * 3;
        const sh = B.MeshBuilder.CreateCylinder("ef", { height: 0.55, diameter: 0.08 }, scene);
        sh.position.set(x, (L.dep[0] + L.dep[1]) / 2 + 0.12, -Z - 0.02); sh.material = eMat; sh.isPickable = false;
        const hd = B.MeshBuilder.CreateCylinder("efh", { height: 0.25, diameterTop: 0.26, diameterBottom: 0 }, scene);
        hd.position.set(x, L.dep[0] + 0.2, -Z - 0.02); hd.material = eMat; hd.isPickable = false;
      }

      /* 외부 회로 */
      const wireMat = M.mat("swire", { color: "#d06a2c", metal: true });
      const busY = L.ar[1] + 2.0, topY = busY + 1.2;
      const bulbPos = V3(24.5, topY, 0);
      const mainPath = [V3(15, busY, 0), V3(15, topY, 0), bulbPos.add(V3(-1.2, 0, 0)), bulbPos, bulbPos.add(V3(1.2, 0, 0)), V3(27, topY, 0), V3(27, y0 + 0.25, 0), V3(X1, y0 + 0.25, 0)];
      PP.makePipe(ctx, "mainWire", mainPath, 0.08, wireMat, 0.4);
      PP.makePipe(ctx, "bus", [V3(3, busY, 0), V3(15, busY, 0)], 0.08, wireMat, 0.2);
      for (const fx of fingersX) PP.makePipe(ctx, "drop", [V3(fx, L.ar[1] + 0.4, 0), V3(fx, busY, 0)], 0.07, wireMat, 0.1);
      const bulb = B.MeshBuilder.CreateSphere("sbulb", { diameter: 1.9, segments: 24 }, scene);
      bulb.position = bulbPos; bulb.material = M.mat("sbulbGlass", { color: "#fff6d8", alpha: 0.3, spec: 1 }); bulb.metadata = { noShadow: true, noOcclude: true };
      const filMat = M.mat("sfil", { color: "#3a2a10", emissive: "#ffb347", glow: 0, unique: true });
      const fil = B.MeshBuilder.CreateTorus("sfilament", { diameter: 0.6, thickness: 0.08, tessellation: 20 }, scene);
      fil.position = bulbPos; fil.material = filMat;
      const lamp = new B.PointLight("slamp", bulbPos, scene);
      lamp.diffuse = B.Color3.FromHexString("#ffcc80"); lamp.range = 16; lamp.intensity = 0;
      PP.info(bulb, "전구 (외부 회로)", "앞면 전극에서 나온 전자가 전구를 지나 뒷면 전극으로 돌아간다. 빛이 셀수록 전자-양공 쌍이 많이 생겨 전류가 커진다.");
      const wirePaths = fingersX.map((fx) => PP.roundPath([V3(fx, L.ar[1] + 0.4, 0), V3(fx, busY, 0), V3(15, busY, 0), ...mainPath.slice(1)], 0.3));
      const wireLen = wirePaths.map((p) => { let l = 0; for (let i = 1; i < p.length; i++) l += B.Vector3.Distance(p[i - 1], p[i]); return l; });

      /* 이름표 */
      ctx.label("태양 전지 단면 (크게 확대)", V3(9, L.ar[1] + 3.6, -Z), { cls: "big" });
      ctx.label("n형 (전자 많음)", V3(X0 - 0.2, (L.n[0] + L.n[1]) / 2 + 0.3, -Z), { cls: "cool" });
      ctx.label("공핍층 · 내부 전기장 ↓", V3(X0 - 0.2, (L.dep[0] + L.dep[1]) / 2 + 0.2, -Z), { cls: "val" });
      ctx.label("p형 (양공 많음)", V3(X0 - 0.2, (L.p[0] + L.p[1]) / 2, -Z), { cls: "hot" });
      ctx.label("앞면 전극 (−)", V3(3, L.ar[1] + 1.2, -Z));
      ctx.label("뒷면 전극 (+)", V3(X1 + 0.5, y0 + 0.9, -Z));
      const ampTag = ctx.label("", V3(27, (topY + y0) / 2, -0.5), { cls: "val" });
      ctx.label("전구", bulbPos.add(V3(0, 1.4, 0)));
      ctx.label("전자 흐름 →", V3(20.5, topY + 0.6, 0));

      /* 입자들 */
      const pool = (name, color, n, size) => {
        const m = B.MeshBuilder.CreateSphere(name, { diameter: size, segments: 8 }, scene);
        m.material = M.mat(name + "Mat", { color, unlit: true });
        m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.metadata = { noShadow: true };
        const buf = new Float32Array(16 * n);
        for (let i = 0; i < n; i++) buf[i * 16 + 15] = 1;
        m.thinInstanceSetBuffer("matrix", buf, 16, false);
        return { m, buf, n };
      };
      const NE = 360;
      const eP = pool("electron", "#3aa8ff", NE, 0.3);
      const hP = pool("hole", "#ff4d4d", NE, 0.3);
      const fP = pool("flash", "#fff7a0", 60, 1);
      // 광자: 파장 띠마다 색이 다른 메시 하나씩
      const NP = 140;
      const BINS = [380, 440, 490, 530, 580, 630, 720, 900, 1400];
      const phBins = BINS.map((b, i) => {
        const mid = i ? (BINS[i - 1] + b) / 2 : 360;
        const c = waveColor(mid);
        const m = B.MeshBuilder.CreateSphere("photon" + i, { diameter: 1, segments: 6 }, scene);
        const mm = new B.StandardMaterial("photonMat" + i, scene);
        mm.disableLighting = true; mm.diffuseColor = B.Color3.Black(); mm.emissiveColor = new B.Color3(c[0], c[1], c[2]);
        m.material = mm; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.metadata = { noShadow: true };
        const buf = new Float32Array(16 * NP);
        for (let k = 0; k < NP; k++) buf[k * 16 + 15] = 1;
        m.thinInstanceSetBuffer("matrix", buf, 16, false);
        return { m, buf, n: 0 };
      });
      const binOf = (l) => { for (let i = 0; i < BINS.length; i++) if (l < BINS[i]) return i; return BINS.length - 1; };
      // 다수 운반자 (배경): n 의 전자, p 의 정공 — 제자리에서 떨림
      const bgE = [], bgH = [];
      for (let i = 0; i < 45; i++) bgE.push(V3(lerp(X0 + 0.3, X1 - 0.3, Math.random()), lerp(L.n[0] + 0.15, L.n[1] - 0.15, Math.random()), lerp(-Z + 0.3, Z - 0.3, Math.random())));
      for (let i = 0; i < 70; i++) bgH.push(V3(lerp(X0 + 0.3, X1 - 0.3, Math.random()), lerp(L.p[0] + 0.2, L.p[1] - 0.2, Math.random()), lerp(-Z + 0.3, Z - 0.3, Math.random())));
      const bgEm = pool("bgE", "#2a6fb8", bgE.length, 0.2), bgHm = pool("bgH", "#b83a3a", bgH.length, 0.2);

      const photons = [], electrons = [], holes = [], flashes = [];
      const s = { acc: 0, I: 0, eCount: 0, pairs: 0, pairRate: 0, passed: 0, G: 0, band: [], tAcc: 0 };
      const rnd = (a, b) => a + Math.random() * (b - a);

      function spawnPhoton(lambda) {
        if (photons.length >= NP) return;
        const target = V3(rnd(X0 + 0.5, X1 - 0.5), L.ar[1], rnd(-Z + 0.4, Z - 0.4));
        const start = target.add(sunDir.scale(26));
        photons.push({ p: start.clone(), start, target, k: 0, lambda, E: 1240 / lambda, inside: false, depthY: 0, bin: binOf(lambda) });
      }
      function pair(pt, E) {
        s.pairs++;
        const y = pt.y;
        const region = y > L.n[0] ? "n" : y > L.dep[0] ? "dep" : "p";
        const life = -Math.log(Math.random()) * 3.2;
        const e = { p: pt.clone(), st: region === "p" ? "diff" : region === "dep" ? "drift" : "toFinger", life, alive: true };
        const h = { p: pt.clone(), st: region === "n" ? "diffH" : region === "dep" ? "driftH" : "down", alive: true, mate: e };
        e.mate = h;
        if (electrons.length < NE) electrons.push(e);
        if (holes.length < NE) holes.push(h);
        flashes.push({ p: pt.clone(), t: 0 });
        s.band.push({ x: (y - L.p[0]) / (L.n[1] - L.p[0]), t: 0, E });
        if (s.band.length > 30) s.band.shift();
      }

      const update = (dt) => {
        const I = ctx.val("I") / 100, elev = ctx.val("elev"), tilt = ctx.val("tilt");
        setSun(elev);
        const tr = (tilt * Math.PI) / 180;
        for (const p of panels) p.rotation.z = tr;
        const n = V3(-Math.sin(tr), Math.cos(tr), 0);
        const cosI = Math.max(0, B.Vector3.Dot(n, sunDir));
        const air = Math.min(1, Math.pow(Math.max(0.02, sunDir.y), 0.35)); // 낮은 태양은 대기를 길게 지나 약해짐
        s.G = 1000 * I * cosI * air;
        ctx.sun.intensity = 0.25 + 0.9 * I * air;
        sm.emissiveColor.set(1, 0.95 * (0.6 + 0.4 * air), 0.7 * air);
        const mono = ctx.val("mode") === "mono";
        const lam = ctx.val("lambda");
        // 광자 만들기 (패널에 들어오는 빛에 비례)
        s.acc += dt * 22 * (s.G / 1000);
        while (s.acc > 1) { s.acc -= 1; spawnPhoton(mono ? lam : sunLambda()); }
        // 광자 움직이기
        for (const q of photons) {
          if (!q.inside) {
            q.k += dt * 1.15;
            B.Vector3.LerpToRef(q.start, q.target, Math.min(1, q.k), q.p);
            if (q.k >= 1) {
              q.inside = true;
              if (q.E < EG) { q.pass = true; q.depthY = y0 - 1.5; }
              else {
                const d = -Math.log(Math.random()) * absorbLen(q.lambda);
                q.depthY = L.ar[1] - d;
                if (q.depthY < L.p[0]) { q.lost = true; q.depthY = L.p[0]; }
              }
            }
          } else {
            q.p.addInPlace(sunDir.scale(-dt * 14));
            if (q.p.y <= q.depthY) {
              q.done = true;
              if (q.pass) s.passed++;
              else if (!q.lost) pair(V3(q.p.x, q.depthY, q.p.z), q.E);
            }
          }
        }
        for (let i = photons.length - 1; i >= 0; i--) if (photons[i].done) photons.splice(i, 1);
        // 전자
        const closed = ctx.val("closed");
        for (const e of electrons) {
          if (!e.alive) continue;
          const p = e.p;
          if (e.st === "diff") { // p 영역의 소수 운반자: 무작위로 떠돌다 공핍층에 닿으면 휩쓸려 올라감
            p.x += rnd(-1, 1) * 2.2 * dt; p.z += rnd(-1, 1) * 2.2 * dt; p.y += (rnd(-1, 1) * 2.6 + 0.55) * dt;
            p.x = clamp(p.x, X0 + 0.2, X1 - 0.2); p.z = clamp(p.z, -Z + 0.2, Z - 0.2); p.y = Math.max(p.y, L.p[0] + 0.15);
            e.life -= dt;
            if (p.y >= L.dep[0]) e.st = "drift";
            else if (e.life <= 0) { e.alive = false; if (e.mate.alive && e.mate.st === "down") e.mate.alive = false; flashes.push({ p: p.clone(), t: 0, heat: true }); }
          } else if (e.st === "drift") { p.y += 7 * dt; if (p.y >= L.n[0] + 0.25) e.st = "toFinger"; }
          else if (e.st === "toFinger") {
            if (e.fx === undefined) { e.fx = fingersX.reduce((a, b) => (Math.abs(b - p.x) < Math.abs(a - p.x) ? b : a)); e.fi = fingersX.indexOf(e.fx); }
            const dx = e.fx - p.x;
            p.x += clamp(dx, -4 * dt, 4 * dt); p.z += clamp(-p.z, -1.5 * dt, 1.5 * dt);
            p.y += clamp(L.n[1] - 0.2 - p.y, -2 * dt, 2 * dt);
            if (Math.abs(dx) < 0.1) { if (closed) { e.st = "wire"; e.w = 0; } else { e.st = "wait"; e.wt = 0; } }
          } else if (e.st === "wait") { e.wt += dt; p.y = Math.min(L.ar[1] + 0.3, p.y + dt); if (e.wt > 1.2) e.alive = false; }
          else if (e.st === "wire") {
            e.w += dt * 6;
            const path = wirePaths[e.fi], len = wireLen[e.fi];
            let d = e.w, k = 1;
            while (k < path.length && d > B.Vector3.Distance(path[k - 1], path[k])) { d -= B.Vector3.Distance(path[k - 1], path[k]); k++; }
            if (k >= path.length) { e.st = "back"; p.set(X1 - 0.2, y0 + 0.25, rnd(-Z + 0.5, Z - 0.5)); s.eCount++; }
            else B.Vector3.LerpToRef(path[k - 1], path[k], d / B.Vector3.Distance(path[k - 1], path[k]), p);
            void len;
          } else if (e.st === "back") { p.x -= 5 * dt; if (p.x < rnd(X0, X1)) e.alive = false; }
        }
        for (const h of holes) {
          if (!h.alive) continue;
          const p = h.p;
          if (h.st === "down") { p.x += rnd(-1, 1) * 1.6 * dt; p.z += rnd(-1, 1) * 1.6 * dt; p.y -= (1.4 + rnd(-1, 1) * 1.2) * dt; if (p.y <= L.al[1]) h.alive = false; }
          else if (h.st === "driftH") { p.y -= 7 * dt; if (p.y <= L.dep[0] - 0.2) h.st = "down"; }
          else if (h.st === "diffH") { p.x += rnd(-1, 1) * 1.8 * dt; p.y -= (0.8 + rnd(-1, 1) * 1.5) * dt; if (p.y <= L.n[0]) h.st = "driftH"; }
          p.x = clamp(p.x, X0 + 0.2, X1 - 0.2); p.z = clamp(p.z, -Z + 0.2, Z - 0.2);
        }
        for (let i = electrons.length - 1; i >= 0; i--) if (!electrons[i].alive) electrons.splice(i, 1);
        for (let i = holes.length - 1; i >= 0; i--) if (!holes[i].alive) holes.splice(i, 1);
        for (const f of flashes) f.t += dt;
        for (let i = flashes.length - 1; i >= 0; i--) if (flashes[i].t > 0.35) flashes.splice(i, 1);
        // 전류(단위 시간당 회로를 지난 전자 수, 부드럽게)
        s.tAcc += dt;
        if (s.tAcc > 0.5) { const r = s.eCount / s.tAcc, pr = s.pairs / s.tAcc; s.I += (r - s.I) * 0.35; s.pairRate += (pr - s.pairRate) * 0.35; s.eCount = 0; s.pairs = 0; s.tAcc = 0; }
        const glow = clamp(s.I / 14, 0, 1);
        filMat.emissiveColor.set(glow, 0.72 * glow, 0.3 * glow);
        lamp.intensity = 1.8 * glow * glow;
        ampTag.set(closed ? `전류 ${(9.5 * s.G / 1000).toFixed(1)} A · 0.6 V` : "회로 끊김 — 전류 0");
        for (const b of s.band) b.t += dt;
        // 버퍼 쓰기
        const write = (P, list, size) => {
          for (let i = 0; i < P.n; i++) {
            const o = i * 16, it = list[i];
            if (!it) { P.buf[o] = P.buf[o + 5] = P.buf[o + 10] = 0; continue; }
            const sc = size ? size(it) : 1;
            P.buf[o] = P.buf[o + 5] = P.buf[o + 10] = sc;
            P.buf[o + 12] = it.p.x; P.buf[o + 13] = it.p.y; P.buf[o + 14] = it.p.z;
          }
          P.m.thinInstanceBufferUpdated("matrix");
        };
        write(eP, electrons); write(hP, holes);
        write(fP, flashes, (f) => (f.heat ? 0.35 : 0.9) * Math.sin(Math.PI * Math.min(1, f.t / 0.35)));
        const jit = (P, base, amp) => {
          for (let i = 0; i < base.length; i++) {
            const o = i * 16;
            P.buf[o] = P.buf[o + 5] = P.buf[o + 10] = 1;
            P.buf[o + 12] = base[i].x + rnd(-amp, amp); P.buf[o + 13] = base[i].y + rnd(-amp, amp); P.buf[o + 14] = base[i].z + rnd(-amp, amp);
          }
          P.m.thinInstanceBufferUpdated("matrix");
        };
        jit(bgEm, bgE, 0.05); jit(bgHm, bgH, 0.05);
        {
          const d = sunDir.scale(-1);
          const len = 0.9, th = 0.16;
          const up = Math.abs(d.y) > 0.99 ? V3(1, 0, 0) : V3(0, 1, 0);
          const side = B.Vector3.Cross(d, up).normalize(), up2 = B.Vector3.Cross(side, d).normalize();
          for (const b of phBins) b.n = 0;
          for (const q of photons) {
            const b = phBins[q.bin], o = b.n * 16;
            if (b.n >= NP) continue;
            b.n++;
            b.buf[o] = d.x * len; b.buf[o + 1] = d.y * len; b.buf[o + 2] = d.z * len;
            b.buf[o + 4] = up2.x * th; b.buf[o + 5] = up2.y * th; b.buf[o + 6] = up2.z * th;
            b.buf[o + 8] = side.x * th; b.buf[o + 9] = side.y * th; b.buf[o + 10] = side.z * th;
            b.buf[o + 12] = q.p.x; b.buf[o + 13] = q.p.y; b.buf[o + 14] = q.p.z;
          }
          for (const b of phBins) {
            for (let k = b.n; k < NP; k++) { const o = k * 16; b.buf[o] = b.buf[o + 1] = b.buf[o + 2] = b.buf[o + 4] = b.buf[o + 5] = b.buf[o + 6] = b.buf[o + 8] = b.buf[o + 9] = b.buf[o + 10] = 0; }
            b.m.thinInstanceBufferUpdated("matrix");
          }
        }
        s.mono = mono; s.lam = lam; s.cosI = cosI;
      };
      update(0);

      return {
        defaultCam: "all",
        graphNote: "에너지 띠 그림. 왼쪽이 p형(깊은 곳), 오른쪽이 n형(표면). 광자를 흡수한 전자(파랑)는 전도 띠로 올라가 비탈을 따라 n 쪽으로, 양공(빨강)은 p 쪽으로 간다.",
        cams: {
          all: { label: "전체", target: [-12, 7, 0], alpha: -Math.PI / 2 - 0.38, beta: 1.18, radius: 84 },
          cell: { label: "태양 전지 단면", target: [11, 7.5, 0], alpha: -Math.PI / 2 - 0.05, beta: 1.42, radius: 24 },
          junction: { label: "p-n 접합 가까이", target: [7, 9.6, 0], alpha: -Math.PI / 2 - 0.12, beta: 1.36, radius: 11 },
          panel: { label: "태양광 모듈", target: [-36, 3, -2], alpha: Math.PI + 0.6, beta: 1.15, radius: 40 },
        },
        update,
        readouts() {
          const E = 1240 / s.lam;
          return [
            ["광자 에너지 E = 1240/λ", s.mono ? `${E.toFixed(2)} eV (${s.lam} nm)` : "여러 파장 (0.8 ~ 3.9 eV)"],
            ["실리콘 띠 간격", EG + " eV"],
            ["흡수 여부", s.mono ? (E < EG ? "흡수 안 됨 — 통과" : E > 2.0 ? "흡수 · 남는 에너지는 열" : "흡수 — 전자-양공 쌍") : "띠 간격보다 큰 광자만 흡수", "wide " + (s.mono && E < EG ? "bad" : "good")],
            ["패널이 받는 빛", s.G.toFixed(0) + " W/m²"],
            ["빛과 패널이 이루는 각", ((Math.acos(clamp(s.cosI, 0, 1)) * 180) / Math.PI).toFixed(0) + "° (0°가 수직)"],
            ["셀 하나의 전류", ctx.val("closed") ? (9.5 * s.G / 1000).toFixed(1) + " A" : "0 A"],
            ["셀 하나의 전압", s.G > 5 ? (0.6 + 0.026 * Math.log(Math.max(0.01, s.G / 1000))).toFixed(2) + " V" : "0 V"],
            ["모듈 15장 출력 (효율 21 %)", ((15 * 1.95 * 0.21 * s.G) / 1000).toFixed(2) + " kW", "good"],
          ];
        },
        draw(g, w, h) {
          g.clearRect(0, 0, w, h);
          const pl = 34, pr = 34, top = 30, bot = h - 18;
          const xj0 = pl + (w - pl - pr) * 0.62, xj1 = pl + (w - pl - pr) * 0.74; // 공핍층 위치
          const EcHi = top + 14, drop = (bot - top) * 0.3, gap = (bot - top) * 0.42;
          const Ec = (x) => (x < xj0 ? EcHi : x > xj1 ? EcHi + drop : EcHi + drop * (0.5 - 0.5 * Math.cos(Math.PI * (x - xj0) / (xj1 - xj0))));
          const Ev = (x) => Ec(x) + gap;
          g.fillStyle = "rgba(255,255,255,.05)"; g.fillRect(xj0, top - 8, xj1 - xj0, bot - top + 8);
          g.lineWidth = 2.4;
          g.strokeStyle = "#7fc8ff"; g.beginPath(); for (let x = pl; x <= w - pr; x += 2) x === pl ? g.moveTo(x, Ec(x)) : g.lineTo(x, Ec(x)); g.stroke();
          g.strokeStyle = "#ff8a8a"; g.beginPath(); for (let x = pl; x <= w - pr; x += 2) x === pl ? g.moveTo(x, Ev(x)) : g.lineTo(x, Ev(x)); g.stroke();
          g.font = "11.5px system-ui, sans-serif"; g.fillStyle = "rgba(230,244,255,.85)";
          g.fillText("전도 띠", 4, EcHi + 4); g.fillText("원자가 띠", 2, Ev(pl) + 4);
          g.fillText("p형", pl + 4, bot + 14); g.fillText("공핍층", xj0 - 2, bot + 14); g.fillText("n형", w - pr - 18, bot + 14);
          g.fillText("에너지", 4, 12);
          g.fillStyle = "#d7ff5a"; g.fillText("E (내부 전기장) ←", xj0 - 40, top - 12);
          const gx = pl + 10;
          g.strokeStyle = "rgba(255,255,255,.5)"; g.lineWidth = 1;
          g.beginPath(); g.moveTo(gx, Ec(gx) + 2); g.lineTo(gx, Ev(gx) - 2); g.stroke();
          g.fillStyle = "rgba(255,255,255,.8)"; g.fillText(EG + " eV", gx + 4, (Ec(gx) + Ev(gx)) / 2 + 4);
          // 흡수 사건 그림
          const scaleE = gap / EG;
          for (const b of s.band) {
            const x0 = pl + clamp(b.x, 0, 1) * (w - pl - pr);
            const t = b.t;
            const col = "rgb(" + waveColor(1240 / b.E).map((c) => Math.round(c * 255)).join(",") + ")";
            if (t < 0.35) { // 광자 화살표 (원자가 띠 → 위)
              const hgt = Math.min(gap + 30, b.E * scaleE) * (t / 0.35);
              g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); g.moveTo(x0, Ev(x0)); g.lineTo(x0, Ev(x0) - hgt); g.stroke();
              continue;
            }
            const u = t - 0.35;
            const ex = x0 + u * 90, hx = x0 - u * 70;
            const extra = Math.max(0, (b.E - EG) * scaleE) * Math.max(0, 1 - u / 0.4);
            if (ex < w - pr) { g.fillStyle = "#3aa8ff"; g.beginPath(); g.arc(ex, Ec(ex) - 5 - extra, 4.2, 0, TAU); g.fill(); }
            if (hx > pl) { g.fillStyle = "#ff4d4d"; g.beginPath(); g.arc(hx, Ev(hx) + 5, 4.2, 0, TAU); g.fill(); }
            if (extra > 1 && u < 0.4) { g.fillStyle = "rgba(255,170,80,.9)"; g.fillText("열", ex + 6, Ec(ex) - extra); }
          }
          if (s.mono && 1240 / s.lam < EG) {
            g.fillStyle = "#ffb14a"; g.font = "bold 12px system-ui, sans-serif";
            g.fillText(`광자 ${(1240 / s.lam).toFixed(2)} eV < 띠 간격 → 흡수 안 됨`, pl + 6, bot - 4);
            const hgt = (1240 / s.lam) * scaleE;
            g.strokeStyle = "rgba(255,120,80,.9)"; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(pl + 60, Ev(pl + 60)); g.lineTo(pl + 60, Ev(pl + 60) - hgt); g.stroke(); g.setLineDash([]);
          }
        },
      };
    },
  });
})();
