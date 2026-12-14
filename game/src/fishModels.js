// Procedural fish: every species gets its own silhouette and scale pattern, so a
// tuna never reads as a clownfish. Body is a lathed profile; pattern is painted
// on a canvas texture (bands, spots, glow dots, plain countershading).

function hexCss(n) { return '#' + n.toString(16).padStart(6, '0'); }

export function speciesTexture(THREE, species) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const x = c.getContext('2d');
  const grad = x.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, hexCss(species.body));
  grad.addColorStop(0.55, hexCss(species.body));
  grad.addColorStop(1, hexCss(species.belly));
  x.fillStyle = grad;
  x.fillRect(0, 0, 256, 128);
  // scale arcs
  x.strokeStyle = 'rgba(255,255,255,0.34)';
  x.lineWidth = 2;
  for (let row = 0; row < 7; row++) {
    for (let col = 0; col < 12; col++) {
      x.beginPath();
      x.arc(col * 22 + (row % 2) * 11, 14 + row * 16, 11, 0.15 * Math.PI, 0.85 * Math.PI);
      x.stroke();
    }
  }
  if (species.pattern === 'bands') {
    x.fillStyle = hexCss(species.fin);
    x.globalAlpha = 0.85;
    for (const bx of [38, 92, 148, 204]) {
      x.beginPath();
      x.moveTo(bx, 0); x.lineTo(bx + 20, 0); x.lineTo(bx + 8, 128); x.lineTo(bx - 12, 128);
      x.closePath(); x.fill();
    }
    x.globalAlpha = 1;
  } else if (species.pattern === 'spots') {
    x.fillStyle = hexCss(species.fin);
    x.globalAlpha = 0.75;
    let seed = species.id.length * 37;
    for (let i = 0; i < 46; i++) {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      const px = seed % 256; seed = (seed * 1103515245 + 12345) % 2147483648;
      const py = 8 + (seed % 76);
      x.beginPath(); x.arc(px, py, 3 + (seed % 5), 0, Math.PI * 2); x.fill();
    }
    x.globalAlpha = 1;
  } else if (species.pattern === 'glow') {
    x.fillStyle = '#cfeeff';
    for (let i = 0; i < 9; i++) {
      x.beginPath(); x.arc(24 + i * 26, 78 + Math.sin(i * 1.7) * 10, 4.5, 0, Math.PI * 2); x.fill();
    }
  }
  // gill plate arc near the head
  x.strokeStyle = 'rgba(0,0,0,0.4)';
  x.lineWidth = 4;
  x.beginPath(); x.arc(196, 64, 46, -1.15, 1.15); x.stroke();
  x.strokeStyle = 'rgba(255,255,255,0.35)';
  x.lineWidth = 2;
  x.beginPath(); x.arc(202, 64, 46, -1.1, 1.1); x.stroke();
  // lateral line
  x.strokeStyle = 'rgba(255,220,150,0.55)';
  x.lineWidth = 3;
  x.beginPath(); x.moveTo(0, 58); x.quadraticCurveTo(128, 48, 256, 58); x.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function finMesh(THREE, color, w, h) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(w * 0.55, h * 0.95, w, h);
  shape.quadraticCurveTo(w * 0.78, h * 0.28, w * 0.66, 0);
  shape.quadraticCurveTo(w * 0.78, -h * 0.28, w, -h);
  shape.quadraticCurveTo(w * 0.55, -h * 0.95, 0, 0);
  shape.closePath();
  const geo = new THREE.ShapeGeometry(shape);
  const fc = document.createElement('canvas');
  fc.width = 128; fc.height = 128;
  const fx = fc.getContext('2d');
  fx.fillStyle = hexCss(color); fx.fillRect(0, 0, 128, 128);
  fx.strokeStyle = 'rgba(0,0,0,0.35)'; fx.lineWidth = 3;
  for (let i = 0; i < 9; i++) { fx.beginPath(); fx.moveTo(0, 64); fx.lineTo(128, i * 16); fx.stroke(); }
  fx.strokeStyle = 'rgba(255,255,255,0.3)'; fx.lineWidth = 1.5;
  for (let i = 0; i < 9; i++) { fx.beginPath(); fx.moveTo(0, 66); fx.lineTo(128, i * 16 + 3); fx.stroke(); }
  const finTex = new THREE.CanvasTexture(fc);
  finTex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({
    map: finTex, side: THREE.DoubleSide, roughness: 0.55, metalness: 0.08,
    transparent: true, opacity: 0.96,
  });
  return new THREE.Mesh(geo, mat);
}

