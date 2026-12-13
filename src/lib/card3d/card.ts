import * as THREE from "three";
import { VERT, FRAG } from "./shaders";
import { drawArt, drawFront, drawBack, glyphAtlas, labelTex, loadArt, WIN } from "./art";
import { CHARACTERS, type CardData, type CharId } from "./types";
import { isLowPower } from "../perf";

const W = 3.2, H = 2, D = 0.045, R = 0.14, DIN = 0.55;
function rr(s: THREE.Shape | THREE.Path, x: number, y: number, w: number, h: number, r: number) {
  const l = x - w / 2, b = y - h / 2, rt = x + w / 2, t = y + h / 2;
  s.moveTo(l + r, b); s.lineTo(rt - r, b); s.quadraticCurveTo(rt, b, rt, b + r); s.lineTo(rt, t - r); s.quadraticCurveTo(rt, t, rt - r, t);
  s.lineTo(l + r, t); s.quadraticCurveTo(l, t, l, t - r); s.lineTo(l, b + r); s.quadraticCurveTo(l, b, l + r, b);
}
const tex = (c: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t; };
const ease = (u: number) => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);

/** A 3D collectible wallet card: thick slab, recessed character window, 13 shader finishes, flip, spin, PNG and WebM export. */
export class Card {
  r: THREE.WebGLRenderer; scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(32, 1, 0.1, 50); g = new THREE.Group();
  mouse = new THREE.Vector2(); smooth = new THREE.Vector2(); flipT = 0; flipped = false; light = 0; accent = new THREE.Color("#a3ff3c");
  atlas: THREE.CanvasTexture; sideMat!: THREE.MeshStandardMaterial; wallMat!: THREE.MeshStandardMaterial; frontMat!: THREE.ShaderMaterial; backMat!: THREE.ShaderMaterial;
  wallBack!: THREE.Mesh; key!: THREE.DirectionalLight; pl!: THREE.PointLight;
  charCanvas = Object.assign(document.createElement("canvas"), { width: 520, height: 600 }); charTex: THREE.CanvasTexture;
  img: HTMLImageElement | null = null; d!: CardData; mood: CharId = "pip"; t0 = performance.now(); alive = true; raf = 0;
  low = false; lastR = 0; slowN = 0;
  visible = true; spinAt = -1; pose: { ry: number } | null = null; script: ((s: number) => { ry: number; rx: number }) | null = null; sT = 0;

