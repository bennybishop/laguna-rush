import * as THREE from "three";

export type Collider = { box: THREE.Box3; enabled: boolean; kind: "land" | "building" | "gate" | "edge" };
export type Ramp = {
  id: string;
  center: THREE.Vector2;
  direction: THREE.Vector2;
  halfWidth: number;
  halfLength: number;
};
export type GrindRail = {
  id: string;
  kind: "beam" | "roof";
  start: THREE.Vector2;
  end: THREE.Vector2;
  direction: THREE.Vector2;
  length: number;
  rideHeight: number;
};
export type Dock = {
  id: string;
  name: string;
  district: string;
  position: THREE.Vector3;
  color: number;
  marker: THREE.Group;
  passengerPosition: THREE.Vector3;
};

type Traffic = { boat: THREE.Group; path: THREE.Vector3[]; progress: number; speed: number };
type Pedestrian = { person: THREE.Group; island: { x: number; z: number; w: number; d: number }; progress: number; speed: number; direction: number };

const facadePalettes = [
  ["#b75d3f", "#813d32", "#d3b17f"],
  ["#d59a58", "#9a5c3e", "#eee0b8"],
  ["#a86e51", "#74463c", "#cfc1a6"],
  ["#d4b779", "#8f7654", "#f1e6c8"],
  ["#8eab9e", "#59766c", "#d7d2b3"],
];

// Each island receives a recognizable Venetian colour family. Index 6 is the
// blue plaster from the supplied atlas; it is deliberately common near spawn.
const plasterDistricts = [
  [6, 5, 0, 1], [5, 6, 4, 0], [2, 1, 3, 0], [3, 2, 1, 7],
  [6, 5, 0, 6], [1, 3, 0, 2], [0, 1, 3, 5], [2, 3, 1, 7],
  [6, 5, 4, 0], [5, 6, 0, 3], [0, 1, 3, 7], [2, 3, 1, 5],
  [2, 1, 0, 3], [4, 5, 6, 0], [5, 6, 4, 7], [0, 7, 1, 6],
];

function seeded(seed: number) {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6d2b79f5) >>> 0;
    let mixed = value;
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

function skyTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 32;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
  gradient.addColorStop(0, "#342f65");
  gradient.addColorStop(.48, "#a06f86");
  gradient.addColorStop(.72, "#efa46f");
  gradient.addColorStop(1, "#6e7184");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  return texture;
}

function facadeTexture(seed: number, palette: string[]) {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  const rand = seeded(seed);
  ctx.fillStyle = palette[0];
  ctx.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 180; i++) {
    ctx.globalAlpha = rand() * 0.2;
    ctx.fillStyle = rand() > 0.5 ? palette[1] : palette[2];
    ctx.fillRect(Math.floor(rand() * 64), Math.floor(rand() * 64), 1 + Math.floor(rand() * 3), 1);
  }
  ctx.globalAlpha = 1;
  for (let y = 9; y < 56; y += 17) {
    for (let x = 7; x < 60; x += 16) {
      ctx.fillStyle = "#332b28";
      ctx.fillRect(x, y, 7, 10);
      ctx.fillStyle = rand() > 0.45 ? "#79a2aa" : "#d8ac52";
      ctx.fillRect(x + 1, y + 1, 5, 7);
      ctx.fillStyle = palette[2];
      ctx.fillRect(x - 1, y - 2, 9, 2);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestMipmapNearestFilter;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

function architectureFacadeTexture(url: string, crop: { x: number; y: number; w: number; h: number }, seed: number, fallback: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  const rand = seeded(seed + 441);

  const drawWindows = () => {
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 4; col++) {
        const x = 11 + col * 30;
        const y = 15 + row * 36;
        ctx.fillStyle = "rgba(238,225,188,.88)";
        ctx.fillRect(x - 3, y - 4, 22, 4);
        ctx.fillRect(x - 2, y, 3, 22);
        ctx.fillRect(x + 16, y, 3, 22);
        ctx.fillStyle = rand() > .68 ? "#d4a64c" : "#263942";
        ctx.fillRect(x + 1, y + 2, 15, 17);
        ctx.fillStyle = "rgba(181,215,217,.38)";
        ctx.fillRect(x + 3, y + 3, 4, 15);
        ctx.fillStyle = "rgba(28,34,35,.75)";
        ctx.fillRect(x + 8, y + 2, 2, 17);
      }
    }
  };

  ctx.fillStyle = fallback;
  ctx.fillRect(0, 0, 128, 128);
  drawWindows();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestMipmapNearestFilter;

  const image = new Image();
  image.onload = () => {
    ctx.clearRect(0, 0, 128, 128);
    ctx.drawImage(image, crop.x * image.width, crop.y * image.height, crop.w * image.width, crop.h * image.height, 0, 0, 128, 128);
    ctx.fillStyle = "rgba(70,50,36,.05)";
    ctx.fillRect(0, 0, 128, 128);
    drawWindows();
    texture.needsUpdate = true;
  };
  image.src = url;
  return texture;
}

function loadSurfaceTexture(url: string, repeatX = 1, repeatY = 1) {
  const texture = new THREE.TextureLoader().load(url);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestMipmapNearestFilter;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  return texture;
}

