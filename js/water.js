/* 물 표현 — 직접 만든 셰이더 (외부 텍스처 없이 인터넷 없이 동작)
 *  수면: 게르스트너 파(최대 5개)를 꼭짓점에서 합성해 마루는 뾰족하고 골은 둥근 실제 파도 모양을 만들고,
 *        잔물결(fbm 노이즈 법선) · 프레넬 하늘 반사 · 태양 반짝임 · 마루를 통과한 빛(청록) · 마루 거품 · 해안/벽 거품 · 소용돌이 거품
 *  단면(스커트): 잘라 낸 물의 옆면. 수면선은 같은 파도 식을 따라 출렁이고, 깊을수록 어두워지며 빛줄기·코스틱이 일렁인다
 *  heightAt(x, z, t): 같은 파도 식을 CPU 에서 계산 (공기실 수위, 물보라에 사용)
 */
"use strict";
(function () {
  const B = BABYLON, PP = window.PP, TAU = PP.TAU;
  const NW = 5;

  const WAVE_GLSL = `
    uniform vec4 wA[${NW}];   // 방향 x, 방향 z, 진폭 A, 파수 k
    uniform vec4 wB[${NW}];   // 각진동수 ω, 뾰족함 Q, 위상, 0
    uniform float time;
    vec3 gerstner(vec2 p, out vec3 nrm) {
      vec3 d = vec3(0.0);
      vec3 n = vec3(0.0, 1.0, 0.0);
      for (int i = 0; i < ${NW}; i++) {
        vec2 dir = wA[i].xy; float A = wA[i].z, k = wA[i].w, w = wB[i].x, Q = wB[i].y;
        float f = k * dot(dir, p) - w * time + wB[i].z;
        float c = cos(f), s = sin(f);
        d.x += Q * A * dir.x * c; d.z += Q * A * dir.y * c; d.y += A * s;
        n.x -= dir.x * k * A * c; n.z -= dir.y * k * A * c; n.y -= Q * k * A * s;
      }
      nrm = normalize(n);
      return d;
    }`;
  const NOISE_GLSL = `
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
    float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; } return v; }`;

  const SURF_VS = `
    precision highp float;
    attribute vec3 position;
    uniform mat4 world; uniform mat4 viewProjection;
    uniform float level; uniform vec4 bounds;
    varying vec3 vPos; varying vec3 vN; varying float vH;
    ${WAVE_GLSL}
    void main() {
      vec4 wp = world * vec4(position, 1.0);
      vec3 n; vec3 d = gerstner(wp.xz, n);
      // 가장자리에서는 옆으로 밀리지 않게 (단면과 맞물리게)
      float ex = clamp((wp.x - bounds.x) / 1.5, 0.0, 1.0) * clamp((bounds.y - wp.x) / 1.5, 0.0, 1.0);
      float ez = clamp((wp.z - bounds.z) / 1.5, 0.0, 1.0) * clamp((bounds.w - wp.z) / 1.5, 0.0, 1.0);
      d.x *= ex; d.z *= ez;
      wp.xyz += d; wp.y += level;
      vPos = wp.xyz; vN = n; vH = d.y;
      gl_Position = viewProjection * wp;
    }`;
  const SURF_FS = `
    precision highp float;
    uniform vec3 camPos; uniform vec3 sunDir;
    uniform vec3 deep; uniform vec3 shallow; uniform vec3 skyTop; uniform vec3 skyHor;
    uniform float alpha; uniform float ampSum; uniform float time; uniform float detail; uniform float crestFoam;
    uniform vec4 hole;   // x0, x1, z0, z1 — 이 안은 그리지 않음 (공기실 자리)
    uniform vec4 shore;  // 해안 x, 거품 띠 폭, 벽 x, 벽 반폭 z
    uniform vec4 spots[3]; // x, z, 반지름, 세기 — 수차 출구 등 소용돌이 거품
    uniform vec2 drift;  // 거품·잔물결이 흘러가는 속도 (물살)
    uniform vec2 shoreAxis; // 해안까지 재는 방향 (기본 +x)
    varying vec3 vPos; varying vec3 vN; varying float vH;
    ${NOISE_GLSL}
    void main() {
      if (hole.x < hole.y && vPos.x > hole.x && vPos.x < hole.y && vPos.z > hole.z && vPos.z < hole.w) discard;
      vec2 flowP = vPos.xz - drift * time;
      // 잔물결 법선
      vec2 q = flowP * 0.85 + vec2(time * 0.31, time * 0.17);
      float e = 0.12, h0 = fbm(q), hx = fbm(q + vec2(e, 0.0)), hz = fbm(q + vec2(0.0, e));
      vec2 q2 = flowP * 2.6 - vec2(time * 0.5, time * 0.37);
      float g0 = noise(q2), gx = noise(q2 + vec2(e, 0.0)), gz = noise(q2 + vec2(0.0, e));
      vec3 N = normalize(vN + detail * (vec3(-(hx - h0) / e, 0.0, -(hz - h0) / e) * 0.32 + vec3(-(gx - g0) / e, 0.0, -(gz - g0) / e) * 0.08));
      vec3 V = normalize(camPos - vPos);
      float ndv = max(dot(N, V), 0.0);
      float F = 0.02 + 0.98 * pow(1.0 - ndv, 5.0);
      vec3 R = reflect(-V, N);
      vec3 sky = mix(skyHor, skyTop, smoothstep(-0.05, 0.55, R.y));
      float sd = max(dot(R, sunDir), 0.0);
      float spec = pow(sd, 900.0) * 9.0 + pow(sd, 90.0) * 0.5;
      float hn = clamp(vH / max(ampSum, 0.02) * 0.5 + 0.5, 0.0, 1.0);
      vec3 body = mix(deep, shallow, 0.25 + 0.55 * hn);
      float diff = max(dot(N, sunDir), 0.0);
      body *= 0.75 + 0.35 * diff;
      // 마루를 통과한 햇빛 (청록 투과광)
      float sss = pow(clamp(dot(V, -sunDir) * 0.5 + 0.5, 0.0, 1.0), 2.0) * smoothstep(0.5, 1.0, hn);
      body += vec3(0.05, 0.42, 0.38) * sss * 0.9 + vec3(0.0, 0.12, 0.1) * smoothstep(0.55, 1.0, hn);
      vec3 col = mix(body, sky, F) + spec * vec3(1.0, 0.96, 0.86);
      // 거품
      float fn = fbm(flowP * 0.6 + vec2(time * 0.21, -time * 0.13));
      float fine = noise(flowP * 3.1 + time * 0.4);
      float foam = smoothstep(0.74, 0.97, hn + 0.3 * (fn - 0.5)) * crestFoam;
      if (shore.y > 0.0) {
        float sx = abs(vPos.z) < shore.w ? shore.z : shore.x;
        float dist = sx - dot(vPos.xz, shoreAxis);
        foam += smoothstep(shore.y, 0.0, dist) * smoothstep(0.3, 0.75, fn + 0.25 * fine) * (0.6 + 0.6 * hn);
      }
      for (int i = 0; i < 3; i++) {
        float dd = length(vPos.xz - spots[i].xy);
        float sw = fbm(vec2(atan(vPos.z - spots[i].y, vPos.x - spots[i].x) * 2.0 + time * 1.2, dd * 0.8 - time * 1.6));
        foam += spots[i].w * smoothstep(spots[i].z, 0.0, dd) * smoothstep(0.35, 0.7, sw);
      }
      foam = clamp(foam * (0.75 + 0.5 * fine), 0.0, 1.0);
      col = mix(col, vec3(0.94, 0.97, 1.0) * (0.85 + 0.2 * diff), foam * 0.9);
      gl_FragColor = vec4(col, clamp(mix(alpha, 1.0, max(F * 0.7, foam)), 0.0, 1.0));
    }`;

  const SKIRT_VS = `
    precision highp float;
    attribute vec3 position; attribute vec2 uv;
    uniform mat4 viewProjection; uniform float level; uniform float bottom; uniform vec2 lineDir;
    varying float vSurf; varying float vY; varying float vS;
    ${WAVE_GLSL}
    void main() {
      vec3 n; vec3 d = gerstner(position.xz, n);
      vec3 p = position;
      float surf = level + d.y;
      p.y = uv.y > 0.5 ? surf : bottom;
      vSurf = surf; vY = p.y; vS = dot(p.xz, lineDir);
      gl_Position = viewProjection * vec4(p, 1.0);
    }`;
  const SKIRT_FS = `
    precision highp float;
    uniform vec3 deep; uniform vec3 shallow; uniform float time; uniform float alpha; uniform float murk;
    varying float vSurf; varying float vY; varying float vS;
    ${NOISE_GLSL}
    void main() {
      float depth = max(vSurf - vY, 0.0);
      vec3 col = mix(shallow * 1.15, deep * 0.55, 1.0 - exp(-depth * murk));
      // 빛줄기
      float shaft = pow(max(0.0, sin(vS * 0.42 + time * 0.25 + depth * 0.12) * sin(vS * 0.16 - time * 0.18 + 1.3)), 5.0) * exp(-depth * 0.22);
      // 코스틱 (수면 가까이 일렁이는 밝은 무늬)
      float c = fbm(vec2(vS * 0.9 + time * 0.5, depth * 1.6 - time * 0.45));
      float caustic = smoothstep(0.55, 0.8, c) * exp(-depth * 0.55);
      // 떠다니는 작은 알갱이
      float mote = smoothstep(0.93, 1.0, noise(vec2(vS * 3.0 + time * 0.2, vY * 3.0 - time * 0.3))) * 0.25;
      col += vec3(0.55, 0.85, 0.95) * (shaft * 0.35 + caustic * 0.32 + mote);
      // 수면선 (반짝이는 띠)
      float edge = smoothstep(0.16, 0.0, depth);
      col = mix(col, vec3(0.86, 0.96, 1.0), edge * 0.8);
      float a = alpha + (1.0 - alpha) * (1.0 - exp(-depth * 0.08)) * 0.5;
      gl_FragColor = vec4(col, max(a, edge * 0.9));
    }`;

  const PIPE_VS = `
    precision highp float;
    attribute vec3 position; attribute vec3 normal; attribute vec2 uv;
    uniform mat4 world; uniform mat4 viewProjection;
    varying vec3 vPos; varying vec3 vN; varying vec2 vUV;
    void main() { vec4 wp = world * vec4(position, 1.0); vPos = wp.xyz; vN = normalize(mat3(world) * normal); vUV = uv; gl_Position = viewProjection * wp; }`;
  const PIPE_FS = `
    precision highp float;
    uniform vec3 camPos; uniform vec3 color; uniform vec3 glass;
    uniform float phase; uniform float len; uniform float steam; uniform float amount; uniform float bubbles;
    varying vec3 vPos; varying vec3 vN; varying vec2 vUV;
    ${NOISE_GLSL}
    void main() {
      vec3 V = normalize(camPos - vPos);
      float ndv = abs(dot(normalize(vN), V));
      float rim = pow(1.0 - ndv, 2.2);
      float sAlong = vUV.y * len, u = vUV.x;
      vec3 col; float a;
      if (steam > 0.5) {
        // 소용돌이치며 밀려가는 증기 덩어리
        float w1 = fbm(vec2(u * 5.0 + sAlong * 0.12, sAlong * 0.55 - phase));
        float w2 = fbm(vec2(u * 9.0 - sAlong * 0.25, sAlong * 1.3 - phase * 1.7));
        float dens = smoothstep(0.32, 0.82, w1 * 0.75 + w2 * 0.45) * amount;
        col = mix(glass, color, dens) * (0.85 + 0.25 * ndv);
        a = 0.1 + 0.62 * dens;
      } else {
        // 흐르는 물: 줄무늬와 거품 방울
        float st = fbm(vec2(u * 3.5 + sin(sAlong * 0.4) * 0.3, sAlong * 0.7 - phase));
        float bub = smoothstep(0.9, 1.0, noise(vec2(u * 16.0, sAlong * 3.0 - phase * 2.2))) * bubbles * amount;
        col = color * (0.62 + 0.38 * ndv) + vec3(0.22, 0.26, 0.3) * smoothstep(0.55, 0.85, st) * amount + bub;
        a = mix(0.18, 0.62, amount) + bub * 0.4;
      }
      col += vec3(0.75, 0.88, 1.0) * rim * 0.45;
      gl_FragColor = vec4(col, clamp(a + rim * 0.3, 0.0, 1.0));
    }`;
  B.Effect.ShadersStore["ppPipeVertexShader"] = PIPE_VS;
  B.Effect.ShadersStore["ppPipeFragmentShader"] = PIPE_FS;
  B.Effect.ShadersStore["ppSurfVertexShader"] = SURF_VS;
  B.Effect.ShadersStore["ppSurfFragmentShader"] = SURF_FS;
  B.Effect.ShadersStore["ppSkirtVertexShader"] = SKIRT_VS;
  B.Effect.ShadersStore["ppSkirtFragmentShader"] = SKIRT_FS;

  const c3 = (h) => { const c = B.Color3.FromHexString(h); return c; };

  /* o: {x0,x1,z0,z1, nx, nz, level, waves:[{dir:[x,z], A, L, T, Q, phase}], deep, shallow, alpha, detail, crestFoam, hole, shore, drift} */
  PP.makeWater = function (ctx, o) {
    const scene = ctx.scene;
    const W = o.x1 - o.x0, D = o.z1 - o.z0;
    const mesh = B.MeshBuilder.CreateGround("water", { width: W, height: D, subdivisionsX: o.nx || Math.ceil(W * 2), subdivisionsY: o.nz || Math.ceil(D * 2) }, scene);
    mesh.position.set((o.x0 + o.x1) / 2, 0, (o.z0 + o.z1) / 2);
    mesh.alwaysSelectAsActiveMesh = true;
    mesh.metadata = { noShadow: true, noOcclude: true };
    const mat = new B.ShaderMaterial("waterMat", scene, { vertex: "ppSurf", fragment: "ppSurf" }, {
      attributes: ["position"],
      uniforms: ["world", "viewProjection", "level", "bounds", "wA", "wB", "time", "camPos", "sunDir", "deep", "shallow", "skyTop", "skyHor", "alpha", "ampSum", "detail", "crestFoam", "hole", "shore", "spots", "drift", "shoreAxis"],
      needAlphaBlending: true,
    });
    mat.backFaceCulling = false;
    mesh.material = mat;
    const api = {
      mesh, mat, skirts: [], t: 0, level: o.level || 0, wa: new Float32Array(4 * NW), wb: new Float32Array(4 * NW), ampSum: 0, list: [],
      deep: c3(o.deep || "#0b3d63"), shallow: c3(o.shallow || "#1f86a8"),
      setWaves(list) {
        this.list = list.slice(0, NW);
        this.wa.fill(0); this.wb.fill(0); this.ampSum = 0;
        this.list.forEach((w, i) => {
          const len = Math.hypot(w.dir[0], w.dir[1]) || 1, k = TAU / w.L;
          const omega = w.T ? TAU / w.T : Math.sqrt(9.81 * k);
          const Q = w.Q ?? Math.min(1, 0.55 / Math.max(1e-4, k * w.A * this.list.length));
          this.wa.set([w.dir[0] / len, w.dir[1] / len, w.A, k], 4 * i);
          this.wb.set([omega, Q, w.phase || 0, 0], 4 * i);
          this.ampSum += w.A;
        });
      },
      heightAt(x, z, t = this.t) {
        let y = 0;
        for (let i = 0; i < NW; i++) {
          const A = this.wa[4 * i + 2]; if (!A) continue;
          y += A * Math.sin(this.wa[4 * i + 3] * (this.wa[4 * i] * x + this.wa[4 * i + 1] * z) - this.wb[4 * i] * t + this.wb[4 * i + 2]);
        }
        return this.level + y;
      },
      spots: new Float32Array(12),
      setSpot(i, x, z, r, s) { this.spots.set([x, z, r, s], 4 * i); },
      update(dt) {
        this.t += dt;
        const cam = scene.activeCamera;
        const sun = ctx.sun.direction.scale(-1).normalize();
        for (const m of [mat, ...this.skirts.map((s) => s.mat)]) {
          m.setArray4("wA", this.wa); m.setArray4("wB", this.wb);
          m.setFloat("time", this.t); m.setFloat("level", this.level);
          m.setColor3("deep", this.deep); m.setColor3("shallow", this.shallow);
        }
        mat.setVector3("camPos", cam.globalPosition);
        mat.setVector3("sunDir", sun);
        mat.setFloat("ampSum", this.ampSum);
        mat.setArray4("spots", this.spots);
      },
    };
    mat.setVector4("bounds", new B.Vector4(o.x0, o.x1, o.z0, o.z1));
    mat.setColor3("skyTop", c3(o.skyTop || "#6fb3e3"));
    mat.setColor3("skyHor", c3(o.skyHor || "#d7ebf4"));
    mat.setFloat("alpha", o.alpha ?? 0.9);
    mat.setFloat("detail", o.detail ?? 1);
    mat.setFloat("crestFoam", o.crestFoam ?? 1);
    mat.setVector4("hole", o.hole ? new B.Vector4(...o.hole) : new B.Vector4(0, 0, 0, 0));
    mat.setVector4("shore", o.shore ? new B.Vector4(...o.shore) : new B.Vector4(0, 0, 0, 0));
    mat.setVector2("drift", new B.Vector2(...(o.drift || [0, 0])));
    mat.setVector2("shoreAxis", new B.Vector2(...(o.shoreAxis || [1, 0])));
    api.setDrift = (x, z) => mat.setVector2("drift", new B.Vector2(x, z));
    api.setWaves(o.waves || []);
    api.update(0);
    return api;
  };

  /* 단면: (x,z) 선분 p0 → p1 을 따라 수면에서 bottom 까지 세운 물의 옆면 */
  PP.makeWaterSkirt = function (ctx, water, o) {
    const scene = ctx.scene;
    const n = o.n || 160;
    const [x0, z0] = o.p0, [x1, z1] = o.p1;
    const pos = [], uv = [], idx = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
      pos.push(x, 0, z, x, 0, z); uv.push(t, 1, t, 0);
      if (i < n) { const a = 2 * i; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const mesh = new B.Mesh("waterSkirt", scene);
    const vd = new B.VertexData(); vd.positions = pos; vd.uvs = uv; vd.indices = idx; vd.applyToMesh(mesh);
    mesh.alwaysSelectAsActiveMesh = true;
    mesh.metadata = { noShadow: true, noOcclude: true };
    const mat = new B.ShaderMaterial("skirtMat", scene, { vertex: "ppSkirt", fragment: "ppSkirt" }, {
      attributes: ["position", "uv"],
      uniforms: ["viewProjection", "level", "bottom", "lineDir", "wA", "wB", "time", "deep", "shallow", "alpha", "murk"],
      needAlphaBlending: true,
    });
    mat.backFaceCulling = false;
    const L = Math.hypot(x1 - x0, z1 - z0) || 1;
    mat.setFloat("bottom", o.bottom);
    mat.setVector2("lineDir", new B.Vector2((x1 - x0) / L, (z1 - z0) / L));
    mat.setFloat("alpha", o.alpha ?? 0.78);
    mat.setFloat("murk", o.murk ?? 0.16);
    mesh.material = mat;
    const sk = { mesh, mat };
    water.skirts.push(sk);
    water.update(0);
    return sk;
  };

  /* 관 속을 흐르는 유체 (증기 · 물) — 투명한 관 표면에 흐르는 무늬를 그린다
   *  o: {radius, steam:true|false, color, glass, round, bubbles}. update(dt, rate) 로 흐름 세기(0~1)와 빠르기 */
  PP.makeFluidPipe = function (ctx, name, pts, o) {
    const path = PP.roundPath(pts, o.round ?? 1.2);
    const mesh = B.MeshBuilder.CreateTube(name, { path, radius: o.radius, tessellation: 24, cap: B.Mesh.NO_CAP, sideOrientation: B.Mesh.DOUBLESIDE }, ctx.scene);
    let len = 0; for (let i = 1; i < path.length; i++) len += B.Vector3.Distance(path[i - 1], path[i]);
    const mat = new B.ShaderMaterial(name + "Mat", ctx.scene, { vertex: "ppPipe", fragment: "ppPipe" }, {
      attributes: ["position", "normal", "uv"],
      uniforms: ["world", "viewProjection", "camPos", "color", "glass", "phase", "len", "steam", "amount", "bubbles"],
      needAlphaBlending: true,
    });
    mat.backFaceCulling = false;
    mat.setFloat("len", len);
    mat.setFloat("steam", o.steam ? 1 : 0);
    mat.setColor3("color", c3(o.color || (o.steam ? "#ffffff" : "#2f8fe0")));
    mat.setColor3("glass", c3(o.glass || "#9fb7c8"));
    mat.setFloat("bubbles", o.bubbles ?? 0.6);
    mesh.material = mat;
    mesh.metadata = { noShadow: true, noOcclude: true };
    // 관 테두리 (플랜지)
    const ring = (p, q) => {
      const r = B.MeshBuilder.CreateTorus(name + "Fl", { diameter: o.radius * 2.15, thickness: o.radius * 0.22, tessellation: 24 }, ctx.scene);
      r.position.copyFrom(p);
      const d = q.subtract(p).normalize(), ax = B.Vector3.Cross(B.Axis.Y, d);
      r.rotationQuaternion = ax.length() > 1e-5 ? B.Quaternion.RotationAxis(ax.normalize(), Math.acos(PP.clamp(d.y, -1, 1))) : B.Quaternion.Identity();
      r.material = ctx.M.steel;
    };
    ring(path[0], path[1]); ring(path[path.length - 1], path[path.length - 2]);
    const api = { mesh, mat, path, len, phase: 0, update(dt, rate, amount = 1) {
      this.phase += dt * rate * (o.speed || 1.6);
      mat.setFloat("phase", this.phase);
      mat.setFloat("amount", PP.clamp(amount, 0, 1));
      mat.setVector3("camPos", ctx.scene.activeCamera.globalPosition);
    } };
    api.update(0, 0, 1);
    return api;
  };

  /* 부드러운 구름 덩어리 그림 (증기·수증기·연기 입자용) */
  PP.cloudTexture = function (scene) {
    const N = 128, t = new B.DynamicTexture("cloud", N, scene, true);
    const g = t.getContext(), img = g.createImageData(N, N);
    const rnd = []; for (let i = 0; i < 64 * 64; i++) rnd.push(Math.random());
    const vn = (x, y) => { const xi = Math.floor(x) & 63, yi = Math.floor(y) & 63, xf = x - Math.floor(x), yf = y - Math.floor(y);
      const a = rnd[yi * 64 + xi], b = rnd[yi * 64 + ((xi + 1) & 63)], c = rnd[((yi + 1) & 63) * 64 + xi], d = rnd[((yi + 1) & 63) * 64 + ((xi + 1) & 63)];
      const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const dx = (x - N / 2) / (N / 2), dy = (y - N / 2) / (N / 2), r = Math.sqrt(dx * dx + dy * dy);
      let f = 0, amp = 0.5, fr = 4 / N * 8;
      for (let o = 0; o < 4; o++) { f += amp * vn(x * fr, y * fr); amp *= 0.5; fr *= 2; }
      const fall = Math.max(0, 1 - r); const al = Math.pow(fall, 1.4) * (0.45 + 0.9 * f);
      const i = (y * N + x) * 4, sh = 215 + 40 * f - 25 * Math.max(0, dy);
      img.data[i] = img.data[i + 1] = Math.min(255, sh); img.data[i + 2] = Math.min(255, sh + 8); img.data[i + 3] = Math.min(255, al * 255);
    }
    g.putImageData(img, 0, 0); t.hasAlpha = true; t.update();
    return t;
  };
})();
