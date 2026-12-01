/* 풍력 발전기 — 날개(양력) → 주축 → 증속기 → 발전기, 투명 나셀로 속을 본다 */
"use strict";
(function () {
  const B = BABYLON, PP = window.PP, V3 = PP.V3, TAU = PP.TAU, clamp = PP.clamp, lerp = PP.lerp;
  PP.plants = PP.plants || [];
  const DIRS = ["북", "북북동", "북동", "동북동", "동", "동남동", "남동", "남남동", "남", "남남서", "남서", "서남서", "서", "서북서", "북서", "북북서"];
  const dirName = (d) => DIRS[Math.round((((d % 360) + 360) % 360) / 22.5) % 16];

  const RHO = 1.225, RREAL = 60, AREA = Math.PI * RREAL * RREAL, PRATED = 5.0, CP = 0.45;
  const windPower = (v) => (v < 3 || v >= 25 ? 0 : Math.min(PRATED, (0.5 * RHO * AREA * v ** 3 * CP) / 1e6));

  /* NACA 4자리 날개꼴 한 바퀴 (u: 0 → 0.5 윗면 뒷전→앞전, 0.5 → 1 아랫면 앞전→뒷전) */
  function naca(u, tr, m = 0.045, pp = 0.4) {
    const up = u < 0.5;
    const beta = up ? 2 * Math.PI * u : 2 * Math.PI * (u - 0.5);
    const x = up ? (1 + Math.cos(beta)) / 2 : (1 - Math.cos(beta)) / 2;
    const yt = 5 * tr * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4);
    const yc = x < pp ? (m / (pp * pp)) * (2 * pp * x - x * x) : (m / ((1 - pp) ** 2)) * (1 - 2 * pp + 2 * pp * x - x * x);
    return [x, up ? yc + yt : yc - yt];
  }
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  /* 날개 한 장 — 길이 방향 +y, 시위(회전 방향) z, 두께(바람 방향) x */
  function makeBlade(ctx, len, rootR) {
    const paths = [];
    const n = 64, m = 56, D = 1.3, cmax = 2.9;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const r = rootR + t * (len - rootR);
      const tipK = Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, (t - 0.94) / 0.06), 2)));   // 끝을 둥글게
      const c = (t < 0.22 ? lerp(D, cmax, smooth(0.03, 0.22, t)) : lerp(cmax, 0.42, Math.pow((t - 0.22) / 0.78, 0.8))) * Math.max(0.04, tipK);
      const tr = t < 0.22 ? lerp(1, 0.36, smooth(0.03, 0.22, t)) : lerp(0.36, 0.15, Math.pow((t - 0.22) / 0.78, 0.6));
      const twist = (t < 0.2 ? 13 : lerp(13, -1.5, Math.pow((t - 0.2) / 0.8, 0.7))) * Math.PI / 180;
      const w = smooth(0.03, 0.24, t);           // 원통 → 날개꼴
      const path = [];
      for (let k = 0; k < m; k++) {
        const u = k / m;
        const cz = -(D / 2) * Math.cos(2 * Math.PI * u), cx = -(D / 2) * Math.sin(2 * Math.PI * u);
        const [xa, ya] = naca(u, tr);
        const az = (0.3 - xa) * c, ax = -ya * c;
        const z0 = lerp(cz, az, w) * (t < 0.22 ? 1 : 1), x0 = lerp(cx, ax, w) * (w < 1 ? 1 : 1);
        // 비틀림: 앞전을 바람 쪽(+x)으로
        const z = z0 * Math.cos(twist) - x0 * Math.sin(twist);
        const x = z0 * Math.sin(twist) + x0 * Math.cos(twist);
        path.push(V3(x, r, z));
      }
      paths.push(path);
    }
    const mesh = B.MeshBuilder.CreateRibbon("blade", { pathArray: paths, closePath: true, closeArray: false, sideOrientation: B.Mesh.DOUBLESIDE }, ctx.scene);
    mesh.material = ctx.M.mat("windBladeHi", { color: "#ffffff", spec: 0.45, power: 60, double: true });
    // 꼭짓점 색: 끝의 빨간 띠(항공 표지), 앞전 보호 테이프(옅은 회색)
    { const pos = mesh.getVerticesData(B.VertexBuffer.PositionKind), col = [];
      for (let i = 0; i < pos.length; i += 3) {
        const t = (pos[i + 1] - rootR) / (len - rootR);
        const c = t < 0.22 ? lerp(D, cmax, smooth(0.03, 0.22, t)) : lerp(cmax, 0.42, Math.pow(Math.max(0, t - 0.22) / 0.78, 0.8));
        let r = 0.96, g = 0.965, b = 0.975;
        if (t > 0.6 && pos[i + 2] > 0.16 * c) { r = 0.8; g = 0.82; b = 0.85; }
        if ((t > 0.885 && t < 0.925) || t > 0.955) { r = 0.82; g = 0.2; b = 0.16; }
        col.push(r, g, b, 1);
      }
      mesh.setVerticesData(B.VertexBuffer.ColorKind, col); mesh.useVertexColors = true; }
    // 뒷전 톱니: 소음을 줄이는 작은 삼각 날
    mesh.serr = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n; if (t < 0.62 || t > 0.95) continue;
      const te = paths[i][0], le = paths[i][Math.floor(m / 2)], d = te.subtract(le).normalize();
      for (let k = 0; k < 2; k++) mesh.serr.push({ p: B.Vector3.Lerp(te, paths[Math.min(n, i + 1)][0], k / 2), d });
    }
    return mesh;
  }

  PP.plants.push({
    id: "wind", name: "풍력 발전기", short: "풍력", icon: "🌬", ssao: true,
    sub: "바람이 날개에 만드는 양력으로 회전자를 돌리고, 증속기로 회전을 빠르게 하여 발전기를 돌린다",
    chain: ["바람의 운동 에너지", "날개·주축의 회전", "증속기 (빠른 회전)", "전기 에너지"],
    controls: [
      { id: "v", label: "풍속", min: 0, max: 30, step: 0.5, value: 10, unit: " m/s", hint: "3 m/s 부터 돌기 시작(시동 풍속), 약 12 m/s 에서 최대 출력, 25 m/s 를 넘으면 날개를 바람과 나란히 돌리고 멈춘다(정지 풍속)" },
      { id: "dir", label: "바람이 불어오는 방향", min: 0, max: 355, step: 5, value: 210, fmt: (v) => `${dirName(v)} (${v}°)`, hint: "나셀 위의 풍향계가 방향을 재면 요(yaw) 구동 장치가 나셀을 바람 쪽으로 천천히 돌린다" },
    ],
    explain: `
    <h3>바람의 에너지</h3>
    <p>넓이 A 인 회전면을 지나는 바람이 1초에 가져오는 운동 에너지(바람의 일률)는</p>
    <span class="eq">P<sub>바람</sub> = ½ ρ A v³<small>ρ: 공기 밀도 1.2 kg/m³ · 풍속이 2배면 에너지는 8배</small></span>
    <p>바람을 완전히 멈추게 할 수는 없으므로(공기가 빠져나가야 하므로) 날개가 얻을 수 있는 최대 비율은 16/27 ≈ <b>59.3 %</b> 이다(베츠 한계). 실제 대형 풍력기는 약 45 ~ 50 % 를 얻는다. 날개를 지난 뒤 바람이 느려지는 것을 화면의 알갱이로 볼 수 있다.</p>
    <h3>날개는 왜 돌까?</h3>
    <p>날개 단면은 비행기 날개와 같은 모양(날개꼴)이다. 바람이 날개를 지나며 한쪽 면의 압력이 낮아져 <b>양력</b>이 생기고, 그 힘의 회전 방향 성분이 회전자를 돌린다. 날개 끝은 바람보다 6 ~ 8배 빠르게 움직이므로 끝으로 갈수록 날개를 덜 비틀었다.</p>
    <h3>나셀 속</h3>
    <ol>
      <li><b>주축</b>: 회전자는 1분에 10 ~ 15 바퀴로 천천히 돈다.</li>
      <li><b>증속기</b>(기어박스): 큰 톱니바퀴가 작은 톱니바퀴를 돌려 회전을 약 100배 빠르게 한다(1000 ~ 1800 rpm). 발전기는 빨리 돌수록 같은 크기로 큰 기전력을 낼 수 있기 때문(ε = NBAω).</li>
      <li><b>발전기</b>: 회전하는 자석과 고정자 코일 사이의 <span class="key">전자기 유도</span>로 교류를 만든다. 바람에 따라 회전수가 변하므로 <b>전력 변환 장치</b>가 60 Hz 로 맞춘다.</li>
      <li><b>피치 제어</b>: 바람이 너무 세면 날개를 비틀어(피치 각을 키워) 받는 힘을 줄인다. 25 m/s 이상이면 날개를 바람과 나란히 하고 브레이크를 건다.</li>
    </ol>
    <h3>베츠 한계 ('베츠 한계' 시점)</h3>
    <p>날개가 바람의 에너지를 빼앗으면 바람이 느려지고, 같은 양의 공기가 지나가려면 흐름관이 넓어진다. 회전면에서 바람이 처음의 <b>2/3</b>, 멀리 뒤에서 <b>1/3</b> 로 느려질 때 가장 많은 에너지를 얻으며, 그때도 최대 <b>16/27 ≈ 59 %</b> 이다. 바람을 완전히 멈추면 뒤의 공기가 빠져나가지 못해 새 바람도 들어오지 못하기 때문이다.</p>
    <h3>기어 없는 직접 구동형 ('직접 구동 발전기' 시점)</h3>
    <p>날개 축에 지름 수 m 의 링 발전기를 바로 붙인다. 회전은 1분에 10 바퀴 남짓으로 느리지만 자석이 60 개라 코일 속 자기장이 1초에 수 번 바뀐다. 이렇게 만든 낮은 주파수의 전기를 <b>변환기</b>가 직류로 바꾼 뒤 다시 60 Hz 교류로 만들어 보낸다.</p>
    <h3>기초 ('기초 단면' 시점)</h3>
    <p>바람이 회전면을 미는 힘(추력)은 수십 ~ 수백 톤에 이르고, 이 힘이 높이 100 m 에서 작용해 타워 밑동을 넘어뜨리려는 큰 <b>돌림힘(모멘트 = 힘 × 거리)</b>이 생긴다. 지름 약 20 m 의 무거운 철근 콘크리트 기초와 그 위를 덮은 흙의 무게, 앵커 볼트가 이를 버틴다.</p>
    <p class="note">간단한 소형 풍력기나 직접 구동형(기어 없음)은 극이 아주 많은 발전기를 써서 느린 회전으로도 충분한 주파수를 얻는다(f = 극 수 × rpm / 120).</p>`,
    build(ctx) {
      const { scene, M } = ctx;
      // 언덕이 있는 풀밭 (가운데는 평평)
      const grass = new B.DynamicTexture("grassTex", 512, scene, true);
      { const g = grass.getContext(); g.fillStyle = "#86a46d"; g.fillRect(0, 0, 512, 512);
        for (let i = 0; i < 9000; i++) { const v = Math.random(); g.fillStyle = `rgba(${90 + v * 60},${120 + v * 70},${60 + v * 30},.35)`; g.fillRect(Math.random() * 512, Math.random() * 512, 2 + Math.random() * 3, 2 + Math.random() * 3); }
        grass.update(); }
      grass.uScale = grass.vScale = 30;
      const gm = M.mat("grassMat", { color: "#ffffff", spec: 0.03 }); gm.diffuseTexture = grass;
      const terrain = B.MeshBuilder.CreateGround("terrain", { width: 600, height: 600, subdivisions: 140, updatable: true }, scene);
      { const pos = terrain.getVerticesData(B.VertexBuffer.PositionKind);
        for (let i = 0; i < pos.length; i += 3) {
          const x = pos[i], z = pos[i + 2], d = Math.hypot(x, z);
          const hill = 9 * Math.sin(x * 0.018 + 1.3) * Math.cos(z * 0.021 - 0.4) + 5 * Math.sin(x * 0.041 - z * 0.033) + 3 * Math.cos(z * 0.06 + x * 0.02);
          pos[i + 1] = lerp(-3, Math.max(0, hill + 6) * smooth(45, 140, d), smooth(-215, -168, z));
        }
        terrain.updateVerticesData(B.VertexBuffer.PositionKind, pos);
        const nor = []; B.VertexData.ComputeNormals(pos, terrain.getIndices(), nor); terrain.updateVerticesData(B.VertexBuffer.NormalKind, nor); }
      terrain.material = gm; terrain.receiveShadows = true; terrain.isPickable = false; terrain.metadata = { noShadow: true };
      const terrainH = (x, z) => { const d = Math.hypot(x, z); const hill = 9 * Math.sin(x * 0.018 + 1.3) * Math.cos(z * 0.021 - 0.4) + 5 * Math.sin(x * 0.041 - z * 0.033) + 3 * Math.cos(z * 0.06 + x * 0.02); return lerp(-3, Math.max(0, hill + 6) * smooth(45, 140, d), smooth(-215, -168, z)); };

      const H = 44;
      const towerMat = M.mat("towerMat", { color: "#eef1f4", spec: 0.42, power: 40 });
      // 타워: 위로 갈수록 가늘어지는 강관 + 이음 플랜지 + 문 + 기초
      const tprof = [];
      for (let i = 0; i <= 16; i++) { const y = (H * i) / 16; tprof.push(V3(lerp(2.25, 1.32, Math.pow(i / 16, 0.9)), y, 0)); }
      const tower = B.MeshBuilder.CreateLathe("tower", { shape: tprof, tessellation: 64, cap: B.Mesh.NO_CAP }, scene);
      tower.material = towerMat;
      const towerShell = PP.makeShell(ctx, "towerShell", { profile: tprof.map((v) => [v.y, v.x]), thickness: 0.05, gap: [-Math.PI / 2 - 0.7, -Math.PI / 2 + 0.7], mat: towerMat, tess: 72 });
      towerShell.node.rotation.z = Math.PI / 2;
      PP.info(towerShell.node, "타워", "높이 80 ~ 120 m 의 강철 탑. 여러 토막을 플랜지(테두리)로 볼트 이음했다. 앞을 잘라 속의 사다리·승강기·전력 케이블을 보이게 했다.");
      { const tp = [];
        for (const dz of [-0.25, 0.25]) { const r = B.MeshBuilder.CreateBox("ladderRail", { width: 0.05, height: H - 1, depth: 0.05 }, scene); r.position.set(-1.0, H / 2, dz); tp.push(r); }
        for (let y = 1; y < H; y += 0.5) { const r = B.MeshBuilder.CreateBox("ladderRung", { width: 0.04, height: 0.04, depth: 0.5 }, scene); r.position.set(-1.0, y, 0); tp.push(r); }
        const lad = B.Mesh.MergeMeshes(tp, true); lad.material = M.mat("ladderMat", { color: "#e8b21c", metal: true });
        PP.info(lad, "사다리", "정비하는 사람이 타워 속을 오르는 사다리. 추락을 막는 안전줄이 함께 달려 있다.");
        const cables = B.Mesh.MergeMeshes([0, 1, 2].map((i) => B.MeshBuilder.CreateTube("cable", { path: [V3(0.7, 1.2, -0.2 + i * 0.2), V3(0.6, H - 1, -0.2 + i * 0.2)], radius: 0.07 }, scene)), true);
        cables.material = M.mat("cableBlack", { color: "#1e2124", spec: 0.3 });
        PP.info(cables, "전력 케이블", "나셀의 발전기·변환 장치에서 만든 전기를 타워 아래 변압기로 내려보낸다. 나셀이 돌아도 꼬임을 견디도록 늘어뜨려 둔다.");
        for (const py of [H * 0.34 + 0.2, H * 0.67 + 0.2, H - 1.4]) { const rr = lerp(2.25, 1.32, Math.pow(py / H, 0.9)) - 0.1; const pl = B.MeshBuilder.CreateCylinder("towerPlatform", { height: 0.1, diameter: 2 * rr, tessellation: 40 }, scene); pl.position.y = py; pl.material = M.mat("platMat", { color: "#8a96a2", metal: true }); }
        const lift = B.MeshBuilder.CreateBox("serviceLift", { width: 0.8, height: 1.6, depth: 0.8 }, scene); lift.position.set(0.1, 18, 0.8); lift.material = M.mat("liftMat", { color: "#c0392b", spec: 0.3 });
        PP.info(lift, "정비용 승강기", "사람과 공구를 나셀까지 실어 나르는 작은 승강기.");
        const yawRing = B.MeshBuilder.CreateTorus("yawRing", { diameter: 2.9, thickness: 0.22, tessellation: 48 }, scene); yawRing.position.y = H - 0.05; yawRing.material = M.darkSteel;
        const yt = B.MeshBuilder.CreateBox("yawTooth", { width: 0.12, height: 0.2, depth: 0.1 }, scene); yt.material = M.darkSteel;
        for (let i = 0; i < 60; i++) { const a = (i / 60) * TAU; yt.thinInstanceAdd(B.Matrix.RotationY(-a).multiply(B.Matrix.Translation(1.6 * Math.cos(a), H - 0.05, 1.6 * Math.sin(a)))); }
        PP.info(yawRing, "요 톱니 링", "타워 꼭대기에 고정된 큰 톱니 고리. 나셀의 요 구동 모터 톱니가 이 고리를 따라 돌며 나셀 전체를 돌린다."); }
      const towerParts = [];
      for (const fy of [H * 0.34, H * 0.67, H - 0.15]) {
        const rr = lerp(2.25, 1.32, Math.pow(fy / H, 0.9));
        const fl = B.MeshBuilder.CreateTorus("flange", { diameter: rr * 2 + 0.06, thickness: 0.14, tessellation: 64 }, scene);
        fl.position.y = fy; towerParts.push(fl);
      }
      const flanges = B.Mesh.MergeMeshes(towerParts, true); flanges.material = M.mat("flangeMat", { color: "#cfd5db", metal: true });
      const door = B.MeshBuilder.CreateBox("door", { width: 1.0, height: 2.0, depth: 0.3 }, scene);
      door.position.set(0, 2.2, -2.18); door.material = M.mat("doorMat", { color: "#7b8794", spec: 0.4 });
      const stair = B.MeshBuilder.CreateBox("stair", { width: 1.6, height: 0.9, depth: 1.4 }, scene);
      stair.position.set(0, 0.95, -2.9); stair.material = M.mat("stairMat", { color: "#9aa3ab", metal: true });
      const fnd = B.MeshBuilder.CreateCylinder("fnd", { height: 1.0, diameter: 9, tessellation: 48 }, scene);
      fnd.position.y = 0.5; fnd.material = M.concrete;
      const trafo = B.MeshBuilder.CreateBox("padTrafo", { width: 2.2, height: 1.8, depth: 1.6 }, scene);
      trafo.position.set(5.5, 0.9, -3); trafo.material = M.mat("trafoMat", { color: "#6f8a6a", spec: 0.25 });

      PP.info(trafo, "변압기", "발전기에서 나온 전압(약 690 V)을 수십 kV 로 올려 풍력 단지의 전선으로 보낸다.");
      PP.info(door, "타워 출입문", "정비하는 사람이 이 문으로 들어가 사다리나 작은 승강기로 나셀까지 올라간다.");

      const yaw = new B.TransformNode("yaw", scene);
      yaw.position.y = H;
      const nac = new B.TransformNode("nacelle", scene);
      nac.parent = yaw; nac.position.y = 2.3;
      const NGAP = [-0.25, Math.PI / 2 + 0.7];
      const nacMat = M.mat("nacMat", { color: "#f1f3f5", spec: 0.45, power: 48, double: true });
      const nshell = PP.makeShell(ctx, "nacShell", {
        profile: [[-7.6, 0.35], [-7.45, 1.45], [-7.05, 2.0], [-6.4, 2.25], [3.0, 2.25], [3.9, 2.08], [4.55, 1.65], [4.85, 1.0]], thickness: 0.1, gap: NGAP,
        mat: nacMat, tess: 96, squash: { a: 1.0, b: 1.12, n: 4.5 },
      });
      nshell.node.parent = nac;
      PP.info(nshell.node, "나셀", "타워 꼭대기에서 회전자를 받치고 주축·증속기·발전기·제어 장치를 담는 집. 버스 한 대만 하며 유리 섬유로 만든다. 겉을 잘라 내어(반투명 보기도 가능) 안을 보이게 했다.");
      // 지붕 위: 냉각기(라디에이터), 점검 해치, 항공 장애등
      const rad = B.MeshBuilder.CreateBox("radiator", { width: 1.6, height: 1.1, depth: 2.6 }, scene);
      rad.parent = nac; rad.position.set(-5.9, 2.75, 0); rad.material = M.mat("radMat", { color: "#d9dee3", spec: 0.3 });
      const fin = B.MeshBuilder.CreateBox("fin", { width: 1.5, height: 0.9, depth: 0.03 }, scene);
      fin.parent = nac; fin.material = M.mat("finMat", { color: "#7d8894", metal: true });
      for (let i = 0; i < 22; i++) fin.thinInstanceAdd(B.Matrix.Translation(-5.9, 2.78, -1.2 + i * 0.115));
      PP.info(rad, "냉각기", "증속기 기름과 발전기·변환 장치의 열을 바깥 공기로 내보낸다.");
      const hatch = B.MeshBuilder.CreateBox("hatch", { width: 1.4, height: 0.08, depth: 1.0 }, scene);
      hatch.parent = nac; hatch.position.set(-2.5, 2.27, 0); hatch.material = M.mat("hatchMat", { color: "#c9cfd5", spec: 0.3 });
      const lightMat = M.mat("aviLight", { color: "#550000", emissive: "#ff2010", unique: true });
      for (const z of [-0.7, 0.7]) {
        const lp = B.MeshBuilder.CreateCylinder("lightPost", { height: 0.5, diameter: 0.07 }, scene);
        lp.parent = nac; lp.position.set(-6.9, 2.5, z); lp.material = M.steel;
        const lt = B.MeshBuilder.CreateSphere("aviLamp", { diameter: 0.22, segments: 10 }, scene);
        lt.parent = nac; lt.position.set(-6.9, 2.8, z); lt.material = lightMat;
        PP.info(lt, "항공 장애등", "비행기가 높은 구조물을 알아보도록 깜박이는 붉은 등.");
      }
      // 나셀 속: 크레인 레일, 요 모터, 유압 장치, 제어반
      const crane = B.MeshBuilder.CreateBox("craneRail", { width: 9.5, height: 0.18, depth: 0.25 }, scene);
      crane.parent = nac; crane.position.set(-1.6, 1.95, 0); crane.material = M.mat("craneMat", { color: "#e0b040", metal: true });
      PP.info(crane, "정비용 크레인 레일", "나셀 천장의 레일. 무거운 부품을 들어 옮겨 정비한다.");
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU + 0.4;
        const ym = B.MeshBuilder.CreateCylinder("yawMotor", { height: 1.1, diameter: 0.34, tessellation: 16 }, scene);
        ym.parent = nac; ym.position.set(-0.3 + 1.05 * Math.cos(a), -1.0, 1.05 * Math.sin(a)); ym.material = M.mat("yawMotorMat", { color: "#3d6e9a", spec: 0.4 });
        PP.info(ym, "요 구동 모터", "작은 톱니바퀴로 타워 꼭대기의 큰 톱니 링을 돌려 나셀 전체를 바람 쪽으로 돌린다.");
      }
      const hyd = B.MeshBuilder.CreateBox("hydraulic", { width: 0.9, height: 0.8, depth: 0.7 }, scene);
      hyd.parent = nac; hyd.position.set(-2.6, -1.0, 1.25); hyd.material = M.mat("hydMat", { color: "#c0392b", spec: 0.35 });
      PP.info(hyd, "유압 장치", "브레이크와 날개 피치 장치를 움직이는 기름 압력을 만든다.");
      const cab = B.MeshBuilder.CreateBox("cabinet", { width: 0.7, height: 1.6, depth: 0.9 }, scene);
      cab.parent = nac; cab.position.set(-6.0, -0.5, 1.35); cab.material = M.mat("cabMat", { color: "#d5d9de", spec: 0.3 });
      PP.info(cab, "제어반", "풍속·풍향·회전수를 받아 피치와 요, 발전기 출력을 자동으로 조절하는 컴퓨터.");
      const yb = B.MeshBuilder.CreateCylinder("yawb", { height: 0.6, diameter: 3.0, tessellation: 32 }, scene);
      yb.parent = yaw; yb.position.y = 0.3; yb.material = M.darkSteel;
      PP.info(yb, "요(yaw) 구동 장치", "나셀 전체를 수평으로 돌려 회전자가 늘 바람을 정면으로 받게 한다. 바람과 어긋난 각이 θ 이면 얻는 에너지는 대략 cos³θ 배로 준다.");
      const bed = B.MeshBuilder.CreateBox("bed", { width: 10, height: 0.4, depth: 2.4 }, scene);
      bed.parent = nac; bed.position.set(-1.3, -1.6, 0); bed.material = M.darkSteel;

      // 회전자(허브 + 날개 + 주축 + 큰 톱니)
      const LS = -0.55; // 저속축 높이
      const rotor = new B.TransformNode("windRotor", scene);
      rotor.parent = nac; rotor.position.y = LS;
      const sprof = [];
      for (let i = 0; i <= 14; i++) { const t = i / 14; sprof.push([lerp(4.95, 8.9, t), 2.05 * Math.sqrt(Math.max(0.0, 1 - Math.pow(t, 1.7))) + 0.02]); }
      const spinner = PP.makeShell(ctx, "spinner", { profile: sprof, thickness: 0.08, tess: 72, gap: [-Math.PI / 2 - 0.9, 0.5], mat: M.mat("spinMat", { color: "#f7f8f9", spec: 0.5, power: 60, double: true }) });
      spinner.node.parent = nac; spinner.node.position.y = LS;
      const spinnerSolid = PP.makeShell(ctx, "spinnerFar", { profile: sprof, thickness: 0.05, tess: 36, mat: spinner.fullMat });
      spinnerSolid.node.setEnabled(false);
      PP.info(spinner.node, "허브", "날개 세 개가 붙는 중심. 안에 날개를 비트는 피치 구동 장치가 있다.");
      const blades = [];
      let bladeSerr = [];
      const serrMesh = (bl) => {
        const c = B.MeshBuilder.CreateCylinder("serration", { height: 0.36, diameterTop: 0, diameterBottom: 0.26, tessellation: 3 }, scene);
        c.scaling.z = 0.12; c.bakeCurrentTransformIntoVertices();
        c.material = M.mat("serrMat", { color: "#7d8690", spec: 0.3, double: true }); c.parent = bl; c.isPickable = false;
        for (const q of bladeSerr) {
          const ax = B.Vector3.Cross(B.Axis.Y, q.d), ang = Math.acos(clamp(q.d.y, -1, 1));
          const rq = ax.length() > 1e-6 ? B.Quaternion.RotationAxis(ax.normalize(), ang) : B.Quaternion.Identity();
          c.thinInstanceAdd(B.Matrix.Compose(B.Vector3.One(), rq, q.p.add(q.d.scale(0.14))));
        }
        PP.info(c, "뒷전 톱니 (세레이션)", "날개 뒤 가장자리에 붙인 톱니 모양 날. 공기가 날개 끝에서 떨어져 나갈 때 생기는 소음을 줄인다.");
      };
      const hubCast = B.MeshBuilder.CreateSphere("hubCasting", { diameter: 2.7, segments: 24 }, scene);
      hubCast.parent = rotor; hubCast.position.x = 6.2; hubCast.scaling.x = 0.85; hubCast.material = M.mat("hubCastMat", { color: "#7f8b96", metal: true });
      PP.info(hubCast, "허브 주물", "날개 세 장을 받치는 무거운 쇠 덩어리. 회전자가 받는 힘을 모두 견딘다. 바깥 덮개(스피너)를 잘라 안을 보이게 했다.");
      for (let k = 0; k < 3; k++) {
        const root = new B.TransformNode("bladeRoot", scene);
        root.parent = rotor; root.position.x = 6.2; root.rotation.x = (k * TAU) / 3;
        const pitch = new B.TransformNode("pitch", scene);
        pitch.parent = root;
        const bl = k === 0 ? makeBlade(ctx, 22, 1.55) : blades[0].getChildMeshes()[0].clone("blade" + k, null, true);
        if (k === 0) bladeSerr = bl.serr;
        bl.parent = pitch;
        serrMesh(bl);
        // 피치 구동 모터 + 작은 톱니 (날개 뿌리 안쪽)
        const pm = B.MeshBuilder.CreateCylinder("pitchMotor", { height: 0.9, diameter: 0.34, tessellation: 16 }, scene);
        pm.parent = root; pm.position.set(0.45, 1.05, 0.45); pm.material = M.mat("pitchMotorMat", { color: "#3d6e9a", spec: 0.4 });
        PP.info(pm, "피치 구동 모터", "날개 뿌리의 톱니 링을 돌려 날개의 각도를 바꾼다. 바람이 세면 날개를 비틀어 받는 힘을 줄이고, 비상시에는 날개를 바람과 나란히 세워 멈춘다.");
        const lr = B.MeshBuilder.CreateCylinder("receptor", { height: 0.05, diameter: 0.16, tessellation: 12 }, scene);
        lr.parent = bl; lr.position.set(0.1, 20.6, 0.2); lr.rotation.z = Math.PI / 2; lr.material = M.mat("receptorMat", { color: "#6b6f75", metal: true });
        PP.info(lr, "낙뢰 수신부", "날개 끝 가까이에 박힌 금속 단추. 벼락을 받아 날개 속 도선을 따라 땅으로 흘려보내 날개가 부서지지 않게 한다.");
        const pb = B.MeshBuilder.CreateTorus("pitchBearing", { diameter: 1.42, thickness: 0.16, tessellation: 40 }, scene);
        pb.position.y = 1.72; pb.material = M.mat("pbMat", { color: "#9aa4ae", metal: true }); pb.parent = root;
        PP.info(pb, "피치 베어링", "날개 뿌리를 허브에 붙이는 커다란 베어링. 이것을 돌려 날개의 각도(피치)를 바꾼다.");
        PP.info(bl, "날개 (블레이드)", "길이 50 ~ 100 m 의 유리 섬유 강화 플라스틱 날개. 단면이 비행기 날개 모양이라 바람이 지나며 양력이 생기고, 이 힘이 회전자를 돌린다. 뿌리 쪽은 많이, 끝 쪽은 적게 비틀려 있다.");
        blades.push(pitch);
      }
      const mainShaft = B.MeshBuilder.CreateCylinder("mainShaft", { height: 4.6, diameter: 0.7, tessellation: 24 }, scene);
      mainShaft.rotation.z = Math.PI / 2; mainShaft.position.x = 2.9; mainShaft.material = M.steel; mainShaft.parent = rotor;
      PP.info(mainShaft, "주축 (저속축)", "회전자와 함께 1분에 10 ~ 15 바퀴로 천천히 도는 굵은 축. 날개가 받은 큰 힘(토크)을 증속기로 전한다.");
      const bearing = B.MeshBuilder.CreateBox("bearing", { width: 1.0, height: 1.8, depth: 1.8 }, scene);
      bearing.parent = nac; bearing.position.set(3.6, LS - 0.1, 0); bearing.material = M.mat("bearMat", { color: "#3d6e9a", spec: 0.4 });
      PP.info(bearing, "주 베어링", "무거운 회전자를 받치면서 매끄럽게 돌게 한다.");
      function gear(r, teeth, th, mat) {
        const parts = [B.MeshBuilder.CreateCylinder("g", { height: th, diameter: 2 * r * 0.92, tessellation: 48 }, scene)];
        for (let i = 0; i < teeth; i++) {
          const a = (i / teeth) * TAU;
          const t = B.MeshBuilder.CreateBox("t", { width: (TAU * r) / teeth * 0.5, height: th, depth: r * 0.16 }, scene);
          t.position.set(Math.sin(a) * r, 0, Math.cos(a) * r); t.rotation.y = a;
          parts.push(t);
        }
        const g = B.Mesh.MergeMeshes(parts, true);
        g.bakeTransformIntoVertices(B.Matrix.RotationZ(Math.PI / 2));
        g.material = mat;
        return g;
      }
      const GR = 1.05, gr = 0.4, HSY = LS + GR + gr;
      const big = gear(GR, 32, 0.45, M.mat("gearMat", { color: "#d8a64a", metal: true }));
      big.parent = rotor; big.position.x = 0.9;
      const hs = new B.TransformNode("hs", scene);
      hs.parent = nac; hs.position.y = HSY;
      const pin = gear(gr, 12, 0.55, M.mat("pinMat", { color: "#e0763a", metal: true }));
      pin.parent = hs; pin.position.x = 0.9;
      const hsShaft = B.MeshBuilder.CreateCylinder("hsShaft", { height: 3.4, diameter: 0.3 }, scene);
      hsShaft.rotation.z = Math.PI / 2; hsShaft.position.x = -0.8; hsShaft.material = M.steel; hsShaft.parent = hs;
      const disc = B.MeshBuilder.CreateCylinder("brake", { height: 0.12, diameter: 1.3, tessellation: 32 }, scene);
      disc.rotation.z = Math.PI / 2; disc.position.x = -1.2; disc.material = M.mat("discMat", { color: "#c9cdd1", metal: true }); disc.parent = hs;
      const caliper = B.MeshBuilder.CreateBox("caliper", { width: 0.5, height: 0.4, depth: 0.5 }, scene);
      caliper.parent = nac; caliper.position.set(-1.2, HSY + 0.7, 0); caliper.material = M.mat("calMat", { color: "#c0392b" });
      PP.info(big, "증속기의 큰 톱니바퀴", "느리게 도는 주축에 붙어 있다. 이빨 수가 많은 큰 바퀴가 작은 바퀴를 돌리면 작은 바퀴는 이빨 수의 비만큼 빨리 돈다. 실제 증속기는 유성 기어 등 여러 단을 거쳐 약 100배로 빠르게 한다(화면은 3.5배).");
      PP.info(pin, "증속기의 작은 톱니바퀴", "큰 바퀴에 물려 빠르게 돈다. 회전 방향은 반대가 된다.");
      PP.info(hsShaft, "고속축", "증속기에서 나와 1분에 1000 ~ 1800 바퀴로 빠르게 돌며 발전기를 돌린다.");
      PP.info(disc, "브레이크 원판", "정비할 때나 바람이 너무 셀 때 회전을 멈춘다.");
      // 1단: 유성 기어 (링 기어 고정, 유성 캐리어가 주축과 함께 돌고, 가운데 태양 기어가 빨리 돈다)
      const PX = 2.25, RR = 1.22, RP = 0.42, RS = RR - 2 * RP;
      const ringG = new B.TransformNode("ringGear", scene); ringG.parent = nac; ringG.position.set(PX, LS, 0);
      const ringM = M.mat("ringGearMat", { color: "#9aa4ae", metal: true, double: true });
      const rg = B.MeshBuilder.CreateTorus("ringGearBody", { diameter: 2 * RR + 0.3, thickness: 0.3, tessellation: 64 }, scene); rg.rotation.z = Math.PI / 2; rg.parent = ringG; rg.material = ringM;
      const rt = B.MeshBuilder.CreateBox("ringTooth", { width: 0.4, height: 0.16, depth: 0.09 }, scene); rt.parent = ringG; rt.material = ringM;
      for (let i = 0; i < 44; i++) rt.thinInstanceAdd(B.Matrix.Translation(0, RR + 0.02, 0).multiply(B.Matrix.RotationX((i / 44) * TAU)));
      PP.info(rg, "링 기어 (유성 기어 1단)", "안쪽에 이빨이 난 고정된 큰 고리. 주축과 함께 도는 유성 캐리어가 작은 유성 기어들을 이 고리 안에서 굴리면, 가운데 태양 기어가 몇 배 빨리 돈다. 실제 증속기는 이런 단을 두세 번 거쳐 약 100 배로 빠르게 한다.");
      const carrier = new B.TransformNode("carrier", scene); carrier.parent = rotor; carrier.position.x = PX;
      const cplate = B.MeshBuilder.CreateCylinder("carrierPlate", { height: 0.1, diameter: 2 * (RS + RP) + 0.5, tessellation: 40 }, scene);
      cplate.rotation.z = Math.PI / 2; cplate.position.x = 0.3; cplate.parent = carrier; cplate.material = M.darkSteel;
      PP.info(cplate, "유성 캐리어", "주축에 붙어 회전자와 같은 빠르기로 돈다. 유성 기어 세 개의 축을 붙잡고 있다.");
      const planets = [];
      for (let k = 0; k < 3; k++) {
        const pn = new B.TransformNode("planetNode", scene); pn.parent = carrier; pn.rotation.x = (k * TAU) / 3;
        const pg = gear(RP, 13, 0.36, M.mat("planetMat", { color: "#d8a64a", metal: true })); pg.parent = pn; pg.position.y = RS + RP;
        PP.info(pg, "유성 기어", "링 기어 안쪽을 따라 굴러가며 스스로도 돈다. 마치 행성이 태양 둘레를 돌며 자전하는 것 같아 이런 이름이 붙었다.");
        planets.push(pg);
      }
      const sunG = new B.TransformNode("sunGear", scene); sunG.parent = nac; sunG.position.set(PX, LS, 0);
      const sg = gear(RS, 10, 0.4, M.mat("sunGearMat", { color: "#e0763a", metal: true })); sg.parent = sunG;
      PP.info(sg, "태양 기어", "유성 기어들 가운데에 물린 작은 기어. 주축보다 약 (1 + 링 반지름/태양 반지름) 배 빨리 돈다.");
      const gbox = B.MeshBuilder.CreateBox("gbox", { width: 2.6, height: 3.4, depth: 2.9 }, scene);
      gbox.parent = nac; gbox.position.set(1.4, (LS + HSY) / 2 - 0.1, 0);
      gbox.material = M.mat("gboxGlass", { color: "#a8d4f0", alpha: 0.16 }); gbox.metadata = { noShadow: true, noOcclude: true };
      PP.info(gbox, "증속기 (기어박스)", "톱니바퀴로 회전을 빠르게 하는 장치. 발전기는 빨리 돌수록 같은 크기에서 큰 기전력을 낸다(ε = NBAω).");
      const gen = PP.makeGenerator(ctx, { length: 3.0, radius: 1.12, poles: 4, parent: nac, position: V3(-3.7, HSY, 0), gap: NGAP, turns: 2, shaftLen: 3.8 });
      const conv = B.MeshBuilder.CreateBox("conv", { width: 1.2, height: 2.2, depth: 2.2 }, scene);
      conv.parent = nac; conv.position.set(-6.0, -0.4, 0); conv.material = M.mat("convMat", { color: "#5a6b78", spec: 0.3 });
      PP.info(conv, "전력 변환 장치", "바람에 따라 발전기 회전수가 달라져도 전기를 일정한 60 Hz 교류로 바꾸어 전력망에 보낸다.");
      // 풍향·풍속계
      const mast = B.MeshBuilder.CreateCylinder("mast", { height: 1.4, diameter: 0.08 }, scene);
      mast.parent = nac; mast.position.set(-5.4, 2.8, 0); mast.material = M.steel;
      const anem = new B.TransformNode("anem", scene);
      anem.parent = nac; anem.position.set(-5.4, 3.5, 0);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * TAU;
        const arm = B.MeshBuilder.CreateBox("aarm", { width: 0.6, height: 0.04, depth: 0.04 }, scene);
        arm.position.set(0.3 * Math.cos(a), 0, 0.3 * Math.sin(a)); arm.rotation.y = -a; arm.parent = anem; arm.material = M.steel;
        const cup = B.MeshBuilder.CreateSphere("cup", { diameter: 0.24, slice: 0.5 }, scene);
        cup.position.set(0.6 * Math.cos(a), 0, 0.6 * Math.sin(a)); cup.rotation.z = Math.PI / 2; cup.rotation.y = -a; cup.parent = anem;
        cup.material = M.mat("cupMat", { color: "#222", double: true });
      }
      PP.info(mast, "풍향·풍속계", "바람의 세기와 방향을 재어 요 구동 장치와 피치 제어에 알려 준다.");

      // 이름표 (나셀 기준)
      const L = (t, p, o = {}) => ctx.label(t, p, Object.assign({ node: nac, maxDist: 75 }, o));
      L("허브·날개", V3(7.6, 2.6, 0));
      L("주축 (저속)", V3(2.9, LS + 0.6, 1.1));
      L("증속기", V3(0.9, HSY + 1.4, 1.0), { cls: "val" });
      L("유성 기어", V3(PX, LS - 1.6, 1.2));
      L("피치 모터", V3(6.6, LS + 1.5, 0.6));
      L("고속축·브레이크", V3(-1.2, HSY + 1.3, 1.1));
      L("발전기", V3(-3.7, HSY + 1.5, 0.8), { cls: "big" });
      L("전력 변환기", V3(-6.0, 1.0, 1.1));
      L("풍향·풍속계", V3(-5.4, 4.2, 0));
      ctx.label("타워", V3(2.4, 26, -1.5));
      ctx.label("사다리·케이블", V3(-1.0, 12, -0.4), { maxDist: 90 });
      ctx.label("정비용 승강기", V3(0.1, 19.2, 0.8), { maxDist: 90 });

      // 멀리 있는 풍력기들 — 같은 모델(날개·나셀·스피너·타워)을 복제
      const far = [];
      const farNac = PP.makeShell(ctx, "farNac", { profile: [[-7.6, 0.35], [-7.45, 1.45], [-7.05, 2.0], [-6.4, 2.25], [3.0, 2.25], [3.9, 2.08], [4.55, 1.65], [4.85, 1.0]], thickness: 0.1, mat: nacMat, tess: 48, squash: { a: 1.0, b: 1.12, n: 4.5 } });
      const farNacMesh = farNac.shell;
      const farSpin = spinnerSolid; farSpin.node.setEnabled(true);
      const farSpinMesh = farSpin.shell;
      const bladeSrc = blades[0].getChildMeshes()[0];
      for (const [x, z, sc] of [[-75, 95, 1], [15, 135, 1.05], [90, 85, 0.95], [-140, 30, 1], [140, 150, 1.1], [-30, 200, 1]]) {
        const gy = terrainH(x, z);
        const root = new B.TransformNode("farRoot", scene); root.position.set(x, gy, z); root.scaling.setAll(sc);
        const tw = far.length === 0 ? tower : tower.createInstance("farTower"); tw.parent = root;
        const fl = flanges.createInstance("farFlange"); fl.parent = root;
        const fy = new B.TransformNode("farYaw", scene); fy.parent = root; fy.position.y = H;
        const fn = new B.TransformNode("farNacNode", scene); fn.parent = fy; fn.position.y = 2.3;
        if (!far.length) farNac.node.parent = fn; else farNacMesh.createInstance("fn").parent = fn;
        const fr = new B.TransformNode("farRotor", scene); fr.parent = fn; fr.position.y = LS;
        if (!far.length) farSpin.node.parent = fr; else farSpinMesh.createInstance("fs").parent = fr;
        for (let k = 0; k < 3; k++) {
          const br = new B.TransformNode("fbr", scene); br.parent = fr; br.position.x = 6.2; br.rotation.x = (k * TAU) / 3;
          const bi = bladeSrc.createInstance("fb" + k); bi.parent = br;
        }
        for (const m of root.getChildMeshes()) m.isPickable = false;
        far.push({ fr, fy, ph: Math.random() * TAU, sp: 0.85 + Math.random() * 0.3 });
      }

      /* ── 해상 풍력 단지: 재킷 기초 · 전이 부재 · 해상 변전소 ── */
      const ocean = PP.makeWater(ctx, { x0: -300, x1: 300, z0: -300, z1: -188, nx: 150, nz: 40, level: 0.4, deep: "#0b3f63", shallow: "#1f7fa0", alpha: 0.95,
        waves: [{ dir: [0.3, 1], A: 0.35, L: 16, T: 4.2 }, { dir: [-0.6, 0.8], A: 0.18, L: 8, T: 3 }, { dir: [1, 0.2], A: 0.08, L: 3.5, T: 1.9, phase: 2 }] });
      ocean.mesh.isPickable = true;
      PP.info(ocean.mesh, "바다", "바다 위는 막힌 것이 없어 바람이 세고 고르다. 그래서 해상 풍력은 같은 크기의 육상 풍력보다 전기를 더 많이 만든다.");
      const jacketM = M.mat("jacketMat", { color: "#e2b12f", metal: true }), jp = [];
      const jacket = (() => {
        const parts = [], top = 4, bot = -14, w0 = 4.5, w1 = 2.2;
        const corner = (sx, sz, y) => { const w = lerp(w0, w1, (y - bot) / (top - bot)); return V3(sx * w, y, sz * w); };
        const C4 = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
        for (const [sx, sz] of C4) parts.push(B.MeshBuilder.CreateTube("jl", { path: [corner(sx, sz, bot), corner(sx, sz, top)], radius: 0.28 }, scene));
        for (let y = bot; y < top; y += 4.5) for (let k = 0; k < 4; k++) {
          const [ax, az] = C4[k], [bx2, bz2] = C4[(k + 1) % 4];
          parts.push(B.MeshBuilder.CreateTube("jx", { path: [corner(ax, az, y), corner(bx2, bz2, Math.min(top, y + 4.5))], radius: 0.12 }, scene));
          parts.push(B.MeshBuilder.CreateTube("jx", { path: [corner(bx2, bz2, y), corner(ax, az, Math.min(top, y + 4.5))], radius: 0.12 }, scene));
        }
        const tp = B.MeshBuilder.CreateCylinder("tp", { height: 3, diameter: 4.6, tessellation: 32 }, scene); tp.position.y = top + 1.5; parts.push(tp);
        const deck = B.MeshBuilder.CreateBox("tpDeck", { width: 7, height: 0.3, depth: 7 }, scene); deck.position.y = top + 2.6; parts.push(deck);
        const m = B.Mesh.MergeMeshes(parts, true); m.material = jacketM; return m;
      })();
      jacket.position.y = -500;
      PP.info(jacket, "재킷 기초", "바다 밑바닥에 다리 넷을 박고 격자로 엮은 철골 기초. 물이 깊은 곳(30 ~ 60 m)에 쓴다. 노란 전이 부재 위에 타워를 세우고, 배를 댈 수 있는 사다리와 작업대가 있다.");
      const offshore = [];
      for (const [x, z] of [[-90, -235], [-20, -250], [50, -240], [120, -262], [-150, -262], [10, -290]]) {
        const root = new B.TransformNode("offRoot", scene); root.position.set(x, 0, z); root.scaling.setAll(1.15);
        const j = jacket.createInstance("jacket"); j.parent = root; j.position.y = 0;
        const tw = tower.createInstance("offTower"); tw.parent = root; tw.position.y = 7.2;
        const fy = new B.TransformNode("offYaw", scene); fy.parent = root; fy.position.y = H + 7.2;
        const fn = new B.TransformNode("offNac", scene); fn.parent = fy; fn.position.y = 2.3;
        farNacMesh.createInstance("on").parent = fn;
        const fr = new B.TransformNode("offRotor", scene); fr.parent = fn; fr.position.y = LS;
        farSpinMesh.createInstance("os").parent = fr;
        for (let k = 0; k < 3; k++) { const br = new B.TransformNode("obr", scene); br.parent = fr; br.position.x = 6.2; br.rotation.x = (k * TAU) / 3; const bi = bladeSrc.createInstance("ob" + k); bi.parent = br; }
        for (const m of root.getChildMeshes()) if (m !== j) m.isPickable = false;
        j.isPickable = true;
        offshore.push(root);
        far.push({ fr, fy, ph: Math.random() * TAU, sp: 1.0 + Math.random() * 0.2 });
      }
      { const op = [];
        const pl = B.MeshBuilder.CreateBox("osPlat", { width: 16, height: 6, depth: 12 }, scene); pl.position.y = 14; op.push(pl);
        for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const l = B.MeshBuilder.CreateCylinder("osLeg", { height: 26, diameter: 1.4 }, scene); l.position.set(sx * 6, -1, sz * 4.5); op.push(l); }
        const heli = B.MeshBuilder.CreateCylinder("helipad", { height: 0.4, diameter: 10, tessellation: 32 }, scene); heli.position.set(4, 17.4, 0); op.push(heli);
        const osm = B.Mesh.MergeMeshes(op, true); osm.position.set(30, 0, -205); osm.material = M.mat("osMat", { color: "#dfe3e6", spec: 0.3 });
        PP.info(osm, "해상 변전소", "해상 풍력기들이 보낸 전기를 모아 전압을 높인 뒤 바다 밑 케이블로 육지에 보낸다. 위에는 헬기 착륙장이 있다."); }
      ctx.label("해상 풍력 (재킷 기초)", V3(-20, 70, -250), { cls: "big" });
      ctx.label("해상 변전소", V3(30, 22, -205));

      /* ── 날개 단면에서 양력이 생기는 원리 (크게 키운 모형) ── */
      const AF = V3(-14, 4.2, -30);                    // 모형 중심
      const afPed = B.MeshBuilder.CreateBox("afPed", { width: 18, height: 2.2, depth: 4 }, scene); afPed.position.set(AF.x, 1.1, AF.z); afPed.material = M.mat("afPedMat", { color: "#2c3a48", spec: 0.3 });
      const afBack = B.MeshBuilder.CreatePlane("afBack", { width: 18, height: 11 }, scene); afBack.position.set(AF.x, AF.y + 3.0, AF.z + 1.9); afBack.material = M.mat("afBackMat", { color: "#1d4466", spec: 0 }); afBack.isPickable = false;
      PP.info(afPed, "날개 단면 모형", "날개를 날개 뿌리에서 끝 쪽으로 70 % 되는 곳에서 잘라 크게 키운 단면. 이 단면이 받는 바람과 힘을 화살표로 보인다.");
      const afNode = new B.TransformNode("afNode", scene); afNode.position.copyFrom(AF).addInPlaceFromFloats(0, 2.4, 0);
      const CH = 6.0, afPoly = [];
      for (let k = 0; k < 60; k++) { const [xa, ya] = naca(k / 60, 0.2, 0.05, 0.4); afPoly.push([(xa - 0.3) * CH, ya * CH]); }
      const afE = PP.extrudeXY(scene, "airfoil", afPoly, -1.2, 1.2, M.mat("afMat", { color: "#f4f6f8", spec: 0.5 }), M.mat("afCap", { color: "#ffd9a0", spec: 0.3, emissive: "#3a2a10" }));
      const afMesh = B.Mesh.MergeMeshes([afE.side, afE.cap], true, true); afMesh.parent = afNode;
      PP.info(afMesh, "날개 단면 (날개꼴)", "위가 볼록하고 아래가 평평한 모양. 바람이 위쪽을 더 빠르게 돌아 지나가 위쪽 압력이 낮아지고, 날개는 압력이 낮은 쪽으로 밀린다 — 이것이 양력이다. 양력의 한 성분이 날개를 회전 방향으로 끌어 회전자를 돌린다.");
      // 흐르는 공기 알갱이
      const NA = 320, afDot = B.MeshBuilder.CreateSphere("afFlow", { diameter: 0.16, segments: 6 }, scene);
      afDot.material = M.mat("afFlowMat", { color: "#e9f6ff", unlit: true }); afDot.isPickable = false; afDot.alwaysSelectAsActiveMesh = true; afDot.metadata = { noShadow: true };
      if (ctx.glow) ctx.glow.addExcludedMesh(afDot);
      const afBuf = new Float32Array(16 * NA), afQ = [];
      for (let i = 0; i < NA; i++) { afQ.push({ s: lerp(-8, 8, Math.random()), h: lerp(-4.2, 4.2, Math.random()) }); afBuf[i * 16 + 15] = 1; }
      afDot.thinInstanceSetBuffer("matrix", afBuf, 16, false);
      // 화살표
      const arrow = (name, col) => {
        const n = new B.TransformNode(name, scene), m = M.mat(name + "M", { color: col, unlit: true });
        const sh = B.MeshBuilder.CreateCylinder(name + "S", { height: 1, diameter: 0.16 }, scene); sh.parent = n; sh.material = m;
        const hd = B.MeshBuilder.CreateCylinder(name + "H", { height: 0.55, diameterTop: 0, diameterBottom: 0.5 }, scene); hd.parent = n; hd.material = m;
        for (const q of [sh, hd]) { q.isPickable = false; q.metadata = { noShadow: true }; }
        return { n, sh, hd, set(from, vec) {
          const L = vec.length(); n.setEnabled(L > 0.05); if (L <= 0.05) return;
          const d = vec.scale(1 / L), ax = B.Vector3.Cross(B.Axis.Y, d), ang = Math.acos(clamp(d.y, -1, 1));
          n.position.copyFrom(from); n.rotationQuaternion = ax.length() > 1e-6 ? B.Quaternion.RotationAxis(ax.normalize(), ang) : (d.y > 0 ? B.Quaternion.Identity() : B.Quaternion.RotationAxis(B.Axis.X, Math.PI));
          const sl = Math.max(0.01, L - 0.55); sh.scaling.y = sl; sh.position.y = sl / 2; hd.position.y = sl + 0.27;
        } };
      };
      const aWind = arrow("aWind", "#58b6ff"), aMove = arrow("aMove", "#b8c2cc"), aRel = arrow("aRel", "#ffffff"), aLift = arrow("aLift", "#5dff8a"), aDrive = arrow("aDrive", "#ffd23f");
      const MD = { maxDist: 55 };
      const tWind = ctx.label("바람 v", V3(0, 0, 0), { cls: "cool", ...MD }), tMove = ctx.label("날개가 움직이는 쪽", V3(0, 0, 0), MD), tRel = ctx.label("날개가 느끼는 바람 W", V3(0, 0, 0), MD);
      const tLift = ctx.label("양력", V3(0, 0, 0), { cls: "val", ...MD }), tDrive = ctx.label("회전시키는 힘", V3(0, 0, 0), { cls: "val", ...MD });
      const tLow = ctx.label("압력 낮음 (−)", V3(0, 0, 0), { cls: "cool", ...MD }), tHigh = ctx.label("압력 높음 (+)", V3(0, 0, 0), { cls: "hot", ...MD });
      ctx.label("날개 단면에서 생기는 양력", V3(AF.x, AF.y + 9.2, AF.z), { cls: "big", maxDist: 90 });

      /* ── 날개 속 구조 (잘라 낸 날개 토막) ── */
      const BS = V3(10, 3.4, -30);
      const bsPed = B.MeshBuilder.CreateBox("bsPed", { width: 9, height: 1.6, depth: 4 }, scene); bsPed.position.set(BS.x, 0.8, BS.z); bsPed.material = afPed.material;
      { const n = new B.TransformNode("bladeSec", scene); n.position.copyFrom(BS).addInPlaceFromFloats(0, 1.3, 0);
        const C2 = 6.4, outer = [], inner = [];
        for (let k = 0; k < 60; k++) { const [xa, ya] = naca(k / 60, 0.24, 0.035, 0.4); outer.push([(xa - 0.35) * C2, ya * C2]); }
        const shell = PP.extrudeXY(scene, "bsShell", outer, -1.6, 1.6, M.mat("bsShellMat", { color: "#f4f6f8", alpha: 0.28, spec: 0.6 }), M.mat("bsShellCap", { color: "#eef2f5", alpha: 0.85 }));
        for (const m of [shell.side, shell.cap]) { m.parent = n; m.metadata = { noShadow: true, noOcclude: true }; }
        PP.info(shell.side, "날개 겉껍질", "유리 섬유를 수지로 굳힌 얇은 껍질. 가벼우면서 매끈한 날개꼴 모양을 지킨다. 껍질 사이에 가벼운 발사 나무·폼을 넣어(샌드위치) 휘지 않게 한다.");
        const yTop = (x) => { let best = 0; for (const [px, py] of outer) if (Math.abs(px - x) < 0.25 && py > best) best = py; return best; };
        const yBot = (x) => { let best = 0; for (const [px, py] of outer) if (Math.abs(px - x) < 0.25 && py < best) best = py; return best; };
        const capM = M.mat("sparCap", { color: "#2b2f36", spec: 0.6 }), webM = M.mat("shearWeb", { color: "#d8b46a", spec: 0.2 });
        for (const [y, nm] of [[yTop(-0.2) - 0.12, "위"], [yBot(-0.2) + 0.12, "아래"]]) { const c = B.MeshBuilder.CreateBox("sparCap", { width: 1.8, height: 0.2, depth: 3.2 }, scene); c.position.set(-0.2, y, 0); c.parent = n; c.material = capM;
          PP.info(c, "스파 캡 (탄소 섬유)", "날개 위아래 안쪽에 붙인 두꺼운 띠. 탄소 섬유나 유리 섬유를 여러 겹 쌓아, 바람에 날개가 휘려 할 때 가장 큰 힘(인장·압축)을 견딘다."); }
        for (const x of [-1.0, 0.6]) { const h = yTop(x) - yBot(x) - 0.3; const w = B.MeshBuilder.CreateBox("shearWeb", { width: 0.14, height: h, depth: 3.2 }, scene); w.position.set(x, (yTop(x) + yBot(x)) / 2, 0); w.parent = n; w.material = webM;
          PP.info(w, "전단 웹", "위아래 스파 캡을 잇는 세로 벽. 건물의 H형 철골처럼 날개를 튼튼한 상자 모양(박스 빔)으로 만든다."); }
        const le = B.MeshBuilder.CreateBox("leTape", { width: 0.18, height: 0.5, depth: 3.22 }, scene); le.position.set(-0.35 * C2 + 0.08, 0.05, 0); le.parent = n; le.material = M.mat("leTapeMat", { color: "#8a96a2", spec: 0.3 });
        PP.info(le, "앞전 보호층", "빗방울·모래에 날개 앞쪽 가장자리가 깎이지 않게 붙인 질긴 보호층. 날개 끝은 시속 300 km 넘게 움직여 빗방울도 큰 충격이 된다.");
        const cond = B.MeshBuilder.CreateCylinder("lightningCond", { height: 3.2, diameter: 0.08 }, scene); cond.rotation.x = Math.PI / 2; cond.position.set(1.6, 0.05, 0); cond.parent = n; cond.material = M.mat("condMat", { color: "#c8773a", metal: true });
        PP.info(cond, "피뢰 도선", "날개 끝 낙뢰 수신부에서 받은 벼락을 날개 뿌리·타워를 거쳐 땅으로 흘려보내는 구리선.");
      }
      ctx.label("날개 속 구조 (자른 토막)", V3(BS.x, BS.y + 4.8, BS.z), { cls: "big", maxDist: 90 });
      ctx.label("스파 캡", V3(BS.x - 0.2, BS.y + 3.3, BS.z - 1.6), { cls: "val", maxDist: 40 });
      ctx.label("전단 웹", V3(BS.x + 0.6, BS.y + 1.6, BS.z - 1.6), { maxDist: 40 });

      // 바람 알갱이 (줄무늬)
      const NW = 520;
      const wMesh = B.MeshBuilder.CreateSphere("windDot", { diameter: 1, segments: 6 }, scene);
      wMesh.material = M.mat("windDotMat", { color: "#ffffff", unlit: true });
      wMesh.material.alpha = 0.75;
      wMesh.isPickable = false; wMesh.alwaysSelectAsActiveMesh = true; wMesh.metadata = { noShadow: true };
      const wBuf = new Float32Array(16 * NW), wp = [];
      const SPAN = 80, RV = 21;
      for (let i = 0; i < NW; i++) {
        const r = Math.sqrt(Math.random()) * RV * 1.7, a = Math.random() * TAU;
        wp.push({ s: -SPAN + Math.random() * 2 * SPAN, u: r * Math.cos(a), h: r * Math.sin(a) });
        wBuf[i * 16 + 15] = 1;
      }
      wMesh.thinInstanceSetBuffer("matrix", wBuf, 16, false);

      // 날개 끝 소용돌이(팁 보텍스): 날개 끝이 지나간 자리가 나선을 그리며 바람에 실려 간다
      const NT = 900, tipBuf = new Float32Array(16 * NT), tips = [];
      const tipMesh = B.MeshBuilder.CreateSphere("tipVortex", { diameter: 1, segments: 6 }, scene);
      tipMesh.material = M.mat("tipMat", { color: "#e9f6ff", unlit: true }); tipMesh.material.alpha = 0.55; tipMesh.material.disableDepthWrite = true;
      tipMesh.isPickable = false; tipMesh.alwaysSelectAsActiveMesh = true; tipMesh.metadata = { noShadow: true };
      for (let i = 0; i < NT; i++) tipBuf[i * 16 + 15] = 1;
      tipMesh.thinInstanceSetBuffer("matrix", tipBuf, 16, false);
      if (ctx.glow) ctx.glow.addExcludedMesh(tipMesh);
      // 풍력 단지: 자갈 정비로 · 크레인 마당 · 변전소 · 기상 관측탑
      const gravelT = new B.DynamicTexture("wGravel", 256, scene, true);
      { const g = gravelT.getContext(); g.fillStyle = "#b9b2a4"; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 5000; i++) { const v = 130 + Math.random() * 90; g.fillStyle = `rgb(${v},${v * 0.96},${v * 0.9})`; g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); } gravelT.update(); }
      gravelT.uScale = 1; gravelT.vScale = 30;
      const gravM = M.mat("wGravelMat", { color: "#ffffff", spec: 0.02 }); gravM.diffuseTexture = gravelT;
      const roadTo = (ax, az, bx, bz, w = 4) => {
        const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 3), L = [], R = [];
        const dx = bx - ax, dz = bz - az, ln = Math.hypot(dx, dz), px = -dz / ln, pz = dx / ln;
        for (let i = 0; i <= n; i++) { const t = i / n, x = lerp(ax, bx, t), z = lerp(az, bz, t);
          L.push(V3(x + px * w / 2, terrainH(x + px * w / 2, z + pz * w / 2) + 0.08, z + pz * w / 2)); R.push(V3(x - px * w / 2, terrainH(x - px * w / 2, z - pz * w / 2) + 0.08, z - pz * w / 2)); }
        const r = B.MeshBuilder.CreateRibbon("farmRoad", { pathArray: [L, R] }, scene); r.material = gravM; r.isPickable = false; r.receiveShadows = true; r.metadata = { noShadow: true };
      };
      const pad = B.MeshBuilder.CreateGround("cranePad", { width: 16, height: 12 }, scene); pad.position.set(10, 0.05, 2); pad.material = gravM; pad.isPickable = false; pad.metadata = { noShadow: true };
      PP.info(pad, "크레인 작업장", "풍력기를 세우거나 날개를 갈아 끼울 때 대형 크레인이 서는 다진 자갈 마당.");
      roadTo(10, -4, 55, -55); roadTo(55, -55, 120, -60);
      for (const [x, z] of [[-75, 95], [15, 135], [90, 85], [-140, 30], [140, 150], [-30, 200]]) roadTo(x * 0.55, z * 0.55, x, z);
      roadTo(0, 8, -41, 52); roadTo(0, 8, 8, 74); roadTo(0, 8, 50, 47);
      // 변전소
      const ssx = 55, ssz = -55;
      const yard = B.MeshBuilder.CreateGround("ssYard", { width: 26, height: 20 }, scene); yard.position.set(ssx, 0.06, ssz); yard.material = gravM; yard.isPickable = false; yard.metadata = { noShadow: true };
      for (let i = 0; i < 2; i++) { const t = B.MeshBuilder.CreateBox("ssTrafo", { width: 4, height: 3.4, depth: 3 }, scene); t.position.set(ssx - 4 + i * 8, 1.7, ssz + 2); t.material = M.mat("trafoMat", { color: "#6f8a6a", spec: 0.25 });
        const rad = B.MeshBuilder.CreateBox("ssRad", { width: 0.2, height: 2.6, depth: 2.6 }, scene); rad.position.set(ssx - 6.2 + i * 8, 1.6, ssz + 2); rad.material = M.mat("finMat", {});
        PP.info(t, "변전소 주변압기", "단지 안 풍력기들이 보낸 전기(약 35 kV)를 154 kV 로 올려 전력망에 보낸다."); }
      const gp = [];
      for (const x of [ssx - 9, ssx + 9]) for (const z of [ssz - 5, ssz + 7]) { const c = B.MeshBuilder.CreateBox("gantryCol", { width: 0.4, height: 10, depth: 0.4 }, scene); c.position.set(x, 5, z); gp.push(c); }
      for (const z of [ssz - 5, ssz + 7]) { const b = B.MeshBuilder.CreateBox("gantryBeam", { width: 18.4, height: 0.4, depth: 0.4 }, scene); b.position.set(ssx, 10, z); gp.push(b); }
      const gantry = B.Mesh.MergeMeshes(gp, true); gantry.material = M.steel;
      const ctrl = B.MeshBuilder.CreateBox("ssControl", { width: 7, height: 3.6, depth: 4.5 }, scene); ctrl.position.set(ssx + 6, 1.8, ssz - 6.5); ctrl.material = M.mat("ssCtrlMat", { color: "#dfe3e6", spec: 0.2 });
      PP.info(ctrl, "단지 제어소", "풍력기 수십 대를 원격으로 감시하고 조종하는 건물.");
      const fparts = [];
      for (const [ax, az, bx, bz] of [[-13, -10, 13, -10], [13, -10, 13, 10], [13, 10, -13, 10], [-13, 10, -13, -10]]) {
        const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 3);
        for (let i = 0; i <= n; i++) { const t = i / n; const fp = B.MeshBuilder.CreateBox("fp", { width: 0.08, height: 2, depth: 0.08 }, scene); fp.position.set(ssx + lerp(ax, bx, t), 1, ssz + lerp(az, bz, t)); fparts.push(fp); }
        for (const hy of [0.4, 1.9]) fparts.push(B.MeshBuilder.CreateTube("fr", { path: [V3(ssx + ax, hy, ssz + az), V3(ssx + bx, hy, ssz + bz)], radius: 0.03 }, scene));
      }
      const fence = B.Mesh.MergeMeshes(fparts, true); fence.material = M.mat("fenceMat", { color: "#7f8a90", metal: true }); fence.isPickable = false;
      PP.info(gantry, "변전소", "풍력 단지의 전기를 모아 전압을 높이고 송전선에 내보내는 시설.");
      // 기상 관측탑 (격자 탑 + 여러 높이의 풍속계)
      const mx = -24, mz = 22, MH = 44;
      const mp = [];
      const legs = [[0.8, 0], [-0.4, 0.69], [-0.4, -0.69]];
      for (const [lx, lz] of legs) mp.push(B.MeshBuilder.CreateTube("mLeg", { path: [V3(mx + lx, 0, mz + lz), V3(mx + lx * 0.6, MH, mz + lz * 0.6)], radius: 0.05 }, scene));
      for (let y = 2; y < MH; y += 2) { const k = 1 - 0.4 * (y / MH); for (let i = 0; i < 3; i++) { const [ax, az] = legs[i], [bx, bz] = legs[(i + 1) % 3]; mp.push(B.MeshBuilder.CreateTube("mBrace", { path: [V3(mx + ax * k, y, mz + az * k), V3(mx + bx * k, y + 2, mz + bz * k)], radius: 0.025 }, scene)); } }
      for (const y of [20, 32, MH - 0.5]) { const bm = B.MeshBuilder.CreateBox("mBoom", { width: 3, height: 0.06, depth: 0.06 }, scene); bm.position.set(mx + 1.7, y, mz); mp.push(bm); }
      const mast2 = B.Mesh.MergeMeshes(mp.filter(Boolean), true); mast2.material = M.mat("mastMat", { color: "#d64a3a", metal: true });
      PP.info(mast2, "기상 관측탑", "여러 높이에 풍속계·풍향계를 달아 바람이 높이에 따라 어떻게 달라지는지 잰다. 풍력 단지를 짓기 전에 1 년 넘게 바람을 재어 발전량을 미리 계산한다.");
      const mCups = [];
      for (const y of [20, 32, MH - 0.5]) { const c = new B.TransformNode("mCup", scene); c.position.set(mx + 3.1, y + 0.2, mz);
        for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; const cup = B.MeshBuilder.CreateSphere("mc", { diameter: 0.22, slice: 0.5 }, scene); cup.parent = c; cup.position.set(0.3 * Math.cos(a), 0, 0.3 * Math.sin(a)); cup.rotation.z = Math.PI / 2; cup.rotation.y = -a; cup.material = M.mat("cupMat", { color: "#222", double: true }); }
        mCups.push(c); }
      ctx.label("기상 관측탑", V3(mx, MH + 1.5, mz));
      ctx.label("변전소", V3(ssx, 11.5, ssz));

      /* ── 4차 정밀화: 베츠 한계 흐름관 · 직접 구동 발전기 · 기초 단면 ── */
      const MD4 = { maxDist: 46 };
      const mkArrow = (name, col, dia = 0.14) => {
        const n = new B.TransformNode(name, scene), m = M.mat(name + "M", { color: col, unlit: true });
        const sh = B.MeshBuilder.CreateCylinder(name + "S", { height: 1, diameter: dia }, scene); sh.parent = n; sh.material = m;
        const hd = B.MeshBuilder.CreateCylinder(name + "H", { height: dia * 3.4, diameterTop: 0, diameterBottom: dia * 3 }, scene); hd.parent = n; hd.material = m;
        for (const q of [sh, hd]) { q.isPickable = false; q.metadata = { noShadow: true }; }
        return { n, set(from, vec) {
          const Ln = vec.length(); n.setEnabled(Ln > 0.05); if (Ln <= 0.05) return;
          const d = vec.scale(1 / Ln), ax = B.Vector3.Cross(B.Axis.Y, d), ang = Math.acos(clamp(d.y, -1, 1));
          n.position.copyFrom(from); n.rotationQuaternion = ax.length() > 1e-6 ? B.Quaternion.RotationAxis(ax.normalize(), ang) : (d.y > 0 ? B.Quaternion.Identity() : B.Quaternion.RotationAxis(B.Axis.X, Math.PI));
          const hl = dia * 3.4, sl = Math.max(0.01, Ln - hl); sh.scaling.y = sl; sh.position.y = sl / 2; hd.position.y = sl + hl / 2; } };
      };

      // (1) 베츠 한계: 회전면 앞뒤로 바람이 느려지며 흐름관이 넓어진다
      const betz = (() => {
        const bx = -40, bz = -30, by = Math.max(0, terrainH(bx, bz)), C = V3(bx, by + 6.9, bz);
        const XL = 9, RD = 1.6;
        const ped = B.MeshBuilder.CreateBox("btPed", { width: 2 * XL + 2, height: 1.4, depth: 6 }, scene); ped.position.set(bx, by + 0.7, bz); ped.material = afPed.material;
        PP.info(ped, "베츠 한계 모형", "풍력기 회전면을 지나는 바람의 흐름관을 옆에서 본 모형. 바람이 날개에 에너지를 넘겨주면 느려지고, 느려진 공기는 같은 양이 지나가려고 옆으로 넓게 퍼진다.");
        const back = B.MeshBuilder.CreatePlane("btBack", { width: 2 * XL + 2, height: 9.6 }, scene); back.position.set(bx, C.y - 0.2, bz + 2.6); back.material = afBack.material; back.isPickable = false;
        const uAt = (x, a) => 1 - a * (1 + x / Math.hypot(x, RD));          // 바람 속도 / 먼 앞 바람 속도 (작동 원판 이론)
        const rAt = (x, a) => RD * Math.sqrt(uAt(0, a) / Math.max(0.05, uAt(x, a)));
        const NPT = 60, path = []; for (let i = 0; i <= NPT; i++) path.push(V3(-XL + (2 * XL * i) / NPT, 0, 0));
        let aCur = 1 / 3;
        const tubeM = M.mat("btTube", { color: "#7fc8ff", alpha: 0.16, spec: 0.6, double: true }); tubeM.backFaceCulling = false;
        const mkTube = (inst) => B.MeshBuilder.CreateTube("btTube", { path, radiusFunction: (i) => rAt(path[i].x, aCur), tessellation: 40, updatable: true, sideOrientation: B.Mesh.DOUBLESIDE, instance: inst }, scene);
        const tube = mkTube(); tube.position.copyFrom(C); tube.material = tubeM; tube.metadata = { noShadow: true, noOcclude: true };
        PP.info(tube, "흐름관", "회전면을 지나가는 공기만 골라 그 둘레를 이은 관. 앞쪽에서는 좁고, 날개를 지나 느려진 뒤쪽에서는 넓다 — 1초에 지나가는 공기의 양(밀도 × 넓이 × 속도)이 어디서나 같기 때문이다.");
        const disk = B.MeshBuilder.CreateCylinder("btDisk", { height: 0.04, diameter: 2 * RD, tessellation: 48 }, scene); disk.rotation.z = Math.PI / 2; disk.position.copyFrom(C); disk.material = M.mat("btDiskMat", { color: "#ffffff", alpha: 0.18, unlit: true }); disk.isPickable = false;
        const rot = new B.TransformNode("btRotor", scene); rot.position.copyFrom(C);
        const bl = B.MeshBuilder.CreateBox("btBlade", { width: 0.06, height: RD - 0.15, depth: 0.22 }, scene); bl.parent = rot; bl.material = M.white;
        for (let k = 0; k < 3; k++) bl.thinInstanceAdd(B.Matrix.Translation(0, (RD - 0.15) / 2 + 0.12, 0).multiply(B.Matrix.RotationX((k * TAU) / 3)));
        const hubB = B.MeshBuilder.CreateSphere("btHub", { diameter: 0.34 }, scene); hubB.parent = rot; hubB.material = M.white;
        const mast = B.MeshBuilder.CreateCylinder("btMast", { height: C.y - by - 1.4, diameter: 0.18 }, scene); mast.position.set(bx, by + 1.4 + (C.y - by - 1.4) / 2, bz); mast.material = M.steel;
        PP.info(bl, "회전면 (날개)", "바람이 날개를 돌리며 운동 에너지를 넘겨주는 곳. 회전면 바로 앞뒤에서 압력이 확 바뀐다(앞은 높고 뒤는 낮다).");
        // 공기 알갱이
        const NB = 380, dot = B.MeshBuilder.CreateSphere("btDot", { diameter: 0.11, segments: 5 }, scene);
        dot.material = M.mat("btDotMat", { color: "#ffffff", unlit: true }); dot.parent = tube; dot.isPickable = false; dot.alwaysSelectAsActiveMesh = true; dot.metadata = { noShadow: true };
        if (ctx.glow) ctx.glow.addExcludedMesh(dot);
        const dB = new Float32Array(16 * NB), cB = new Float32Array(4 * NB), Q = [];
        for (let i = 0; i < NB; i++) { const rr = Math.sqrt(Math.random()) * 0.97, aa = Math.random() * TAU; Q.push({ x: -XL + Math.random() * 2 * XL, c: rr * Math.cos(aa), s: rr * Math.sin(aa) }); dB[i * 16 + 15] = 1; cB[i * 4 + 3] = 1; }
        dot.thinInstanceSetBuffer("matrix", dB, 16, false); dot.thinInstanceSetBuffer("color", cB, 4, false);
        // 아래 그래프 (속도·압력)
        const gT = new B.DynamicTexture("btGraph", { width: 1300, height: 250 }, scene, true), GW = 2 * XL;
        const gm = new B.StandardMaterial("btGraphMat", scene); gm.emissiveTexture = gT; gm.disableLighting = true; gm.diffuseColor = B.Color3.Black(); gm.backFaceCulling = false;
        const gp = B.MeshBuilder.CreatePlane("btGraphPlane", { width: GW, height: 2.5 }, scene); gp.material = gm; gp.position.set(bx, by + 2.75, bz - 2.0); gp.metadata = { noShadow: true };
        if (ctx.glow) ctx.glow.addExcludedMesh(gp);
        PP.info(gp, "바람의 속도와 압력", "주황: 바람의 속도 — 회전면에서 처음의 2/3, 멀리 뒤에서 1/3 이 될 때 에너지를 가장 많이 얻는다. 빨강: 압력 — 회전면 바로 앞에서 높아졌다가 회전면을 지나며 뚝 떨어진다. 이 압력 차이가 날개를 미는 힘이다.");
        const drawG = (a) => { const g = gT.getContext(), W = 1300, Hh = 250, X = (x) => ((x + XL) / GW) * W, Y = (u) => Hh - 26 - u * (Hh - 70);
          g.fillStyle = "#0e1e2c"; g.fillRect(0, 0, W, Hh); g.fillStyle = "rgba(255,255,255,.12)"; g.fillRect(X(0) - 3, 0, 6, Hh);
          g.lineWidth = 7; g.strokeStyle = "#ffb347"; g.beginPath(); for (let i = 0; i <= 200; i++) { const x = -XL + (GW * i) / 200; i ? g.lineTo(X(x), Y(uAt(x, a))) : g.moveTo(X(x), Y(uAt(x, a))); } g.stroke();
          const pr = (x) => { const u = uAt(x, a); return x < 0 ? 0.32 + 0.5 * (1 - u * u) : 0.32 + 0.5 * ((1 - 2 * a) ** 2 - u * u); };
          g.strokeStyle = "#ff6b5a"; g.lineWidth = 6; g.beginPath(); for (let i = 0; i <= 200; i++) { const x = -XL + (GW * i) / 200; i ? g.lineTo(X(x), Y(pr(x))) : g.moveTo(X(x), Y(pr(x))); } g.stroke();
          g.font = "bold 26px sans-serif"; g.textAlign = "left"; g.fillStyle = "#ffb347"; g.fillText("바람 속도", 14, Y(1) - 10); g.fillStyle = "#ff6b5a"; g.fillText("압력", 14, Y(0.32) + 34);
          g.textAlign = "center"; g.fillStyle = "#ffffff"; g.fillText("회전면", X(0), 30);
          g.fillStyle = "#ffb347"; g.fillText(`${(uAt(0, a) * 100).toFixed(0)} %`, X(0) + 70, Y(uAt(0, a)) - 12); g.fillText(`${(uAt(XL, a) * 100).toFixed(0)} %`, X(XL) - 60, Y(uAt(XL, a)) - 12);
          gT.update(); };
        drawG(aCur);
        const aIn = mkArrow("btIn", "#58b6ff", 0.16), aOut = mkArrow("btOut", "#9fd2ff", 0.16);
        const tIn = ctx.label("바람 v", V3(0, 0, 0), { cls: "cool", ...MD4 }), tDisk = ctx.label("회전면", V3(bx, C.y + RD + 0.9, bz - 0.3), MD4), tOut = ctx.label("느려지고 넓어짐", V3(0, 0, 0), { cls: "cool", ...MD4 });
        ctx.label("베츠 한계 — 바람 에너지를 다 얻을 수 없는 까닭", V3(bx, C.y + 4.6, bz), { cls: "big", maxDist: 90 });
        let shownA = -1;
        return { C,
          update(dt, v, a, rpmVis) {
            aCur = clamp(a, 0, 0.4);
            if (Math.abs(aCur - shownA) > 0.004) { mkTube(tube); drawG(aCur); shownA = aCur; }
            rot.rotation.x += rpmVis * dt;
            const vv = 0.55 + 0.11 * Math.min(v, 14), step = Math.min(dt, 0.05);
            for (let i = 0; i < NB; i++) { const q = Q[i], u = uAt(q.x, aCur);
              q.x += vv * u * step; if (q.x > XL) q.x = -XL + Math.random() * 0.4;
              const r = rAt(q.x, aCur), o = i * 16, c = i * 4;
              dB[o] = dB[o + 5] = dB[o + 10] = v > 0.2 ? 1 : 0; dB[o + 12] = q.x; dB[o + 13] = q.c * r; dB[o + 14] = q.s * r;
              const t = clamp((u - 0.33) / 0.67, 0, 1); cB[c] = lerp(0.45, 0.85, t); cB[c + 1] = lerp(0.6, 0.95, t); cB[c + 2] = 1; }
            dot.thinInstanceBufferUpdated("matrix"); dot.thinInstanceBufferUpdated("color");
            aIn.set(V3(bx - XL + 0.2, C.y + rAt(-XL, aCur) + 0.9, bz - 0.4), V3(1.6 * clamp(v / 10, 0, 1.4), 0, 0));
            aOut.set(V3(bx + XL - 2.6, C.y + rAt(XL, aCur) + 0.9, bz - 0.4), V3(1.6 * clamp(v / 10, 0, 1.4) * uAt(XL, aCur), 0, 0));
            tIn.pos.set(bx - XL + 1.0, C.y + rAt(-XL, aCur) + 1.7, bz - 0.4); tOut.pos.set(bx + XL - 2.2, C.y + rAt(XL, aCur) + 1.7, bz - 0.4);
            void tDisk;
          },
        };
      })();

      // (2) 직접 구동형 링 발전기: 기어 없이 회전자에 붙은 자석 60 개가 코일 72 개 앞을 지나간다
      const ddg = (() => {
        const gx = 32, gz = -30, gy = Math.max(0, terrainH(gx, gz)), C = V3(gx, gy + 5.2, gz), NM = 60, NC = 72, RM = 2.55, RC = 3.05;
        const ped = B.MeshBuilder.CreateBox("ddPed", { width: 9, height: 1.4, depth: 4.4 }, scene); ped.position.set(gx, gy + 0.7, gz); ped.material = afPed.material;
        for (const sx of [-1, 1]) { const leg = B.MeshBuilder.CreateBox("ddLeg", { width: 0.6, height: C.y - gy - 1.4 - 2.6, depth: 1.6 }, scene); leg.position.set(gx + sx * 2.4, gy + 1.4 + (C.y - gy - 1.4 - 2.6) / 2, gz + 0.6); leg.material = M.darkSteel; }
        PP.info(ped, "직접 구동형 발전기 모형", "증속기(기어) 없이 날개 축에 아주 큰 링 모양 발전기를 바로 붙인 방식. 기어가 없어 고장이 적고 조용하다. 해상 풍력에 많이 쓴다.");
        const st = B.MeshBuilder.CreateTorus("ddStator", { diameter: 2 * (RC + 0.42), thickness: 0.5, tessellation: 96 }, scene); st.rotation.x = Math.PI / 2; st.position.set(gx, C.y, gz + 0.1); st.material = M.mat("ddStatorMat", { color: "#7c8792", metal: true });
        PP.info(st, "고정자 틀", "코일을 붙인 둥근 철심. 움직이지 않는다.");
        const coil = B.MeshBuilder.CreateBox("ddCoil", { width: 0.2, height: 0.42, depth: 1.0 }, scene);
        const cm = M.mat("ddCoilMat", { color: "#ffffff", spec: 0.5 }); cm.emissiveColor = new B.Color3(0.18, 0.18, 0.18); coil.material = cm; if (ctx.glow) ctx.glow.addExcludedMesh(coil);
        const cBuf = new Float32Array(4 * NC);
        for (let k = 0; k < NC; k++) { const a = (k / NC) * TAU; coil.thinInstanceAdd(B.Matrix.RotationZ(a - Math.PI / 2).multiply(B.Matrix.Translation(gx + RC * Math.cos(a), C.y + RC * Math.sin(a), gz))); cBuf[k * 4 + 3] = 1; }
        coil.thinInstanceSetBuffer("color", cBuf, 4, false);
        PP.info(coil, "고정자 코일 (72 개)", "자석이 앞을 지나갈 때마다 코일 속 자기장이 N → S 로 바뀌며 전자기 유도로 기전력이 생긴다. 빛나는 색(주황 +, 하늘 −)이 그 순간 기전력의 방향과 크기이다.");
        const rot = new B.TransformNode("ddRotor", scene); rot.position.copyFrom(C);
        const rim = B.MeshBuilder.CreateTorus("ddRim", { diameter: 2 * (RM - 0.3), thickness: 0.42, tessellation: 96 }, scene); rim.rotation.x = Math.PI / 2; rim.parent = rot; rim.material = M.darkSteel;
        const mN = B.MeshBuilder.CreateBox("ddMagN", { width: 0.22, height: 0.34, depth: 0.9 }, scene), mS = B.MeshBuilder.CreateBox("ddMagS", { width: 0.22, height: 0.34, depth: 0.9 }, scene);
        mN.material = M.mat("ddN", { color: "#d8453a", spec: 0.5 }); mS.material = M.mat("ddS", { color: "#3a72d8", spec: 0.5 });
        for (const m of [mN, mS]) m.parent = rot;
        for (let k = 0; k < NM; k++) { const a = (k / NM) * TAU; (k % 2 ? mS : mN).thinInstanceAdd(B.Matrix.RotationZ(a - Math.PI / 2).multiply(B.Matrix.Translation(RM * Math.cos(a), RM * Math.sin(a), 0))); }
        PP.info(mN, "영구 자석 (60 개)", "N 극(빨강)과 S 극(파랑)을 번갈아 붙인 강한 네오디뮴 자석. 날개와 함께 1분에 10 바퀴 남짓 천천히 돈다. 자석이 많을수록 느리게 돌아도 코일 속 자기장이 자주 바뀐다.");
        PP.info(mS, "영구 자석 (60 개)", "N 극(빨강)과 S 극(파랑)을 번갈아 붙인 자석.");
        const sp = B.MeshBuilder.CreateBox("ddSpoke", { width: 0.22, height: RM - 0.6, depth: 0.3 }, scene); sp.parent = rot; sp.material = M.steel;
        for (let k = 0; k < 6; k++) sp.thinInstanceAdd(B.Matrix.Translation(0, (RM - 0.6) / 2 + 0.3, 0).multiply(B.Matrix.RotationZ((k * TAU) / 6)));
        const hb = B.MeshBuilder.CreateCylinder("ddHub", { height: 1.0, diameter: 0.9, tessellation: 32 }, scene); hb.rotation.x = Math.PI / 2; hb.parent = rot; hb.material = M.steel;
        const shaft = B.MeshBuilder.CreateCylinder("ddShaft", { height: 2.6, diameter: 0.5, tessellation: 24 }, scene); shaft.rotation.x = Math.PI / 2; shaft.position.set(gx, C.y, gz + 1.4); shaft.material = M.steel;
        const nose = B.MeshBuilder.CreateBox("ddFrame", { width: 1.4, height: 2.8, depth: 1.4 }, scene); nose.position.set(gx, C.y - 1.6, gz + 2.0); nose.material = M.darkSteel;
        ctx.label("기어 없는 직접 구동 발전기", V3(gx, C.y + RC + 1.4, gz), { cls: "big", maxDist: 90 });
        ctx.label("영구 자석 60 개", V3(gx - 1.6, C.y + 1.0, gz - 0.8), { cls: "val", ...MD4 });
        ctx.label("코일 72 개", V3(gx + 2.6, C.y + 2.6, gz - 0.8), MD4);
        const fTag = ctx.label("발전기 주파수", V3(gx, C.y - RC - 0.9, gz - 0.8), { cls: "val", ...MD4 });
        return {
          C, update(theta, omega) {
            rot.rotation.z = theta;
            const p = NM / 2, w = clamp(omega / 1.3, 0, 1.2);
            for (let k = 0; k < NC; k++) { const a = (k / NC) * TAU, e = Math.sin(p * (a - theta)) * w, c = k * 4, m = Math.abs(e);
              if (e >= 0) { cBuf[c] = lerp(0.75, 1.0, m); cBuf[c + 1] = lerp(0.42, 0.72, m); cBuf[c + 2] = lerp(0.2, 0.18, m); }
              else { cBuf[c] = lerp(0.75, 0.25, m); cBuf[c + 1] = lerp(0.42, 0.85, m); cBuf[c + 2] = lerp(0.2, 1.0, m); } }
            coil.thinInstanceBufferUpdated("color");
            const f = (p * omega) / TAU; fTag.el.textContent = `발전기 주파수 ${f.toFixed(1)} Hz → 변환기가 60 Hz 로`;
          },
        };
      })();

      // (3) 기초 단면: 흙 속 팔각 철근 콘크리트 기초 · 앵커 볼트 케이지
      const fndLab = (() => {
        const fx = 52, fz = -30, fy = Math.max(0, terrainH(fx, fz)), top = fy + 4.2;
        const soilM = M.mat("fdSoil", { color: "#8a6a48", alpha: 0.3, double: true }), soilM2 = M.mat("fdSoil2", { color: "#5d4a34", alpha: 0.35, double: true });
        const soil = B.MeshBuilder.CreateBox("fdSoil", { width: 10, height: 3.2, depth: 6 }, scene); soil.position.set(fx, fy + 0.6 + 1.6, fz); soil.material = soilM; soil.metadata = { noShadow: true, noOcclude: true };
        const topSoil = B.MeshBuilder.CreateBox("fdTop", { width: 10, height: 0.6, depth: 6 }, scene); topSoil.position.set(fx, top - 0.3 + 0.0, fz); topSoil.material = soilM2; topSoil.metadata = { noShadow: true, noOcclude: true };
        const base = B.MeshBuilder.CreateBox("fdBase", { width: 10.4, height: 0.6, depth: 6.4 }, scene); base.position.set(fx, fy + 0.3, fz); base.material = afPed.material;
        PP.info(soil, "흙 (되메우기)", "기초 위를 흙으로 다시 덮는다. 흙의 무게까지 더해져 기초가 넘어가지 않게 누른다.");
        const conc = M.concreteGlass || M.mat("fdConc", { color: "#c8c4bb", alpha: 0.35 });
        const foot = B.MeshBuilder.CreateCylinder("fdFoot", { height: 1.0, diameterTop: 5.2, diameterBottom: 7.6, tessellation: 8 }, scene); foot.position.set(fx, fy + 1.3, fz); foot.material = conc; foot.metadata = { noOcclude: true };
        const slab = B.MeshBuilder.CreateCylinder("fdSlab", { height: 0.6, diameter: 7.6, tessellation: 8 }, scene); slab.position.set(fx, fy + 0.9 + 0.0, fz); slab.material = conc; slab.metadata = { noOcclude: true };
        const pedc = B.MeshBuilder.CreateCylinder("fdPed", { height: 2.4, diameter: 2.8, tessellation: 32 }, scene); pedc.position.set(fx, fy + 1.8 + 1.2, fz); pedc.material = conc; pedc.metadata = { noOcclude: true };
        PP.info(foot, "기초 (철근 콘크리트)", "지름 약 20 m, 두께 3 m 남짓의 팔각형 판. 콘크리트 수백 m³(무게 1000 톤 넘게)를 붓는다. 바람이 높이 100 m 의 회전자를 밀면 타워 밑동을 넘어뜨리려는 큰 돌림힘(모멘트)이 생기는데, 넓고 무거운 기초가 이를 버틴다.");
        PP.info(pedc, "받침대 (페데스탈)", "기초 가운데 솟은 원기둥. 타워 맨 아래 플랜지를 이 위에 올리고 앵커 볼트로 조인다.");
        const rb = M.mat("fdRebar", { color: "#9a5a32", metal: true });
        const rx = B.MeshBuilder.CreateCylinder("fdRebarX", { height: 7.0, diameter: 0.04, tessellation: 5 }, scene), rz = B.MeshBuilder.CreateCylinder("fdRebarZ", { height: 7.0, diameter: 0.04, tessellation: 5 }, scene); rx.material = rz.material = rb;
        rx.rotation.z = Math.PI / 2; rx.bakeCurrentTransformIntoVertices(); rz.rotation.x = Math.PI / 2; rz.bakeCurrentTransformIntoVertices();
        for (const y of [fy + 0.72, fy + 1.12]) for (let k = -10; k <= 10; k++) { const w = 3.5 * Math.cos(Math.asin(Math.min(0.99, Math.abs(k) / 10.5))) / 3.5; rx.thinInstanceAdd(B.Matrix.Scaling(w, 1, 1).multiply(B.Matrix.Translation(fx, y, fz + k * 0.33))); rz.thinInstanceAdd(B.Matrix.Scaling(1, 1, w).multiply(B.Matrix.Translation(fx + k * 0.33, y, fz))); }
        PP.info(rx, "철근", "콘크리트는 누르는 힘에는 강하지만 당기는 힘에는 약하다. 그래서 아래위로 철근을 촘촘히 그물처럼 넣어 당기는 힘을 철근이 맡게 한다.");
        const bolt = B.MeshBuilder.CreateCylinder("fdBolt", { height: 3.6, diameter: 0.07, tessellation: 6 }, scene); bolt.material = M.mat("fdBoltMat", { color: "#d8c24a", metal: true });
        for (const r of [1.05, 1.3]) for (let k = 0; k < 36; k++) { const a = (k / 36) * TAU; bolt.thinInstanceAdd(B.Matrix.Translation(fx + r * Math.cos(a), fy + 0.8 + 1.8, fz + r * Math.sin(a))); }
        const ring = B.MeshBuilder.CreateTorus("fdEmbed", { diameter: 2.35, thickness: 0.12, tessellation: 48 }, scene); ring.position.set(fx, fy + 0.85, fz); ring.material = bolt.material;
        PP.info(bolt, "앵커 볼트 케이지", "기초 바닥의 고리판에서 받침대 위까지 길게 이어진 굵은 볼트 수백 개. 위쪽 너트로 타워 플랜지를 세게 당겨 조여, 타워와 기초가 한 몸처럼 버티게 한다.");
        const tw = B.MeshBuilder.CreateCylinder("fdTower", { height: 3.6, diameterTop: 2.2, diameterBottom: 2.4, tessellation: 40 }, scene); tw.position.set(fx, fy + 4.2 + 1.8, fz); tw.material = M.mat("towerStubMat", { color: "#eef0f2", spec: 0.4 });
        const fl = B.MeshBuilder.CreateCylinder("fdFlange", { height: 0.2, diameter: 2.9, tessellation: 40 }, scene); fl.position.set(fx, fy + 4.3, fz); fl.material = M.steel;
        PP.info(tw, "타워 밑동", "타워 맨 아래 토막. 플랜지(둥근 테)를 앵커 볼트로 기초에 조인다.");
        const aT = mkArrow("fdThrust", "#ffd23f", 0.2), aM = mkArrow("fdLift", "#ff6b5a", 0.16), aW = mkArrow("fdWeight", "#7fe3ff", 0.2);
        const tT = ctx.label("바람이 미는 힘 (추력)", V3(0, 0, 0), { cls: "val", ...MD4 }), tW = ctx.label("기초 + 흙의 무게", V3(fx + 2.8, fy + 0.4, fz - 3.4), { cls: "cool", ...MD4 }), tM = ctx.label("넘어뜨리려는 쪽은 들리려 함", V3(0, 0, 0), { cls: "hot", ...MD4 });
        ctx.label("타워를 세우는 기초 (단면)", V3(fx, fy + 9.4, fz), { cls: "big", maxDist: 90 });
        ctx.label("앵커 볼트", V3(fx - 1.3, fy + 3.4, fz - 1.6), MD4);
        ctx.label("철근", V3(fx - 3.2, fy + 1.1, fz - 2.6), MD4);
        return { C: V3(fx, fy + 4, fz),
          update(T, dir) { // T: 추력 (MN), dir: 바람이 불어 가는 쪽
            const L = clamp(T * 2.2, 0, 3.4);
            aT.set(V3(fx, fy + 7.0, fz).subtract(dir.scale(L + 1.35)), dir.scale(L)); tT.pos.copyFrom(V3(fx, fy + 7.8, fz).subtract(dir.scale(L * 0.5 + 1.35)));
            aW.set(V3(fx + 3.4, fy + 3.4, fz - 2.2), V3(0, -1.6, 0));
            aM.set(V3(fx, fy + 1.0, fz).subtract(dir.scale(3.2)), V3(0, L * 0.35, 0)); tM.pos.copyFrom(V3(fx, fy + 2.3 + L * 0.35, fz).subtract(dir.scale(3.4))); tM.hidden = L < 0.3; tT.hidden = L < 0.1;
            void tW;
          },
        };
      })();

      const s = { yaw: ((210 - 90) * Math.PI) / 180, omega: 0, theta: 0, hsTheta: 0, pitch: 0, P: 0, mis: 0, anem: 0 };
      const hubWorld = new B.Vector3();
      const cams = {
        all: { label: "전체", target: [0, 26, 0], alpha: -Math.PI / 2 + 0.55, beta: 1.32, radius: 90 },
        nacelle: { label: "나셀 속", target: [0, H + 2, 0], alpha: 0, beta: 1.05, radius: 20 },
        gear: { label: "증속기·발전기", target: [0, H + 2, 0], alpha: 0, beta: 1.0, radius: 11 },
        face: { label: "바람 쪽에서", target: [0, H + 2, 0], alpha: 0, beta: 1.45, radius: 62 },
        hub: { label: "허브·피치", target: [0, H + 2, 0], alpha: 0, beta: 1.15, radius: 9 },
        towerIn: { label: "타워 속", target: [0, 16, 0], alpha: -Math.PI / 2, beta: 1.38, radius: 26 },
        lift: { label: "날개 양력 원리", target: [-14, 6.6, -30], alpha: -Math.PI / 2, beta: 1.45, radius: 24 },
        section: { label: "날개 속 구조", target: [10, 4.6, -30], alpha: -Math.PI / 2 - 0.5, beta: 1.2, radius: 13 },
        offshore: { label: "해상 풍력", target: [-10, 25, -240], alpha: -Math.PI / 2 + 0.3, beta: 1.25, radius: 190 },
        betzV: { label: "베츠 한계", target: [betz.C.x, betz.C.y - 1.6, betz.C.z], alpha: -Math.PI / 2, beta: 1.42, radius: 25 },
        ddgV: { label: "직접 구동 발전기", target: [ddg.C.x, ddg.C.y - 0.6, ddg.C.z], alpha: -Math.PI / 2 - 0.35, beta: 1.32, radius: 15 },
        fndV: { label: "기초 단면", target: [fndLab.C.x, fndLab.C.y, fndLab.C.z], alpha: -Math.PI / 2 - 0.15, beta: 1.2, radius: 19 },
        farm: { label: "풍력 단지", target: [20, 10, 20], alpha: -Math.PI / 2 - 0.9, beta: 1.05, radius: 190 },
      };
      const placeCam = (c, lx, lz, local) => {
        const a = yaw.rotation.y, cs = Math.cos(a), sn = Math.sin(a);
        const wx = lx * cs + lz * sn, wz = -lx * sn + lz * cs;
        c.alpha = Math.atan2(wz, wx);
        const t = B.Vector3.TransformCoordinates(local, nac.getWorldMatrix());
        c.target = [t.x, t.y, t.z];
      };
      return {
        defaultCam: "all",
        graphNote: "풍속에 따른 출력(출력 곡선). 점선은 바람이 가진 에너지의 베츠 한계(59.3 %). 지금 상태는 노란 점.",
        cams,
        update(dt) {
          const v = ctx.val("v"), dirDeg = ctx.val("dir");
          const target = ((dirDeg - 90) * Math.PI) / 180;
          let d = target - s.yaw;
          d = Math.atan2(Math.sin(d), Math.cos(d));
          s.yaw += clamp(d, -0.35 * dt, 0.35 * dt);
          yaw.rotation.y = s.yaw;
          s.mis = Math.abs(d);
          const align = Math.max(0, Math.cos(Math.min(Math.PI / 2, s.mis))) ** 3;
          // 피치와 회전
          let pitchT, omegaT;
          if (v >= 25) { pitchT = Math.PI / 2 - 0.05; omegaT = 0; }
          else if (v < 3) { pitchT = 0.5; omegaT = (v / 3) * 0.12; }
          else {
            const vr = 11.7;
            pitchT = v > vr ? clamp((v - vr) * 0.035 + 0.02, 0, 0.6) : 0;
            omegaT = (7 * Math.min(v, vr)) / RREAL * Math.max(0.35, align);
          }
          s.pitch += clamp(pitchT - s.pitch, -0.35 * dt, 0.35 * dt);
          s.omega += (omegaT - s.omega) * Math.min(1, dt / 3);
          s.theta += s.omega * dt;
          s.hsTheta = -s.theta * (GR / gr);
          rotor.rotation.x = s.theta;
          for (const pg of planets) pg.rotation.x = -s.theta * (RR / RP);
          sunG.rotation.x = s.theta * (1 + RR / RS);
          for (const b of blades) b.rotation.y = s.pitch;
          pin.rotation.x = s.hsTheta; hsShaft.rotation.x = 0; hs.rotation.x = s.hsTheta; pin.rotation.x = 0;
          const Pt = windPower(v) * align * (v >= 25 ? 0 : 1);
          s.P += (Pt - s.P) * Math.min(1, dt / 2);
          gen.update(s.hsTheta, clamp(s.P / PRATED, 0, 1), -1);
          s.anem += v * 1.2 * dt; anem.rotation.y = s.anem;
          for (const f of far) { f.ph += s.omega * dt * f.sp; f.fr.rotation.x = f.ph; f.fy.rotation.y = s.yaw; }
          lightMat.emissiveColor.set(Math.sin(performance.now() / 300) > 0.2 ? 1 : 0.15, 0.08, 0.04);
          // 바람 알갱이
          rotor.computeWorldMatrix(true);
          B.Vector3.TransformCoordinatesToRef(V3(6.2, 0, 0), rotor.getWorldMatrix(), hubWorld);
          const br = (dirDeg * Math.PI) / 180;
          const src = V3(Math.sin(br), 0, Math.cos(br));
          const dir = src.scale(-1), perp = V3(-dir.z, 0, dir.x);
          const a = v >= 3 && v < 25 ? 0.33 * clamp(s.P / Math.max(0.01, (0.5 * RHO * AREA * v ** 3) / 1e6) / 0.45, 0, 1) * align : 0;
          const vv = Math.max(0.6, v * 1.3);
          const len = clamp(0.25 + v * 0.09, 0.3, 3), th = 0.09;
          for (let i = 0; i < NW; i++) {
            const q = wp[i];
            const r = Math.hypot(q.u, q.h);
            const inDisk = clamp((RV * 1.1 - r) / (RV * 0.35), 0, 1);
            const f = 1 - a * inDisk * (1 + q.s / Math.sqrt(q.s * q.s + RV * RV));
            q.s += vv * f * dt;
            if (q.s > SPAN) { q.s -= 2 * SPAN; const rr = Math.sqrt(Math.random()) * RV * 1.7, aa = Math.random() * TAU; q.u = rr * Math.cos(aa); q.h = rr * Math.sin(aa); }
            const px = hubWorld.x + dir.x * q.s + perp.x * q.u, py = Math.max(0.5, hubWorld.y + q.h), pz = hubWorld.z + dir.z * q.s + perp.z * q.u;
            const o = i * 16, l = len * f;
            wBuf[o] = dir.x * l; wBuf[o + 1] = 0; wBuf[o + 2] = dir.z * l;
            wBuf[o + 4] = 0; wBuf[o + 5] = th; wBuf[o + 6] = 0;
            wBuf[o + 8] = perp.x * th; wBuf[o + 9] = 0; wBuf[o + 10] = perp.z * th;
            wBuf[o + 12] = px; wBuf[o + 13] = py; wBuf[o + 14] = pz;
          }
          wMesh.thinInstanceBufferUpdated("matrix");
          // 날개 끝 소용돌이 흔적
          if (s.omega > 0.05 && dt > 0) for (const b of blades) { b.computeWorldMatrix(true); tips.push({ p: B.Vector3.TransformCoordinates(V3(0, 22, 0), b.getWorldMatrix()), age: 0 }); }
          const wv = vv * (1 - 1.6 * a) * 0.9;
          for (let i = tips.length - 1; i >= 0; i--) { const q = tips[i]; q.age += dt; q.p.addInPlaceFromFloats(dir.x * wv * dt, 0, dir.z * wv * dt); if (q.age > 3.5) tips.splice(i, 1); }
          while (tips.length > NT) tips.shift();
          for (let i = 0; i < NT; i++) {
            const o = i * 16, q = tips[i];
            if (!q) { tipBuf[o] = tipBuf[o + 5] = tipBuf[o + 10] = 0; continue; }
            const sc = 0.32 * (1 - q.age / 3.5) + 0.05;
            tipBuf[o] = tipBuf[o + 5] = tipBuf[o + 10] = sc; tipBuf[o + 12] = q.p.x; tipBuf[o + 13] = q.p.y; tipBuf[o + 14] = q.p.z;
          }
          tipMesh.thinInstanceBufferUpdated("matrix");
          for (const c of mCups) c.rotation.y += v * 1.1 * dt;
          ocean.update(dt);
          // 날개 단면: 속도 삼각형과 힘 (r = 0.7 R)
          { const U = s.omega * 0.7 * RREAL, Wx = v, Wy = -U, Wm = Math.hypot(Wx, Wy) || 1e-3;
            const Wd = V3(Wx / Wm, Wy / Wm, 0), Ld = V3(-Wd.y, Wd.x, 0);
            const pitchDeg = (s.pitch * 180) / Math.PI, alpha = clamp(8 - 0.42 * pitchDeg, -2, 14) * Math.PI / 180;
            afMesh.rotation.z = Math.atan2(Wd.y, Wd.x) - alpha;
            const CL = clamp(6.0 * alpha, -0.6, 1.35), SC = 0.085, Lm = clamp(CL * Wm * Wm / 2200, -1, 1) * 4.2;
            const O = afNode.position, up = V3(-6.8, 3.6, -1.5).add(O);
            aWind.set(O.add(V3(-8.2, 0, -1.4)), V3(Math.max(0.1, v * SC * 2.2), 0, 0));
            aMove.set(O.add(V3(0, -0.2, -1.4)), V3(0, Math.min(6, U * SC), 0));
            aRel.set(O.add(Wd.scale(-Wm * SC - 1.5)).add(V3(0, 0, -1.4)), Wd.scale(Math.min(7, Wm * SC)));
            aLift.set(O.add(V3(0, 0, -1.4)), Ld.scale(Lm));
            aDrive.set(O.add(V3(0.15, 0, -1.6)), V3(0, Math.max(0, Ld.y * Lm), 0));
            tWind.pos.copyFrom(O.add(V3(-7.6, 0.6, -1.4))); tMove.pos.copyFrom(O.add(V3(0.4, Math.min(6, U * SC) + 0.6, -1.4)));
            tRel.pos.copyFrom(O.add(Wd.scale(-Wm * SC * 0.5 - 1.5)).add(V3(0, 0.5, -1.4))); tLift.pos.copyFrom(O.add(Ld.scale(Lm + 0.6)).add(V3(0, 0, -1.4)));
            tDrive.pos.copyFrom(O.add(V3(1.6, Math.max(0, Ld.y * Lm) * 0.6, -1.6))); tDrive.hidden = Ld.y * Lm < 0.3; tLift.hidden = Math.abs(Lm) < 0.2;
            const sg = Lm >= 0 ? 1 : -1;
            tLow.pos.copyFrom(O.add(Ld.scale(1.3 * sg)).add(V3(0, 0, -1.4))); tHigh.pos.copyFrom(O.add(Ld.scale(-1.2 * sg)).add(V3(0, 0, -1.4)));
            // 공기 알갱이: W 방향으로 흐르며 날개를 돌아간다 — 위쪽(흡입면)은 빠르게, 아래쪽은 느리게, 뒤쪽은 아래로 꺾임(내리흐름)
            const spd = Math.max(1.2, Wm * 0.09), lift01 = clamp(Lm / 4.2, -1, 1);
            for (let i = 0; i < NA; i++) {
              const q = afQ[i], o = i * 16;
              const near = Math.exp(-((q.s / 2.6) ** 2)) * Math.exp(-Math.abs(q.h) / 1.8);
              const f = q.h > 0 ? 1 + 0.9 * lift01 * near : 1 - 0.35 * lift01 * near;
              q.s += spd * f * dt;
              if (q.s > 8) { q.s = -8; q.h = lerp(-4.2, 4.2, Math.random()); }
              const bump = Math.exp(-((q.s / 2.2) ** 2)) * (q.h > 0 ? 0.75 : 0.35) * Math.sign(q.h) * Math.exp(-Math.abs(q.h) / 3);
              const down = -0.5 * lift01 * (1 + Math.tanh(q.s / 2)) * Math.exp(-Math.abs(q.h) / 3.5);
              const hh = q.h + bump + down;
              const P2 = O.add(Wd.scale(q.s)).add(Ld.scale(hh));
              afBuf[o] = afBuf[o + 5] = afBuf[o + 10] = 1; afBuf[o + 12] = P2.x; afBuf[o + 13] = P2.y; afBuf[o + 14] = O.z + (((i * 37) % 9) / 9 - 0.5) * 2.2;
            }
            afDot.thinInstanceBufferUpdated("matrix");
            s.W = Wm; s.alpha = (alpha * 180) / Math.PI; }
          { const thr = (0.5 * RHO * AREA * v * v * 4 * a * (1 - a)) / 1e6; s.T = thr;
            betz.update(dt, v, a, s.omega * 4); ddg.update(s.theta, s.omega); fndLab.update(thr, V3(1, 0, 0)); }
          // 시점 (나셀 방향을 따라)
          nac.computeWorldMatrix(true);
          placeCam(cams.nacelle, 0.45, 1, V3(-0.5, 0, 0));
          placeCam(cams.gear, 0.2, 1, V3(-1.6, 0.2, 0));
          placeCam(cams.face, 1, -0.35, V3(2, -2, 0));
          placeCam(cams.hub, 0.8, -0.75, V3(6.2, LS, 0));
          s.v = v;
        },
        readouts() {
          const v = s.v || 0;
          const avail = (0.5 * RHO * AREA * v ** 3) / 1e6;
          const rpm = (s.omega * 60) / TAU;
          return [
            ["풍속", v.toFixed(1) + " m/s"],
            ["바람이 가진 일률 (½ρAv³)", avail.toFixed(1) + " MW"],
            ["회전자 회전수", rpm.toFixed(1) + " rpm"],
            ["발전기 회전수 (증속 ×100)", (rpm * 100).toFixed(0) + " rpm"],
            ["날개 피치 각", ((s.pitch * 180) / Math.PI).toFixed(0) + "°", s.pitch > 0.3 ? "warn" : ""],
            ["바람과 어긋난 각", ((s.mis * 180) / Math.PI).toFixed(0) + "°", s.mis > 0.2 ? "warn" : "good"],
            ["전기 출력", s.P.toFixed(2) + " MW", "good"],
            ["출력 계수 Cp", avail > 0.01 ? ((100 * s.P) / avail).toFixed(0) + " % (한계 59 %)" : "—"],
            ["날개 단면이 느끼는 바람 W", (s.W || 0).toFixed(0) + " m/s (바람의 " + (v > 0.1 ? ((s.W || 0) / v).toFixed(1) : "—") + "배)"],
            ["바람이 날개를 미는 힘 (추력)", ((s.T || 0) * 1000).toFixed(0) + " kN"],
            ["타워 밑동 돌림힘 (추력 × 높이 100 m)", ((s.T || 0) * 100).toFixed(0) + " MN·m", (s.T || 0) > 0.5 ? "warn" : ""],
            ["직접 구동형이라면 (자석 60 개)", ((30 * rpm) / 60).toFixed(1) + " Hz → 변환기로 60 Hz"],
            ["받음각 α", (s.alpha || 0).toFixed(0) + "°", s.alpha < 2 ? "warn" : "good"],
            ["상태", v >= 25 ? "정지 풍속 — 날개 펼침·정지" : v < 3 ? "시동 풍속 미만" : v > 11.7 ? "정격 출력 — 피치 제어" : "발전 중", "wide " + (v >= 25 || v < 3 ? "bad" : "good")],
          ];
        },
        draw(g, w, h) {
          g.clearRect(0, 0, w, h);
          const pl = 34, pr = 10, pt = 22, pb = 22;
          const X = (v) => pl + (v / 30) * (w - pl - pr), Y = (p) => h - pb - (p / 6) * (h - pt - pb);
          g.strokeStyle = "rgba(255,255,255,.2)"; g.lineWidth = 1;
          g.beginPath(); g.moveTo(pl, pt - 6); g.lineTo(pl, h - pb); g.lineTo(w - pr, h - pb); g.stroke();
          g.fillStyle = "rgba(230,244,255,.8)"; g.font = "11px system-ui, sans-serif";
          for (const v of [0, 5, 10, 15, 20, 25, 30]) g.fillText(v, X(v) - 4, h - 7);
          for (const p of [0, 2, 4, 6]) g.fillText(p, 12, Y(p) + 4);
          g.font = "12px system-ui, sans-serif";
          g.fillText("출력 (MW)", pl + 4, 13); g.fillText("풍속 (m/s)", w - 70, h - 24 - 0);
          g.setLineDash([4, 4]); g.strokeStyle = "rgba(120,200,255,.6)"; g.beginPath();
          for (let v = 0; v <= 30; v += 0.25) { const p = (0.5 * RHO * AREA * v ** 3 * 0.593) / 1e6; if (p > 6.5) break; v ? g.lineTo(X(v), Y(p)) : g.moveTo(X(v), Y(p)); }
          g.stroke(); g.setLineDash([]);
          g.strokeStyle = "#7dffb0"; g.lineWidth = 2.2; g.beginPath();
          for (let v = 0; v <= 30; v += 0.1) { const p = windPower(v); v ? g.lineTo(X(v), Y(p)) : g.moveTo(X(v), Y(p)); }
          g.stroke();
          g.fillStyle = "rgba(230,244,255,.7)";
          g.fillText("시동 3", X(3) - 8, Y(0) - 6); g.fillText("정지 25", X(25) - 18, Y(5.4));
          const v = s.v || 0;
          g.fillStyle = "#ffd23f"; g.beginPath(); g.arc(X(v), Y(s.P), 5, 0, TAU); g.fill();
        },
      };
    },
  });
})();
