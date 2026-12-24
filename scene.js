'use strict';
// Real-scale 3D view with a simple cloth simulation. Plain WebGL, no libraries.
const sceneState = { wind: 72, pole: 0, place: 'pole', yaw: -0.35, pitch: 0.06, zoom: 1 };
let sceneStop = null;
async function openScene() {
  sceneStop?.();
  const list = bareList(),
    W = list.W / 1000,
    H = list.H / 1000,
    s = sceneState;
  s.pole = +(W * 4).toFixed(2);
  s.zoom = 1;
  s.yaw = -0.35;
  s.pitch = 0.06;
  show(
    T('Bandeira em escala real'),
    '<button onclick="closeScene()">' +
      T('← Voltar') +
      '</button><canvas id="scene" aria-label="' +
      T('Bandeira em escala real') +
      '"></canvas><div class="pairs sceneBar"><label>' +
      T('Lugar') +
      '<select id="scenePlace">' +
      choices([['pole', T('Mastro ao ar livre')], ['wall', T('Parede')]], s.place) +
      '</select></label><label>' +
      T('Vento') +
      '<input type="range" id="sceneWind" min="0" max="100" value="' +
      s.wind +
      '"></label><label>' +
      T('Altura do mastro') +
      ' (m)<input type="number" id="scenePole" min="0.2" max="100" step="any" value="' +
      s.pole +
      '"></label><label>&nbsp;<button class="border wide" id="scenePhoto">' +
      T('Salvar imagem') +
      '</button></label></div><p><small>' +
      sizeText(list.W, list.H) +
      ' · ' +
      T('Pessoa de 1,75 m para comparação. Arraste para girar e use a roda para aproximar.') +
      '</small></p>',
  );
  const canvas = $('#scene');
  try {
    await runScene(canvas, W, H);
  } catch (error) {
    console.error(error);
    canvas.replaceWith(Object.assign(document.createElement('p'), { textContent: T('A visualização 3D precisa de WebGL.') }));
  }
}
function closeScene() {
  sceneStop?.();
  workshop('size');
}
async function runScene(canvas, W, H) {
  const s = sceneState,
    gl = canvas.getContext('webgl', { antialias: true, preserveDrawingBuffer: true });
  if (!gl) throw Error('webgl');
  // Flag texture, including the cloth outline.
  // Power-of-two sides allow mipmaps, which keep distant flags clean.
  const big = Math.min(2048, gl.getParameter(gl.MAX_TEXTURE_SIZE)),
    side2 = (v) => 2 ** Math.round(Math.log2(clamp(v, 16, big))),
    tw = side2(W >= H ? big : (big * W) / H),
    th = side2(W >= H ? (big * H) / W : big),
    url = URL.createObjectURL(new Blob([render()], { type: 'image/svg+xml' }));
  let art;
  try {
    const img = await picture(url);
    art = sheet(tw, th).canvas;
    art.getContext('2d').drawImage(img, 0, 0, tw, th);
  } finally {
    URL.revokeObjectURL(url);
  }
  if (!canvas.isConnected) return;
  const compile = (type, src) => {
    const q = gl.createShader(type);
    gl.shaderSource(q, src);
    gl.compileShader(q);
    if (!gl.getShaderParameter(q, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(q));
    return q;
  };
  const prog = gl.createProgram();
  gl.attachShader(
    prog,
    compile(
      gl.VERTEX_SHADER,
      'attribute vec3 p;attribute vec3 n;attribute vec2 t;uniform mat4 m;varying vec3 vn;varying vec2 vt;varying vec3 vp;void main(){vn=n;vt=t;vp=p;gl_Position=m*vec4(p,1.);}',
    ),
  );
  gl.attachShader(
    prog,
    compile(
      gl.FRAGMENT_SHADER,
      `precision highp float;varying vec3 vn;varying vec2 vt;varying vec3 vp;uniform sampler2D tex;uniform vec3 color;uniform int kind;uniform float back;uniform vec3 eye;
      void main(){
        vec3 sky=vec3(.86,.90,.95);
        if(kind==2){
          vec2 g=abs(fract(vp.xz-.5)-.5);float d=length(vp-eye);
          float w=.004+d*.0012;float l=1.-min(smoothstep(0.,w,g.x),smoothstep(0.,w,g.y));
          vec3 c=mix(color,color*.86,l*exp(-d*.03));
          gl_FragColor=vec4(mix(c,sky,1.-exp(-d*.012)),1.);return;}
        if(kind==3){float a=texture2D(tex,vt).a;if(a<.5)discard;gl_FragColor=vec4(color,1.);return;}
        vec3 n=normalize(vn);if(dot(n,eye-vp)<0.)n=-n;
        vec3 L=normalize(vec3(-.45,.75,.9));
        float light=.62+.5*max(0.,dot(n,L))+.06*n.y;
        if(kind==1){
          vec2 uv=vt;if(back>.5&&!gl_FrontFacing)uv.x=1.-uv.x;
          vec4 c=texture2D(tex,uv);if(c.a<.4)discard;
          gl_FragColor=vec4(c.rgb/c.a*min(light,1.06),1.);
        }else gl_FragColor=vec4(color*light,1.);}`,
    ),
  );
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  const at = (n) => gl.getAttribLocation(prog, n),
    un = (n) => gl.getUniformLocation(prog, n),
    U = { m: un('m'), color: un('color'), kind: un('kind'), back: un('back'), eye: un('eye'), tex: un('tex') };
  const texture = (src) => {
    const q = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, q);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const fine = gl.getExtension('EXT_texture_filter_anisotropic');
    if (fine) gl.texParameterf(gl.TEXTURE_2D, fine.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    return q;
  };
  const flagTex = texture(art),
    human = sheet(256, 512);
  human.scale(1.28, 1);
  drawPerson(human);
  const humanTex = texture(human.canvas);
  // Meshes hold position, normal and texture coordinates in eight floats.
  const mesh = (data, index, dynamic) => {
    const v = gl.createBuffer(),
      i = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, v);
    gl.bufferData(gl.ARRAY_BUFFER, data, dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, i);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl.STATIC_DRAW);
    return { v, i, n: index.length };
  };
  const drawMesh = (q, kind, color = [1, 1, 1], tex = flagTex) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, q.v);
    [['p', 3, 0], ['n', 3, 12], ['t', 2, 24]].forEach(([k, n, o]) => {
      const a = at(k);
      if (a < 0) return;
      gl.enableVertexAttribArray(a);
      gl.vertexAttribPointer(a, n, gl.FLOAT, false, 32, o);
    });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, q.i);
    gl.uniform1i(U.kind, kind);
    gl.uniform3fv(U.color, color);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.drawElements(gl.TRIANGLES, q.n, gl.UNSIGNED_SHORT, 0);
  };
  const quad = (a, b, c, d, n) =>
    mesh(new Float32Array([a, b, c, d].flatMap((q, i) => [...q, ...n, [0, 1, 1, 0][i], [1, 1, 0, 0][i]])), [0, 1, 2, 0, 2, 3]);
  const tube = (x, z, y0, y1, r) => {
    const data = [],
      index = [];
    for (let i = 0; i <= 16; i++) {
      const a = (i * Math.PI) / 8;
      for (const y of [y0, y1]) data.push(x + r * Math.cos(a), y, z + r * Math.sin(a), Math.cos(a), 0, Math.sin(a), 0, 0);
      if (i < 16) index.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 2, 2 * i + 1, 2 * i + 3);
    }
    return mesh(new Float32Array(data), index);
  };
  // Cloth. Positions are measured in flag heights to keep the motion stable.
  const side = realOf().side === 'right' ? -1 : 1,
    ratio = W / H,
    ny = 22,
    nx = Math.round(clamp(ny * ratio, 10, 64)),
    N = (nx + 1) * (ny + 1),
    pos = new Float32Array(3 * N),
    old = new Float32Array(3 * N),
    data = new Float32Array(8 * N),
    ids = [],
    links = [],
    id = (i, j) => j * (nx + 1) + i;
  const rest = () => {
    for (let j = 0; j <= ny; j++)
      for (let i = 0; i <= nx; i++) {
        const k = 3 * id(i, j);
        pos[k] = (side * i * ratio) / nx;
        pos[k + 1] = -j / ny;
        pos[k + 2] = s.place === 'wall' ? 0 : 0.02 * Math.sin(i * 0.5 + j * 0.2) * (i / nx);
      }
    old.set(pos);
  };
  for (let j = 0; j <= ny; j++)
    for (let i = 0; i <= nx; i++) {
      const link = (a, b) => {
        if (i + a <= nx && i + a >= 0 && j + b <= ny)
          links.push([id(i, j), id(i + a, j + b), Math.hypot((a * ratio) / nx, b / ny)]);
      };
      link(1, 0);
      link(0, 1);
      link(1, 1);
      link(-1, 1);
      link(2, 0);
      link(0, 2);
      if (i < nx && j < ny) {
        const a = id(i, j),
          b = id(i + 1, j),
          c = id(i, j + 1),
          d = id(i + 1, j + 1);
        // The front faces the viewer on either hoist side.
        ids.push(...(side > 0 ? [a, c, b, b, c, d] : [a, b, c, b, d, c]));
      }
    }
  const flag = mesh(data, ids, true),
    normals = new Float32Array(3 * N);
  let time = 0;
  function step(dt) {
    time += dt;
    const wind = (s.wind / 100) * 11,
      gust = 1 + 0.25 * Math.sin(time * 1.3) + 0.12 * Math.sin(time * 3.1 + 1);
    face();
    for (let j = 0; j <= ny; j++)
      for (let i = 1; i <= nx; i++) {
        const k = 3 * id(i, j);
        const wx = side * wind * gust,
          wz = wind * 0.34 * Math.sin(time * 2.7 - i * (9 / nx) + j * 0.05) + wind * 0.1 * Math.sin(time * 5.3 - i * (17 / nx) + j * 0.12);
        const vx = (pos[k] - old[k]) / dt,
          vy = (pos[k + 1] - old[k + 1]) / dt,
          vz = (pos[k + 2] - old[k + 2]) / dt;
        const nxv = normals[k],
          nyv = normals[k + 1],
          nzv = normals[k + 2],
          push = (nxv * (wx - vx) + nyv * -vy + nzv * (wz - vz)) * 1.5;
        const ax = nxv * push + (wx - vx) * 0.16,
          ay = nyv * push - 5.2 - vy * 0.1,
          az = nzv * push + (wz - vz) * 0.12;
        for (const [q, a] of [[0, ax], [1, ay], [2, az]]) {
          const now = pos[k + q];
          pos[k + q] = now + (now - old[k + q]) * 0.992 + a * dt * dt;
          old[k + q] = now;
        }
      }
    for (let r = 0; r < 9; r++)
      for (const [a, b, len] of links) {
        const A = 3 * a,
          B = 3 * b,
          x = pos[B] - pos[A],
          y = pos[B + 1] - pos[A + 1],
          z = pos[B + 2] - pos[A + 2],
          d = Math.sqrt(x * x + y * y + z * z) || 1e-6,
          fa = a % (nx + 1) ? 1 : 0,
          fb = b % (nx + 1) ? 1 : 0;
        if (!(fa + fb)) continue;
        const f = (d - len) / d / (fa + fb);
        pos[A] += x * f * fa;
        pos[A + 1] += y * f * fa;
        pos[A + 2] += z * f * fa;
        pos[B] -= x * f * fb;
        pos[B + 1] -= y * f * fb;
        pos[B + 2] -= z * f * fb;
      }
  }
  function face() {
    for (let j = 0; j <= ny; j++)
      for (let i = 0; i <= nx; i++) {
        const a = 3 * id(Math.max(0, i - 1), j),
          b = 3 * id(Math.min(nx, i + 1), j),
          c = 3 * id(i, Math.max(0, j - 1)),
          d = 3 * id(i, Math.min(ny, j + 1)),
          ux = pos[b] - pos[a],
          uy = pos[b + 1] - pos[a + 1],
          uz = pos[b + 2] - pos[a + 2],
          vx = pos[d] - pos[c],
          vy = pos[d + 1] - pos[c + 1],
          vz = pos[d + 2] - pos[c + 2],
          x = uy * vz - uz * vy,
          y = uz * vx - ux * vz,
          z = ux * vy - uy * vx,
          l = Math.hypot(x, y, z) || 1,
          k = 3 * id(i, j);
        normals[k] = x / l;
        normals[k + 1] = y / l;
        normals[k + 2] = z / l;
      }
  }
  let props;
  function place() {
    rest();
    const wall = s.place === 'wall',
      pole = Math.max(s.pole, H * 1.05),
      top = wall ? Math.max(H + 0.3, 2.3) : pole - 0.02 * H,
      r = clamp(pole * 0.006, 0.006, 0.09);
    const back = side * (wall ? -(W / 2 + 0.75) : -0.9),
      zoneX = wall ? 0 : (side * W) / 2;
    props = {
      wall,
      top,
      origin: wall ? (-side * W) / 2 : side * r,
      height: wall ? Math.max(top, 2) : pole,
      floor: quad([-400, 0, 400], [400, 0, 400], [400, 0, -400], [-400, 0, -400], [0, 1, 0]),
      person: { x: back, z: wall ? 0.35 : 0.1 },
      centre: zoneX,
      pole: wall ? null : tube(0, 0, 0, pole + 2 * r, r),
      cap: wall ? null : tube(0, 0, pole + 2 * r, pole + 5 * r, 1.7 * r),
      wallMesh: wall ? quad([-400, 0, -0.03], [400, 0, -0.03], [400, 400, -0.03], [-400, 400, -0.03], [0, 0, 1]) : null,
    };
    if (!wall) for (let i = 0; i < 260; i++) step(1 / 90);
    else face();
  }
  function persp(eye, target, aspect) {
    const f = 1 / Math.tan(0.32),
      near = 0.05,
      far = 900,
      sub = (a, b) => a.map((v, i) => v - b[i]),
      cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
      unit = (a) => a.map((v) => v / Math.hypot(...a)),
      inner = (a, b) => a.reduce((n, v, i) => n + v * b[i], 0);
    const z = unit(sub(eye, target)),
      x = unit(cross([0, 1, 0], z)),
      y = cross(z, x),
      view = [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -inner(x, eye), -inner(y, eye), -inner(z, eye), 1],
      proj = [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0],
      m = new Float32Array(16);
    for (let c = 0; c < 4; c++)
      for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) m[4 * c + r] += proj[4 * k + r] * view[4 * c + k];
    return { m, right: x };
  }
  function paint() {
    const q = Math.min(2, devicePixelRatio || 1),
      cw = Math.round(canvas.clientWidth * q),
      ch = Math.round(canvas.clientHeight * q);
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    const aspect = cw / Math.max(1, ch),
      spanX = props.wall ? W + 2.6 : 2 * W + 2,
      spanY = props.height * 1.12,
      far = (Math.max(spanY, spanX / aspect) / 2 / Math.tan(0.32)) * 1.04 / s.zoom,
      t = clamp((s.zoom - 1) / 1.2, 0, 1),
      target = [props.centre * (props.wall ? 0 : 0.55 + 0.45 * t), props.height * 0.5 * (1 - t) + (props.top - H / 2) * t, 0],
      eye = [
        target[0] + far * Math.sin(s.yaw) * Math.cos(s.pitch),
        Math.max(0.12, target[1] + far * Math.sin(s.pitch)),
        target[2] + far * Math.cos(s.yaw) * Math.cos(s.pitch),
      ];
    const { m, right } = persp(eye, target, aspect);
    gl.viewport(0, 0, cw, ch);
    gl.clearColor(0.86, 0.9, 0.95, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.uniformMatrix4fv(U.m, false, m);
    gl.uniform3fv(U.eye, eye);
    gl.uniform1i(U.tex, 0);
    gl.uniform1f(U.back, realOf().back === 'read' ? 1 : 0);
    drawMesh(props.floor, 2, props.wall ? [0.72, 0.66, 0.58] : [0.62, 0.72, 0.56]);
    if (props.wallMesh) drawMesh(props.wallMesh, 0, [0.93, 0.92, 0.89]);
    if (props.pole) {
      drawMesh(props.pole, 0, [0.82, 0.83, 0.86]);
      drawMesh(props.cap, 0, [0.85, 0.7, 0.32]);
    }
    const { x, z } = props.person,
      hw = (1.75 * 200) / 512 / 2,
      A = [x - right[0] * hw, 0, z - right[2] * hw],
      B = [x + right[0] * hw, 0, z + right[2] * hw],
      body = quad(A, B, [B[0], 1.75, B[2]], [A[0], 1.75, A[2]], [0, 0, 1]);
    drawMesh(body, 3, [0.2, 0.22, 0.3], humanTex);
    gl.deleteBuffer(body.v);
    gl.deleteBuffer(body.i);
    for (let k = 0; k < N; k++) {
      data[8 * k] = props.origin + pos[3 * k] * H;
      data[8 * k + 1] = props.top + pos[3 * k + 1] * H;
      data[8 * k + 2] = pos[3 * k + 2] * H;
      data[8 * k + 3] = normals[3 * k];
      data[8 * k + 4] = normals[3 * k + 1];
      data[8 * k + 5] = normals[3 * k + 2];
      const u = (k % (nx + 1)) / nx;
      data[8 * k + 6] = side > 0 ? u : 1 - u;
      data[8 * k + 7] = Math.floor(k / (nx + 1)) / ny;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, flag.v);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
    drawMesh(flag, 1);
  }
  place();
  let frame = 0,
    last = 0,
    hold = null;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const loop = (now) => {
    if (!canvas.isConnected || !modal.open) return sceneStop?.();
    const dt = Math.min(0.033, (now - last) / 1000 || 0.016);
    last = now;
    if (!props.wall && !still) for (let i = 0; i < 2; i++) step(Math.max(0.004, dt / 2));
    face();
    paint();
    frame = requestAnimationFrame(loop);
  };
  sceneStop = () => {
    cancelAnimationFrame(frame);
    sceneStop = null;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  };
  canvas.onpointerdown = (e) => {
    hold = [e.clientX, e.clientY, s.yaw, s.pitch];
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = (e) => {
    if (!hold) return;
    const limit = props.wall ? 1.2 : 1e9;
    s.yaw = clamp(hold[2] - (e.clientX - hold[0]) * 0.008, -limit, limit);
    s.pitch = clamp(hold[3] + (e.clientY - hold[1]) * 0.006, -0.25, 1.2);
  };
  canvas.onpointerup = canvas.onpointercancel = () => (hold = null);
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      s.zoom = clamp(s.zoom * (e.deltaY < 0 ? 1.12 : 0.89), 0.5, 14);
    },
    { passive: false },
  );
  $('#sceneWind').oninput = (e) => (s.wind = +e.target.value);
  $('#scenePole').onchange = (e) => {
    s.pole = clamp(+e.target.value || 0.2, 0.2, 100);
    place();
  };
  $('#scenePlace').onchange = (e) => {
    s.place = e.target.value;
    s.yaw = s.place === 'wall' ? 0 : -0.35;
    place();
  };
  $('#scenePhoto').onclick = () => {
    paint();
    canvas.toBlob((b) => b && download(b, filename() + '_3D.png'), 'image/png');
  };
  frame = requestAnimationFrame(loop);
}
// A plain standing figure, 1.75 m tall on a 200 × 512 canvas.
function drawPerson(g) {
  g.fillStyle = '#000';
  g.strokeStyle = '#000';
  g.lineCap = g.lineJoin = 'round';
  g.beginPath();
  g.ellipse(100, 36, 25, 33, 0, 0, 7);
  g.fill();
  g.fillRect(89, 58, 22, 30);
  g.beginPath();
  g.moveTo(58, 92);
  g.quadraticCurveTo(100, 74, 142, 92);
  g.lineTo(134, 190);
  g.lineTo(138, 268);
  g.lineTo(62, 268);
  g.lineTo(66, 190);
  g.closePath();
  g.fill();
  const limb = (w, ...pts) => {
    g.lineWidth = w;
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke();
  };
  limb(20, [56, 104], [44, 180], [42, 254]);
  limb(20, [144, 104], [156, 180], [158, 254]);
  limb(34, [80, 262], [78, 380], [76, 486]);
  limb(34, [120, 262], [122, 380], [124, 486]);
  limb(18, [74, 502], [60, 502]);
  limb(18, [126, 502], [140, 502]);
}