function makeBoat(color: number, gondola = false) {
  const group = new THREE.Group();
  const hullMat = new THREE.MeshLambertMaterial({ color, flatShading: true });
  const dark = new THREE.MeshLambertMaterial({ color: 0x161b20, flatShading: true });
  const hull = new THREE.Mesh(new THREE.BoxGeometry(gondola ? 2 : 2.5, 0.7, gondola ? 7 : 5.5), hullMat);
  hull.position.y = 0.5;
  hull.geometry.rotateX(gondola ? 0.02 : -0.03);
  group.add(hull);
  const bow = new THREE.Mesh(new THREE.ConeGeometry(gondola ? 1 : 1.25, 2.5, 4), hullMat);
  bow.rotation.x = Math.PI / 2;
  bow.rotation.y = Math.PI / 4;
  bow.position.set(0, 0.5, 3.25);
  group.add(bow);
  if (!gondola) {
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.65, 1.8), dark);
    cabin.position.set(0, 1, 0.15);
    group.add(cabin);
  } else {
    const person = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 1.4, 6), new THREE.MeshLambertMaterial({ color: 0xe5d3b4 }));
    person.position.set(0, 1.45, 1.8);
    group.add(person);
  }
  group.castShadow = true;
  return group;
}

function addBridge(scene: THREE.Scene, x: number, z: number, span = 20, rotation = 0, stoneMaterial?: THREE.MeshLambertMaterial) {
  const bridge = new THREE.Group();
  const stone = stoneMaterial ?? new THREE.MeshLambertMaterial({ color: 0xc8b69b, flatShading: true });
  const archRadius = Math.max(4.8, span / 2 - 2.5);
  const pierWidth = Math.max(1.8, (span - archRadius * 2) / 2 + .25);
  for (const side of [-1, 1]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(pierWidth, 5.35, 3.8), stone);
    pier.position.set(side * (span / 2 - pierWidth / 2), 2.675, 0);
    bridge.add(pier);
  }
  const archRing = new THREE.Mesh(new THREE.TorusGeometry(archRadius, .72, 5, 14, Math.PI), stone);
  archRing.position.set(0, 1.05, 0);
  bridge.add(archRing);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(span + .3, 1.15, 3.8), stone);
  deck.position.set(0, 5.05, 0);
  bridge.add(deck);
  const railA = new THREE.Mesh(new THREE.BoxGeometry(span + .6, .62, .38), stone);
  railA.position.set(0, 6.0, 1.65);
  const railB = railA.clone();
  railB.position.z = -1.5;
  bridge.add(railA, railB);
  for (let i = -4; i <= 4; i++) {
    const postA = new THREE.Mesh(new THREE.BoxGeometry(.28, .75, .35), stone);
    postA.position.set(i * span / 9, 5.72, 1.65);
    const postB = postA.clone();
    postB.position.z = -1.5;
    bridge.add(postA, postB);
  }
  bridge.position.set(x, 0, z);
  bridge.rotation.y = rotation;
  scene.add(bridge);
}

export class VeniceWorld {
  readonly colliders: Collider[] = [];
  readonly docks: Dock[] = [];
  readonly islands: { x: number; z: number; w: number; d: number }[] = [];
  readonly ramps: Ramp[] = [];
  readonly grindRails: GrindRail[] = [];
  readonly start = new THREE.Vector3(-174, 0.6, 14);
  tide = 0.2;
  tideName = "LOW";
  private waterMaterial: THREE.ShaderMaterial;
  private gates: { collider: Collider; mesh: THREE.Mesh; warning: THREE.Group }[] = [];
  private traffic: Traffic[] = [];
  private pedestrians: Pedestrian[] = [];
  private facadeMaterials: THREE.MeshLambertMaterial[] = [];
  private brickMaterial!: THREE.MeshLambertMaterial;
  private dampBrickMaterial!: THREE.MeshLambertMaterial;
  private marbleMaterial!: THREE.MeshLambertMaterial;
  private stoneMaterial!: THREE.MeshLambertMaterial;
  private waterlineMaterial!: THREE.MeshBasicMaterial;
  private contactShadowMaterial = new THREE.MeshBasicMaterial({ color: 0x08151a, transparent: true, opacity: .2, depthWrite: false });
  private time = 0;