// Build one fish, nose toward +X, length in metres. Returns a Group with
// userData.tail / .body for the swim wiggle.
export function buildFish(THREE, species, length = 1) {
  const g = new THREE.Group();
  const eel = !!species.eel;
  const bodyGeo = new THREE.SphereGeometry(0.5, 28, 20);
  const bodyMat = new THREE.MeshStandardMaterial({
    map: speciesTexture(THREE, species), roughness: 0.38, metalness: 0.22,
    emissive: species.body, emissiveIntensity: 0.16,
  });
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.scale.set(length, length * (eel ? 0.16 : 0.34), length * (eel ? 0.13 : 0.17));
  body.castShadow = true;
  g.add(body);

  // tail fin, forked for fast fish, round fan for reef fish
  const tail = new THREE.Group();
  tail.position.set(-length * 0.44, 0, 0);
  const fast = species.fight >= 0.85;
  const tailFin = finMesh(THREE, species.fin, length * 0.42, length * (fast ? 0.34 : 0.27));
  tailFin.rotation.z = Math.PI;
  tail.add(tailFin);
  g.add(tail);

  // dorsal fin (lionfish get a fan of spines instead)
  if (species.spines) {
    for (let i = 0; i < 9; i++) {
      const spine = new THREE.Mesh(
        new THREE.ConeGeometry(0.012 * length, length * 0.34, 5),
        new THREE.MeshStandardMaterial({ color: species.fin, roughness: 0.5 }));
      spine.position.set(length * (0.28 - i * 0.07), length * 0.3, 0);
      spine.rotation.z = -0.5 + i * 0.09;
      g.add(spine);
    }
  } else {
    const dorsal = finMesh(THREE, species.fin, length * 0.42, length * 0.2);
    dorsal.position.set(length * 0.1, length * 0.12, 0);
    dorsal.rotation.z = 1.2;
    g.add(dorsal);
  }

  // pectoral fins
  for (const sgn of [1, -1]) {
    const pec = finMesh(THREE, species.fin, length * 0.24, length * 0.13);
    pec.position.set(length * 0.18, -length * 0.08, sgn * length * 0.13);
    pec.rotation.set(sgn * 0.9, sgn * 0.5, -0.7);
    g.add(pec);
  }

  // eyes
  const eyeGeo = new THREE.SphereGeometry(length * 0.055, 12, 10);
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x10151c, roughness: 0.2 });
  for (const sgn of [1, -1]) {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(length * 0.36, length * 0.07, sgn * length * 0.135);
    g.add(eye);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(length * 0.016, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffffff }));
    glint.position.set(length * 0.385, length * 0.095, sgn * length * 0.165);
    g.add(glint);
  }

  // mouth
  const mouth = new THREE.Mesh(
    new THREE.TorusGeometry(length * 0.055, length * 0.016, 8, 18),
    new THREE.MeshStandardMaterial({ color: species.fin, roughness: 0.6 }));
  mouth.position.set(length * 0.485, -length * 0.03, 0);
  mouth.rotation.y = Math.PI / 2;
  g.add(mouth);

  if (species.whiskers) {
    const wmat = new THREE.MeshBasicMaterial({ color: 0xe8eef2 });
    for (const sgn of [1, -1]) {
      for (let i = 0; i < 2; i++) {
        const pts = [
          new THREE.Vector3(length * 0.46, -length * 0.04, sgn * length * 0.05),
          new THREE.Vector3(length * 0.62, -length * (0.08 + i * 0.07), sgn * length * (0.16 + i * 0.08)),
          new THREE.Vector3(length * 0.78, -length * (0.05 + i * 0.1), sgn * length * (0.24 + i * 0.1)),
        ];
        const tube = new THREE.Mesh(
          new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, length * 0.008, 5), wmat);
        g.add(tube);
      }
    }
  }

  if (species.bill) {
    const bill = new THREE.Mesh(
      new THREE.ConeGeometry(length * 0.03, length * 0.55, 10),
      new THREE.MeshStandardMaterial({ color: 0x2b2f52, roughness: 0.35, metalness: 0.3 }));
    bill.rotation.z = -Math.PI / 2;
    bill.position.set(length * 0.76, length * 0.02, 0);
    g.add(bill);
    const sail = finMesh(THREE, species.fin, length * 0.5, length * 0.34);
    sail.position.set(length * 0.12, length * 0.12, 0);
    sail.rotation.z = 1.1;
    g.add(sail);
  }

  g.userData.tail = tail;
  g.userData.body = body;
  g.userData.speciesId = species.id;
  return g;
}

// Swim wiggle: body yaw + tail counter-swing, faster when fighting.
export function animateFish(fish, t, effort = 1) {
  const w = Math.sin(t * (5 + effort * 6));
  fish.rotation.y = w * 0.14 * effort;
  if (fish.userData.tail) fish.userData.tail.rotation.y = Math.sin(t * (5 + effort * 6) - 0.9) * 0.55 * effort;
}
