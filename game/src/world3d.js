// The 3D harbour: Tanjung Api at first and last light. Gradient sky dome with a
// sun glow, faceted animated sea, the volcano the cape is named for, mangroves,
// reef rocks, channel buoys, Pak Darto's ferry on the horizon (the deadline),
// Laras on the auction pier with a bending rod, line, bobber, splash and ripples.

import { buildFish, animateFish } from './fishModels.js';

const V3 = (THREE, x, y, z) => new THREE.Vector3(x, y, z);

function canvasTexture(THREE, w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// A pool of thin cylinders used as rod segments and as the fishing line, so both
// read with real thickness in a screenshot (WebGL lines are one pixel).
class SegmentChain {
  constructor(THREE, scene, count, radius, color, opacity = 1) {
    this.THREE = THREE;
    this.meshes = [];
    const geo = new THREE.CylinderGeometry(radius, radius, 1, 6);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.visible = false;
      scene.add(m);
      this.meshes.push(m);
    }
  }
  setCurve(points) {
    const THREE = this.THREE;
    const up = V3(THREE, 0, 1, 0);
    for (let i = 0; i < this.meshes.length; i++) {
      const m = this.meshes[i];
      if (i >= points.length - 1) { m.visible = false; continue; }
      const a = points[i]; const b = points[i + 1];
      const mid = a.clone().add(b).multiplyScalar(0.5);
      const dir = b.clone().sub(a);
      const len = Math.max(dir.length(), 0.001);
      m.position.copy(mid);
      m.scale.set(1, len, 1);
      m.quaternion.setFromUnitVectors(up, dir.normalize());
      m.visible = true;
    }
  }
  hide() { for (const m of this.meshes) m.visible = false; }
}

export class World {
  constructor(THREE, canvas) {
    this.THREE = THREE;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = false;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12; // software-GL friendly; mood comes from light, not shadow maps
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(50, 16 / 10, 0.1, 500);
    this.camera.position.set(0, 6.0, 23.2);
    this.camera.lookAt(0, 1.7, -14);
    this.time = 0;
    this.phaseTarget = null;
    this.ripples = [];
    this.birds = [];
    this.buildLights();
    this.buildSky();
    this.buildSea();
    this.buildBackdrop();
    this.buildPier();
    this.buildFisher();
    this.rodChain = new SegmentChain(THREE, this.scene, 6, 0.055, 0x5d3a1e);
    this.lineChain = new SegmentChain(THREE, this.scene, 22, 0.03, 0xfff3d6, 0.98);
    this.buildBobber();
    this.buildParticles();
    this.buildShadowFish();
    this.heroFish = null;
    this.resize();
  }

  resize() {
    const w = window.innerWidth; const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  buildLights() {
    const THREE = this.THREE;
    this.hemi = new THREE.HemisphereLight(0xbfd9e8, 0x2e4a42, 0.95);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffd9a0, 2.4);
    this.sun.position.set(-28, 20, -30);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.camera.left = -30; this.sun.shadow.camera.right = 30;
    this.sun.shadow.camera.top = 30; this.sun.shadow.camera.bottom = -30;
    this.scene.add(this.sun);
    this.lanternLight = new THREE.PointLight(0xffb36b, 26, 26, 1.8);
    this.lanternLight.position.set(-8.5, 4.6, 9);
    this.scene.add(this.lanternLight);
    this.scene.fog = new THREE.Fog(0x8fb4c7, 55, 210);
  }