  constructor(private scene: THREE.Scene) {
    scene.background = skyTexture();
    scene.fog = new THREE.FogExp2(0x7f7890, 0.0042);

    const hemi = new THREE.HemisphereLight(0xffdfb5, 0x143b47, 1.65);
    scene.add(hemi);
    scene.add(new THREE.AmbientLight(0x66758b, .28));
    const sun = new THREE.DirectionalLight(0xffcb82, 2.45);
    sun.position.set(-60, 90, -40);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = sun.shadow.camera.bottom = -130;
    sun.shadow.camera.right = sun.shadow.camera.top = 130;
    sun.shadow.bias = -.0007;
    scene.add(sun);
    const lagoonFill = new THREE.DirectionalLight(0x77b8ff, .48);
    lagoonFill.position.set(80, 35, 110);
    scene.add(lagoonFill);

    this.waterMaterial = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uTide: { value: 0.2 } },
      vertexShader: `
        uniform float uTime; uniform float uTide; varying float vWave; varying vec2 vUv;
        void main(){ vUv=uv; vec3 p=position; float w=sin(p.x*.22+uTime*1.8)*.12+cos(p.y*.17-uTime*1.4)*.10; p.z+=w+uTide*.18; vWave=w; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0); }
      `,
      fragmentShader: `
        uniform float uTime; varying float vWave; varying vec2 vUv;
        void main(){
          float bands=step(.72,fract((vUv.x+vUv.y)*54.0+uTime*.12));
          float glint=pow(max(0.0,sin(vUv.x*180.0-vUv.y*74.0+uTime*1.4)),18.0)*smoothstep(.02,.2,vWave+.14);
          vec3 c=mix(vec3(.025,.24,.30),vec3(.07,.48,.49),vWave+.34);
          c+=bands*.04+vec3(1.25,.72,.34)*glint*.48;
          gl_FragColor=vec4(c,1.0);
        }
      `,
    });
    const water = new THREE.Mesh(new THREE.PlaneGeometry(550, 500, 112, 96), this.waterMaterial);
    water.rotation.x = -Math.PI / 2;
    water.position.y = 0;
    scene.add(water);

    const textureRoot = "./assets/textures/architecture-v1";
    const plasterFallbacks = ["#e5d5aa", "#d9a33d", "#b85f43", "#c88c91", "#9ca47e", "#9eab99", "#7b94ab", "#b8b3a9"];
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 4; col++) {
        const index = row * 4 + col;
        const texture = architectureFacadeTexture(`${textureRoot}/plaster-venice-atlas.png`, { x: col / 4, y: row / 2, w: 1 / 4, h: 1 / 2 }, 100 + index, plasterFallbacks[index]);
        this.facadeMaterials.push(new THREE.MeshLambertMaterial({ map: texture, flatShading: true }));
      }
    }
    this.brickMaterial = new THREE.MeshLambertMaterial({ map: architectureFacadeTexture(`${textureRoot}/brick-old-red.png`, { x: 0, y: 0, w: 1, h: 1 }, 220, "#914a34"), flatShading: true });
    this.dampBrickMaterial = new THREE.MeshLambertMaterial({ map: architectureFacadeTexture(`${textureRoot}/brick-dark-damp.png`, { x: 0, y: 0, w: 1, h: 1 }, 330, "#3f302b"), flatShading: true });
    this.marbleMaterial = new THREE.MeshLambertMaterial({ map: architectureFacadeTexture(`${textureRoot}/marble-palazzo-atlas.png`, { x: 0, y: 0, w: 1, h: 1 }, 440, "#d6c3ad"), flatShading: true });
    this.stoneMaterial = new THREE.MeshLambertMaterial({ map: loadSurfaceTexture(`${textureRoot}/istrian-stone-blocks.png`, 4, 2), flatShading: true });
    this.waterlineMaterial = new THREE.MeshBasicMaterial({ map: loadSurfaceTexture(`${textureRoot}/waterline-grime.png`, 3, 1), transparent: true, depthWrite: false, alphaTest: .08, side: THREE.DoubleSide });
    this.buildCity();
    this.buildStuntCourse();
    this.buildLanterns();
    this.buildDocks();
    this.buildPedestrians();
    this.buildTraffic();
  }

  private buildCity() {
    const blocks = [
      [-125, -100, 58, 42], [-42, -100, 68, 38], [40, -98, 52, 44], [125, -96, 70, 50],
      [-126, -30, 50, 56], [-44, -28, 62, 48], [40, -30, 46, 58], [125, -28, 70, 50],
      [-123, 56, 64, 46], [-42, 58, 50, 54], [40, 55, 60, 46], [124, 58, 56, 56],
      [-124, 126, 58, 40], [-42, 126, 68, 44], [40, 125, 54, 40], [125, 125, 68, 48],
    ];
    blocks.forEach((values, index) => this.addIsland(values[0], values[1], values[2], values[3], index));

    // Bridges connect real banks. Narrow neighbourhood canals use small bridges;
    // the Grand Canal receives wider, taller silhouettes.
    addBridge(this.scene, -84, -98, 20, 0, this.stoneMaterial);
    addBridge(this.scene, 0, -28, 21, 0, this.stoneMaterial);
    addBridge(this.scene, 81, 56, 23, 0, this.stoneMaterial);
    addBridge(this.scene, -83, 126, 21, 0, this.stoneMaterial);
    addBridge(this.scene, -124, -65, 18, Math.PI / 2, this.stoneMaterial);
    addBridge(this.scene, -42, -64, 18, Math.PI / 2, this.stoneMaterial);
    addBridge(this.scene, 40, -65, 18, Math.PI / 2, this.stoneMaterial);
    addBridge(this.scene, 125, -63, 20, Math.PI / 2, this.stoneMaterial);
    addBridge(this.scene, -124, 14, 31, Math.PI / 2, this.stoneMaterial);
    addBridge(this.scene, -42, 15, 31, Math.PI / 2, this.stoneMaterial);
    addBridge(this.scene, 40, 14, 32, Math.PI / 2, this.stoneMaterial);
    addBridge(this.scene, 125, 15, 31, Math.PI / 2, this.stoneMaterial);
    addBridge(this.scene, -42, 92, 20, Math.PI / 2, this.stoneMaterial);
    addBridge(this.scene, 125, 92, 20, Math.PI / 2, this.stoneMaterial);

    this.addCampanile(139, 127);
    this.addCampanile(-110, 56);
    this.addDome(125, -28);
    this.addDome(40, 55);
    this.addTideGate(-84, -30, 0);
    this.addTideGate(80, 125, 0);
    this.addTideGate(40, 92, Math.PI / 2);

    const edgeX = 245;
    const edgeZ = 220;
    const edgeBoxes = [
      new THREE.Box3(new THREE.Vector3(-278, -2, -252), new THREE.Vector3(278, 80, -edgeZ)),
      new THREE.Box3(new THREE.Vector3(-278, -2, edgeZ), new THREE.Vector3(278, 80, 252)),
      new THREE.Box3(new THREE.Vector3(-278, -2, -252), new THREE.Vector3(-edgeX, 80, 252)),
      new THREE.Box3(new THREE.Vector3(edgeX, -2, -252), new THREE.Vector3(278, 80, 252)),
    ];
    edgeBoxes.forEach((box) => this.colliders.push({ box, enabled: true, kind: "edge" }));
  }

  private addIsland(x: number, z: number, w: number, d: number, seed: number) {
    this.islands.push({ x, z, w, d });
    const bankShadow = new THREE.Mesh(new THREE.PlaneGeometry(w + 2.4, d + 2.4), this.contactShadowMaterial);
    bankShadow.rotation.x = -Math.PI / 2;
    bankShadow.position.set(x, .035, z);
    this.scene.add(bankShadow);
    const platform = new THREE.Mesh(new THREE.BoxGeometry(w, 1.3, d), this.stoneMaterial);
    platform.position.set(x, 0.55, z);
    this.scene.add(platform);
    const grimeSouth = new THREE.Mesh(new THREE.PlaneGeometry(w, 1.7), this.waterlineMaterial);
    grimeSouth.position.set(x, .55, z - d / 2 - .012);
    const grimeNorth = grimeSouth.clone();
    grimeNorth.position.z = z + d / 2 + .012;
    const grimeWest = new THREE.Mesh(new THREE.PlaneGeometry(d, 1.7), this.waterlineMaterial);
    grimeWest.position.set(x - w / 2 - .012, .55, z);
    grimeWest.rotation.y = Math.PI / 2;
    const grimeEast = grimeWest.clone();
    grimeEast.position.x = x + w / 2 + .012;
    this.scene.add(grimeSouth, grimeNorth, grimeWest, grimeEast);
    this.colliders.push({
      box: new THREE.Box3(new THREE.Vector3(x - w / 2, -1, z - d / 2), new THREE.Vector3(x + w / 2, 6, z + d / 2)),
      enabled: true,
      kind: "land",
    });

    const rand = seeded(seed + 17);
    const districtPlasters = plasterDistricts[seed % plasterDistricts.length];
    const cols = Math.max(2, Math.floor(w / 15));
    const rows = Math.max(2, Math.floor(d / 14));
    for (let ix = 0; ix < cols; ix++) {
      for (let iz = 0; iz < rows; iz++) {
        if (rand() < 0.09) continue;
        const cellW = w / cols;
        const cellD = d / rows;
        const style = rand();
        let bw = cellW - (1.4 + rand() * 1.5);
        let bd = cellD - (1.4 + rand() * 1.5);
        let h = 10 + rand() * 12;
        if (style < .12) { // campanile-like narrow house
          bw *= .58; bd *= .62; h = 23 + rand() * 12;
        } else if (style < .28) { // warehouse
          h = 7 + rand() * 4; bw *= .96;
        } else if (style < .48) { // broad palazzo
          h = 12 + rand() * 6; bw *= 1.02; bd *= .92;
        }
        const materialRoll = rand();
        let material: THREE.MeshLambertMaterial;
        const grandCanalFacade = seed >= 4 && seed <= 11;
        const plasterIndex = districtPlasters[(ix + iz * 2 + seed) % districtPlasters.length];
        const plasterMaterial = this.facadeMaterials[plasterIndex];
        if (grandCanalFacade && style >= .28 && style < .48 && materialRoll < .14) {
          material = this.marbleMaterial;
        } else if (grandCanalFacade && materialRoll < .93) {
          // The iconic central banks are predominantly colourful Venetian plaster.
          material = plasterMaterial;
        } else if (style >= .12 && style < .28 && materialRoll < .72) {
          // Brick is primarily reserved for warehouses and visibly old service buildings.
          material = materialRoll < .55 ? this.brickMaterial : this.dampBrickMaterial;
        } else if (style >= .28 && style < .48 && materialRoll < .18) {
          material = this.marbleMaterial;
        } else if (materialRoll < .045) {
          material = this.brickMaterial;
        } else {
          // Venetian homes are predominantly rendered with the supplied plaster atlas.
          material = plasterMaterial;
        }
        const building = new THREE.Mesh(new THREE.BoxGeometry(bw, h, bd), material);
        building.position.set(x - w / 2 + (ix + .5) * cellW, 1.2 + h / 2, z - d / 2 + (iz + .5) * cellD);
        building.castShadow = true;
        building.receiveShadow = true;
        this.scene.add(building);
        this.colliders.push({
          box: new THREE.Box3(
            new THREE.Vector3(building.position.x - bw / 2, 1.18, building.position.z - bd / 2),
            new THREE.Vector3(building.position.x + bw / 2, 1.24 + h, building.position.z + bd / 2),
          ),
          enabled: true,
          kind: "building",
        });
        const contact = new THREE.Mesh(new THREE.PlaneGeometry(bw + 1.15, bd + 1.15), this.contactShadowMaterial);
        contact.rotation.x = -Math.PI / 2;
        contact.position.set(building.position.x, 1.215, building.position.z);
        this.scene.add(contact);
        const roofColor = style < .12 ? 0x52776d : (rand() > .18 ? 0x743e30 : 0x657b70);
        const roofHeight = style < .12 ? 4.5 : 2.4;
        const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(bw, bd) * .7, roofHeight, 4), new THREE.MeshLambertMaterial({ color: roofColor, flatShading: true }));
        roof.position.set(building.position.x, 2.4 + h, building.position.z);
        roof.rotation.y = Math.PI / 4;
        this.scene.add(roof);
        const highlightedRoof = (style >= .12 && style < .28) || (style >= .28 && style < .48 && rand() < .24);
        this.addRoofGrind(`roof-${seed}-${ix}-${iz}`, building.position.x, building.position.z, bw, bd, h, roofHeight, highlightedRoof);

        if (style > .32 && rand() < .48) {
          const balcony = new THREE.Mesh(new THREE.BoxGeometry(Math.min(5, bw * .55), .28, .85), new THREE.MeshLambertMaterial({ color: 0x393632, flatShading: true }));
          balcony.position.set(building.position.x, 1.2 + h * (.45 + rand() * .22), building.position.z - bd / 2 - .4);
          this.scene.add(balcony);
          for (const side of [-1, 1]) {
            const rail = new THREE.Mesh(new THREE.BoxGeometry(.16, .8, .16), new THREE.MeshLambertMaterial({ color: 0x24282a }));
            rail.position.set(balcony.position.x + side * Math.min(2, bw * .22), balcony.position.y + .45, balcony.position.z - .22);
            this.scene.add(rail);
          }
        }
      }
    }
  }

  private addRamp(id: string, x: number, z: number, heading: number, width = 6.6, length = 10.5) {
    const group = new THREE.Group();
    const wood = new THREE.MeshLambertMaterial({ color: 0x6c3f29, flatShading: true });
    const cream = new THREE.MeshBasicMaterial({ color: 0xffe3a2 });
    const red = new THREE.MeshBasicMaterial({ color: 0xe94a2d });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(width, .44, length), wood);
    deck.rotation.x = -.17;
    deck.position.y = .76;
    deck.castShadow = true;
    group.add(deck);
    for (let stripe = -3; stripe <= 3; stripe++) {
      const marker = new THREE.Mesh(new THREE.BoxGeometry(width * .9, .055, .78), stripe % 2 === 0 ? cream : red);
      marker.position.set(0, 1.03 + stripe * .212, stripe * 1.25);
      marker.rotation.x = -.17;
      group.add(marker);
    }
    for (const side of [-1, 1]) {
      const edge = new THREE.Mesh(new THREE.BoxGeometry(.22, .28, length + .4), red);
      edge.position.set(side * width * .48, 1.0, 0);
      edge.rotation.x = -.17;
      group.add(edge);
    }
    const beacon = new THREE.Mesh(
      new THREE.ConeGeometry(.72, 1.5, 4),
      new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(.3, 2.8, .12) }),
    );
    beacon.position.set(0, 4.3, 0);
    beacon.rotation.x = Math.PI;
    group.add(beacon);
    group.position.set(x, 0, z);
    group.rotation.y = heading;
    this.scene.add(group);
    this.ramps.push({
      id,
      center: new THREE.Vector2(x, z),
      direction: new THREE.Vector2(Math.sin(heading), Math.cos(heading)),
      halfWidth: width * .62,
      halfLength: length * .64,
    });
  }

  private addGrindRail(id: string, startX: number, startZ: number, endX: number, endZ: number, rideHeight = 1.03) {
    const start = new THREE.Vector2(startX, startZ);
    const end = new THREE.Vector2(endX, endZ);
    const delta = end.clone().sub(start);
    const length = delta.length();
    const direction = delta.clone().normalize();
    const heading = Math.atan2(direction.x, direction.y);
    const beamMat = new THREE.MeshStandardMaterial({ color: 0x5d3926, roughness: .68, metalness: .12 });
    const beam = new THREE.Mesh(new THREE.BoxGeometry(.74, .5, length), beamMat);
    beam.position.set((startX + endX) * .5, 1.08, (startZ + endZ) * .5);
    beam.rotation.y = heading;
    beam.castShadow = true;
    this.scene.add(beam);
    const capMat = new THREE.MeshBasicMaterial({ color: 0xffb000 });
    const markerCount = Math.max(3, Math.floor(length / 5));
    for (let index = 0; index <= markerCount; index++) {
      const t = index / markerCount;
      const marker = new THREE.Mesh(new THREE.BoxGeometry(.84, .08, 1.05), capMat);
      marker.position.set(THREE.MathUtils.lerp(startX, endX, t), 1.36, THREE.MathUtils.lerp(startZ, endZ, t));
      marker.rotation.y = heading;
      this.scene.add(marker);
    }
    this.grindRails.push({ id, kind: "beam", start, end, direction, length, rideHeight });
  }

  private addRoofGrind(id: string, x: number, z: number, width: number, depth: number, buildingHeight: number, roofHeight: number, highlighted: boolean) {
    const alongX = width >= depth;
    const length = Math.max(4.5, (alongX ? width : depth) * .76);
    const direction = new THREE.Vector2(alongX ? 1 : 0, alongX ? 0 : 1);
    const start = new THREE.Vector2(x, z).addScaledVector(direction, -length / 2);
    const end = new THREE.Vector2(x, z).addScaledVector(direction, length / 2);
    const roofTop = buildingHeight + 2.4 + roofHeight / 2;
    if (highlighted) {
      const ridge = new THREE.Mesh(
        new THREE.BoxGeometry(alongX ? length : .28, .18, alongX ? .28 : length),
        new THREE.MeshStandardMaterial({ color: 0xb77731, roughness: .45, metalness: .35, emissive: 0x3d1704, emissiveIntensity: .55 }),
      );
      ridge.position.set(x, roofTop + .02, z);
      ridge.castShadow = true;
      this.scene.add(ridge);
      for (const side of [-1, 1]) {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(.34, .28, .34), new THREE.MeshBasicMaterial({ color: 0xffb52b }));
        const point = new THREE.Vector2(x, z).addScaledVector(direction, side * length / 2);
        cap.position.set(point.x, roofTop + .08, point.y);
        this.scene.add(cap);
      }
    }
    this.grindRails.push({ id, kind: "roof", start, end, direction, length, rideHeight: roofTop - .27 });

    // The four upper cornices are also rideable. They stay visually integrated
    // into the facade instead of adding hundreds of bright bars to the skyline.
    const corniceHeight = buildingHeight + 1.55;
    const halfWidth = Math.max(1.8, width / 2 - .55);
    const halfDepth = Math.max(1.8, depth / 2 - .55);
    const addCornice = (suffix: string, startX: number, startZ: number, endX: number, endZ: number) => {
      const corniceStart = new THREE.Vector2(startX, startZ);
      const corniceEnd = new THREE.Vector2(endX, endZ);
      const corniceDirection = corniceEnd.clone().sub(corniceStart);
      const corniceLength = corniceDirection.length();
      corniceDirection.normalize();
      this.grindRails.push({
        id: `${id}-${suffix}`,
        kind: "roof",
        start: corniceStart,
        end: corniceEnd,
        direction: corniceDirection,
        length: corniceLength,
        rideHeight: corniceHeight,
      });
    };
    addCornice("north", x - halfWidth, z + depth / 2, x + halfWidth, z + depth / 2);
    addCornice("south", x + halfWidth, z - depth / 2, x - halfWidth, z - depth / 2);
    addCornice("east", x + width / 2, z + halfDepth, x + width / 2, z - halfDepth);
    addCornice("west", x - width / 2, z - halfDepth, x - width / 2, z + halfDepth);
  }

  private buildStuntCourse() {
    // Long stunt lanes follow the canal axes, so they are easy to read at speed.
    this.addRamp("rialto-run", -160, 14, Math.PI / 2);
    this.addGrindRail("rialto-run", -143, 14, -91, 14);
    this.addRamp("sunset-run", 171, 92, -Math.PI / 2);
    this.addGrindRail("sunset-run", 143, 92, 88, 92);
    this.addRamp("accademia-run", 1, -160, 0);
    this.addGrindRail("accademia-run", 1, -132, 1, -76);
    this.addRamp("arsenale-run", 80, 160, Math.PI);
    this.addGrindRail("arsenale-run", 80, 132, 80, 78);
    this.addRamp("cannaregio-run", -171, -65, Math.PI / 2);
    this.addGrindRail("cannaregio-run", -143, -65, -96, -65);
    // Stand-alone launchers create useful shortcuts even when no grind is attempted.
    this.addRamp("giudecca-jump", 1, 91, 0, 7.2, 11.5);
    this.addRamp("lido-jump", 80, -67, Math.PI, 7.2, 11.5);
  }

  private buildLanterns() {
    const warm = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(2.8, 1.15, .22) });
    const dark = new THREE.MeshLambertMaterial({ color: 0x24282a, flatShading: true });
    const spots: [number, number][] = [
      [-153, 14], [-96, 14], [-76, 14], [-9, 14], [14, 14], [70, 14], [91, 14], [154, 14],
      [1, -145], [1, -75], [1, -55], [1, 31], [80, 79], [80, 105], [-84, 31], [-84, 79],
    ];
    spots.forEach(([x, z], index) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(.09, .13, 2.8, 5), dark);
      post.position.set(x, 1.55, z);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(.24, 6, 4), warm);
      lamp.position.set(x, 3.02, z);
      this.scene.add(post, lamp);
      if (index % 4 === 0) {
        const light = new THREE.PointLight(0xff9b45, 8, 17, 2);
        light.position.copy(lamp.position);
        this.scene.add(light);
      }
    });
  }

  private addCampanile(x: number, z: number) {
    const mat = new THREE.MeshLambertMaterial({ color: 0xa65d3f, flatShading: true });
    const tower = new THREE.Mesh(new THREE.BoxGeometry(7, 34, 7), mat);
    tower.position.set(x, 18, z);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(5.5, 9, 4), new THREE.MeshLambertMaterial({ color: 0x456f62 }));
    roof.position.set(x, 39.5, z);
    roof.rotation.y = Math.PI / 4;
    this.scene.add(tower, roof);
  }

  private addDome(x: number, z: number) {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(7, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x7a9b8a, flatShading: true }));
    dome.position.set(x, 16, z);
    this.scene.add(dome);
  }

  private addTideGate(x: number, z: number, rotation: number) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(13, 1.2, 1.5), new THREE.MeshLambertMaterial({ color: 0xb99c75 }));
    mesh.position.set(x, 3.1, z);
    mesh.rotation.y = rotation;
    this.scene.add(mesh);

    const warning = new THREE.Group();
    const red = new THREE.MeshBasicMaterial({ color: 0xff351f });
    const white = new THREE.MeshBasicMaterial({ color: 0xfff0c9 });
    for (let index = -4; index <= 4; index++) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.4, .82, .42), index % 2 === 0 ? red : white);
      stripe.position.set(index * 1.35, 1.45, 0);
      stripe.rotation.z = -.22;
      warning.add(stripe);
    }
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(.28, .36, 3.1, 6), red);
      post.position.set(side * 6.2, 1.18, 0);
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(.46, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffd52a }));
      beacon.position.set(side * 6.2, 3.02, 0);
      beacon.name = "gate-beacon";
      warning.add(post, beacon);
    }
    warning.position.set(x, 0, z);
    warning.rotation.y = rotation;
    warning.visible = false;
    this.scene.add(warning);
    const halfX = rotation === 0 ? 6.5 : 1.2;
    const halfZ = rotation === 0 ? 1.2 : 6.5;
    const collider: Collider = { box: new THREE.Box3(new THREE.Vector3(x-halfX,-1,z-halfZ), new THREE.Vector3(x+halfX,3,z+halfZ)), enabled: false, kind: "gate" };
    this.colliders.push(collider);
    this.gates.push({ collider, mesh, warning });
  }

  private buildDocks() {
    const values: [string, string, string, number, "north" | "south" | "east" | "west", number, number][] = [
      ["ghetto", "Ghetto Vecchio", "CANNAREGIO", 0, "south", 12, 0xf36b3f],
      ["fondamenta", "Fondamenta Nuove", "CANNAREGIO", 1, "south", -15, 0x69d6c2],
      ["murano", "Murano Landing", "NORTH LAGOON", 3, "east", 8, 0x45cfe8],
      ["misericordia", "Misericordia", "CANNAREGIO", 4, "west", -8, 0xe88b45],
      ["rialto", "Rialto Bridge", "RIALTO", 5, "north", 10, 0xffc928],
      ["mercato", "Floating Market", "RIALTO", 6, "south", -8, 0xff7aa8],
      ["arsenale", "L'Arsenale", "CASTELLO", 7, "east", -5, 0x74b9ff],
      ["academia", "Accademia", "DORSODURO", 8, "north", 14, 0xb795ff],
      ["salute", "Santa Maria", "DORSODURO", 9, "south", -7, 0x9f80ff],
      ["sanmarco", "St. Mark's Square", "SAN MARCO", 10, "north", 12, 0x62ff54],
      ["biennale", "Biennale Gardens", "CASTELLO", 11, "east", 6, 0xff934f],
      ["santacroce", "Santa Croce", "SANTA CROCE", 12, "west", 0, 0xff5f62],
      ["giudecca", "Giudecca Quay", "GIUDECCA", 14, "south", 10, 0x72e6a0],
      ["lido", "Lido Shuttle", "EAST LAGOON", 15, "north", -10, 0xffdf62],
    ];
    values.forEach((value) => this.addDock(...value));
  }

  private addDock(id: string, name: string, district: string, islandIndex: number, edge: "north" | "south" | "east" | "west", offset: number, color: number) {
    const island = this.islands[islandIndex];
    const normal = new THREE.Vector3(edge === "east" ? 1 : edge === "west" ? -1 : 0, 0, edge === "north" ? 1 : edge === "south" ? -1 : 0);
    const tangent = new THREE.Vector3(normal.z, 0, -normal.x);
    const wall = new THREE.Vector3(
      island.x + (edge === "east" ? island.w / 2 : edge === "west" ? -island.w / 2 : 0),
      .8,
      island.z + (edge === "north" ? island.d / 2 : edge === "south" ? -island.d / 2 : 0),
    ).addScaledVector(tangent, offset);
    const end = wall.clone().addScaledVector(normal, 5.3);
    const passengerPosition = wall.clone().addScaledVector(normal, 1.55);

    const pontoon = new THREE.Group();
    const wood = new THREE.MeshLambertMaterial({ color: 0x70472e, flatShading: true });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(edge === "east" || edge === "west" ? 5.5 : 3.6, .32, edge === "east" || edge === "west" ? 3.6 : 5.5), wood);
    deck.position.copy(wall).addScaledVector(normal, 2.65);
    deck.position.y = .42;
    pontoon.add(deck);
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(.16,.2,3.1,6), new THREE.MeshLambertMaterial({ color: side > 0 ? 0xd7cec0 : 0xc43d2d }));
      post.position.copy(end).addScaledVector(tangent, side * 1.42);
      post.position.y = 1.1;
      pontoon.add(post);
    }
    this.scene.add(pontoon);

    const marker = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.25,.2,6,18), new THREE.MeshBasicMaterial({ color }));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = .28;
    const beacon = new THREE.Mesh(new THREE.ConeGeometry(.75, 1.55, 4), new THREE.MeshBasicMaterial({ color }));
    beacon.position.y = 4.2;
    beacon.rotation.x = Math.PI;
    marker.add(ring, beacon);
    marker.position.copy(end);
    this.scene.add(marker);
    this.docks.push({ id, name, district, position: end.setY(.5), color, marker, passengerPosition: passengerPosition.setY(.62) });
  }

  private buildPedestrians() {
    const rand = seeded(8842);
    const clothes = [0xe75448, 0x2c6c8f, 0xe4b13f, 0x5c8a5d, 0x7b4f8d, 0x2f343c, 0xd77b42];
    for (let i = 0; i < 34; i++) {
      const island = this.islands[i % this.islands.length];
      const person = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(.23,.34,1.08,6), new THREE.MeshLambertMaterial({ color: clothes[Math.floor(rand() * clothes.length)], flatShading: true }));
      body.position.y = .92;
      const head = new THREE.Mesh(new THREE.SphereGeometry(.25,6,5), new THREE.MeshLambertMaterial({ color: rand() > .45 ? 0xc98b65 : 0x7e4d36, flatShading: true }));
      head.position.y = 1.68;
      const legMat = new THREE.MeshLambertMaterial({ color: 0x24282d, flatShading: true });
      const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(.17,.62,.18), legMat);
      const rightLeg = leftLeg.clone();
      leftLeg.position.set(-.14,.31,0);
      rightLeg.position.set(.14,.31,0);
      leftLeg.name = "left-leg";
      rightLeg.name = "right-leg";
      person.add(body, head, leftLeg, rightLeg);
      person.scale.setScalar(.85 + rand() * .28);
      this.scene.add(person);
      const pedestrian: Pedestrian = { person, island, progress: rand(), speed: 1.1 + rand() * 1.6, direction: rand() > .5 ? 1 : -1 };
      this.pedestrians.push(pedestrian);
      this.placePedestrian(pedestrian, 0);
    }
  }

  private placePedestrian(pedestrian: Pedestrian, dt: number) {
    const { island, person } = pedestrian;
    const inset = .75;
    const halfW = island.w / 2 - inset;
    const halfD = island.d / 2 - inset;
    const perimeter = 4 * (halfW + halfD);
    pedestrian.progress = (pedestrian.progress + dt * pedestrian.speed * pedestrian.direction / perimeter + 1) % 1;
    let distance = pedestrian.progress * perimeter;
    let localX = -halfW;
    let localZ = -halfD;
    let heading = Math.PI / 2;
    if (distance < halfW * 2) {
      localX += distance;
    } else if ((distance -= halfW * 2) < halfD * 2) {
      localX = halfW; localZ += distance; heading = 0;
    } else if ((distance -= halfD * 2) < halfW * 2) {
      localX = halfW - distance; localZ = halfD; heading = -Math.PI / 2;
    } else {
      distance -= halfW * 2; localZ = halfD - distance; heading = Math.PI;
    }
    if (pedestrian.direction < 0) heading += Math.PI;
    person.position.set(island.x + localX, 1.2 + Math.abs(Math.sin(this.time * pedestrian.speed * 7 + pedestrian.progress * 20)) * .07, island.z + localZ);
    person.rotation.y = heading;
    const leftLeg = person.getObjectByName("left-leg");
    const rightLeg = person.getObjectByName("right-leg");
    const step = Math.sin(this.time * pedestrian.speed * 8);
    if (leftLeg && rightLeg) { leftLeg.rotation.x = step * .45; rightLeg.rotation.x = -step * .45; }
  }

  private buildTraffic() {
    const paths = [
      [new THREE.Vector3(-177,0,-69),new THREE.Vector3(177,0,-69),new THREE.Vector3(177,0,10),new THREE.Vector3(-177,0,10)],
      [new THREE.Vector3(-177,0,18),new THREE.Vector3(177,0,18),new THREE.Vector3(177,0,96),new THREE.Vector3(-177,0,96)],
      [new THREE.Vector3(-88,0,-158),new THREE.Vector3(-88,0,160),new THREE.Vector3(-3,0,160),new THREE.Vector3(-3,0,-158)],
      [new THREE.Vector3(5,0,-158),new THREE.Vector3(5,0,160),new THREE.Vector3(76,0,160),new THREE.Vector3(76,0,-158)],
      [new THREE.Vector3(84,0,-158),new THREE.Vector3(84,0,160),new THREE.Vector3(177,0,160),new THREE.Vector3(177,0,-158)],
    ];
    const colors = [0x17191c, 0xd68b35, 0x4e9aaa, 0xb34b3e, 0xe3d6b8, 0x55734f];
    for (let i = 0; i < 18; i++) {
      const gondola = i % 4 === 0;
      const boat = makeBoat(gondola ? 0x17191c : colors[i % colors.length], gondola);
      boat.scale.setScalar(.72 + (i % 5) * .08);
      this.scene.add(boat);
      this.traffic.push({ boat, path: paths[i % paths.length], progress: (i * .173) % 1, speed: 2.2 + (i % 6) * .55 });
    }
  }

  update(dt: number) {
    this.time += dt;
    this.tide = (Math.sin(this.time * 0.035 - 1.2) + 1) * .5;
    this.tideName = this.tide > .67 ? "HIGH" : this.tide < .33 ? "LOW" : "RISING";
    this.waterMaterial.uniforms.uTime.value = this.time;
    this.waterMaterial.uniforms.uTide.value = this.tide;
    const gatesClosed = this.tide > .68;
    this.gates.forEach((gate) => {
      gate.collider.enabled = gatesClosed;
      gate.warning.visible = gatesClosed;
      gate.warning.scale.y = 1 + Math.sin(this.time * 8) * .06;
      gate.warning.children.forEach((child) => {
        if (child.name === "gate-beacon") child.scale.setScalar(.82 + Math.abs(Math.sin(this.time * 9)) * .48);
      });
      (gate.mesh.material as THREE.MeshLambertMaterial).color.setHex(gatesClosed ? 0xa96350 : 0xb99c75);
    });

    this.traffic.forEach((traffic) => {
      const path = traffic.path;
      const segmentCount = path.length;
      traffic.progress = (traffic.progress + dt * traffic.speed / 190) % 1;
      const scaled = traffic.progress * segmentCount;
      const index = Math.floor(scaled) % segmentCount;
      const t = scaled - Math.floor(scaled);
      const a = path[index];
      const b = path[(index + 1) % segmentCount];
      traffic.boat.position.lerpVectors(a, b, t);
      traffic.boat.position.y = .35 + Math.sin(this.time * 2 + index) * .06;
      traffic.boat.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
    });
    this.pedestrians.forEach((pedestrian) => this.placePedestrian(pedestrian, dt));
    this.docks.forEach((dock, index) => {
      const beacon = dock.marker.children[1];
      if (beacon) beacon.position.y = 4.2 + Math.sin(this.time * 2.6 + index) * .35;
    });
  }

  nearestWallDistance(position: THREE.Vector3) {
    let nearest = Infinity;
    for (const collider of this.colliders) {
      if (!collider.enabled || collider.kind === "edge") continue;
      const point = collider.box.clampPoint(position, new THREE.Vector3());
      nearest = Math.min(nearest, point.distanceTo(position));
    }
    return nearest;
  }

  trafficPositions() { return this.traffic.map((item) => item.boat.position); }
}
