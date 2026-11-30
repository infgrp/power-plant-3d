/* 발전기 원리 — 회전하는 전자석과 고정자 코일, 전구·전압계로 보는 패러데이 법칙 */
"use strict";
(function () {
  const B = BABYLON, PP = window.PP, V3 = PP.V3, TAU = PP.TAU, clamp = PP.clamp;
  PP.plants = PP.plants || [];

  PP.FARADAY_HTML = `
  <h3>전자기 유도 — 발전기가 전기를 만드는 원리</h3>
  <p>코일을 꿰뚫는 자기력선의 양(<b>자기 선속</b> Φ = BA cos θ)이 <span class="key">변하면</span> 코일 양 끝에 전압(<b>유도 기전력</b>)이 생긴다. 이것이 <b>패러데이 전자기 유도 법칙</b>이다.</p>
  <span class="eq">ε = −N · ΔΦ / Δt<small>N: 코일을 감은 수 · Φ: 코일 한 바퀴를 지나는 자기 선속(Wb) · 음(−)의 부호는 렌츠 법칙</small></span>
  <p>회전자(자석)가 각속도 ω 로 돌면 Φ = BA cos ωt 로 변하므로</p>
  <span class="eq">ε = NBAω sin ωt<small>최대 기전력 ε₀ = NBAω — 빨리 돌릴수록, 자석이 셀수록, 코일을 많이 감을수록 크다</small></span>
  <ul>
    <li><b>교류가 되는 까닭</b>: N극과 S극이 번갈아 코일 앞을 지나므로 Φ 의 방향이 바뀌고, 기전력의 방향도 주기적으로 바뀐다(2극 발전기는 한 바퀴에 한 주기).</li>
    <li><b>Φ 와 ε 의 관계</b>: 극이 코일 바로 앞에 있을 때 Φ 는 가장 크지만 그 순간에는 거의 변하지 않아 ε = 0. 극이 두 코일 사이를 지날 때 Φ = 0 이지만 가장 빠르게 변해 ε 가 가장 크다(1/4 주기 어긋남).</li>
    <li><b>3상 교류</b>: 코일 A · B · C 를 전기각 120° 씩 떨어뜨려 감아 세 기전력이 1/3 주기씩 어긋난다. 송전선 세 가닥이 이 세 상이다.</li>
    <li><b>렌츠 법칙과 에너지 보존</b>: 코일에 전류가 흐르면 그 전류가 만드는 자기장이 회전자의 회전을 <span class="key">방해</span>한다. 그래서 터빈·바람·물이 이 방해를 이기며 계속 일을 해 주어야 하고, 그 일이 전기 에너지가 된다. 전기를 많이 쓸수록 발전기를 돌리기 힘들어진다.</li>
    <li><b>주파수</b>: f = (극 수 × 분당 회전수) / 120. 우리나라 전기는 60 Hz — 2극 발전기는 3600 rpm, 4극은 1800 rpm 으로 돌아야 한다.</li>
  </ul>
  <p class="note">실제 대형 발전기는 그림처럼 <b>자석이 돌고 코일이 고정</b>되어 있다(회전 계자형). 큰 전류가 흐르는 코일을 고정해 두어야 전기를 바로 꺼낼 수 있기 때문이다. 회전자 전자석에는 슬립 링으로 작은 직류만 넣어 준다.</p>`;

  PP.plants.push({
    id: "generator", name: "발전기의 원리", short: "발전기 원리", icon: "🧲", generator: true,
    sub: "손잡이를 돌리는 것은 모든 발전소의 '터빈' 역할 — 회전하는 자석이 코일 속 자기 선속을 바꾸어 전기를 만든다",
    chain: ["손(터빈)의 일", "회전 운동 에너지", "자기 선속의 변화", "전기 에너지"],
    controls: [
      { id: "rpm", label: "회전 속도", min: 0, max: 120, step: 1, value: 30, unit: " rpm", hint: "1분에 도는 바퀴 수. 실제 발전기(3600 rpm)는 너무 빨라 여기서는 느리게 돌린다" },
      { id: "N", label: "코일 감은 수 N", min: 10, max: 500, step: 10, value: 200, unit: " 회" },
      { id: "Bf", label: "자기장 세기 B", min: 0.1, max: 1.5, step: 0.05, value: 0.8, fmt: (v) => v.toFixed(2) + " T", hint: "회전자 전자석에 흘리는 직류(여자 전류)를 늘리면 세진다" },
      { id: "closed", type: "check", label: "전구 회로 연결 (코일 A)", value: true, hint: "회로를 끊으면 기전력은 생기지만 전류가 흐르지 않는다" },
      { id: "solo", type: "check", label: "코일 A 만 강조", value: false },
    ],
    build(ctx) {
      const { scene, M } = ctx;
      ctx.hemi.intensity = 0.85;
      const Y = 4.2, L = 5, R = 3.4, p = 2;
      // 받침
      const base = B.MeshBuilder.CreateBox("base", { width: 14, height: 0.5, depth: 8 }, scene);
      base.position.y = 0.25; base.material = M.mat("baseMat", { color: "#33475a", spec: 0.2 });
      base.metadata = { noShadow: true }; base.receiveShadows = true;
      for (const sx of [-1, 1]) {
        const fh = Y - R * 0.8 - 0.5;
        const foot = B.MeshBuilder.CreateBox("foot", { width: 0.8, height: fh, depth: 3.6 }, scene);
        foot.position.set(sx * 1.8, fh / 2 + 0.5, 0); foot.material = M.darkSteel;
      }
      const gen = PP.makeGenerator(ctx, { length: L, radius: R, poles: p, position: V3(0, Y, 0), turns: 4, shaftLen: 9.4, shaftShift: 0.9 });
      // 손잡이(크랭크)
      const crank = new B.TransformNode("crank", scene);
      crank.parent = gen.rotor; crank.position.x = 5.4;
      const arm = B.MeshBuilder.CreateBox("arm", { width: 0.3, height: 2.4, depth: 0.4 }, scene);
      arm.position.y = 1.0; arm.material = M.mat("crankMat", { color: "#e0a040", metal: true }); arm.parent = crank;
      const knob = B.MeshBuilder.CreateCylinder("knob", { height: 1.4, diameter: 0.42 }, scene);
      knob.rotation.z = Math.PI / 2; knob.position.set(0.7, 2.0, 0); knob.material = M.mat("knobMat", { color: "#2b2b2b", spec: 0.4 }); knob.parent = crank;
      PP.info(arm, "손잡이 (터빈 역할)", "이 손잡이를 돌리는 일이 화력·원자력 발전소에서는 증기 터빈이, 풍력에서는 날개가, 조력·파력에서는 물과 공기의 흐름이 하는 일이다. 회로에 전류가 흐를 때는 렌츠 법칙 때문에 손잡이가 더 무거워진다.");
      PP.info(knob, "손잡이 (터빈 역할)", "이 손잡이를 돌리는 일이 화력·원자력 발전소에서는 증기 터빈이 하는 일이다.");

      // 코일 A 를 지나는 자기 선속 화살표
      const coilA = gen.coils[0];
      const rMid = 0.56 * R + (0.86 * R - 0.56 * R) * 0.5;
      const fluxNode = new B.TransformNode("flux", scene);
      fluxNode.parent = gen.root; fluxNode.position.y = rMid - 0.55;
      const fMat = M.mat("fluxMat", { color: "#b9ff5a", unlit: true });
      fMat.backFaceCulling = false;
      const shaftA = B.MeshBuilder.CreateCylinder("fa", { height: 1, diameter: 0.16 }, scene);
      shaftA.position.y = 0.5; shaftA.material = fMat; shaftA.parent = fluxNode;
      const headA = B.MeshBuilder.CreateCylinder("fh", { height: 0.45, diameterTop: 0, diameterBottom: 0.46 }, scene);
      headA.position.y = 1.15; headA.material = fMat; headA.parent = fluxNode;
      for (const m of [shaftA, headA]) { m.isPickable = false; m.metadata = { noShadow: true }; }

      // 전구 + 전압계 (코일 A 단자에서)
      const top = Y + R;
      const tbox = B.MeshBuilder.CreateBox("tbox", { width: 1.4, height: 0.5, depth: 1.0 }, scene);
      tbox.position.set(-1.6, top + 0.15, 0); tbox.material = M.mat("tboxMat", { color: "#2c3b48", spec: 0.3 });
      PP.info(tbox, "단자함", "코일 A 의 두 끝을 밖으로 꺼낸 곳. 여기서 전구와 전압계로 이어진다.");
      const lampPos = V3(-1.6, top + 3.6, -2.2);
      const meterPos = V3(2.6, top + 2.6, -2.4);
      const wireMat = M.mat("wire", { color: "#d06a2c", metal: true });
      const w1 = [V3(-1.9, top + 0.4, 0), V3(-1.9, top + 1.6, 0), V3(-1.9, top + 1.6, -2.2), V3(-1.75, lampPos.y - 0.9, -2.2)];
      const w2 = [V3(-1.45, lampPos.y - 0.9, -2.2), V3(-1.3, top + 1.2, -2.2), V3(-1.3, top + 1.2, 0), V3(-1.3, top + 0.4, 0)];
      PP.makePipe(ctx, "w1", w1, 0.06, wireMat, 0.4);
      PP.makePipe(ctx, "w2", w2, 0.06, wireMat, 0.4);
      const wv1 = [V3(-1.9, top + 1.6, -1.1), V3(meterPos.x - 0.3, top + 1.6, -1.1), V3(meterPos.x - 0.3, meterPos.y - 0.9, meterPos.z + 0.2)];
      const wv2 = [V3(-1.3, top + 1.2, -0.6), V3(meterPos.x + 0.3, top + 1.2, -0.6), V3(meterPos.x + 0.3, meterPos.y - 0.9, meterPos.z + 0.2)];
      PP.makePipe(ctx, "wv1", wv1, 0.04, M.mat("wireBlue", { color: "#3b6fd0", spec: 0.4 }), 0.3);
      PP.makePipe(ctx, "wv2", wv2, 0.04, M.mat("wireBlue", { color: "#3b6fd0" }), 0.3);
      const bulb = B.MeshBuilder.CreateSphere("bulb", { diameter: 1.5, segments: 24 }, scene);
      bulb.position = lampPos; bulb.material = M.mat("bulbGlass", { color: "#fff6d8", alpha: 0.28, spec: 1 });
      const socket = B.MeshBuilder.CreateCylinder("socket", { height: 0.6, diameter: 0.7 }, scene);
      socket.position = lampPos.add(V3(0, -0.85, 0)); socket.material = M.mat("socketMat", { color: "#b8b8b8", metal: true });
      const filMat = M.mat("filament", { color: "#3a2a10", emissive: "#ffb347", glow: 0, unique: true });
      const fil = B.MeshBuilder.CreateTorus("fil", { diameter: 0.45, thickness: 0.06, tessellation: 20 }, scene);
      fil.position = lampPos; fil.rotation.x = Math.PI / 2; fil.material = filMat;
      const lampLight = new B.PointLight("lampLight", lampPos, scene);
      lampLight.diffuse = B.Color3.FromHexString("#ffcc80"); lampLight.intensity = 0; lampLight.range = 14;
      PP.info(bulb, "전구", "코일 A 에 유도된 전류가 지나가며 빛을 낸다. 교류라 전류 방향이 1초에 여러 번 바뀌지만, 빛은 방향과 상관없이 전류의 세기(제곱)에 따라 밝아진다 — 그래서 한 주기에 두 번 밝아진다.");
      // 전압계 (가운데 0, 바늘이 좌우로)
      const meter = new B.TransformNode("meter", scene);
      meter.position = meterPos;
      const face = B.MeshBuilder.CreateBox("face", { width: 2.4, height: 1.7, depth: 0.25 }, scene);
      face.material = M.mat("meterBody", { color: "#20303e", spec: 0.3 }); face.parent = meter;
      const dialTex = new B.DynamicTexture("dial", { width: 512, height: 360 }, scene, true);
      {
        const g = dialTex.getContext();
        g.fillStyle = "#f6f1e4"; g.fillRect(0, 0, 512, 360);
        g.strokeStyle = "#222"; g.lineWidth = 4; g.fillStyle = "#222"; g.font = "bold 34px sans-serif"; g.textAlign = "center";
        g.beginPath(); g.arc(256, 330, 250, Math.PI + 0.55, -0.55); g.stroke();
        for (let i = -5; i <= 5; i++) {
          const a = -Math.PI / 2 + (i / 5) * 1.0;
          const r0 = i % 5 === 0 ? 205 : 225;
          g.beginPath(); g.moveTo(256 + r0 * Math.cos(a), 330 + r0 * Math.sin(a)); g.lineTo(256 + 250 * Math.cos(a), 330 + 250 * Math.sin(a)); g.stroke();
        }
        g.fillText("0", 256, 115); g.fillText("−", 70, 175); g.fillText("+", 442, 175);
        g.font = "bold 44px sans-serif"; g.fillText("V", 256, 300);
        g.fillStyle = "#c0392b"; g.font = "24px sans-serif"; g.fillText("교류 전압계", 256, 250);
        dialTex.update();
      }
      const dial = B.MeshBuilder.CreatePlane("dialPlane", { width: 2.1, height: 1.45 }, scene);
      const dm = new B.StandardMaterial("dialMat", scene);
      dm.diffuseTexture = dialTex; dm.emissiveColor = new B.Color3(0.45, 0.45, 0.45); dm.specularColor = B.Color3.Black();
      dial.material = dm; dial.parent = meter; dial.position.z = -0.14;
      const needlePivot = new B.TransformNode("needle", scene);
      needlePivot.parent = meter; needlePivot.position.set(0, -0.62, -0.17);
      const needle = B.MeshBuilder.CreateBox("needleBar", { width: 0.04, height: 1.15, depth: 0.02 }, scene);
      needle.position.y = 0.58; needle.material = M.mat("needleMat", { color: "#c0392b", emissive: "#5a0d08" }); needle.parent = needlePivot;
      PP.info(face, "전압계 (가운데가 0)", "코일 A 양 끝의 유도 기전력을 보여 준다. 바늘이 오른쪽(+)과 왼쪽(−)으로 번갈아 움직이는 것이 교류이다. 자석의 극이 코일 바로 앞을 지날 때가 아니라 두 코일 사이를 지날 때 바늘이 가장 크게 흔들리는 것을 확인해 보자.");

      // 전류 알갱이 (코일 A 회로)
      const loop = [...w1, ...w2];
      const cur = new PP.Flow(ctx, { path: PP.roundPath(loop, 0.4), count: 46, size: 0.16, color: "#ffe27a", glow: true });

      // 이름표
      ctx.label("코일 A", V3(0, Y + rMid + 0.3, -0.9), { cls: "val" });
      ctx.label("자기 선속 Φ", V3(0.2, Y + rMid + 1.4, 0.0));
      const nTag = ctx.label("N극", V3(0, 0.56 * R + 0.1, -0.2), { node: gen.rotor, cls: "hot" });
      const sTag = ctx.label("S극", V3(0, -(0.56 * R + 0.1), 0.2), { node: gen.rotor, cls: "cool" });
      ctx.label("전구", lampPos.add(V3(0, 1.0, 0)));
      ctx.label("전압계", meterPos.add(V3(0, 1.1, 0)));
      ctx.label("손잡이 = 터빈", V3(5.4, Y + 2.6, 0));
      ctx.label("고정자 코일", V3(1.8, Y - 2.3, -2.2));
      ctx.label("슬립 링", V3(-L / 2 - 0.35, Y - 0.8, -0.3));
      void nTag; void sTag;

      const A = 0.04; // 코일 한 바퀴 넓이 (m²)
      const Rload = 40, Rcoil = 8;
      const s = { theta: 0.35, omega: 0, phi: 0, emf: 0, I: 0, P: 0, torque: 0, emax: 0, hist: [] };
      const api = {
        defaultCam: "all",
        graphNote: "가로축: 회전각. 초록 점선 = 코일 A 의 자기 선속 Φ, 주황 = 유도 기전력 ε. Φ 가 0 을 지날 때 ε 가 가장 크다.",
        cams: {
          all: { label: "전체", target: [0, Y + 0.8, -0.5], alpha: -Math.PI / 2 - 0.55, beta: 1.08, radius: 21 },
          coil: { label: "코일 A 가까이", target: [0, Y + 1.6, 0], alpha: -Math.PI / 2 - 0.25, beta: 0.72, radius: 9.5 },
          axis: { label: "축 방향(단면)", target: [0, Y, 0], alpha: Math.PI, beta: Math.PI / 2 - 0.05, radius: 15 },
          meter: { label: "전구·전압계", target: [0.5, Y + R + 2.6, -2.2], alpha: -Math.PI / 2 - 0.1, beta: 1.25, radius: 11 },
        },
        update(dt) {
          const rpm = ctx.val("rpm"), N = ctx.val("N"), Bf = ctx.val("Bf"), closed = ctx.val("closed");
          const target = (rpm * TAU) / 60;
          s.omega += (target - s.omega) * Math.min(1, dt * 3);
          s.theta += s.omega * dt;
          const e = (p / 2) * s.theta;
          s.phi = Bf * A * Math.cos(e);
          s.emax = N * Bf * A * s.omega * (p / 2);
          s.emf = s.emax * Math.sin(e);
          s.I = closed ? s.emf / (Rload + Rcoil) : 0;
          s.P = s.I * s.I * Rload;
          s.torque = s.omega > 0.01 ? (s.emf * s.I) / s.omega : 0;
          const drive = clamp(s.emax / 30, 0, 1);
          gen.update(s.theta, drive);
          if (ctx.val("solo")) for (const c of gen.coils) if (c !== coilA && c.ph.name !== "A'") c.mat.emissiveColor.scaleInPlace(0.12);
          fluxNode.scaling.y = 1.25 * Math.cos(e) * (Bf / 0.8) + (Math.cos(e) >= 0 ? 0.001 : -0.001);
          const tb = clamp(Math.abs(s.I) / 0.6, 0, 1);
          filMat.emissiveColor.set(1.0 * tb, 0.7 * tb, 0.28 * tb);
          lampLight.intensity = 1.6 * tb * tb;
          needlePivot.rotation.z = -clamp(s.emf / 40, -1, 1) * 1.0;
          cur.update(dt, closed ? clamp(s.I * 14, -10, 10) : 0);
          cur.density = closed ? 1 : 0;
        },
        readouts() {
          const f = (p * (s.omega * 60 / TAU)) / 120;
          return [
            ["회전 속도", (s.omega * 60 / TAU).toFixed(0) + " rpm"],
            ["주파수 f", f.toFixed(2) + " Hz"],
            ["자기 선속 Φ (A)", (s.phi * 1000).toFixed(1) + " mWb"],
            ["유도 기전력 ε", s.emf.toFixed(1) + " V"],
            ["최대 기전력 NBAω", s.emax.toFixed(1) + " V", "good"],
            ["전류 I", (s.I * 1000).toFixed(0) + " mA"],
            ["전구 전력", s.P.toFixed(2) + " W"],
            ["렌츠 법칙: 필요한 토크", s.torque.toFixed(2) + " N·m", s.torque > 0.05 ? "warn" : ""],
          ];
        },
        draw(g, w, h) {
          g.clearRect(0, 0, w, h);
          const pad = 26, mid = h / 2 + 6, Aamp = h / 2 - 24;
          g.strokeStyle = "rgba(255,255,255,.18)"; g.lineWidth = 1;
          g.beginPath(); g.moveTo(pad, mid); g.lineTo(w - 6, mid); g.stroke();
          g.font = "12px system-ui, sans-serif"; g.fillStyle = "rgba(230,244,255,.85)";
          g.fillText("코일 A: 자기 선속 Φ 와 기전력 ε", pad + 4, 13);
          g.fillText("θ", w - 14, mid - 6);
          const span = 4 * Math.PI, e0 = (p / 2) * s.theta;
          const ampE = clamp(s.emax / 40, 0, 1);
          const ampF = ctx.val("Bf") / 1.5;
          const plot = (fn, col, dash) => {
            g.setLineDash(dash || []); g.strokeStyle = col; g.lineWidth = 2.2; g.beginPath();
            for (let i = 0; i <= 200; i++) {
              const t = i / 200, e = e0 - span * (1 - t);
              const x = pad + t * (w - pad - 12), y = mid - Aamp * fn(e);
              i ? g.lineTo(x, y) : g.moveTo(x, y);
            }
            g.stroke(); g.setLineDash([]);
          };
          plot((e) => ampF * Math.cos(e), "#b9ff5a", [5, 4]);
          plot((e) => ampE * Math.sin(e), "#ff9a3d");
          g.fillStyle = "#b9ff5a"; g.beginPath(); g.arc(w - 12, mid - Aamp * ampF * Math.cos(e0), 4, 0, TAU); g.fill();
          g.fillStyle = "#ff9a3d"; g.beginPath(); g.arc(w - 12, mid - Aamp * ampE * Math.sin(e0), 4, 0, TAU); g.fill();
          g.fillStyle = "#b9ff5a"; g.fillText("Φ", 8, mid - Aamp * 0.6);
          g.fillStyle = "#ff9a3d"; g.fillText("ε", 8, mid + Aamp * 0.6);
        },
      };
      return api;
    },
  });
})();