  buildSky() {
    const THREE = this.THREE;
    this.skyUniforms = {
      top: { value: new THREE.Color(0x2b4a73) },
      bottom: { value: new THREE.Color(0xf2a65a) },
      sunDir: { value: V3(THREE, -0.45, 0.22, -1).normalize() },
      sunColor: { value: new THREE.Color(0xffd9a0) },
    };
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(240, 24, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, fog: false,
        uniforms: this.skyUniforms,
        vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: [
          'varying vec3 vDir; uniform vec3 top; uniform vec3 bottom; uniform vec3 sunDir; uniform vec3 sunColor;',
          'void main(){ float h = clamp(vDir.y * 3.4 + 0.04, 0.0, 1.0);',
          ' vec3 col = mix(bottom, top, pow(h, 0.75));',
          ' float s = max(dot(normalize(vDir), normalize(sunDir)), 0.0);',
          ' col += sunColor * (pow(s, 90.0) * 1.5 + pow(s, 8.0) * 0.38);',
          ' col += sunColor * 0.05 * sin(vDir.y * 60.0) * (1.0 - h);',
          ' gl_FragColor = vec4(col, 1.0); }',
        ].join('\n'),
      }));
    this.scene.add(sky);
    // low cloud bands
    const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffe3cf, transparent: true, opacity: 0.13, fog: false });
    this.clouds = [];
    for (let i = 0; i < 9; i++) {
      const cloud = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), cloudMat);
      cloud.scale.set(11 + (i % 4) * 5, 0.55, 3);
      cloud.position.set(-90 + i * 22, 26 + (i % 3) * 7, -150);
      this.scene.add(cloud);
      this.clouds.push(cloud);
    }
    // stars, fading in as the light goes
    const starPos = new Float32Array(420 * 3);
    let sseed = 31;
    const srand = () => { sseed = (sseed * 1103515245 + 12345) % 2147483648; return sseed / 2147483648; };
    for (let i = 0; i < 420; i++) {
      const a = (srand() - 0.5) * 2.2;
      const e = 0.12 + srand() * 0.95;
      starPos[i * 3] = Math.sin(a) * Math.cos(e) * 225;
      starPos[i * 3 + 1] = Math.sin(e) * 225;
      starPos[i * 3 + 2] = -Math.cos(a) * Math.cos(e) * 225;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.starMat = new THREE.PointsMaterial({ color: 0xfff6dd, size: 1.7, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false });
    this.scene.add(new THREE.Points(starGeo, this.starMat));
    // birds: two-wing silhouettes crossing the light
    const birdMat = new THREE.MeshBasicMaterial({ color: 0x1d2b3a, side: THREE.DoubleSide });
    for (let i = 0; i < 7; i++) {
      const bird = new THREE.Group();
      for (const sgn of [1, -1]) {
        const wing = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.32), birdMat);
        wing.position.x = sgn * 0.72;
        wing.rotation.z = sgn * 0.45;
        bird.add(wing);
      }
      bird.position.set(-60 + i * 13, 17 + (i % 3) * 2.4, -85 - i * 4);
      bird.userData.speed = 1.1 + (i % 3) * 0.35;
      bird.userData.wings = bird.children;
      this.scene.add(bird);
      this.birds.push(bird);
    }
  }

  buildSea() {
    const THREE = this.THREE;
    const geo = new THREE.PlaneGeometry(340, 230, 76, 50);
    geo.rotateX(-Math.PI / 2);
    this.seaBase = geo.attributes.position.array.slice();
    this.seaMat = new THREE.MeshPhongMaterial({
      color: 0x1d6f7a, shininess: 130, specular: 0xffd9a0, flatShading: true,
    });
    this.sea = new THREE.Mesh(geo, this.seaMat);
    this.sea.position.set(0, 0, -72);
    this.sea.receiveShadow = true;
    this.scene.add(this.sea);
    // sun glitter path: a translucent warm lane on the water toward the sun
    const glitter = new THREE.Mesh(
      new THREE.PlaneGeometry(17, 150),
      new THREE.MeshBasicMaterial({ color: 0xffc98a, transparent: true, opacity: 0.16, depthWrite: false }));
    glitter.rotation.x = -Math.PI / 2;
    glitter.position.set(-17, 0.07, -70);
    glitter.rotation.z = 0.1;
    this.scene.add(glitter);
    this.glitter = glitter;
    // whitecap specks scattered on the swell
    const capPos = new Float32Array(700 * 3);
    let cseed = 97;
    const crand = () => { cseed = (cseed * 1103515245 + 12345) % 2147483648; return cseed / 2147483648; };
    for (let i = 0; i < 700; i++) {
      capPos[i * 3] = (crand() - 0.5) * 190;
      capPos[i * 3 + 1] = 0.32 + crand() * 0.25;
      capPos[i * 3 + 2] = 4 - crand() * 150;
    }
    const capGeo = new THREE.BufferGeometry();
    capGeo.setAttribute('position', new THREE.BufferAttribute(capPos, 3));
    this.capMat = new THREE.PointsMaterial({ color: 0xeaf6ff, size: 0.16, transparent: true, opacity: 0.5, depthWrite: false });
    this.scene.add(new THREE.Points(capGeo, this.capMat));
    // lantern light streaks on the water under the pier lamps
    for (const lx of [-10.5, 10.5]) {
      const streak = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 15),
        new THREE.MeshBasicMaterial({ color: 0xffb36b, transparent: true, opacity: 0.16, depthWrite: false }));
      streak.rotation.x = -Math.PI / 2;
      streak.position.set(lx, 0.14, 0.5);
      this.scene.add(streak);
    }
    const foamMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.3, depthWrite: false });
    for (let i = 0; i < 9; i++) {
      const foam = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.72, 24), foamMat);
      foam.rotation.x = -Math.PI / 2;
      foam.position.set(-15 + i * 3.8, 0.22, 7.1);
      this.scene.add(foam);
    }
  }

  buildBackdrop() {
    const THREE = this.THREE;
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x2c4f57, roughness: 0.95, flatShading: true });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1f3d3a, roughness: 0.95, flatShading: true });
    // Tanjung Api volcano, left horizon, crater glowing
    const volcano = new THREE.Mesh(new THREE.ConeGeometry(46, 40, 9), rockMat);
    volcano.position.set(-72, 12, -155);
    this.scene.add(volcano);
    const crater = new THREE.Mesh(new THREE.CircleGeometry(6.5, 20),
      new THREE.MeshBasicMaterial({ color: 0xff7a33 }));
    crater.rotation.x = -Math.PI / 2.4;
    crater.position.set(-72, 31.4, -155);
    this.scene.add(crater);
    this.smoke = [];
    const smokeMat = new THREE.MeshBasicMaterial({ color: 0xe8eef2, transparent: true, opacity: 0.17 });
    for (let i = 0; i < 6; i++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(2.6 + i * 0.9, 10, 8), smokeMat);
      puff.position.set(-72 + i * 2.2, 34 + i * 2.6, -155);
      this.scene.add(puff);
      this.smoke.push(puff);
    }
    // headland hills right
    for (const [x, z, r, h] of [[64, -140, 42, 24], [102, -120, 34, 17], [-118, -128, 38, 19]]) {
      const hill = new THREE.Mesh(new THREE.ConeGeometry(r, h, 8), darkMat);
      hill.position.set(x, h / 2 - 3, z);
      this.scene.add(hill);
    }
    // mangrove fringe left-mid: trunks + canopy blobs standing in the water
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3826, roughness: 1 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x24513d, roughness: 0.9, flatShading: true });
    let seed = 7;
    const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    for (let i = 0; i < 16; i++) {
      const x = -34 + rand() * 20; const z = -34 - rand() * 34;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.3, 3.4, 6), trunkMat);
      trunk.position.set(x, 1.4, z);
      this.scene.add(trunk);
      const canopy = new THREE.Mesh(new THREE.IcosahedronGeometry(2 + rand() * 1.7, 1), leafMat);
      canopy.position.set(x, 3.9 + rand() * 1.2, z);
      canopy.scale.set(1.35, 0.78, 1.05);
      this.scene.add(canopy);
    }
    // reef rocks centre-right
    for (const [x, z, s] of [[19, -30, 2.6], [24, -38, 3.6], [15, -44, 2.1], [-13, -52, 3]]) {
      const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 0), rockMat);
      rock.position.set(x, s * 0.24, z);
      rock.rotation.set(rand(), rand() * 3, rand());
      this.scene.add(rock);
    }
    // channel buoys, blinking
    this.buoys = [];
    for (const [x, z] of [[-4, -58], [10, -74], [24, -92]]) {
      const buoy = new THREE.Group();
      const hull = new THREE.Mesh(new THREE.ConeGeometry(0.85, 1.7, 10),
        new THREE.MeshStandardMaterial({ color: 0xc8432b, roughness: 0.6 }));
      hull.position.y = 0.6;
      buoy.add(hull);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0xffd166 }));
      lamp.position.y = 1.75;
      buoy.add(lamp);
      buoy.position.set(x, 0, z);
      buoy.userData.lamp = lamp;
      this.scene.add(buoy);
      this.buoys.push(buoy);
    }
    // Pak Darto's festival ferry, right horizon — the deadline, lit windows
    const ferry = new THREE.Group();
    const hullMat = new THREE.MeshStandardMaterial({ color: 0x22384f, roughness: 0.7 });
    const hull = new THREE.Mesh(new THREE.BoxGeometry(17, 2.6, 3.4), hullMat);
    hull.position.y = 1.1;
    ferry.add(hull);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(13, 2.2, 3),
      new THREE.MeshStandardMaterial({ color: 0xe8e2d4, roughness: 0.8 }));
    deck.position.y = 3.4;
    ferry.add(deck);
    const winMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });
    for (let i = 0; i < 9; i++) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.8), winMat);
      win.position.set(-5.4 + i * 1.35, 3.5, 1.53);
      ferry.add(win);
    }
    const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.85, 3, 10),
      new THREE.MeshStandardMaterial({ color: 0xc8432b, roughness: 0.6 }));
    funnel.position.set(4.6, 6, 0);
    ferry.add(funnel);
    ferry.position.set(36, 0, -104);
    ferry.rotation.y = -0.32;
    this.scene.add(ferry);
    this.ferry = ferry;
    // small fishing boat left-mid with a lantern
    const boat = new THREE.Group();
    const bhull = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 0.35, 6.4, 8, 1),
      new THREE.MeshStandardMaterial({ color: 0x7a4a2b, roughness: 0.85 }));
    bhull.rotation.z = Math.PI / 2;
    bhull.scale.z = 0.55;
    bhull.position.y = 0.55;
    boat.add(bhull);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 4.6, 6), trunkMat);
    mast.position.y = 2.8;
    boat.add(mast);
    const blamp = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xffc98a }));
    blamp.position.y = 4.9;
    boat.add(blamp);
    boat.position.set(-12.5, 0, -25);
    boat.rotation.y = 0.5;
    this.scene.add(boat);
    this.boat = boat;
  }

  buildPier() {
    const THREE = this.THREE;
    const pier = new THREE.Group();
    const plankCols = [0x5d3f24, 0x50351f, 0x66452a, 0x573b22];
    for (let i = 0; i < 30; i++) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.22, 7.5),
        new THREE.MeshStandardMaterial({ color: plankCols[i % 4], roughness: 0.92 }));
      plank.position.set(-16 + i * 1.1, 1.25, 12.4);
      plank.receiveShadow = true;
      pier.add(plank);
    }
    const postMat = new THREE.MeshStandardMaterial({ color: 0x4f3822, roughness: 1 });
    for (let i = 0; i < 9; i++) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 3.4, 8), postMat);
      post.position.set(-15 + i * 3.8, 0.1, 7.1);
      pier.add(post);
    }
    // auction stall sign, left foreground
    const signTex = canvasTexture(THREE, 512, 160, (x, w, h) => {
      x.fillStyle = '#173a4d'; x.fillRect(0, 0, w, h);
      x.strokeStyle = '#f2a65a'; x.lineWidth = 8; x.strokeRect(10, 10, w - 20, h - 20);
      x.fillStyle = '#fdf6e3'; x.textAlign = 'center';
      x.font = 'bold 58px Georgia, serif';
      x.fillText('TANJUNG API', w / 2, 72);
      x.font = '30px Georgia, serif'; x.fillStyle = '#f2c98a';
      x.fillText('dawn auction · Laras', w / 2, 122);
    });
    const sign = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.75, 0.18),
      [postMat, postMat, postMat, postMat,
       new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.8 }), postMat]);
    sign.position.set(-3.3, 4.95, 10.4); sign.scale.setScalar(0.76);
    sign.rotation.y = 0.24;
    pier.add(sign);
    for (const dx of [-2.4, 2.4]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 4.4, 7), postMat);
      leg.position.set(-3.3 + dx * 0.76 * Math.cos(0.24), 2.2, 10.4 - dx * 0.76 * Math.sin(0.24));
      pier.add(leg);
    }
    // crates, bucket, rope coil, lantern posts
    const crateMat = new THREE.MeshStandardMaterial({ color: 0xa4743f, roughness: 0.9 });
    for (const [x, z, y, r] of [[-7.6, 12.6, 1.95, 0.2], [-7.5, 12.5, 3.15, -0.15], [9.8, 12.8, 1.95, 0.4]]) {
      const crate = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.15, 1.7), crateMat);
      crate.position.set(x, y, z);
      crate.rotation.y = r;
      crate.castShadow = true;
      pier.add(crate);
    }
    const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.48, 0.95, 14, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x3f7f8c, roughness: 0.5, side: THREE.DoubleSide }));
    bucket.position.set(1.5, 1.85, 10.9);
    pier.add(bucket);
    const bucketFish = buildFish(THREE, { id: 'clown', body: 0xf2762e, belly: 0xffffff, pattern: 'bands', fin: 0xd35400, fight: 0.2 }, 0.95);
    bucketFish.position.set(1.45, 2.5, 10.9);
    bucketFish.rotation.z = 1.15;
    bucketFish.rotation.y = 0.5;
    pier.add(bucketFish);
    const rope = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.16, 8, 22),
      new THREE.MeshStandardMaterial({ color: 0xc9a86a, roughness: 1 }));
    rope.rotation.x = Math.PI / 2;
    rope.position.set(5.6, 1.5, 11.4);
    pier.add(rope);
    this.lanterns = [];
    for (const x of [-10.5, 10.5]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 4.6, 7), postMat);
      pole.position.set(x, 3.4, 8.6);
      pier.add(pole);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 12),
        new THREE.MeshBasicMaterial({ color: 0xffc98a }));
      lamp.scale.y = 1.25;
      lamp.position.set(x, 5.85, 8.6);
      pier.add(lamp);
      this.lanterns.push(lamp);
    }
    // Laras's market stall, left of the sign: striped awning, counter, price board
    const awningTex = canvasTexture(THREE, 256, 128, (x, w, h) => {
      for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#f2e3c2' : '#c8432b'; x.fillRect(i * w / 8, 0, w / 8, h); }
    });
    const stall = new THREE.Group();
    const counter = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.15, 1.7),
      new THREE.MeshStandardMaterial({ color: 0x7a4a2b, roughness: 0.9 }));
    counter.position.y = 0.6;
    stall.add(counter);
    const counterTop = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.14, 2),
      new THREE.MeshStandardMaterial({ color: 0xa4743f, roughness: 0.85 }));
    counterTop.position.y = 1.24;
    stall.add(counterTop);
    for (const dx of [-2.15, 2.15]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 3.6, 7), postMat);
      post.position.set(dx, 1.8, 0.75);
      stall.add(post);
    }
    const awning = new THREE.Mesh(new THREE.BoxGeometry(5.3, 0.1, 2.7),
      new THREE.MeshStandardMaterial({ map: awningTex, roughness: 0.9 }));
    awning.position.set(0, 3.75, 0.15);
    awning.rotation.x = 0.32;
    stall.add(awning);
    const priceTex = canvasTexture(THREE, 256, 192, (x, w, h) => {
      x.fillStyle = '#173a4d'; x.fillRect(0, 0, w, h);
      x.strokeStyle = '#f2a65a'; x.lineWidth = 6; x.strokeRect(8, 8, w - 16, h - 16);
      x.fillStyle = '#fdf6e3'; x.textAlign = 'left';
      x.font = 'bold 30px Georgia, serif'; x.fillText('TODAY', 26, 46);
      x.font = '26px Georgia, serif'; x.fillStyle = '#f2c98a';
      x.fillText('tuna    85c', 26, 92);
      x.fillText('mahi    58c', 26, 130);
      x.fillText('snapper 16c', 26, 168);
    });
    const priceBoard = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.0, 0.08),
      [postMat, postMat, postMat, postMat,
       new THREE.MeshStandardMaterial({ map: priceTex, roughness: 0.85 }), postMat]);
    priceBoard.position.set(1.55, 2.05, 0.92);
    priceBoard.rotation.y = 0.18;
    stall.add(priceBoard);
    // the day's fish hanging from the stall beam
    const hangSpecs = [
      { id: 'mackerel', body: 0x7fa3b8, belly: 0xeaf4f8, pattern: 'spots', fin: 0x33566b, fight: 0.85 },
      { id: 'snapper-juv', body: 0xb85c48, belly: 0xf2c9a4, pattern: 'plain', fin: 0x7e3a2c, fight: 0.55 },
      { id: 'parrot', body: 0x2ea8a0, belly: 0x9fe8d8, pattern: 'spots', fin: 0xf26d9d, fight: 0.6 },
    ];
    hangSpecs.forEach((sp, i) => {
      const f = buildFish(THREE, sp, 1.15);
      f.position.set(-1.7 + i * 0.95, 2.55, 0.8);
      f.rotation.z = -1.85;
      stall.add(f);
    });
    stall.position.set(-6.9, 1.36, 12.9);
    stall.rotation.y = 0.34;
    stall.scale.setScalar(0.92);
    pier.add(stall);
    // barrels by the crates
    for (const [x, z] of [[7.9, 12.2], [8.75, 12.7], [-11.8, 12.4]]) {
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.46, 1.25, 13),
        new THREE.MeshStandardMaterial({ color: 0x6e4a2b, roughness: 0.9 }));
      barrel.position.set(x, 1.98, z);
      pier.add(barrel);
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.53, 0.045, 6, 20), postMat);
      hoop.rotation.x = Math.PI / 2;
      hoop.position.set(x, 2.3, z);
      pier.add(hoop);
    }
    // festival string lights sagging between the lantern poles
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });
    for (let i = 0; i <= 26; i++) {
      const u = i / 26;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), bulbMat);
      bulb.position.set(-10.5 + u * 21, 5.85 - Math.sin(u * Math.PI) * 0.95, 8.6);
      pier.add(bulb);
    }
    this.scene.add(pier);
  }

  // A person with human proportions: legs and feet, hips, tapered torso,
  // shoulders, two-segment arms with elbows and hands, neck, head with a face.
  // Facing -Z. Returns the group with userData joints for animation.
  buildPerson(o) {
    const THREE = this.THREE;
    const g = new THREE.Group();
    const skin = new THREE.MeshStandardMaterial({ color: o.skin, roughness: 0.72 });
    const cloth = (c, rough = 0.88) => new THREE.MeshStandardMaterial({ color: c, roughness: rough });
    const limb = (r1, r2, len, mat) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, len, 10), mat);
      m.position.y = -len / 2;
      const pivot = new THREE.Group();
      pivot.add(m);
      return pivot;
    };
    // legs: thigh + shin + foot, slight stance
    const legs = [];
    for (const sgn of [1, -1]) {
      const hip = new THREE.Group();
      hip.position.set(sgn * 0.16, 1.62, 0);
      const thigh = limb(0.15, 0.12, 0.78, o.skirt ? skin : cloth(o.pants));
      hip.add(thigh);
      const knee = new THREE.Group();
      knee.position.y = -0.78;
      thigh.add(knee);
      const shin = limb(0.11, 0.085, 0.72, skin);
      knee.add(shin);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.09, 0.42), cloth(o.shoes || 0x4a3826));
      foot.position.set(0, -0.76, -0.1);
      shin.add(foot);
      hip.rotation.z = sgn * 0.05;
      hip.rotation.x = o.stance ? sgn * o.stance : 0;
      g.add(hip);
      legs.push({ hip, knee });
    }
    // skirt / sarong over the hips, or trousers block
    if (o.skirt) {
      const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.52, 0.95, 16, 1, true),
        o.skirtTex
          ? new THREE.MeshStandardMaterial({ map: o.skirtTex, roughness: 0.88, side: THREE.DoubleSide })
          : new THREE.MeshStandardMaterial({ color: o.skirt, roughness: 0.88, side: THREE.DoubleSide }));
      skirt.position.y = 1.28;
      g.add(skirt);
    }
    const hips = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 12), cloth(o.skirt || o.pants));
    hips.scale.set(1.05, 0.72, 0.82);
    hips.position.y = 1.68;
    g.add(hips);
    // torso group pivots at the waist so the whole upper body can lean
    const torsoG = new THREE.Group();
    torsoG.position.y = 1.72;
    g.add(torsoG);
    const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.33, 0.42, 14), cloth(o.top));
    waist.position.y = 0.2;
    torsoG.add(waist);
    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.36, 18, 14), cloth(o.top));
    chest.scale.set(1.12, 1.05, 0.78);
    chest.position.y = 0.62;
    torsoG.add(chest);
    if (o.sash) {
      const sash = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.075, 8, 22), cloth(o.sash));
      sash.rotation.x = Math.PI / 2;
      sash.scale.set(1, 0.82, 1);
      sash.position.y = 0.08;
      torsoG.add(sash);
    }
    if (o.scarf) {
      const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.1, 8, 20), cloth(o.scarf));
      scarf.rotation.x = Math.PI / 2 - 0.3;
      scarf.position.y = 0.98;
      torsoG.add(scarf);
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.55, 0.05), cloth(o.scarf));
      tail.position.set(0.18, 0.68, -0.3);
      tail.rotation.z = 0.15;
      torsoG.add(tail);
    }
    // arms: shoulder pivot -> upper arm (sleeve) -> elbow -> forearm + hand
    const arms = [];
    for (const sgn of [1, -1]) {
      const shoulder = new THREE.Group();
      shoulder.position.set(sgn * 0.42, 0.88, 0);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), cloth(o.top));
      shoulder.add(ball);
      const upper = limb(0.115, 0.095, 0.58, cloth(o.top));
      shoulder.add(upper);
      const elbow = new THREE.Group();
      elbow.position.y = -0.58;
      upper.add(elbow);
      const fore = limb(0.09, 0.075, 0.52, skin);
      elbow.add(fore);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), skin);
      hand.scale.set(0.85, 1.15, 0.95);
      hand.position.y = -0.58;
      fore.add(hand);
      torsoG.add(shoulder);
      arms.push({ shoulder, elbow });
    }
    // neck + head with face, ears, hair
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.26, 10), skin);
    neck.position.y = 1.06;
    torsoG.add(neck);
    const headG = new THREE.Group();
    headG.position.y = 1.34;
    torsoG.add(headG);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 22, 18), skin);
    head.scale.set(0.92, 1.08, 0.98);
    headG.add(head);
    const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), skin);
    jaw.scale.set(0.9, 0.8, 0.9);
    jaw.position.set(0, -0.2, -0.05);
    headG.add(jaw);
    const dark = new THREE.MeshBasicMaterial({ color: 0x241a14 });
    for (const sgn of [1, -1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.037, 10, 8), dark);
      eye.position.set(sgn * 0.105, 0.04, -0.27);
      headG.add(eye);
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.025, 0.02), dark);
      brow.position.set(sgn * 0.105, 0.13, -0.28);
      brow.rotation.z = -sgn * 0.15;
      headG.add(brow);
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), skin);
      ear.scale.set(0.45, 1, 0.7);
      ear.position.set(sgn * 0.28, 0, 0);
      headG.add(ear);
    }
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.14, 8), skin);
    nose.rotation.x = -Math.PI / 2 - 0.25;
    nose.position.set(0, -0.05, -0.31);
    headG.add(nose);
    const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.018, 6, 14, Math.PI), dark);
    mouth.position.set(0, -0.16, -0.26);
    mouth.rotation.z = Math.PI;
    mouth.rotation.x = 0.25;
    headG.add(mouth);
    const hairMat = cloth(0x241a14, 0.92);
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.315, 20, 16), hairMat);
    hair.scale.set(0.95, 1.02, 1);
    hair.position.set(0, 0.09, 0.07);
    headG.add(hair);
    if (o.bun) {
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), hairMat);
      bun.position.set(0, 0.3, 0.24);
      headG.add(bun);
    }
    if (o.hat === 'straw') {
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.66, 0.05, 22), cloth(0xd9b96a, 0.95));
      brim.position.y = 0.24;
      brim.rotation.z = 0.07;
      headG.add(brim);
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, 0.3, 18), cloth(0xd9b96a, 0.95));
      crown.position.y = 0.38;
      crown.rotation.z = 0.07;
      headG.add(crown);
    } else if (o.hat === 'cap') {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), cloth(o.hatColor, 0.85));
      cap.position.y = 0.12;
      headG.add(cap);
      const brim = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.34), cloth(o.hatColor, 0.85));
      brim.position.set(0, 0.14, -0.42);
      headG.add(brim);
    }
    g.userData = { torsoG, headG, arms, legs };
    g.traverse((m) => { if (m.isMesh) m.castShadow = true; });
    return g;
  }

  buildFisher() {
    const THREE = this.THREE;
    const sarongTex = canvasTexture(THREE, 256, 256, (x, w, h) => {
      x.fillStyle = '#1f7a8c'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#f2762e';
      for (let r = 0; r < 4; r++) for (let cix = 0; cix < 4; cix++) {
        x.save(); x.translate(32 + cix * 64, 32 + r * 64); x.rotate(Math.PI / 4);
        x.fillRect(-13, -13, 26, 26); x.restore();
      }
      x.fillStyle = '#f2d16b'; x.fillRect(0, h - 26, w, 10);
    });
    // Laras, braced against the pull: staggered stance, both hands on the rod
    const laras = this.buildPerson({
      skin: 0xb97a52, top: 0xf2e3c2, skirt: 0x1f7a8c, skirtTex: sarongTex,
      sash: 0xf2762e, scarf: 0xc8432b, hat: 'straw', bun: true, stance: 0.16,
    });
    const la = laras.userData.arms;
    la[0].shoulder.rotation.set(-1.15, 0, 0.55); la[0].elbow.rotation.x = -0.5;
    la[1].shoulder.rotation.set(-1.35, 0, -0.35); la[1].elbow.rotation.x = -0.85;
    laras.userData.legs[0].knee.rotation.x = 0.22;
    laras.userData.legs[1].knee.rotation.x = 0.08;
    laras.position.set(3.6, 1.36, 9.8);
    laras.rotation.y = 0.55;
    laras.scale.setScalar(1.02);
    this.scene.add(laras);
    this.laras = laras;
    this.rodGrip = V3(THREE, 2.55, 3.45, 8.55);
    // the regulars on the pier, cheering her on — named people, not set dressing
    const buSari = this.buildPerson({ skin: 0xa86a44, top: 0x3fae6a, skirt: 0x2e7d4f, bun: true });
    const meiLin = this.buildPerson({ skin: 0xd9a37e, top: 0x7a3fae, skirt: 0x5d3a8c, bun: true });
    const joko = this.buildPerson({ skin: 0xb97a52, top: 0xc8432b, pants: 0x3a4a63, hat: 'cap', hatColor: 0xf2d16b });
    buSari.position.set(0.9, 1.36, 11.6); buSari.rotation.y = 0.7;
    meiLin.position.set(-1.7, 1.36, 11.9); meiLin.rotation.y = 1.0;
    joko.position.set(5.7, 1.36, 11.9); joko.rotation.y = -0.7;
    for (const [person, phase] of [[buSari, 0], [meiLin, 1.4], [joko, 2.8]]) {
      person.scale.setScalar(0.97);
      person.userData.phase = phase;
      this.scene.add(person);
    }
    this.regulars = [buSari, meiLin, joko];
  }

  buildBobber() {
    const THREE = this.THREE;
    const bobber = new THREE.Group();
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0xd94f4f, roughness: 0.4 }));
    const bottom = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0xfdf6e3, roughness: 0.4 }));
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.5, 6),
      new THREE.MeshBasicMaterial({ color: 0xffd166 }));
    stem.position.y = 0.32;
    bobber.add(top, bottom, stem);
    bobber.scale.setScalar(2.2);
    bobber.visible = false;
    this.scene.add(bobber);
    this.bobber = bobber;
  }

  buildParticles() {
    const THREE = this.THREE;
    const N = 420;
    this.particlePos = new Float32Array(N * 3);
    this.particleVel = new Float32Array(N * 3);
    this.particleLife = new Float32Array(N);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.particlePos, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xeaf6ff, size: 0.17, transparent: true, opacity: 0.9, depthWrite: false,
    });
    this.particles = new THREE.Points(geo, mat);
    this.particles.frustumCulled = false;
    this.scene.add(this.particles);
    this.particleCursor = 0;
  }

  splash(pos, count = 40, power = 1) {
    for (let i = 0; i < count; i++) {
      const k = this.particleCursor;
      this.particleCursor = (this.particleCursor + 1) % this.particleLife.length;
      this.particlePos[k * 3] = pos.x + (Math.random() - 0.5) * 0.5;
      this.particlePos[k * 3 + 1] = Math.max(pos.y, 0.1);
      this.particlePos[k * 3 + 2] = pos.z + (Math.random() - 0.5) * 0.5;
      const a = Math.random() * Math.PI * 2;
      const r = (0.6 + Math.random() * 1.8) * power;
      this.particleVel[k * 3] = Math.cos(a) * r;
      this.particleVel[k * 3 + 1] = (2.2 + Math.random() * 3.4) * power;
      this.particleVel[k * 3 + 2] = Math.sin(a) * r;
      this.particleLife[k] = 0.55 + Math.random() * 0.5;
    }
  }

  ripple(pos, scale = 1) {
    const THREE = this.THREE;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.55, 36),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(pos.x, 0.3, pos.z);
    ring.userData = { age: 0, scale };
    this.scene.add(ring);
    this.ripples.push(ring);
  }

  // Dark shapes circling the bobber — the fish you are reading before the bite.
  buildShadowFish() {
    const THREE = this.THREE;
    this.shadowFish = [];
    const mat = new THREE.MeshBasicMaterial({ color: 0x06222e, transparent: true, opacity: 0.8, depthWrite: false });
    for (let i = 0; i < 5; i++) {
      const shape = new THREE.Shape();
      shape.moveTo(0.9, 0);
      shape.quadraticCurveTo(0.2, 0.34, -0.6, 0.12);
      shape.lineTo(-1.05, 0.42); shape.lineTo(-0.92, 0); shape.lineTo(-1.05, -0.42);
      shape.lineTo(-0.6, -0.12);
      shape.quadraticCurveTo(0.2, -0.34, 0.9, 0);
      const geo = new THREE.ShapeGeometry(shape);
      geo.rotateX(-Math.PI / 2);
      const fish = new THREE.Mesh(geo, mat);
      fish.position.y = 0.44;
      fish.visible = false;
      fish.userData = { angle: i * 1.35, radius: 1.6 + i * 0.55, speed: 0.5 + i * 0.13, scale: 0.8 + i * 0.22 };
      fish.scale.setScalar(fish.userData.scale * 1.45);
      this.scene.add(fish);
      this.shadowFish.push(fish);
    }
  }

  setHeroFish(species, length) {
    if (this.heroFish) {
      this.scene.remove(this.heroFish);
      this.heroFish = null;
    }
    if (!species) return;
    this.heroFish = buildFish(this.THREE, species, length);
    this.scene.add(this.heroFish);
  }

  setPhase(phase, instant = false) {
    this.phaseTarget = phase;
    if (instant) this.applyPhase(phase, 1);
  }

  applyPhase(phase, k) {
    const THREE = this.THREE;
    const lerpCol = (cur, hex) => cur.lerp(new THREE.Color(hex), k);
    lerpCol(this.skyUniforms.top.value, phase.sky[0]);
    lerpCol(this.skyUniforms.bottom.value, phase.sky[1]);
    lerpCol(this.skyUniforms.sunColor.value, phase.sun);
    lerpCol(this.sun.color, phase.sun);
    lerpCol(this.seaMat.color, phase.water);
    lerpCol(this.scene.fog.color, phase.fog);
    const night = phase.id === 'night';
    const dusk = phase.id === 'dusk' || phase.id === 'dawn';
    this.sun.intensity += ((night ? 0.55 : dusk ? 1.65 : 2.3) - this.sun.intensity) * k;
    this.hemi.intensity += ((night ? 0.42 : 0.8) - this.hemi.intensity) * k;
    this.lanternLight.intensity += ((night ? 36 : dusk ? 17 : 7) - this.lanternLight.intensity) * k;
    this.glitter.material.opacity += ((night ? 0.05 : 0.22) - this.glitter.material.opacity) * k;
    if (this.starMat) this.starMat.opacity += (((night ? 0.95 : dusk ? 0.55 : 0)) - this.starMat.opacity) * k;
    const sunY = { dawn: 0.16, morning: 0.42, noon: 0.85, afternoon: 0.45, dusk: 0.13, night: 0.5 }[phase.id];
    const sunX = { dawn: -0.5, morning: -0.35, noon: -0.08, afternoon: 0.3, dusk: 0.52, night: 0.25 }[phase.id];
    this.skyUniforms.sunDir.value.lerp(V3(THREE, sunX, sunY, -1).normalize(), k);
    this.sun.position.lerp(V3(THREE, sunX * 60, 8 + sunY * 42, -34), k);
  }

  // view: { rodTipTarget, bend, lineTarget, lineSag, bobberPos, bobberDip,
  //         fishPos, fishPitch, fishEffort, shadowsAround, cameraShift }
  update(dt, view) {
    const THREE = this.THREE;
    this.time += dt;
    const t = this.time;
    if (this.phaseTarget) this.applyPhase(this.phaseTarget, Math.min(1, dt * 1.6));

    // sea waves
    const pos = this.sea.geometry.attributes.position;
    const base = this.seaBase;
    for (let i = 0; i < pos.count; i++) {
      const x = base[i * 3]; const z = base[i * 3 + 2];
      pos.array[i * 3 + 1] =
        Math.sin(x * 0.3 + t * 1.15) * 0.16 +
        Math.cos(z * 0.34 + t * 0.85) * 0.14 +
        Math.sin((x + z) * 0.09 + t * 0.5) * 0.15;
    }
    pos.needsUpdate = true; // flatShading derives facet normals in-shader

    for (const cloud of this.clouds) {
      cloud.position.x += dt * 0.55;
      if (cloud.position.x > 130) cloud.position.x = -130;
    }
    for (const bird of this.birds) {
      bird.position.x += dt * bird.userData.speed * 2.2;
      bird.position.y += Math.sin(t * 2 + bird.position.z) * dt * 0.4;
      if (bird.position.x > 95) bird.position.x = -95;
      const flap = Math.sin(t * 7 + bird.position.z) * 0.55;
      bird.userData.wings[0].rotation.z = 0.45 + flap;
      bird.userData.wings[1].rotation.z = -0.45 - flap;
    }
    this.boat.position.y = Math.sin(t * 0.9) * 0.14;
    this.boat.rotation.z = Math.sin(t * 0.7) * 0.045;
    this.ferry.position.y = Math.sin(t * 0.5 + 2) * 0.1;
    for (let i = 0; i < this.buoys.length; i++) {
      const b = this.buoys[i];
      b.position.y = Math.sin(t * 1.1 + i * 2) * 0.16;
      b.rotation.z = Math.sin(t * 0.9 + i) * 0.09;
      b.userData.lamp.material.color.setHex(Math.sin(t * 2.4 + i * 2.1) > 0.25 ? 0xffd166 : 0x7a5a20);
    }
    for (let i = 0; i < this.smoke.length; i++) {
      const puff = this.smoke[i];
      puff.position.x += dt * 0.7;
      puff.position.y += dt * 0.35;
      if (puff.position.y > 52) { puff.position.set(-72, 34, -155); }
    }
    const reel = Math.sin(t * 2.6) * (view.bend ? 0.5 + view.bend : 0.35);
    this.laras.position.y = 1.36 + Math.sin(t * 1.6) * 0.02;
    this.laras.rotation.z = (view.lean || 0) + Math.sin(t * 1.6) * 0.008;
    const lu = this.laras.userData;
    lu.torsoG.rotation.x = 0.14 + reel * 0.1;
    lu.headG.rotation.x = -0.1 - reel * 0.06;
    lu.arms[0].shoulder.rotation.x = -1.15 + reel * 0.16;
    lu.arms[1].shoulder.rotation.x = -1.35 + reel * 0.2;
    lu.arms[1].elbow.rotation.x = -0.85 - reel * 0.3;
    if (this.regulars) for (const g of this.regulars) {
      const ph = g.userData.phase;
      const bounce = Math.abs(Math.sin(t * 3.1 + ph));
      g.position.y = 1.36 + bounce * 0.09;
      g.userData.torsoG.rotation.x = -0.06 + Math.sin(t * 3.1 + ph) * 0.05;
      g.userData.headG.rotation.y = Math.sin(t * 1.7 + ph) * 0.22;
      const wave = g.userData.arms[1];
      wave.shoulder.rotation.z = -2.65 + Math.sin(t * 6.2 + ph) * 0.4;
      wave.shoulder.rotation.x = -0.25;
      wave.elbow.rotation.x = -0.35 + Math.sin(t * 6.2 + ph + 0.7) * 0.45;
      const other = g.userData.arms[0];
      other.shoulder.rotation.z = 0.35 + bounce * 0.25;
      other.shoulder.rotation.x = -0.5 - bounce * 0.4;
      other.elbow.rotation.x = -0.7;
      g.userData.legs[0].knee.rotation.x = bounce * 0.3;
      g.userData.legs[1].knee.rotation.x = (1 - bounce) * 0.3;
    }

    // rod: quadratic bezier grip -> control (lifted, pulled by bend) -> tip target
    const grip = this.rodGrip;
    const tip = view.rodTip || V3(THREE, 2.2, 6.4, 4.6);
    const bend = view.bend || 0;
    const ctrl = grip.clone().lerp(tip, 0.45);
    ctrl.y += 1.1 - bend * 0.9;
    ctrl.x -= bend * 0.8;
    const rodPts = [];
    for (let i = 0; i <= 6; i++) {
      const u = i / 6;
      const p = grip.clone().multiplyScalar((1 - u) * (1 - u))
        .add(ctrl.clone().multiplyScalar(2 * (1 - u) * u))
        .add(tip.clone().multiplyScalar(u * u));
      rodPts.push(p);
    }
    this.rodChain.setCurve(rodPts);
    this.rodTipPos = tip;

    // line: tip -> target with sag (taut in a fight, slack while waiting)
    if (view.lineTarget) {
      const sag = view.lineSag ?? 0.8;
      const pts = [];
      for (let i = 0; i <= 22; i++) {
        const u = i / 22;
        const p = tip.clone().lerp(view.lineTarget, u);
        p.y -= Math.sin(u * Math.PI) * sag;
        pts.push(p);
      }
      this.lineChain.setCurve(pts);
    } else {
      this.lineChain.hide();
    }

    if (view.bobberPos) {
      this.bobber.visible = true;
      this.bobber.position.copy(view.bobberPos);
      this.bobber.position.y += Math.sin(t * 2.1) * 0.07 - (view.bobberDip || 0);
      this.bobber.rotation.z = Math.sin(t * 1.7) * 0.16 + (view.bobberDip || 0) * 0.9;
    } else {
      this.bobber.visible = false;
    }

    if (this.heroFish) {
      if (view.fishPos) {
        this.heroFish.visible = true;
        this.heroFish.position.copy(view.fishPos);
        this.heroFish.rotation.z = view.fishPitch || 0;
        this.heroFish.rotation.y = view.fishYaw || 0;
        animateFish(this.heroFish, t, view.fishEffort || 1);
      } else {
        this.heroFish.visible = false;
      }
    }

    for (const sf of this.shadowFish) {
      if (view.shadowsAround) {
        sf.visible = true;
        sf.userData.angle += dt * sf.userData.speed * (view.shadowSpeed || 1);
        const a = sf.userData.angle;
        const r = sf.userData.radius * (view.shadowRadius || 1);
        sf.position.x = view.shadowsAround.x + Math.cos(a) * r;
        sf.position.z = view.shadowsAround.z + Math.sin(a) * r * 0.62;
        sf.rotation.y = -a + Math.PI / 2;
      } else {
        sf.visible = false;
      }
    }

    // particles
    for (let i = 0; i < this.particleLife.length; i++) {
      if (this.particleLife[i] <= 0) { this.particlePos[i * 3 + 1] = -50; continue; }
      this.particleLife[i] -= dt;
      this.particleVel[i * 3 + 1] -= 9.8 * dt;
      this.particlePos[i * 3] += this.particleVel[i * 3] * dt;
      this.particlePos[i * 3 + 1] += this.particleVel[i * 3 + 1] * dt;
      this.particlePos[i * 3 + 2] += this.particleVel[i * 3 + 2] * dt;
    }
    this.particles.geometry.attributes.position.needsUpdate = true;

    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const ring = this.ripples[i];
      ring.userData.age += dt;
      const age = ring.userData.age;
      const s = (0.6 + age * 2.6) * ring.userData.scale;
      ring.scale.set(s, s, 1);
      ring.material.opacity = Math.max(0, 0.75 - age * 0.62);
      if (age > 1.3) {
        this.scene.remove(ring);
        ring.geometry.dispose();
        ring.material.dispose();
        this.ripples.splice(i, 1);
      }
    }

    const shift = view.cameraShift || 0;
    this.camera.position.x += ((shift) - this.camera.position.x) * Math.min(1, dt * 2);
    this.camera.lookAt(this.camera.position.x * 0.55, 1.7, -14);
    this.renderer.render(this.scene, this.camera);
  }
}