  constructor(public canvas: HTMLCanvasElement) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, stencil: true, preserveDrawingBuffer: true });
    this.low = isLowPower(); this.r.setPixelRatio(Math.min(devicePixelRatio, this.low ? 1.25 : 2));
    this.scene.add(this.g); this.atlas = tex(glyphAtlas()); this.build();
    this.charTex = new THREE.CanvasTexture(this.charCanvas); this.charTex.colorSpace = THREE.SRGBColorSpace;
    (this.wallBack.material as THREE.MeshBasicMaterial).map = this.charTex;
    this.resize(); this.loop = this.loop.bind(this); this.raf = requestAnimationFrame(this.loop);
  }
  face() {
    return new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: {
      uArt: { value: null }, uUI: { value: null }, uAtlas: { value: this.atlas }, uTime: { value: 0 }, uMouse: { value: this.smooth },
      uFinish: { value: 0 }, uTheme: { value: 0 }, uAccent: { value: this.accent }, uSize: { value: new THREE.Vector2(W, H) } } });
  }
  build() {
    const outer = new THREE.Shape(); rr(outer, 0, 0, W, H, R);
    const sideGeo = new THREE.ExtrudeGeometry(outer, { depth: D, bevelEnabled: false, curveSegments: 12 }); sideGeo.translate(0, 0, -D);
    this.sideMat = new THREE.MeshStandardMaterial({ color: 0x151a18, roughness: 0.35, metalness: 0.5, emissive: this.accent, emissiveIntensity: 0.1 });
    this.g.add(new THREE.Mesh(sideGeo, [new THREE.MeshBasicMaterial({ visible: false }), this.sideMat]));
    const fs = new THREE.Shape(); rr(fs, 0, 0, W, H, R); const hole = new THREE.Path(); rr(hole, WIN.x, WIN.y, WIN.w, WIN.h, WIN.r); fs.holes.push(hole);
    this.frontMat = this.face(); this.g.add(new THREE.Mesh(new THREE.ShapeGeometry(fs, 12), this.frontMat));
    this.backMat = this.face(); const back = new THREE.Mesh(new THREE.ShapeGeometry(outer, 12), this.backMat); back.rotation.y = Math.PI; back.position.z = -D; this.g.add(back);
    const ws = new THREE.Shape(); rr(ws, WIN.x, WIN.y, WIN.w, WIN.h, WIN.r);
    const wg = new THREE.ExtrudeGeometry(ws, { depth: DIN, bevelEnabled: false, curveSegments: 8 }); wg.translate(0, 0, -DIN);
    this.wallMat = new THREE.MeshStandardMaterial({ color: 0x0d1210, roughness: 0.75, side: THREE.DoubleSide });
    this.wallMat.stencilWrite = true; this.wallMat.stencilRef = 1; this.wallMat.stencilFunc = THREE.EqualStencilFunc;
    const wm = new THREE.Mesh(wg, [new THREE.MeshBasicMaterial({ visible: false }), this.wallMat]); wm.renderOrder = 2; this.g.add(wm);
    const portal = <T extends THREE.Mesh>(m: THREE.Material, mesh: T) => { m.stencilWrite = true; m.stencilRef = 1; m.stencilFunc = THREE.EqualStencilFunc; mesh.renderOrder = 2; return mesh; };
    const mask = new THREE.Mesh(new THREE.ShapeGeometry(ws, 8), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false, side: THREE.FrontSide, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp }));
    mask.position.z = 0.001; mask.renderOrder = 1; this.g.add(mask);
    this.wallBack = new THREE.Mesh(new THREE.PlaneGeometry(WIN.w, WIN.h), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    portal(this.wallBack.material as THREE.Material, this.wallBack); this.wallBack.position.set(WIN.x, WIN.y, -DIN + 0.002); this.g.add(this.wallBack);
    const bz = new THREE.Shape(); rr(bz, WIN.x, WIN.y, WIN.w + 0.1, WIN.h + 0.1, WIN.r + 0.04); const bh = new THREE.Path(); rr(bh, WIN.x, WIN.y, WIN.w, WIN.h, WIN.r); bz.holes.push(bh);
    const bezel = new THREE.Mesh(new THREE.ExtrudeGeometry(bz, { depth: 0.018, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2 }), new THREE.MeshStandardMaterial({ color: 0xd8d2c0, roughness: 0.3, metalness: 0.35 }));
    bezel.position.z = 0.002; this.g.add(bezel);
    const lab = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.1), new THREE.MeshBasicMaterial({ map: tex(labelTex("[ HEYGECKO RECAP ]")), transparent: true }));
    portal(lab.material as THREE.Material, lab); lab.rotation.x = -Math.PI / 2; lab.position.set(WIN.x, WIN.y - WIN.h / 2 + 0.004, -DIN * 0.22); this.g.add(lab);
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.55));
    this.key = new THREE.DirectionalLight(0xffffff, 2.2); this.key.position.set(2, 3, 5); this.scene.add(this.key);
    this.pl = new THREE.PointLight(this.accent, 7, 3.5, 2); this.pl.position.set(WIN.x, WIN.y, -DIN * 0.45); this.g.add(this.pl);
  }
  async refresh(d?: CardData, mood?: CharId) {
    if (d) { this.d = d; this.mood = mood ?? this.mood; }
    try { await Promise.all([document.fonts.load('700 40px "Inter Variable"'), document.fonts.load('500 24px "JetBrains Mono Variable"'), document.fonts.load('700 40px "Fredoka Variable"'), loadArt()]); } catch {}
    const light = !!this.light, art = tex(drawArt(light));
    this.frontMat.uniforms.uArt.value = this.backMat.uniforms.uArt.value = art;
    this.frontMat.uniforms.uUI.value = tex(drawFront(this.d, this.mood, light));
    this.backMat.uniforms.uUI.value = tex(drawBack(this.d, light));
  }
  setFinish(i: number) { for (const m of [this.frontMat, this.backMat]) m.uniforms.uFinish.value = i; this.spin(); }
  setTheme(l: number) { this.light = l; for (const m of [this.frontMat, this.backMat]) m.uniforms.uTheme.value = l; this.wallMat.color.set(l ? 0x2a3a30 : 0x0d1210); this.refresh(); this.spin(); }
  setCharacter(mood: CharId) {
    const c = CHARACTERS[mood]; this.mood = mood; this.accent.set(c.accent); this.pl.color.set(c.accent); this.sideMat.emissive.set(c.accent);
    const im = new Image(); im.onload = () => { this.img = im; }; im.src = c.img; this.refresh(); this.spin();
  }
  spin() { this.spinAt = performance.now(); }
  flip() { this.flipped = !this.flipped; }
  pointer(nx: number, ny: number) { this.mouse.set(THREE.MathUtils.clamp(nx, -1, 1), THREE.MathUtils.clamp(ny, -1, 1)); }
  resize(w?: number, h?: number) {
    const el = this.canvas.parentElement!; w = w || el.clientWidth; h = h || el.clientHeight; if (!w || !h) return;
    this.r.setSize(w, h, false); this.cam.aspect = w / h;
    this.cam.position.z = Math.max(4.8, 4.0 / Math.min(1, this.cam.aspect / 1.55)); this.cam.updateProjectionMatrix();
  }
  drawChar(t: number) {
    const x = this.charCanvas.getContext("2d")!, w = 520, h = 600;
    if (this.img) { const s = Math.max(w / this.img.width, h / this.img.height) * (1.04 + 0.025 * Math.sin(t * 1.4)); const iw = this.img.width * s, ih = this.img.height * s; x.drawImage(this.img, (w - iw) / 2, (h - ih) / 2 + Math.sin(t * 1.4) * 5, iw, ih); }
    else { x.fillStyle = "#07100c"; x.fillRect(0, 0, w, h); }
    const v = x.createRadialGradient(w / 2, h / 2, 150, w / 2, h / 2, 400); v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,.5)"); x.fillStyle = v; x.fillRect(0, 0, w, h);
    this.charTex.needsUpdate = true;
  }
  loop() {
    if (!this.alive) return;
    const now = performance.now(), t = (now - this.t0) / 1000;
    this.smooth.lerp(this.mouse, 0.09); this.flipT += ((this.flipped ? 1 : 0) - this.flipT) * 0.09;
    let ry = this.smooth.x * 0.6 + this.flipT * Math.PI, rx = -this.smooth.y * 0.4;
    if (this.spinAt > 0) { const u = (now - this.spinAt) / 900; if (u >= 1) this.spinAt = -1; else ry += ease(u) * Math.PI * 2; }
    if (this.script) { const s = this.script(t - this.sT); ry = s.ry; rx = s.rx; }
    if (this.pose) { ry = this.pose.ry; rx = 0; }
    this.g.rotation.set(rx, ry, 0); this.key.position.set(this.smooth.x * 3, 2 + this.smooth.y * 2, 5);
    for (const m of [this.frontMat, this.backMat]) m.uniforms.uTime.value = t;
    // weak devices: cap the card at 30fps, and if it still can't keep up drop the render resolution to 1x
    if (this.visible && (!this.low || now - this.lastR >= 30)) {
      if (this.low && this.lastR) { this.slowN += now - this.lastR > 55 ? 1 : -1; if (this.slowN > 25 && this.r.getPixelRatio() > 1) { this.r.setPixelRatio(1); this.resize(); this.slowN = 0; } this.slowN = Math.max(0, this.slowN); }
      this.lastR = now; this.drawChar(t); this.r.render(this.scene, this.cam);
    }
    this.raf = requestAnimationFrame(this.loop);
  }
  dispose() { this.alive = false; cancelAnimationFrame(this.raf); this.r.dispose(); }
  async withExport<T>(fn: () => Promise<T>): Promise<T> {
    const pr = this.r.getPixelRatio(), sm = this.smooth.clone(), mm = this.mouse.clone();
    this.r.setPixelRatio(1); this.r.setSize(1800, 1125, false); this.cam.aspect = 1.6; this.cam.position.z = 4.5; this.cam.updateProjectionMatrix();
    this.smooth.set(0, 0); this.mouse.set(0, 0);
    try { return await fn(); } finally { this.r.setPixelRatio(pr); this.pose = null; this.script = null; this.mouse.copy(mm); this.smooth.copy(sm); this.resize(); }
  }
  png(side: "front" | "back") {
    return this.withExport(async () => {
      this.pose = { ry: side === "back" ? Math.PI : 0 }; await new Promise((r) => setTimeout(r, 140));
      this.r.render(this.scene, this.cam); return new Promise<Blob | null>((r) => this.canvas.toBlob(r, "image/png"));
    });
  }
  record(sec = 5, bg = "#0a120d") {
    return this.withExport(() => new Promise<Blob>((res) => {
      this.r.setClearColor(bg, 1);
      const rec = new MediaRecorder(this.canvas.captureStream(30), { mimeType: MediaRecorder.isTypeSupported("video/webm;codecs=vp9") ? "video/webm;codecs=vp9" : "video/webm", videoBitsPerSecond: 8e6 }), chunks: Blob[] = [];
      rec.ondataavailable = (e) => chunks.push(e.data);
      rec.onstop = () => { this.r.setClearColor(0, 0); res(new Blob(chunks, { type: "video/webm" })); };
      this.sT = (performance.now() - this.t0) / 1000; const sm = THREE.MathUtils.smoothstep;
      this.script = (s) => { const u = s / sec; return { ry: Math.sin(u * 6.283) * 0.4 + Math.PI * (sm(u, 0.22, 0.42) - sm(u, 0.62, 0.82)), rx: Math.sin(u * 12) * 0.08 }; };
      rec.start(); setTimeout(() => rec.stop(), sec * 1000);
    }));
  }
}
