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
    id: "solar", name: "태양광 발전 (태양 전지)", short: "태양광", icon: "☀", generator: false, ssao: true,
    sub: "회전하는 발전기 없이, 반도체(p-n 접합)가 빛 에너지를 바로 전기 에너지로 바꾼다",
    chain: ["빛 에너지 (광자)", "전자-양공 쌍 생성", "내부 전기장이 분리", "전기 에너지 (직류)"],
    controls: [
      { id: "I", label: "빛의 세기", min: 0, max: 100, step: 1, value: 80, unit: " %" },
      { id: "elev", label: "태양의 고도", min: 5, max: 90, step: 1, value: 50, unit: "°", hint: "태양이 패널과 수직에 가까울수록 같은 넓이에 더 많은 빛이 들어온다" },
      { id: "tilt", label: "패널 기울기", min: 0, max: 70, step: 1, value: 35, unit: "°" },
      { id: "mode", type: "select", label: "빛의 종류", value: "sun", options: [["sun", "햇빛 (여러 파장)"], ["mono", "단색광 (파장 고르기)"]] },
      { id: "lambda", label: "단색광의 파장", min: 350, max: 1300, step: 10, value: 550, unit: " nm", hint: "1110 nm 보다 긴 적외선은 광자 에너지가 실리콘의 띠 간격(1.12 eV)보다 작아 흡수되지 않는다" },
      { id: "closed", type: "check", label: "외부 회로 연결 (전구)", value: true },
      { id: "shadeCell", type: "check", label: "출력 곡선 모형의 셀 한 장 가리기 (부분 그늘)", value: false },
      { id: "cloud", label: "구름의 양", min: 0, max: 100, step: 1, value: 25, unit: " %", hint: "구름 그림자가 발전소를 지나가면 출력이 갑자기 줄었다가 돌아온다. 태양광 출력이 날씨에 따라 들쭉날쭉한 까닭" },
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
    <h3>출력 곡선과 MPPT ('출력 곡선·MPPT' 시점)</h3>
    <p>모듈의 전류는 전압이 낮을 때 거의 일정하다가 개방 전압 가까이에서 뚝 떨어진다. 전력 = 전압 × 전류이므로 그 사이 어딘가에 <b>최대 전력점</b>이 있다. 햇빛이 약해지면 전류가 줄고, 모듈이 뜨거워지면 전압이 줄어 이 점이 움직인다. 인버터는 전압을 조금씩 바꿔 보며 전력이 커지는 쪽으로 따라간다(<b>MPPT</b>).</p>
    <p>셀 한 장이 그늘지면 그 셀이 들어 있는 20 장 묶음 전체의 전류가 막힌다. 이때 <b>바이패스 다이오드</b>가 그 묶음을 건너뛰게 해 주고, P-V 곡선에는 봉우리가 둘 생긴다. '셀 한 장 가리기'를 켜 보자.</p>
    <h3>인버터와 ESS ('인버터 속', 'ESS' 시점)</h3>
    <p>인버터는 반도체 스위치 4 개(H 브리지)를 빠르게 켜고 꺼 직류를 +, − 로 번갈아 내보내고, 켜는 시간의 길이를 사인 모양으로 바꾼 펄스(PWM)를 코일과 축전기로 다듬어 60 Hz 교류를 만든다. <b>ESS</b>(에너지 저장 장치)는 낮에 남는 전기를 배터리에 화학 에너지로 모았다가 저녁에 내보낸다.</p>
    <p class="note">그래서 실리콘 태양 전지의 효율은 이론적으로도 약 33 % 를 넘기 어렵고, 실제 상용 모듈은 약 20 ~ 23 % 이다. 셀 하나의 전압이 작아 수십 개를 직렬로 이어 모듈을 만들고, 나오는 직류는 인버터로 교류로 바꾸어 보낸다. 표면의 파란 반사 방지막은 빛이 반사되어 빠져나가는 것을 줄인다.</p>`,
    build(ctx) {
      const { scene, M } = ctx;
      // 풀밭 + 자갈길
      const grass = new B.DynamicTexture("sGrass", 512, scene, true);
      { const g = grass.getContext(); g.fillStyle = "#8aa56f"; g.fillRect(0, 0, 512, 512);
        for (let i = 0; i < 9000; i++) { const v = Math.random(); g.fillStyle = `rgba(${95 + v * 60},${125 + v * 60},${62 + v * 30},.35)`; g.fillRect(Math.random() * 512, Math.random() * 512, 2 + Math.random() * 3, 2 + Math.random() * 3); }
        grass.update(); }
      grass.uScale = grass.vScale = 36;
      const gmat = M.mat("sGrassMat", { color: "#ffffff", spec: 0.03 }); gmat.diffuseTexture = grass;
      PP.makeGround(ctx, { radius: 260, mat: gmat });
      const gravel = new B.DynamicTexture("gravel", 256, scene, true);
      { const g = gravel.getContext(); g.fillStyle = "#b9b2a4"; g.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 5000; i++) { const v = 130 + Math.random() * 90; g.fillStyle = `rgb(${v},${v * 0.96},${v * 0.9})`; g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); } gravel.update(); }
      gravel.uScale = 4; gravel.vScale = 30;
      const gvm = M.mat("gravelMat", { color: "#ffffff", spec: 0.02 }); gvm.diffuseTexture = gravel;
      ctx.hemi.intensity = 0.7;
      /* 태양 + 빛무리 */
      const sunMesh = B.MeshBuilder.CreateSphere("sunBall", { diameter: 12, segments: 24 }, scene);
      const sm = M.mat("sunMat", { color: "#fff3b0", unlit: true }); sunMesh.material = sm; sunMesh.isPickable = false; sunMesh.metadata = { noShadow: true };
      const haloTex = new B.DynamicTexture("halo", 256, scene, true);
      { const g = haloTex.getContext(); const gr = g.createRadialGradient(128, 128, 10, 128, 128, 128);
        gr.addColorStop(0, "rgba(255,250,220,1)"); gr.addColorStop(0.25, "rgba(255,236,170,.55)"); gr.addColorStop(1, "rgba(255,220,150,0)");
        g.fillStyle = gr; g.fillRect(0, 0, 256, 256); haloTex.hasAlpha = true; haloTex.update(); }
      const halo = B.MeshBuilder.CreatePlane("halo", { size: 60 }, scene);
      const hm = new B.StandardMaterial("haloMat", scene);
      hm.diffuseTexture = haloTex; hm.opacityTexture = haloTex; hm.emissiveColor = new B.Color3(1, 0.95, 0.8); hm.disableLighting = true; hm.alphaMode = B.Engine.ALPHA_ADD;
      halo.material = hm; halo.billboardMode = B.Mesh.BILLBOARDMODE_ALL; halo.isPickable = false; halo.metadata = { noShadow: true };
      const sunDir = new B.Vector3();
      const setSun = (e) => { const a = (e * Math.PI) / 180; sunDir.set(-Math.cos(a), Math.sin(a), -0.18).normalize(); sunMesh.position.copyFrom(sunDir.scale(95)); halo.position.copyFrom(sunDir.scale(97)); ctx.sun.direction = sunDir.scale(-1); ctx.sun.position = sunDir.scale(140); };

      /* 태양광 모듈: 단결정 셀 6 × 10, 모서리 깎인 셀, 버스바·핑거, 흰 뒷판 틈 */
      const tex = new B.DynamicTexture("cells", { width: 1024, height: 640 }, scene, true);
      {
        const g = tex.getContext(), W = 1024, Hh = 640, cw = (W - 16) / 10, ch = (Hh - 16) / 6;
        g.fillStyle = "#e8ecef"; g.fillRect(0, 0, W, Hh);
        for (let i = 0; i < 10; i++) for (let j = 0; j < 6; j++) {
          const x = 8 + i * cw + 2, y = 8 + j * ch + 2, w = cw - 4, h = ch - 4, c = 9;
          const gr = g.createLinearGradient(x, y, x + w, y + h); gr.addColorStop(0, "#14284f"); gr.addColorStop(0.5, "#0d1d3d"); gr.addColorStop(1, "#18305c");
          g.fillStyle = gr;
          g.beginPath(); g.moveTo(x + c, y); g.lineTo(x + w - c, y); g.lineTo(x + w, y + c); g.lineTo(x + w, y + h - c); g.lineTo(x + w - c, y + h); g.lineTo(x + c, y + h); g.lineTo(x, y + h - c); g.lineTo(x, y + c); g.closePath(); g.fill();
          g.fillStyle = "rgba(170,182,200,.35)"; for (let k = 3; k < h; k += 4) g.fillRect(x, y + k, w, 0.8);       // 핑거
          g.fillStyle = "rgba(220,226,236,.95)"; for (const bx of [0.17, 0.39, 0.61, 0.83]) g.fillRect(x + w * bx - 1.2, y, 2.4, h);  // 버스바 4줄
        }
        g.strokeStyle = "rgba(255,255,255,.08)"; g.lineWidth = 30; g.beginPath(); g.moveTo(-50, 700); g.lineTo(700, -50); g.stroke();
        tex.update();
      }
      const pm = new B.StandardMaterial("panelMat", scene);
      pm.diffuseTexture = tex; pm.specularColor = new B.Color3(1, 1, 1); pm.specularPower = 220;
      pm.emissiveFresnelParameters = new B.FresnelParameters({ leftColor: new B.Color3(0.42, 0.62, 0.8), rightColor: B.Color3.Black(), bias: 0.05, power: 3 });
      const frameMat = M.mat("frameMat", { color: "#c4cad1", metal: true });
      const backMat = M.mat("backMat", { color: "#e9ecef", spec: 0.2 });
      const MW = 1.1, MH = 1.8, GAPM = 0.04, NMOD = 10;          // 모듈 크기(가로·세로), 한 줄 10장, 두 줄(세로 배치)
      const TL = NMOD * (MW + GAPM), TD = 2 * (MH + GAPM);
      const tables = [], tubeMat = M.mat("tubeMat", { color: "#9ea7b0", metal: true }), pileMat = M.mat("pileMat", { color: "#8b949c", metal: true });
      const rowsX = [-58, -48, -38, -28], tablesZ = [-14, -14 + TL + 1.2];
      for (const rx of rowsX) {
        const path = B.MeshBuilder.CreateGround("path", { width: 3.4, height: 2 * TL + 6 }, scene);
        path.position.set(rx + 5, 0.02, (tablesZ[0] + tablesZ[1] + TL) / 2 - TL / 2 + 0.6); path.material = gvm; path.receiveShadows = true; path.isPickable = false; path.metadata = { noShadow: true };
        for (const tz of tablesZ) {
          const piv = new B.TransformNode("table", scene);
          piv.position.set(rx, 2.25, tz + TL / 2);
          // 회전축(토크 튜브)과 기둥
          const tube = B.MeshBuilder.CreateCylinder("torqueTube", { height: TL + 0.4, diameter: 0.2, tessellation: 16 }, scene);
          tube.rotation.x = Math.PI / 2; tube.material = tubeMat; tube.parent = piv;
          for (let k = 0; k <= 3; k++) {
            const pz = tz + 0.3 + (k * (TL - 0.6)) / 3;
            const pile = B.MeshBuilder.CreateBox("pile", { width: 0.16, height: 2.25, depth: 0.12 }, scene);
            pile.position.set(rx, 1.12, pz); pile.material = pileMat;
            const brg = B.MeshBuilder.CreateBox("trackerBearing", { width: 0.42, height: 0.36, depth: 0.22 }, scene);
            brg.position.set(rx, 2.22, pz); brg.material = M.darkSteel;
          }
          // 가로 받침(퍼린)
          for (const dx of [-MH * 0.55, MH * 0.55]) {
            const pur = B.MeshBuilder.CreateBox("purlin", { width: 0.1, height: 0.1, depth: TL }, scene);
            pur.position.set(dx, 0.16, 0); pur.material = tubeMat; pur.parent = piv;
          }
          // 모듈: 유리면(위) + 알루미늄 틀 + 흰 뒷판 — thin instance
          const glass = B.MeshBuilder.CreateBox("module", { width: MH, height: 0.05, depth: MW, faceUV: [0, 0, 0, 0, 1, 0].map((f) => (f ? new B.Vector4(0, 0, 1, 1) : new B.Vector4(0, 0, 0.01, 0.01))) }, scene);
          glass.material = pm; glass.parent = piv; glass.position.y = 0.27;
          const frame = B.MeshBuilder.CreateBox("frameBar", { width: MH + 0.04, height: 0.07, depth: 0.04 }, scene);
          frame.material = frameMat; frame.parent = piv; frame.position.y = 0.27;
          const frameE = B.MeshBuilder.CreateBox("frameEnd", { width: 0.04, height: 0.07, depth: MW }, scene);
          frameE.material = frameMat; frameE.parent = piv; frameE.position.y = 0.27;
          const back = B.MeshBuilder.CreateBox("backsheet", { width: MH - 0.02, height: 0.01, depth: MW - 0.02 }, scene);
          back.material = backMat; back.parent = piv; back.position.y = 0.235;
          const jb = B.MeshBuilder.CreateBox("jbox", { width: 0.18, height: 0.05, depth: 0.12 }, scene);
          jb.material = M.mat("jbMat", { color: "#1c1f22", spec: 0.3 }); jb.parent = piv; jb.position.y = 0.2;
          for (let row = 0; row < 2; row++) for (let i = 0; i < NMOD; i++) {
            const cx = (row - 0.5) * (MH + GAPM), cz = -TL / 2 + (i + 0.5) * (MW + GAPM);
            glass.thinInstanceAdd(B.Matrix.Translation(cx, 0, cz));
            back.thinInstanceAdd(B.Matrix.Translation(cx, 0, cz));
            jb.thinInstanceAdd(B.Matrix.Translation(cx + 0.3, 0, cz));
            for (const dz of [-MW / 2, MW / 2]) frame.thinInstanceAdd(B.Matrix.Translation(cx, 0, cz + dz));
            for (const dx of [-MH / 2, MH / 2]) frameE.thinInstanceAdd(B.Matrix.Translation(cx + dx, 0, cz));
          }
          PP.info(glass, "태양광 모듈", "단결정 실리콘 셀 60장을 직렬로 이은 판(약 1 m × 1.7 m, 400 W 안팎). 셀 하나는 약 0.6 V 이므로 이어서 30 ~ 40 V 를 얻는다. 위는 강화 유리, 테두리는 알루미늄, 뒤는 흰 뒷판과 접속함. 셀 위의 은색 줄(버스바·핑거)이 전자를 모은다.");
          PP.info(tube, "태양 추적 장치 (토크 튜브)", "모듈 줄 전체를 한 축으로 돌려 태양 쪽으로 기울인다. 빛이 모듈에 수직으로 들어올수록 같은 넓이에 많은 빛을 받는다(패널 기울기 막대).");
          tables.push(piv);
        }
      }
      const panels = tables;
      // 케이블 트레이, 접속반, 인버터 실, 변압기, 울타리
      const tray = B.MeshBuilder.CreateBox("tray", { width: 34, height: 0.2, depth: 0.5 }, scene);
      tray.position.set(-43, 0.3, tablesZ[0] - 2.2); tray.material = M.mat("trayMat", { color: "#8f979e", metal: true });
      const comb = B.MeshBuilder.CreateBox("combiner", { width: 0.8, height: 1.0, depth: 0.4 }, scene);
      comb.position.set(-28, 0.9, tablesZ[0] - 2.4); comb.material = M.mat("combMat", { color: "#d6dade", spec: 0.3 });
      PP.info(comb, "접속반", "여러 줄(스트링)의 모듈 전선을 모아 인버터로 보낸다.");
      const invTex = new B.DynamicTexture("invTex", { width: 512, height: 256 }, scene, true);
      { const g = invTex.getContext(); g.fillStyle = "#dfe4e8"; g.fillRect(0, 0, 512, 256);
        g.strokeStyle = "#aab3bb"; g.lineWidth = 3; for (let x = 20; x < 512; x += 28) { g.beginPath(); g.moveTo(x, 10); g.lineTo(x, 246); g.stroke(); }
        g.fillStyle = "#7b8794"; for (let i = 0; i < 3; i++) g.fillRect(60 + i * 150, 70, 90, 150);
        g.fillStyle = "#1f6fb2"; g.font = "bold 30px sans-serif"; g.fillText("INVERTER", 170, 50); invTex.update(); }
      const invM = M.mat("invMatT", { color: "#ffffff", spec: 0.25 }); invM.diffuseTexture = invTex;
      const inv = B.MeshBuilder.CreateBox("inverter", { width: 6, height: 2.8, depth: 2.4 }, scene);
      inv.position.set(-22, 1.4, -22); inv.material = invM;
      const xf = B.MeshBuilder.CreateBox("solarTrafo", { width: 2.4, height: 2.2, depth: 2.0 }, scene);
      xf.position.set(-16.5, 1.1, -22); xf.material = M.mat("trafoMat", { color: "#6f8a6a", spec: 0.25 });
      for (let i = 0; i < 3; i++) {
        const bu = B.MeshBuilder.CreateCylinder("bush", { height: 0.8, diameterTop: 0.1, diameterBottom: 0.2 }, scene);
        bu.position.set(-17.2 + i * 0.7, 2.6, -22); bu.material = M.mat("porcelain", { color: "#7a4a32", spec: 0.6 });
      }
      PP.info(inv, "인버터 실", "모듈이 만든 직류를 60 Hz 교류로 바꾸는 인버터가 들어 있는 함. 태양을 따라 출력이 가장 커지는 전압을 계속 찾아 맞춘다(최대 전력점 추종).");
      PP.info(xf, "변압기", "인버터에서 나온 교류의 전압을 높여 전력망으로 보낸다.");
      const fenceParts = [];
      const fx0 = -66, fx1 = -14, fz0 = -26, fz1 = tablesZ[1] + TL + 4;
      for (const [ax, az, bx, bz] of [[fx0, fz0, fx1, fz0], [fx1, fz0, fx1, fz1], [fx1, fz1, fx0, fz1], [fx0, fz1, fx0, fz0]]) {
        const len = Math.hypot(bx - ax, bz - az), n = Math.ceil(len / 3);
        for (let i = 0; i <= n; i++) { const t = i / n; const p = B.MeshBuilder.CreateCylinder("fp", { height: 2, diameter: 0.08, tessellation: 6 }, scene); p.position.set(lerp(ax, bx, t), 1, lerp(az, bz, t)); fenceParts.push(p); }
        for (const hy of [0.4, 1.9]) { const r = B.MeshBuilder.CreateTube("fr", { path: [V3(ax, hy, az), V3(bx, hy, bz)], radius: 0.03 }, scene); fenceParts.push(r); }
      }
      const fence = B.Mesh.MergeMeshes(fenceParts, true); fence.material = M.mat("fenceMat", { color: "#7f8a90", metal: true }); fence.isPickable = false;
      ctx.label("태양광 모듈 (추적식 받침)", V3(-38, 6.5, tablesZ[0]));

      const rndS = (a, b) => a + Math.random() * (b - a);
      /* ── 추적 구동기 · 청소 로봇 · 스트링 전선(직류 흐름) ── */
      const slewM = M.mat("slewMat", { color: "#3d6e9a", spec: 0.4 });
      for (const piv of tables) {
        const sd = B.MeshBuilder.CreateCylinder("slewDrive", { height: 0.5, diameter: 0.7, tessellation: 20 }, scene);
        sd.rotation.x = Math.PI / 2; sd.position.set(piv.position.x, 2.05, piv.position.z); sd.material = slewM;
        const mo = B.MeshBuilder.CreateBox("slewMotor", { width: 0.3, height: 0.3, depth: 0.5 }, scene); mo.position.set(piv.position.x + 0.45, 1.85, piv.position.z); mo.material = slewM;
        PP.info(sd, "추적 구동기", "작은 모터와 기어로 회전축(토크 튜브)을 천천히 돌려 모듈 줄 전체를 하루 동안 태양을 따라 기울인다(단축 추적). 고정식보다 하루 발전량이 15 ~ 25 % 많다.");
      }
      const robot = new B.TransformNode("cleanRobot", scene); robot.parent = tables[1];
      const rb = B.MeshBuilder.CreateBox("robotBody", { width: 2 * MH + 0.4, height: 0.22, depth: 0.5 }, scene); rb.position.y = 0.45; rb.material = M.mat("robotMat", { color: "#f0c419", spec: 0.4 }); rb.parent = robot;
      const brush = B.MeshBuilder.CreateCylinder("robotBrush", { height: 2 * MH + 0.2, diameter: 0.22, tessellation: 12 }, scene); brush.rotation.z = Math.PI / 2; brush.position.set(0, 0.36, 0.3); brush.material = M.mat("brushMat", { color: "#4a5560", spec: 0.1 }); brush.parent = robot;
      PP.info(rb, "청소 로봇", "모듈 위를 오가며 솔로 먼지를 쓸어 낸다. 먼지가 쌓이면 빛을 가려 발전량이 몇 % 에서 많게는 20 % 넘게 준다.");
      const dcFlows = [];
      const cableM = M.mat("dcCable", { color: "#1e2124", spec: 0.3 });
      for (const piv of tables) {
        const x = piv.position.x, z0 = piv.position.z - TL / 2, z1 = piv.position.z + TL / 2;
        const path = [V3(x, 2.0, z1 - 0.3), V3(x, 2.0, z0 + 0.3), V3(x, 0.35, z0 - 0.3), V3(x, 0.35, tablesZ[0] - 2.2), V3(-28, 0.35, tablesZ[0] - 2.2)];
        const pp = PP.makePipe(ctx, "dcCable", path, 0.05, cableM, 0.4);
        const f = new PP.Flow(ctx, { path: pp.path, count: 30, size: 0.14, color: "#ffd23f", glow: true, speed: 4 });
        dcFlows.push(f);
      }
      { const pp = PP.makePipe(ctx, "dcMain", [V3(-28, 0.5, tablesZ[0] - 2.6), V3(-28, 0.5, -20.6), V3(-23, 0.5, -20.6)], 0.1, cableM, 0.5);
        dcFlows.push(new PP.Flow(ctx, { path: pp.path, count: 30, size: 0.2, color: "#ffd23f", glow: true, speed: 4 })); }
      const acPath = [V3(-19, 1.6, -22), V3(-17.6, 1.6, -22)];
      ctx.label("직류 (+ 전류)", V3(-28, 1.6, tablesZ[0] - 3), { cls: "val" });
      ctx.label("추적 구동기", V3(tables[0].position.x + 0.5, 3.2, tables[0].position.z - 1.5));
      ctx.label("청소 로봇", V3(tables[1].position.x, 4, tables[1].position.z));

      /* ── 기상 관측 장치 (일사계) ── */
      const wsx = -18, wsz = -8;
      const wsPole = B.MeshBuilder.CreateCylinder("wsPole", { height: 3.2, diameter: 0.12 }, scene); wsPole.position.set(wsx, 1.6, wsz); wsPole.material = M.steel;
      const pyrano = B.MeshBuilder.CreateSphere("pyranometer", { diameter: 0.42, slice: 0.5 }, scene); pyrano.position.set(wsx + 0.35, 3.25, wsz); pyrano.material = M.mat("pyrGlass", { color: "#e8f6ff", alpha: 0.5, spec: 1, power: 200 });
      const pyrBase = B.MeshBuilder.CreateCylinder("pyrBase", { height: 0.14, diameter: 0.6 }, scene); pyrBase.position.set(wsx + 0.35, 3.18, wsz); pyrBase.material = M.white;
      const wsBox = B.MeshBuilder.CreateBox("wsBox", { width: 0.5, height: 0.6, depth: 0.3 }, scene); wsBox.position.set(wsx, 1.4, wsz - 0.2); wsBox.material = M.white;
      PP.info(pyrano, "일사계", "하늘에서 들어오는 햇빛의 세기(W/m²)를 재는 기구. 맑은 한낮에는 약 1000 W/m² 이다. 이 값과 실제 출력을 비교해 모듈이 잘 일하는지 살핀다.");
      const pyrTag = ctx.label("일사계", V3(wsx + 0.35, 4.0, wsz), { cls: "val" });

      /* ── 모듈 분해 모형: 층이 벌어졌다 모였다 한다 ── */
      const EX = { x: 8, z: -20, y: 1.6, w: 7, d: 4.2 };
      const exPed = B.MeshBuilder.CreateBox("exPed", { width: EX.w + 1, height: EX.y, depth: EX.d + 1 }, scene); exPed.position.set(EX.x, EX.y / 2, EX.z); exPed.material = M.mat("standMat", { color: "#2e3a46", spec: 0.3 });
      const layerDefs = [
        ["frame", "알루미늄 틀", "#c4cad1", 0.18, "모듈 가장자리를 붙잡아 튼튼하게 하고 받침대에 고정하는 틀.", true],
        ["backsheet", "백시트", "#f1f3f5", 0.05, "뒷면을 덮는 흰 플라스틱 판. 습기와 전기가 새지 않게 막는다."],
        ["eva2", "EVA (아래)", "#e8f4ff", 0.05, "셀을 감싸 붙이는 투명한 접착 필름. 열을 가하면 녹아 셀을 단단히 감싼다."],
        ["cells", "태양 전지(셀) + 리본", "#16346e", 0.06, "실리콘 셀 60 장. 셀 위의 은색 줄(버스바)에 납땜한 구리 리본이 셀을 줄줄이 직렬로 잇는다."],
        ["eva1", "EVA (위)", "#e8f4ff", 0.05, "셀 위를 덮는 투명한 접착 필름."],
        ["glass", "강화 유리", "#bfe6ff", 0.1, "우박과 눈의 무게를 견디는 두께 3 mm 남짓의 강화 유리. 철분이 적어 빛이 잘 통하고, 표면에 반사 방지 막을 입힌다."],
      ];
      const exLayers = [];
      const cellTex2 = new B.DynamicTexture("exCells", { width: 512, height: 320 }, scene, true);
      { const g = cellTex2.getContext(); g.fillStyle = "#e8ecef"; g.fillRect(0, 0, 512, 320);
        for (let i = 0; i < 10; i++) for (let j = 0; j < 6; j++) { const x = 6 + i * 50, y = 6 + j * 51; g.fillStyle = "#13295a"; g.fillRect(x, y, 46, 47); g.fillStyle = "rgba(220,226,236,.95)"; for (const bx of [0.2, 0.5, 0.8]) g.fillRect(x, y + 47 * bx - 1, 46, 2); }
        g.fillStyle = "#c9a24a"; for (let j = 0; j < 6; j++) for (const bx of [0.2, 0.5, 0.8]) g.fillRect(0, 6 + j * 51 + 47 * bx - 0.8, 512, 1.6);
        cellTex2.update(); }
      layerDefs.forEach(([key, title, col, th, info, isFrame], i) => {
        let m;
        if (isFrame) {
          const fr = [];
          for (const dz of [-1, 1]) { const b = B.MeshBuilder.CreateBox("exFrame", { width: EX.w, height: th, depth: 0.14 }, scene); b.position.z = dz * (EX.d / 2); fr.push(b); }
          for (const dx of [-1, 1]) { const b = B.MeshBuilder.CreateBox("exFrame", { width: 0.14, height: th, depth: EX.d }, scene); b.position.x = dx * (EX.w / 2); fr.push(b); }
          const jb = B.MeshBuilder.CreateBox("exJBox", { width: 0.8, height: 0.25, depth: 0.5 }, scene); jb.position.set(1.8, 0.05, 0); fr.push(jb);
          m = B.Mesh.MergeMeshes(fr, true);
          m.material = M.mat("exFrameMat", { color: col, metal: true });
        } else {
          m = B.MeshBuilder.CreateBox("ex_" + key, { width: EX.w - 0.2, height: th, depth: EX.d - 0.2 }, scene);
          const mt = M.mat("exMat_" + key, { color: col, alpha: key === "glass" ? 0.35 : key.startsWith("eva") ? 0.4 : 1, spec: key === "glass" ? 1 : 0.2 });
          if (key === "cells") { mt.diffuseTexture = cellTex2; mt.diffuseColor = B.Color3.White(); }
          m.material = mt;
          if (key === "glass" || key.startsWith("eva")) m.metadata = { noShadow: true, noOcclude: true };
        }
        m.position.set(EX.x, EX.y + 0.2, EX.z);
        PP.info(m, title, info);
        exLayers.push({ m, i });
      });
      const exTags = layerDefs.map(([, title], i) => ctx.label(title, V3(EX.x + EX.w / 2 + 0.6, EX.y, EX.z - EX.d / 2), { cls: i === 3 ? "val" : "" }));
      ctx.label("모듈 분해 모형", V3(EX.x, EX.y + 6.6, EX.z), { cls: "big" });

      /* ── 구름과 구름 그림자 ── */
      if (!ctx.cloud) ctx.cloud = PP.cloudTexture(scene);
      const cloudM = new B.StandardMaterial("cloudMat", scene);
      cloudM.diffuseTexture = ctx.cloud; cloudM.opacityTexture = ctx.cloud; cloudM.emissiveColor = new B.Color3(0.82, 0.85, 0.88); cloudM.disableLighting = true; cloudM.backFaceCulling = false; cloudM.alpha = 0.85;
      const shadowTex = new B.DynamicTexture("cloudShadow", 128, scene, true);
      { const g = shadowTex.getContext(), gr = g.createRadialGradient(64, 64, 6, 64, 64, 64); gr.addColorStop(0, "rgba(0,0,0,.42)"); gr.addColorStop(0.6, "rgba(0,0,0,.25)"); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); shadowTex.hasAlpha = true; shadowTex.update(); }
      const shM = new B.StandardMaterial("cloudShadowMat", scene); shM.diffuseTexture = shadowTex; shM.opacityTexture = shadowTex; shM.diffuseColor = B.Color3.Black(); shM.specularColor = B.Color3.Black(); shM.disableLighting = true;
      const CLOUD_Y = 55, clouds = [];
      for (let i = 0; i < 9; i++) {
        const node = new B.TransformNode("cloud", scene);
        const parts = [];
        for (let k = 0; k < 8; k++) {
          const pl = B.MeshBuilder.CreatePlane("cloudPuff", { size: rndS(8, 13) }, scene);
          pl.parent = node; pl.position.set(rndS(-10, 10), rndS(-1.5, 2.5), rndS(-6, 6)); pl.billboardMode = B.Mesh.BILLBOARDMODE_ALL;
          if (ctx.glow) ctx.glow.addExcludedMesh(pl);
          pl.material = cloudM; pl.isPickable = false; pl.metadata = { noShadow: true, noOcclude: true }; parts.push(pl);
        }
        const sh = B.MeshBuilder.CreateGround("cloudShadow", { width: 30, height: 22 }, scene);
        sh.material = shM; sh.isPickable = false; sh.metadata = { noShadow: true, noOcclude: true };
        clouds.push({ node, parts, sh, x: rndS(-220, 160), z: rndS(-70, 70), r: 13, sp: rndS(5, 8) });
      }

      ctx.label("인버터 실 (직류 → 교류)", V3(-22, 3.6, -22));
      ctx.label("변압기", V3(-16.5, 3.4, -22));

      /* 확대한 태양 전지 단면 */
      const fingersXPre = [3, 9, 15];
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
      const stand = B.MeshBuilder.CreateBox("stand", { width: X1 - X0 + 1, height: y0 - 0.4, depth: 2 * Z + 1 }, scene);
      stand.position.set((X0 + X1) / 2, (y0 - 0.4) / 2, 0); stand.material = M.mat("standMat", { color: "#2e3a46", spec: 0.3 });
      const standTop = B.MeshBuilder.CreateBox("standTop", { width: X1 - X0 + 1.4, height: 0.4, depth: 2 * Z + 1.4 }, scene);
      standTop.position.set((X0 + X1) / 2, y0 - 0.2, 0); standTop.material = M.mat("standTopMat", { color: "#c5ccd3", metal: true });
      // 표면 피라미드 무늬(텍스처링): 빛을 비스듬히 꺾어 셀 안에 오래 머물게 하고 반사를 줄인다
      const pyr = B.MeshBuilder.CreateCylinder("pyramid", { height: 0.22, diameterTop: 0, diameterBottom: 0.36, tessellation: 4 }, scene);
      pyr.rotation.y = Math.PI / 4; pyr.bakeCurrentTransformIntoVertices();
      pyr.material = M.mat("pyrMat", { color: "#2a4aa8", spec: 0.9, power: 90 });
      for (let i = 0; i < 70; i++) for (let j = 0; j < 23; j++) {
        const px = X0 + 0.14 + i * 0.254, pz = -Z + 0.14 + j * 0.25;
        if (fingersXPre.some((fx) => Math.abs(px - fx) < 0.35)) continue;
        pyr.thinInstanceAdd(B.Matrix.Scaling(1, 0.7 + 0.6 * Math.random(), 1).multiply(B.Matrix.Translation(px, L.ar[1] + 0.08, pz)));
      }
      pyr.isPickable = true;
      PP.info(pyr, "표면 피라미드 무늬", "실제 셀 표면은 수 마이크로미터 크기의 작은 피라미드로 덮여 있다. 빛이 비스듬히 꺾여 들어가 셀 안을 더 길게 지나므로 더 많이 흡수되고, 반사되는 빛은 옆 피라미드에 다시 들어간다.");
      const fingersX = fingersXPre;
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
      /* ── 4차 정밀화: I-V 곡선·MPPT·바이패스 다이오드 · 인버터 속 · ESS ── */
      const MD4 = { maxDist: 46 };
      const boardMat = (name, tex) => { const m = new B.StandardMaterial(name, scene); m.emissiveTexture = tex; m.disableLighting = true; m.diffuseColor = B.Color3.Black(); m.backFaceCulling = false; return m; };
      const pedM4 = M.mat("standMat", { color: "#2e3a46", spec: 0.3 });

      // (1) 모듈 출력 곡선과 최대 전력점 추적
      const ivLab = (() => {
        const cx = 37, cz = 1;
        const ped = B.MeshBuilder.CreateBox("ivPed", { width: 17, height: 1, depth: 5 }, scene); ped.position.set(cx, 0.5, cz); ped.material = pedM4;
        PP.info(ped, "출력 곡선 모형", "모듈 한 장과 그 모듈의 전류-전압(I-V) 곡선, 전력-전압(P-V) 곡선. 인버터는 이 곡선의 꼭대기(최대 전력점)를 쉬지 않고 찾아 그 전압에 맞춘다.");
        const CS = 0.52, mx = cx - 4.6, my = 1.6 + 5 * (CS + 0.03) + 0.1, mz = cz;
        const frame = B.MeshBuilder.CreateBox("ivFrame", { width: 6 * (CS + 0.03) + 0.2, height: 10 * (CS + 0.03) + 0.2, depth: 0.08 }, scene); frame.position.set(mx, my, mz + 0.06); frame.material = M.mat("frameMat", {});
        for (const sx of [-1, 1]) { const leg = B.MeshBuilder.CreateBox("ivLeg", { width: 0.12, height: 0.7, depth: 0.12 }, scene); leg.position.set(mx + sx * 1.3, 1.35, mz + 0.06); leg.material = M.darkSteel; }
        const cell = B.MeshBuilder.CreateBox("ivCell", { width: CS, height: CS, depth: 0.04 }, scene);
        const cellM = M.mat("ivCellMat", { color: "#ffffff", spec: 0.6 }); cellM.emissiveColor = new B.Color3(0.08, 0.08, 0.1); cell.material = cellM;
        const cBuf = new Float32Array(4 * 60), cellSub = [];
        for (let i = 0; i < 6; i++) for (let j = 0; j < 10; j++) { cell.thinInstanceAdd(B.Matrix.Translation(mx + (i - 2.5) * (CS + 0.03), my + (j - 4.5) * (CS + 0.03), mz)); cellSub.push(Math.floor(i / 2)); }
        cell.thinInstanceSetBuffer("color", cBuf, 4, false);
        PP.info(cell, "셀 60 장 · 3 묶음", "셀 20 장씩 직렬로 이은 묶음(서브스트링) 3 개로 되어 있고, 묶음마다 바이패스 다이오드가 하나씩 붙어 있다.");
        const sep = B.MeshBuilder.CreateBox("ivSep", { width: 0.03, height: 10 * (CS + 0.03), depth: 0.06 }, scene); sep.material = M.mat("ivSepMat", { color: "#ffd23f", unlit: true });
        for (const k of [-1, 1]) sep.thinInstanceAdd(B.Matrix.Translation(mx + k * (CS + 0.03), my, mz - 0.03));
        const leaf = B.MeshBuilder.CreateDisc("ivLeaf", { radius: 0.36, tessellation: 24 }, scene); leaf.scaling.y = 0.7; leaf.rotation.z = 0.6; leaf.position.set(mx - 2.5 * (CS + 0.03), my + 1.5 * (CS + 0.03), mz - 0.06); leaf.material = M.mat("leafMat", { color: "#3f7d2a", spec: 0.1, double: true });
        PP.info(leaf, "나뭇잎 (부분 그늘)", "셀 한 장만 가려져도 그 셀이 직렬로 이어진 묶음 전체의 전류를 막는다. 그러면 바이패스 다이오드가 켜져 그 묶음을 건너뛴다.");
        const jb = B.MeshBuilder.CreateBox("ivJBox", { width: 2.0, height: 0.5, depth: 0.35 }, scene); jb.position.set(mx, my + 5 * (CS + 0.03) + 0.45, mz); jb.material = M.mat("jbMat", { color: "#22262b", spec: 0.3 });
        const dM = [0, 1, 2].map((k) => M.mat("ivDiode" + k, { color: "#40100c", emissive: "#000000", unique: true }));
        const diodes = [0, 1, 2].map((k) => { const d = B.MeshBuilder.CreateCylinder("ivDiode", { height: 0.4, diameter: 0.16 }, scene); d.rotation.z = Math.PI / 2; d.position.set(mx + (k - 1) * (CS + 0.03) * 2, my + 5 * (CS + 0.03) + 0.45, mz - 0.22); d.material = dM[k]; return d; });
        PP.info(diodes[0], "바이패스 다이오드", "그늘진 묶음을 건너 전류가 흐르게 하는 다이오드. 없으면 가려진 셀이 다른 셀의 전류를 억지로 받아 뜨겁게 달아오른다(핫스팟).");
        const tDi = ctx.label("바이패스 다이오드 켜짐", V3(0, 0, 0), { cls: "hot", ...MD4 });
        ctx.label("접속함 (다이오드 3 개)", V3(mx, my + 5 * (CS + 0.03) + 1.2, mz - 0.3), MD4);
        // 그래프 판
        const BW = 8.6, BH = 5.6, gT = new B.DynamicTexture("ivGraph", { width: 1040, height: 680 }, scene, true);
        const gp = B.MeshBuilder.CreatePlane("ivBoard", { width: BW, height: BH }, scene); gp.position.set(cx + 3.6, 1.2 + BH / 2 + 0.2, cz + 0.2); gp.material = boardMat("ivBoardMat", gT); gp.metadata = { noShadow: true };
        if (ctx.glow) ctx.glow.addExcludedMesh(gp);
        PP.info(gp, "I-V 곡선 · P-V 곡선", "파랑: 전압에 따른 전류. 전압이 낮을 땐 전류가 거의 일정하다가 개방 전압 가까이에서 뚝 떨어진다. 주황: 전력 = 전압 × 전류 — 꼭대기가 최대 전력점. 노란 점은 인버터가 지금 맞춘 전압(MPPT). 햇빛이 약해지면 전류가, 모듈이 뜨거워지면 전압이 줄어든다.");
        ctx.label("모듈 출력 곡선과 최대 전력점 추적 (MPPT)", V3(cx, 8.4, cz), { cls: "big", maxDist: 90 });
        const st = { V: 30, dir: 1, Pp: 0, t: 0, draw: 0, scan: 0, scanBest: [0, 0], nextScan: 6, P: 0, Pmax: 0, Vmp: 0, Tc: 25, Voc: 0, Isc: 0, msg: "" };
        let curve = [];
        const build = (G, Tc, shaded) => {
          const g = Math.max(0.002, G / 1000), Isc = 10 * g * (1 + 0.0005 * (Tc - 25)), a = 0.67 * (273 + Tc) / 298;
          const VocS = (40 * (1 - 0.0029 * (Tc - 25))) / 3 + a * Math.log(g);
          const subs = [Isc, Isc, shaded ? Isc * 0.25 : Isc];
          const Vs = (I, Ix) => (I < Ix ? Math.max(-0.6, VocS + a * Math.log(Math.max(0.25, Ix / Isc)) + a * Math.log(Math.max(1e-6, 1 - I / Ix))) : -0.6);
          const pts = [];
          for (let k = 0; k <= 260; k++) { const I = Isc * (k / 260) * 0.9995; let V = 0; for (const Ix of subs) V += Vs(I, Ix); if (V >= 0) pts.push([V, I]); }
          pts.sort((p, q) => p[0] - q[0]);
          return { pts, Isc, Voc: pts.length ? pts[pts.length - 1][0] : 0 };
        };
        const IatV = (V) => { const p = curve; if (!p.length) return 0; if (V <= p[0][0]) return p[0][1]; for (let k = 1; k < p.length; k++) if (p[k][0] >= V) { const u = (V - p[k - 1][0]) / Math.max(1e-6, p[k][0] - p[k - 1][0]); return lerp(p[k - 1][1], p[k][1], u); } return 0; };
        const draw = (shaded) => {
          const g = gT.getContext(), W = 1040, H = 680, L = 92, R = 940, T = 70, Bm = 600, X = (v) => L + (v / 45) * (R - L), YI = (i) => Bm - (i / 11) * (Bm - T), YP = (p) => Bm - (p / 420) * (Bm - T);
          g.fillStyle = "#0e1e2c"; g.fillRect(0, 0, W, H);
          g.strokeStyle = "rgba(255,255,255,.12)"; g.lineWidth = 2; for (let v = 0; v <= 45; v += 5) { g.beginPath(); g.moveTo(X(v), T); g.lineTo(X(v), Bm); g.stroke(); }
          g.strokeStyle = "#cfd8e0"; g.lineWidth = 3; g.beginPath(); g.moveTo(L, T); g.lineTo(L, Bm); g.lineTo(R, Bm); g.lineTo(R, T); g.stroke();
          g.font = "24px sans-serif"; g.fillStyle = "#cfd8e0"; g.textAlign = "center"; for (let v = 0; v <= 45; v += 10) g.fillText(v + "", X(v), Bm + 30); g.fillText("전압 (V)", (L + R) / 2, Bm + 64);
          g.textAlign = "right"; g.fillStyle = "#58b6ff"; for (let i = 0; i <= 10; i += 2) g.fillText(i + "", L - 10, YI(i) + 8); g.fillText("전류 (A)", L + 6, T - 30);
          g.textAlign = "left"; g.fillStyle = "#ffb347"; for (let p = 0; p <= 400; p += 100) g.fillText(p + "", R + 10, YP(p) + 8); g.fillText("전력 (W)", R - 90, T - 30);
          g.lineWidth = 6; g.strokeStyle = "#58b6ff"; g.beginPath(); curve.forEach(([v, i], k) => (k ? g.lineTo(X(v), YI(i)) : g.moveTo(X(v), YI(i)))); g.stroke();
          g.strokeStyle = "#ffb347"; g.beginPath(); curve.forEach(([v, i], k) => (k ? g.lineTo(X(v), YP(v * i)) : g.moveTo(X(v), YP(v * i)))); g.stroke();
          if (st.Pmax > 1) { g.fillStyle = "#5dff8a"; g.beginPath(); g.arc(X(st.Vmp), YP(st.Pmax), 12, 0, TAU); g.fill(); }
          const Iop = IatV(st.V); g.fillStyle = "#ffe14a"; g.strokeStyle = "#000"; g.lineWidth = 3; g.beginPath(); g.arc(X(st.V), YP(st.V * Iop), 15, 0, TAU); g.fill(); g.stroke();
          g.beginPath(); g.arc(X(st.V), YI(Iop), 10, 0, TAU); g.fill(); g.stroke();
          g.font = "bold 27px sans-serif"; g.textAlign = "left"; g.fillStyle = "#ffffff";
          g.fillText(`햇빛 ${(st.G || 0).toFixed(0)} W/m² · 모듈 온도 ${st.Tc.toFixed(0)} °C`, L + 14, T + 34);
          g.fillStyle = "#5dff8a"; g.fillText(`최대 전력점 ${st.Pmax.toFixed(0)} W`, L + 14, T + 72);
          g.fillStyle = "#ffe14a"; g.fillText(`인버터가 맞춘 점 ${st.P.toFixed(0)} W  (${st.V.toFixed(1)} V)`, L + 14, T + 110);
          g.fillStyle = shaded ? "#ff8a6a" : "#9fb3c4"; g.font = "bold 24px sans-serif"; g.fillText(st.msg, L + 14, T + 148);
          gT.update();
        };
        return {
          C: V3(cx, 4.2, cz), st,
          update(dt, G, shaded) {
            st.G = G; st.Tc = 25 + 0.028 * G;
            const cv = build(G, st.Tc, shaded); curve = cv.pts; st.Voc = cv.Voc; st.Isc = cv.Isc;
            let best = [0, 0]; for (const [v, i] of curve) if (v * i > best[1]) best = [v, v * i]; st.Vmp = best[0]; st.Pmax = best[1];
            st.t += dt; st.nextScan -= dt;
            if (st.scan > 0) { // 전체 훑기
              st.scan -= dt; st.V = lerp(st.Voc * 0.98, 2, 1 - st.scan / 1.4); const p = st.V * IatV(st.V); if (p > st.scanBest[1]) st.scanBest = [st.V, p];
              if (st.scan <= 0) { st.V = st.scanBest[0]; st.Pp = st.scanBest[1]; st.msg = "전체를 훑어 가장 높은 봉우리로 옮김"; }
            } else if (st.t > 0.12) { st.t = 0; const p = st.V * IatV(st.V); if (p < st.Pp) st.dir *= -1; st.Pp = p; st.V = clamp(st.V + st.dir * 0.7, 1, Math.max(2, st.Voc - 0.2));
              if (st.nextScan <= 0 && shaded) { st.scan = 1.4; st.scanBest = [0, 0]; st.nextScan = 9; st.msg = "전체 훑기: 봉우리가 둘이라 큰 것을 찾는 중…"; }
              else if (st.scan <= 0 && st.nextScan < 7) st.msg = shaded ? "부분 그늘 — P-V 곡선에 봉우리가 둘 생김" : "조금씩 전압을 바꿔 보며 전력이 커지는 쪽으로 (P&O)";
            }
            st.P = st.V * IatV(st.V);
            const Iop = IatV(st.V), byp = shaded && Iop > cv.Isc * 0.25 + 0.05;
            for (let k = 0; k < 60; k++) { const sub = cellSub[k], c = k * 4, dim = byp && sub === 0;
              const b = 0.35 + 0.65 * clamp(G / 1000, 0, 1);
              cBuf[c] = dim ? 0.28 : 0.13 * b; cBuf[c + 1] = dim ? 0.28 : 0.24 * b; cBuf[c + 2] = dim ? 0.3 : 0.62 * b; cBuf[c + 3] = 1; }
            cell.thinInstanceBufferUpdated("color");
            leaf.setEnabled(shaded);
            dM[0].emissiveColor.set(byp ? 1 : 0, byp ? 0.25 : 0, byp ? 0.08 : 0); dM[1].emissiveColor.set(0, 0, 0); dM[2].emissiveColor.set(0, 0, 0);
            tDi.pos.copyFrom(diodes[0].position.add(V3(-1.4, 0.7, -0.2))); tDi.hidden = !byp;
            st.draw -= dt; if (st.draw <= 0 && B.Vector3.Distance(scene.activeCamera.position, gp.position) < 70) { st.draw = 0.1; draw(shaded); }
          },
        };
      })();

      // (2) 인버터 속: 직류 → H 브리지 스위칭(PWM) → 필터 → 60 Hz 교류
      const invLab = (() => {
        const cx = 30, cz = -20, y0 = 1.0;
        const ped = B.MeshBuilder.CreateBox("ivtPed", { width: 15, height: 1, depth: 5 }, scene); ped.position.set(cx + 2.4, 0.5, cz); ped.material = pedM4;
        const cabM = M.mat("invCab", { color: "#dfe3e6", spec: 0.3, double: true });
        const cab = []; const bx = (w, h, d, x, y, z) => { const b = B.MeshBuilder.CreateBox("invCabP", { width: w, height: h, depth: d }, scene); b.position.set(x, y, z); cab.push(b); };
        bx(7, 4.2, 0.12, cx, y0 + 2.1, cz + 1.4); bx(0.12, 4.2, 2.9, cx - 3.5, y0 + 2.1, cz); bx(0.12, 4.2, 2.9, cx + 3.5, y0 + 2.1, cz); bx(7.1, 0.12, 2.9, cx, y0 + 4.2, cz); bx(7.1, 0.12, 2.9, cx, y0 + 0.06, cz);
        const cabm = B.Mesh.MergeMeshes(cab, true); cabm.material = cabM;
        PP.info(cabm, "인버터 (앞 뚜껑을 뗀 모습)", "모듈이 만든 직류(약 600 ~ 1000 V)를 전력망과 같은 60 Hz 교류로 바꾸는 장치. 반도체 스위치를 1초에 수천 번 켜고 끄며 교류 모양을 만든다.");
        const term = (x, y, col, nm) => { const t = B.MeshBuilder.CreateCylinder(nm, { height: 0.3, diameter: 0.28 }, scene); t.rotation.x = Math.PI / 2; t.position.set(x, y, cz - 0.2); t.material = M.mat(nm + "M", { color: col, spec: 0.4 }); return t; };
        const tp = term(cx - 3.0, y0 + 3.0, "#d8453a", "dcPlus"), tn = term(cx - 3.0, y0 + 1.4, "#22262b", "dcMinus");
        PP.info(tp, "직류 입력 (+ · −)", "접속반에서 온 모듈들의 직류 전선이 들어오는 단자.");
        const capM = M.mat("capMat", { color: "#3a6fb0", spec: 0.5 });
        const cap = B.MeshBuilder.CreateCylinder("dcCap", { height: 1.3, diameter: 0.5, tessellation: 20 }, scene); cap.material = capM;
        for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) cap.thinInstanceAdd(B.Matrix.Translation(cx - 2.1 + i * 0.6, y0 + 1.1 + j * 1.75, cz));
        PP.info(cap, "직류 축전기", "직류 전압을 고르게 유지하는 큰 축전기. 스위치가 빠르게 켜지고 꺼져도 전압이 흔들리지 않게 잡아 준다.");
        const hs = B.MeshBuilder.CreateBox("heatsink", { width: 2.6, height: 3.0, depth: 0.3 }, scene); hs.position.set(cx + 0.1, y0 + 2.1, cz + 1.0); hs.material = M.mat("hsMat", { color: "#9aa3ab", metal: true });
        const fin = B.MeshBuilder.CreateBox("hsFin", { width: 0.05, height: 3.0, depth: 0.5 }, scene); fin.material = hs.material;
        for (let k = 0; k < 14; k++) fin.thinInstanceAdd(B.Matrix.Translation(cx - 1.1 + k * 0.17, y0 + 2.1, cz + 1.3 - 0.3 + 0.55));
        PP.info(hs, "방열판", "스위치가 켜고 꺼질 때 생기는 열을 공기로 빼낸다.");
        const swM = [0, 1, 2, 3].map((k) => M.mat("igbt" + k, { color: "#2a2f36", spec: 0.4, unique: true }));
        const swPos = [[-0.6, 0.75], [0.6, 0.75], [-0.6, -0.75], [0.6, -0.75]], sws = [];
        swPos.forEach(([dx, dy], k) => { const b = B.MeshBuilder.CreateBox("igbt", { width: 0.9, height: 0.9, depth: 0.25 }, scene); b.position.set(cx + 0.1 + dx, y0 + 2.1 + dy, cz + 0.72); b.material = swM[k]; sws.push(b);
          PP.info(b, "반도체 스위치 (IGBT) " + ["S1", "S3", "S2", "S4"][k], "H 브리지를 이루는 스위치 4 개 가운데 하나. S1·S4 가 켜지면 전류가 한쪽으로, S2·S3 가 켜지면 반대쪽으로 흐른다. 켜는 시간의 길이(PWM)를 사인 모양으로 바꾸어 교류를 만든다."); });
        const indM = M.mat("indCopper", { color: "#b8733a", metal: true });
        for (const dy of [0.9, -0.6]) { const t = B.MeshBuilder.CreateTorus("filterL", { diameter: 0.9, thickness: 0.32, tessellation: 32 }, scene); t.rotation.x = Math.PI / 2; t.position.set(cx + 2.35, y0 + 2.1 + dy, cz); t.material = indM;
          PP.info(t, "필터 코일", "스위치가 만든 네모난 펄스를 매끈한 사인파로 다듬는 코일(과 축전기). 코일은 전류가 갑자기 바뀌는 것을 막는다(유도 기전력)."); }
        const ac = [0, 1, 2].map((k) => term(cx + 3.05, y0 + 1.2 + k * 0.9, "#c9a227", "acOut"));
        PP.info(ac[0], "교류 출력", "60 Hz 교류가 나가 변압기로 간다.");
        const fan = B.MeshBuilder.CreateCylinder("invFan", { height: 0.12, diameter: 1.1, tessellation: 24 }, scene); fan.position.set(cx + 0.1, y0 + 4.3, cz + 0.4); fan.material = M.darkSteel;
        const fanB = B.MeshBuilder.CreateBox("invFanB", { width: 0.95, height: 0.04, depth: 0.14 }, scene); fanB.position.set(cx + 0.1, y0 + 4.4, cz + 0.4); fanB.material = M.steel;
        const dcFlow = new PP.Flow(ctx, { path: [V3(cx - 3.0, y0 + 3.0, cz - 0.45), V3(cx - 1.5, y0 + 3.4, cz - 0.45), V3(cx - 0.5, y0 + 2.85, cz + 0.5)], count: 26, size: 0.11, color: "#ffd23f", speed: 1.6 });
        const acFlow = new PP.Flow(ctx, { path: [V3(cx + 0.7, y0 + 2.1, cz + 0.5), V3(cx + 2.35, y0 + 2.4, cz - 0.4), V3(cx + 3.05, y0 + 2.1, cz - 0.45)], count: 26, size: 0.11, color: "#ff8a3d", speed: 1.6 });
        // 파형 판
        const gT = new B.DynamicTexture("invWave", { width: 1100, height: 420 }, scene, true);
        const gp = B.MeshBuilder.CreatePlane("invBoard", { width: 7.4, height: 2.8 }, scene); gp.position.set(cx + 0.0, y0 + 4.2 + 1.9, cz + 1.2); gp.material = boardMat("invBoardMat", gT); gp.metadata = { noShadow: true };
        if (ctx.glow) ctx.glow.addExcludedMesh(gp);
        PP.info(gp, "인버터 속 파형", "노랑: 스위치가 만든 펄스(켜진 시간의 길이가 사인 모양으로 바뀜, PWM). 주황: 필터를 지난 매끈한 60 Hz 교류. 실제 스위칭은 1초에 수천 ~ 수만 번이라 화면에서는 아주 느리게 보였다.");
        ctx.label("인버터 속 — 직류를 교류로", V3(cx, y0 + 7.9, cz), { cls: "big", maxDist: 90 });
        ctx.label("직류 입력", V3(cx - 3.0, y0 + 3.6, cz - 0.6), { cls: "val", ...MD4 });
        ctx.label("직류 축전기", V3(cx - 1.5, y0 + 0.5, cz - 0.6), MD4);
        ctx.label("스위치 4 개 (H 브리지)", V3(cx + 0.1, y0 + 3.35, cz + 0.3), { cls: "val", ...MD4 });
        ctx.label("필터 코일", V3(cx + 2.35, y0 + 3.4, cz - 0.4), MD4);
        ctx.label("60 Hz 교류 출력", V3(cx + 3.1, y0 + 4.0, cz - 0.6), { cls: "hot", ...MD4 });
        let ph = 0, dT = 0;
        const N = 22; // 한 주기 안의 펄스 수 (보기 쉽게 줄임)
        const draw = (amp) => {
          const g = gT.getContext(), W = 1100, H = 420, mid = 220, A = 150, L = 30, R = 1070;
          g.fillStyle = "#0e1e2c"; g.fillRect(0, 0, W, H); g.strokeStyle = "rgba(255,255,255,.2)"; g.lineWidth = 2; g.beginPath(); g.moveTo(L, mid); g.lineTo(R, mid); g.stroke();
          const span = 2 * TAU, X = (a) => L + ((a - (ph - span)) / span) * (R - L);
          g.strokeStyle = "#ffd23f"; g.lineWidth = 3; g.beginPath(); let prev = null;
          for (let i = 0; i <= 900; i++) { const a = ph - span + (span * i) / 900, ref = 0.9 * Math.sin(a), tri = Math.abs(((a * N) / TAU) % 2 - 1) * 2 - 1, on = (ref > tri ? 1 : -1) * (amp > 0.02 ? 1 : 0);
            const y = mid - on * A; if (prev === null) g.moveTo(X(a), y); else if (prev !== y) { g.lineTo(X(a), prev); g.lineTo(X(a), y); } else g.lineTo(X(a), y); prev = y; }
          g.stroke();
          g.strokeStyle = "#ff8a3d"; g.lineWidth = 7; g.beginPath(); for (let i = 0; i <= 300; i++) { const a = ph - span + (span * i) / 300; const y = mid - 0.9 * amp * A * Math.sin(a); i ? g.lineTo(X(a), y) : g.moveTo(X(a), y); } g.stroke();
          g.font = "bold 26px sans-serif"; g.textAlign = "left"; g.fillStyle = "#ffd23f"; g.fillText("스위치 출력 (PWM 펄스)", L + 6, 34); g.fillStyle = "#ff8a3d"; g.fillText("필터 지난 교류 60 Hz", L + 6, H - 14);
          gT.update(); };
        return {
          C: V3(cx, y0 + 3.0, cz),
          update(dt, gr) {
            ph += dt * 1.1; const ref = 0.9 * Math.sin(ph), tri = Math.abs(((ph * N) / TAU) % 2 - 1) * 2 - 1, pos = ref > tri, on = gr > 0.02;
            const lit = (m, b) => m.emissiveColor.set(b ? 1.0 : 0.05, b ? 0.62 : 0.05, b ? 0.12 : 0.06);
            lit(swM[0], on && pos); lit(swM[3], on && pos); lit(swM[1], on && !pos); lit(swM[2], on && !pos);
            dcFlow.density = gr; dcFlow.update(dt, 0.3 + gr); acFlow.density = gr; acFlow.update(dt, 0.3 + gr);
            fan.rotation.y += dt * 6 * (0.2 + gr); fanB.rotation.y = fan.rotation.y;
            dT -= dt; if (dT <= 0 && B.Vector3.Distance(scene.activeCamera.position, gp.position) < 70) { dT = 0.06; draw(gr); }
          },
        };
      })();

      // (3) ESS: 낮에 남는 전기를 배터리에 모았다가 해가 진 뒤 내보낸다
      const ess = (() => {
        const cx = -5, cz = -22;
        const cm = M.mat("essCont", { color: "#e8ecef", spec: 0.25, double: true });
        const parts = []; const bx = (w, h, d, x, y, z) => { const b = B.MeshBuilder.CreateBox("essP", { width: w, height: h, depth: d }, scene); b.position.set(x, y, z); parts.push(b); };
        bx(6.1, 2.6, 0.1, cx, 1.3 + 0.2, cz + 1.2); bx(0.1, 2.6, 2.44, cx - 3.05, 1.5, cz); bx(0.1, 2.6, 2.44, cx + 3.05, 1.5, cz); bx(6.2, 0.1, 2.5, cx, 2.85, cz); bx(6.2, 0.2, 2.5, cx, 0.1, cz);
        const cont = B.Mesh.MergeMeshes(parts, true); cont.material = cm;
        const front = B.MeshBuilder.CreateBox("essFront", { width: 6.1, height: 2.6, depth: 0.1 }, scene); front.position.set(cx, 1.5, cz - 1.2); front.material = cm; front.isVisible = false;
        ctx.shells.push({ shell: cont, cut: front, fullMat: cm });
        PP.info(cont, "에너지 저장 장치 (ESS)", "리튬 이온 배터리를 가득 채운 컨테이너. 햇빛이 강한 낮에 남는 전기를 모았다가 해가 진 저녁에 내보내, 들쭉날쭉한 태양광 출력을 고르게 한다. 앞벽을 잘라 안을 보였다.");
        const rackM = M.mat("essRack", { color: "#2c333b", spec: 0.3 }), modM = M.mat("essMod", { color: "#55606b", spec: 0.3 });
        const rack = B.MeshBuilder.CreateBox("essRackB", { width: 0.9, height: 2.3, depth: 0.9 }, scene); rack.material = rackM;
        const mod = B.MeshBuilder.CreateBox("essModB", { width: 0.8, height: 0.22, depth: 0.85 }, scene); mod.material = modM;
        const bar = B.MeshBuilder.CreateBox("essBar", { width: 0.6, height: 0.06, depth: 0.02 }, scene); bar.material = M.mat("essBarMat", { color: "#5dff8a", unlit: true });
        const NR = 5, NMd = 8, barBuf = new Float32Array(16 * NR * NMd);
        for (let r = 0; r < NR; r++) { const x = cx - 2.3 + r * 1.15; rack.thinInstanceAdd(B.Matrix.Translation(x, 1.35, cz + 0.55));
          for (let k = 0; k < NMd; k++) mod.thinInstanceAdd(B.Matrix.Translation(x, 0.45 + k * 0.27, cz + 0.5)); }
        bar.thinInstanceSetBuffer("matrix", barBuf, 16, false); bar.alwaysSelectAsActiveMesh = true;
        PP.info(mod, "배터리 모듈", "리튬 이온 셀 수십 개를 묶은 모듈. 초록 막대가 충전된 정도이다. 충전할 때는 전기 에너지가 화학 에너지로, 내보낼 때는 다시 전기 에너지로 바뀐다.");
        const inFlow = new PP.Flow(ctx, { path: [V3(-16.5, 0.6, -22), V3(-12, 0.6, -22), V3(cx - 3.1, 0.6, cz)], count: 22, size: 0.16, color: "#5dff8a", speed: 2 });
        const outFlow = new PP.Flow(ctx, { path: [V3(cx - 3.1, 0.9, cz - 0.3), V3(-12, 0.9, -22.3), V3(-16.5, 0.9, -22.3)], count: 22, size: 0.16, color: "#ffb347", speed: 2 });
        const tag = ctx.label("ESS", V3(cx, 3.6, cz), { cls: "val", maxDist: 80 });
        const st = { soc: 0.45, mode: "" };
        return {
          C: V3(cx, 1.5, cz), st,
          update(dt, gr) {
            const net = gr - 0.42;             // 햇빛 출력 − 일정한 수요
            st.soc = clamp(st.soc + net * dt * 0.025, 0.04, 0.98);
            const charging = net > 0.03 && st.soc < 0.98, dis = net < -0.03 && st.soc > 0.04;
            st.mode = charging ? "충전 중 (남는 태양광 저장)" : dis ? "방전 중 (부족한 전기 보탬)" : "대기";
            inFlow.density = charging ? clamp(net * 2, 0.2, 1) : 0; inFlow.update(dt, 1); outFlow.density = dis ? clamp(-net * 2, 0.2, 1) : 0; outFlow.update(dt, 1);
            for (let r = 0; r < NR; r++) for (let k = 0; k < NMd; k++) { const i = r * NMd + k, o = i * 16, x = cx - 2.3 + r * 1.15;
              barBuf[o] = st.soc; barBuf[o + 5] = barBuf[o + 10] = barBuf[o + 15] = 1; barBuf[o + 12] = x - 0.3 + 0.3 * st.soc; barBuf[o + 13] = 0.45 + k * 0.27; barBuf[o + 14] = cz + 0.06; }
            bar.thinInstanceBufferUpdated("matrix");
            tag.el.textContent = `ESS 충전 ${(st.soc * 100).toFixed(0)} % · ${st.mode}`;
          },
        };
      })();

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
        // 구름: 바람에 흘러가며, 태양과 발전소 사이를 지나면 빛을 가린다
        const cov = ctx.val("cloud") / 100, field = V3(-40, 2, 0);
        const hit = field.add(sunDir.scale((CLOUD_Y - field.y) / Math.max(0.08, sunDir.y)));
        let shade = 0;
        clouds.forEach((c, i) => {
          const on = i < Math.round(cov * clouds.length);
          c.x += c.sp * dt; if (c.x > 200) { c.x = -230; c.z = rndS(-70, 70); }
          c.node.position.set(c.x, CLOUD_Y, c.z); c.node.setEnabled(on);
          // 그림자: 구름에서 태양 반대 방향으로 땅에 비친 자리
          const gx = c.x - sunDir.x * (CLOUD_Y / Math.max(0.08, sunDir.y)), gz = c.z - sunDir.z * (CLOUD_Y / Math.max(0.08, sunDir.y));
          c.sh.position.set(gx, 0.12, gz); c.sh.setEnabled(on);
          if (on) { const d = Math.hypot(c.x - hit.x, c.z - hit.z); shade = Math.max(shade, clamp(1 - (d - 8) / 10, 0, 1)); }
        });
        s.shade = shade;
        s.G = 1000 * I * cosI * air * (1 - 0.75 * shade);
        ctx.sun.intensity = (0.25 + 0.9 * I * air) * (1 - 0.6 * shade);
        // 직류 흐름 · 청소 로봇 · 분해 모형 · 일사계
        const gr = clamp(s.G / 1000, 0, 1);
        for (const f of dcFlows) { f.density = gr; f.update(dt, 0.3 + gr); }
        ivLab.update(dt, s.G, !!ctx.val("shadeCell")); invLab.update(dt, gr); ess.update(dt, gr);
        s.robT = (s.robT || 0) + dt;
        robot.position.z = (TL / 2 - 0.6) * Math.sin(s.robT * 0.18); brush.rotation.x += dt * 8;
        const sep = 0.5 + 0.5 * Math.sin(s.robT * 0.5);
        exLayers.forEach(({ m, i }) => { m.position.y = EX.y + 0.2 + i * (0.08 + 0.75 * sep); exTags[i].pos.set(EX.x + EX.w / 2 + 0.3, m.position.y + 0.1, EX.z - EX.d / 2); });
        pyrTag.set(`일사계 ${(1000 * I * air * (1 - 0.75 * shade)).toFixed(0)} W/m²`);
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
          layers: { label: "모듈 분해", target: [8, 4.2, -20], alpha: -Math.PI / 2 - 0.35, beta: 1.15, radius: 15 },
          wiring: { label: "추적기·전선", target: [-40, 1.5, -15], alpha: -Math.PI / 2 - 0.4, beta: 1.12, radius: 30 },
          curve: { label: "출력 곡선·MPPT", target: [ivLab.C.x, ivLab.C.y, ivLab.C.z], alpha: -Math.PI / 2 - 0.08, beta: 1.42, radius: 19 },
          inverter: { label: "인버터 속", target: [invLab.C.x + 0.3, invLab.C.y + 0.8, invLab.C.z], alpha: -Math.PI / 2 - 0.25, beta: 1.32, radius: 15 },
          ess: { label: "ESS", target: [ess.C.x - 2, ess.C.y, ess.C.z], alpha: -Math.PI / 2 - 0.35, beta: 1.25, radius: 16 },
          sky: { label: "구름과 출력", target: [-40, 18, 0], alpha: -Math.PI / 2 - 0.3, beta: 1.2, radius: 150 },
        },
        update,
        readouts() {
          const E = 1240 / s.lam;
          return [
            ["광자 에너지 E = 1240/λ", s.mono ? `${E.toFixed(2)} eV (${s.lam} nm)` : "여러 파장 (0.8 ~ 3.9 eV)"],
            ["실리콘 띠 간격", EG + " eV"],
            ["흡수 여부", s.mono ? (E < EG ? "흡수 안 됨 — 통과" : E > 2.0 ? "흡수 · 남는 에너지는 열" : "흡수 — 전자-양공 쌍") : "띠 간격보다 큰 광자만 흡수", "wide " + (s.mono && E < EG ? "bad" : "good")],
            ["패널이 받는 빛", s.G.toFixed(0) + " W/m²"],
            ["구름 그림자", s.shade > 0.05 ? `발전소를 가림 (−${(75 * s.shade).toFixed(0)} %)` : "없음", s.shade > 0.05 ? "warn" : "good"],
            ["빛과 패널이 이루는 각", ((Math.acos(clamp(s.cosI, 0, 1)) * 180) / Math.PI).toFixed(0) + "° (0°가 수직)"],
            ["셀 하나의 전류", ctx.val("closed") ? (9.5 * s.G / 1000).toFixed(1) + " A" : "0 A"],
            ["셀 하나의 전압", s.G > 5 ? (0.6 + 0.026 * Math.log(Math.max(0.01, s.G / 1000))).toFixed(2) + " V" : "0 V"],
            ["출력 곡선 모형: 최대 전력점", ivLab.st.Pmax.toFixed(0) + " W (" + ivLab.st.Vmp.toFixed(1) + " V)"],
            ["MPPT 가 맞춘 출력", ivLab.st.P.toFixed(0) + " W (" + (ivLab.st.Pmax > 1 ? ((100 * ivLab.st.P) / ivLab.st.Pmax).toFixed(0) : "—") + " %)", "good"],
            ["모듈 온도", ivLab.st.Tc.toFixed(0) + " °C", ivLab.st.Tc > 45 ? "warn" : ""],
            ["ESS 충전 상태", (ess.st.soc * 100).toFixed(0) + " % · " + ess.st.mode],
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
