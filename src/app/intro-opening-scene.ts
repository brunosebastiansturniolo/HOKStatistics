import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

const DURATION_SECONDS = 16;
const TIMELINE_SECONDS = 20;

type ImmortalRig = {
  root: THREE.Group;
  leadArm: THREE.Group;
  rearArm: THREE.Group;
  weapon: THREE.Group;
  cape: THREE.Mesh;
  hair: THREE.Group;
  face: THREE.Group;
  wingPivots: [THREE.Group, THREE.Group];
  tails: THREE.Group;
};

type Ember = { x: number; y: number; z: number; speed: number; sway: number };

export class IntroOpeningScene {
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(38, 1, 0.1, 160);
  private readonly renderer: THREE.WebGLRenderer;
  private readonly composer: EffectComposer;
  private readonly clock = new THREE.Clock();
  private readonly resizeObserver: ResizeObserver;
  private readonly cameraTarget = new THREE.Vector3(0, 3.2, -7);
  private readonly dawnImmortal: ImmortalRig;
  private readonly duskImmortal: ImmortalRig;
  private readonly attackArcs: [THREE.Line, THREE.Line];
  private readonly attackBolts: [THREE.Mesh, THREE.Mesh];
  private readonly impactLight = new THREE.PointLight('#d8f6ff', 0, 34, 1.6);
  private readonly impactFlash: THREE.Mesh;
  private readonly impactRing: THREE.Mesh;
  private readonly embers: Ember[] = [];
  private readonly emberPositions: Float32Array;
  private readonly emberGeometry: THREE.BufferGeometry;
  private readonly emberPoints: THREE.Points;
  private animationFrame = 0;
  private elapsed = 0;
  private pointerX = 0;
  private pointerY = 0;
  private disposed = false;
  private completed = false;

  constructor(
    private readonly host: HTMLDivElement,
    onReady: () => void,
    private readonly onComplete: () => void,
  ) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', stencil: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.82;
    this.renderer.domElement.className = 'intro-three-canvas intro-opening-canvas';
    this.renderer.domElement.setAttribute('aria-hidden', 'true');
    this.host.appendChild(this.renderer.domElement);

    this.scene.background = new THREE.Color('#070912');
    this.scene.fog = new THREE.FogExp2('#161625', 0.0125);
    this.camera.position.set(0, 1.8, 11);
    this.camera.lookAt(this.cameraTarget);

    this.addLighting();
    this.addCelestialGate();
    this.addRuinedSanctuary();
    this.dawnImmortal = this.createImmortal('#684b36', '#d9b469', '#e9c9a6', '#ffe08a', false);
    this.duskImmortal = this.createImmortal('#982b42', '#e7bd72', '#e8a9b5', '#ff77a5', true);
    this.dawnImmortal.root.position.set(-4.3, -0.05, -6.5);
    this.duskImmortal.root.position.set(4.3, -0.05, -7.5);
    this.dawnImmortal.root.rotation.y = 0.65;
    this.duskImmortal.root.rotation.y = -0.65;
    this.attackArcs = [this.createEnergyArc('#ffe0a0'), this.createEnergyArc('#ff8cbc')];
    this.attackBolts = [this.createEnergyBolt('#fff1bd'), this.createEnergyBolt('#ffd0e2')];
    this.scene.add(
      this.dawnImmortal.root, this.duskImmortal.root,
      this.attackArcs[0], this.attackArcs[1], this.attackBolts[0], this.attackBolts[1], this.impactLight,
    );
    this.impactFlash = this.createImpactFlash();
    this.impactRing = this.createImpactRing();
    this.scene.add(this.impactFlash, this.impactRing);
    this.emberPositions = new Float32Array(920 * 3);
    this.emberGeometry = new THREE.BufferGeometry();
    this.emberGeometry.setAttribute('position', new THREE.BufferAttribute(this.emberPositions, 3));
    this.emberPoints = new THREE.Points(this.emberGeometry, new THREE.PointsMaterial({
      color: '#ffc99a', size: 0.075, transparent: true, opacity: 0.82, depthWrite: false,
      blending: THREE.AdditiveBlending, sizeAttenuation: true,
    }));
    this.seedEmbers();
    this.scene.add(this.emberPoints);

    const bounds = this.host.getBoundingClientRect();
    this.resize(bounds.width, bounds.height);
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.composer.addPass(new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, bounds.width), Math.max(1, bounds.height)), 0.18, 0.3, 0.82,
    ));
    this.composer.addPass(new OutputPass());
    this.resizeObserver = new ResizeObserver((entries) => {
      const size = entries[0]?.contentRect;
      if (size) this.resize(size.width, size.height);
    });
    this.resizeObserver.observe(this.host);
    this.animate();
    onReady();
  }

  setPointer(x: number, y: number): void {
    this.pointerX = x;
    this.pointerY = y;
  }


  private createEnergyArc(color: string): THREE.Line {
    const positions = new Float32Array(12 * 3);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
    const material = new THREE.LineBasicMaterial({
      color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const arc = new THREE.Line(geometry, material);
    arc.frustumCulled = false;
    return arc;
  }

  private createEnergyBolt(color: string): THREE.Mesh {
    const bolt = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 20, 16),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    bolt.visible = false;
    return bolt;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.animationFrame);
    this.resizeObserver.disconnect();
    this.composer.dispose();
    this.scene.traverse((object) => {
      if (!(object instanceof THREE.Mesh || object instanceof THREE.Points || object instanceof THREE.Line)) return;
      object.geometry.dispose();
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      materials.forEach((material) => {
        for (const value of Object.values(material)) {
          if (value instanceof THREE.Texture) value.dispose();
        }
        material.dispose();
      });
    });
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }

  private addLighting(): void {
    this.scene.add(new THREE.HemisphereLight('#d5d8f4', '#39222a', 1.12));
    const moon = new THREE.DirectionalLight('#ffe3c3', 2.1);
    moon.position.set(-8, 14, 8);
    moon.castShadow = true;
    moon.shadow.mapSize.set(2048, 2048);
    this.scene.add(moon);
    const faceLight = new THREE.DirectionalLight('#ffe8dc', 1.25);
    faceLight.position.set(1, 6, 12);
    this.scene.add(faceLight);
    const redBacklight = new THREE.PointLight('#bb4c78', 18, 45, 1.6);
    redBacklight.position.set(8, 6, -12);
    this.scene.add(redBacklight);
    const portalLight = new THREE.PointLight('#6ed7d7', 22, 35, 1.8);
    portalLight.position.set(-7, 7, -15);
    this.scene.add(portalLight);
  }

  private addCelestialGate(): void {
    const moon = new THREE.Mesh(
      new THREE.SphereGeometry(4.8, 48, 36),
      new THREE.MeshBasicMaterial({ color: '#d9c6c4', transparent: true, opacity: 0.42 }),
    );
    moon.position.set(0, 8.5, -31);
    this.scene.add(moon);

    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(7.5, 0.075, 12, 180),
      new THREE.MeshBasicMaterial({ color: '#d7bb8e', transparent: true, opacity: 0.52 }),
    );
    halo.position.copy(moon.position);
    halo.rotation.set(0.18, -0.2, -0.17);
    this.scene.add(halo);

    for (let index = 0; index < 3; index += 1) {
      const arc = new THREE.Mesh(
        new THREE.TorusGeometry(8.15 + index * 0.42, 0.018, 6, 160, Math.PI * (1.14 + index * 0.12)),
        new THREE.MeshBasicMaterial({ color: index === 1 ? '#75d9dc' : '#d2a976', transparent: true, opacity: 0.56 }),
      );
      arc.position.copy(moon.position);
      arc.rotation.set(0.9 + index * 0.4, 0.3 + index * 0.52, -0.55 + index * 0.33);
      this.scene.add(arc);
    }
  }

  private addRuinedSanctuary(): void {
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(90, 90),
      new THREE.MeshStandardMaterial({ color: '#171622', roughness: 0.93, metalness: 0.08 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.12, -9);
    ground.receiveShadow = true;
    this.scene.add(ground);

    const dais = new THREE.Mesh(
      new THREE.CylinderGeometry(8.5, 9.2, 0.55, 9, 1),
      new THREE.MeshStandardMaterial({ color: '#312936', roughness: 0.73, metalness: 0.2 }),
    );
    dais.position.set(0, -0.28, -7);
    dais.receiveShadow = true;
    dais.castShadow = true;
    this.scene.add(dais);

    const seam = new THREE.Mesh(
      new THREE.TorusGeometry(7.6, 0.038, 8, 120),
      new THREE.MeshBasicMaterial({ color: '#d19a72', transparent: true, opacity: 0.7 }),
    );
    seam.rotation.x = Math.PI / 2;
    seam.position.set(0, 0.02, -7);
    this.scene.add(seam);

    const pillarMaterial = new THREE.MeshStandardMaterial({ color: '#292632', roughness: 0.8, metalness: 0.17 });
    const gold = new THREE.MeshStandardMaterial({ color: '#a98559', metalness: 0.68, roughness: 0.28, emissive: '#5e382d', emissiveIntensity: 0.4 });
    for (const [x, z, height, lean] of [
      [-10, -12, 9, -0.08], [-7.8, -20, 12, 0.06], [9.5, -14, 10, 0.08], [12, -22, 7, -0.11],
    ]) {
      const pillar = new THREE.Group();
      pillar.position.set(x, 0, z);
      pillar.rotation.z = lean;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.82, height, 8), pillarMaterial);
      shaft.position.y = height / 2;
      shaft.castShadow = true;
      shaft.receiveShadow = true;
      const capital = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.45, 1.7), gold);
      capital.position.y = height;
      pillar.add(shaft, capital);
      this.scene.add(pillar);
    }

    const shards = new THREE.InstancedMesh(
      new THREE.OctahedronGeometry(0.58, 0),
      new THREE.MeshStandardMaterial({ color: '#697d91', roughness: 0.66, metalness: 0.28, emissive: '#263747', emissiveIntensity: 0.28 }),
      64,
    );
    const transform = new THREE.Object3D();
    let seed = 92417;
    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let index = 0; index < shards.count; index += 1) {
      const angle = random() * Math.PI * 2;
      const distance = 10 + random() * 18;
      transform.position.set(Math.cos(angle) * distance, random() * 9 + 1, -8 - random() * 19);
      transform.rotation.set(random() * 3, random() * 3, random() * 3);
      transform.scale.setScalar(0.2 + random() * 1.1);
      transform.updateMatrix();
      shards.setMatrixAt(index, transform.matrix);
    }
    shards.instanceMatrix.needsUpdate = true;
    this.scene.add(shards);
  }

  private createImmortal(robeColor: string, goldColor: string, accentColor: string, magicColor: string, dusk: boolean): ImmortalRig {
    const root = new THREE.Group();
    const silk = new THREE.MeshPhysicalMaterial({
      color: robeColor, roughness: 0.38, metalness: 0.08, side: THREE.DoubleSide,
      sheen: 0.82, sheenColor: new THREE.Color(accentColor), sheenRoughness: 0.42,
    });
    const accentSilk = new THREE.MeshPhysicalMaterial({
      color: accentColor, roughness: 0.4, metalness: 0.1, side: THREE.DoubleSide,
      sheen: 0.9, sheenColor: new THREE.Color('#fff0df'), sheenRoughness: 0.38,
    });
    const gold = new THREE.MeshStandardMaterial({ color: goldColor, metalness: 0.82, roughness: 0.23, emissive: magicColor, emissiveIntensity: 0.16 });
    const skin = new THREE.MeshPhysicalMaterial({ color: dusk ? '#f7d8c8' : '#e9c39e', roughness: 0.52, metalness: 0.01, clearcoat: 0.06 });
    const hairMaterial = new THREE.MeshPhysicalMaterial({ color: dusk ? '#e8b3c2' : '#e6d3ad', roughness: 0.36, metalness: 0.01, clearcoat: 0.32, clearcoatRoughness: 0.28 });
    const hairLight = new THREE.MeshStandardMaterial({ color: dusk ? '#ffe5eb' : '#fff3d4', metalness: 0.02, roughness: 0.38 });
    const glow = new THREE.MeshStandardMaterial({ color: magicColor, emissive: magicColor, emissiveIntensity: 0.55, metalness: 0.2, roughness: 0.28 });
    const faceShadow = new THREE.MeshStandardMaterial({ color: dusk ? '#4b3149' : '#62404d', roughness: 0.55 });
    const eyeWhite = new THREE.MeshStandardMaterial({ color: '#f5e8dc', roughness: 0.32 });
    const irisMaterial = new THREE.MeshPhysicalMaterial({
      color: dusk ? '#a84e6d' : '#b28344', roughness: 0.24, metalness: 0.12, clearcoat: 0.8,
    });

    const wingMembrane = new THREE.MeshPhysicalMaterial({
      color: dusk ? '#9f5b9c' : '#63bdb7', roughness: 0.3, metalness: 0.16,
      sheen: 0.95, sheenColor: new THREE.Color('#f5d6e8'), transparent: true,
      opacity: 0.46, side: THREE.DoubleSide, depthWrite: false,
    });
    const wingPivots = ([-1, 1] as const).map((side) => {
      const pivot = new THREE.Group();
      pivot.visible = false;
      pivot.position.set(side * 0.08, 3.45, -0.62);
      pivot.scale.set(side * 0.035, 0.22, 1);
      const shape = new THREE.Shape();
      shape.moveTo(0, 0);
      shape.bezierCurveTo(0.28, 0.48, 0.92, 1.22, 1.95, 1.82);
      shape.quadraticCurveTo(1.56, 1.02, 1.12, 0.47);
      shape.quadraticCurveTo(0.56, 0.08, 0, 0);
      const plume = new THREE.Mesh(new THREE.ShapeGeometry(shape, 20), wingMembrane);
      plume.position.z = -0.06;
      pivot.add(plume);
      for (let index = 0; index < 5; index += 1) {
        const featherLine = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0.08, 0.08, 0.015),
          new THREE.Vector3(0.3 + index * 0.09, 0.28 + index * 0.13, 0.035),
          new THREE.Vector3(0.55 + index * 0.13, 0.54 + index * 0.17, 0.025),
          new THREE.Vector3(0.78 + index * 0.19, 0.77 + index * 0.19, 0.01),
        ]);
        const feather = new THREE.Mesh(new THREE.TubeGeometry(featherLine, 20, 0.014, 6, false), gold);
        pivot.add(feather);
      }
      root.add(pivot);
      return pivot;
    }) as [THREE.Group, THREE.Group];

    if (dusk) {
      const leggings = new THREE.MeshStandardMaterial({ color: '#181827', roughness: 0.72, metalness: 0.05 });
      const shorts = new THREE.Mesh(new THREE.SphereGeometry(0.37, 32, 24), leggings);
      shorts.scale.set(1, 0.58, 0.82);
      shorts.position.set(0, 2.32, 0);
      root.add(shorts);
      for (const side of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.95, 7, 18), leggings);
        leg.position.set(side * 0.2, 1.02, 0.02);
        leg.castShadow = true;
        root.add(leg);
        const boot = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.28, 6, 16), leggings);
        boot.scale.set(1, 0.85, 1.5);
        boot.position.set(side * 0.2, 0.23, 0.13);
        root.add(boot);
      }
      const skirt = new THREE.Mesh(new THREE.LatheGeometry([
        new THREE.Vector2(0.47, 1.68), new THREE.Vector2(0.44, 1.82), new THREE.Vector2(0.4, 2.02),
        new THREE.Vector2(0.36, 2.24), new THREE.Vector2(0.34, 2.36),
        new THREE.Vector2(0.26, 2.48),
      ], 48), silk);
      skirt.castShadow = true;
      skirt.receiveShadow = true;
      root.add(skirt);

      for (let index = 0; index < 5; index += 1) {
        const panelShape = new THREE.Shape();
        panelShape.moveTo(-0.12, 2.43);
        panelShape.quadraticCurveTo(-0.2, 1.98, -0.29, 1.68);
        panelShape.quadraticCurveTo(0, 1.58, 0.29, 1.68);
        panelShape.quadraticCurveTo(0.2, 1.98, 0.12, 2.43);
        panelShape.quadraticCurveTo(0, 2.49, -0.12, 2.43);
        const panel = new THREE.Mesh(new THREE.ShapeGeometry(panelShape, 16), silk);
        const angle = index * Math.PI * 2 / 5;
        panel.position.set(Math.sin(angle) * 0.32, 0, Math.cos(angle) * 0.32);
        panel.rotation.y = angle;
        panel.castShadow = true;
        root.add(panel);
      }
    } else {
      const leather = new THREE.MeshStandardMaterial({ color: '#292b34', roughness: 0.58, metalness: 0.18 });
      const hip = new THREE.Mesh(new THREE.SphereGeometry(0.38, 32, 24), leather);
      hip.scale.set(1, 0.62, 0.78);
      hip.position.set(0, 2.34, 0);
      root.add(hip);
      for (const side of [-1, 1]) {
        const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.78, 7, 18), leather);
        thigh.position.set(side * 0.23, 1.7, 0.04);
        thigh.rotation.z = side * -0.035;
        thigh.castShadow = true;
        root.add(thigh);
        const greave = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.28, 6, 16), gold);
        greave.scale.set(0.8, 1.8, 0.4);
        greave.position.set(side * 0.23, 1.36, 0.19);
        root.add(greave);
        const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.135, 0.62, 6, 16), leather);
        shin.position.set(side * 0.23, 0.72, 0.03);
        shin.castShadow = true;
        root.add(shin);
        const boot = new THREE.Mesh(new THREE.SphereGeometry(0.22, 24, 18), leather);
        boot.scale.set(0.82, 0.55, 1.45);
        boot.position.set(side * 0.23, 0.13, 0.16);
        root.add(boot);
      }
      const belt = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.075, 12, 48), gold);
      belt.position.set(0, 2.44, 0);
      belt.rotation.x = Math.PI / 2;
      root.add(belt);
    }

    const torso = new THREE.Mesh(new THREE.LatheGeometry([
      new THREE.Vector2(0.17, 2.34), new THREE.Vector2(0.25, 2.5), new THREE.Vector2(0.29, 2.76),
      new THREE.Vector2(0.34, 3.02), new THREE.Vector2(0.43, 3.25), new THREE.Vector2(0.39, 3.43),
      new THREE.Vector2(0.22, 3.58),
    ], 48), dusk ? silk : skin);
    torso.castShadow = true;
    torso.receiveShadow = true;
    if (!dusk) {
      torso.scale.set(1.42, 1.02, 1.14);
      for (const side of [-1, 1]) {
        const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.24, 32, 24), skin);
        shoulder.scale.set(1.08, 0.92, 0.9);
        shoulder.position.set(side * 0.48, 3.37, 0.02);
        root.add(shoulder);
      }
    }
    root.add(torso);
    if (dusk) {
      const bodiceShape = new THREE.Shape();
      bodiceShape.moveTo(-0.3, 3.48);
      bodiceShape.lineTo(-0.18, 3.3);
      bodiceShape.lineTo(0, 2.98);
      bodiceShape.lineTo(0.18, 3.3);
      bodiceShape.lineTo(0.3, 3.48);
      bodiceShape.quadraticCurveTo(0.24, 2.9, 0.22, 2.52);
      bodiceShape.quadraticCurveTo(0, 2.42, -0.22, 2.52);
      bodiceShape.quadraticCurveTo(-0.24, 2.9, -0.3, 3.48);
      const bodice = new THREE.Mesh(new THREE.ShapeGeometry(bodiceShape, 16), silk);
      bodice.position.z = 0.36;
      bodice.castShadow = true;
      root.add(bodice);
    } else {
      const armor = new THREE.MeshPhysicalMaterial({ color: '#d9c9ae', roughness: 0.3, metalness: 0.34, clearcoat: 0.58 });
      const plateShape = new THREE.Shape();
      plateShape.moveTo(-0.36, 3.48);
      plateShape.quadraticCurveTo(-0.48, 3.2, -0.37, 2.93);
      plateShape.quadraticCurveTo(-0.27, 2.74, 0, 2.69);
      plateShape.quadraticCurveTo(0.27, 2.74, 0.37, 2.93);
      plateShape.quadraticCurveTo(0.48, 3.2, 0.36, 3.48);
      plateShape.quadraticCurveTo(0, 3.58, -0.36, 3.48);
      const breastplate = new THREE.Mesh(new THREE.ExtrudeGeometry(plateShape, {
        depth: 0.055, bevelEnabled: true, bevelSegments: 3, steps: 1, bevelSize: 0.025, bevelThickness: 0.025,
      }), armor);
      breastplate.position.z = 0.28;
      breastplate.castShadow = true;
      root.add(breastplate);

      const muscleShade = new THREE.MeshStandardMaterial({ color: '#b98f73', roughness: 0.68, transparent: true, opacity: 0.42 });
      for (const y of [2.82, 2.61, 2.4]) {
        const muscleLine = new THREE.CatmullRomCurve3([
          new THREE.Vector3(-0.23, y, 0.23), new THREE.Vector3(-0.12, y - 0.04, 0.31),
          new THREE.Vector3(0, y - 0.05, 0.33), new THREE.Vector3(0.12, y - 0.04, 0.31),
          new THREE.Vector3(0.23, y, 0.23),
        ]);
        root.add(new THREE.Mesh(new THREE.TubeGeometry(muscleLine, 20, 0.008, 5, false), muscleShade));
      }
      const harness = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.36, 3.48, 0.29), new THREE.Vector3(-0.18, 3.23, 0.42),
        new THREE.Vector3(0, 2.98, 0.43), new THREE.Vector3(0.18, 3.23, 0.42),
        new THREE.Vector3(0.36, 3.48, 0.29),
      ]);
      root.add(new THREE.Mesh(new THREE.TubeGeometry(harness, 32, 0.055, 9, false), gold));
      const chestGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 1), gold);
      chestGem.position.set(0, 3.04, 0.46);
      root.add(chestGem);
    }
    if (!dusk) {
      const shoulderShape = new THREE.Shape();
      shoulderShape.moveTo(-0.88, 3.56);
      shoulderShape.quadraticCurveTo(-0.55, 3.76, -0.2, 3.54);
      shoulderShape.lineTo(-0.25, 3.29);
      shoulderShape.quadraticCurveTo(-0.54, 3.13, -0.82, 3.31);
      shoulderShape.quadraticCurveTo(-0.96, 3.42, -0.88, 3.56);
      const pauldron = new THREE.Mesh(new THREE.ExtrudeGeometry(shoulderShape, {
        depth: 0.1, bevelEnabled: true, bevelSegments: 3, steps: 1, bevelSize: 0.035, bevelThickness: 0.035,
      }), gold);
      pauldron.position.set(-0.12, 0.78, 0.26);
      pauldron.scale.set(0.76, 0.78, 1);
      pauldron.castShadow = true;
      root.add(pauldron);
    }
    const neckline = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.3, 3.48, 0.375), new THREE.Vector3(-0.18, 3.3, 0.38),
      new THREE.Vector3(0, 2.98, 0.385), new THREE.Vector3(0.18, 3.3, 0.38),
      new THREE.Vector3(0.3, 3.48, 0.375),
    ]);
    root.add(new THREE.Mesh(new THREE.TubeGeometry(neckline, 28, 0.022, 6, false), gold));

    const sash = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.15, 48), gold);
    sash.position.y = 2.36;
    sash.scale.z = 0.76;
    root.add(sash);
    const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 1), gold);
    jewel.position.set(0, 2.37, 0.42);
    root.add(jewel);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.17, 0.48, 24), skin);
    neck.position.y = 3.78;
    root.add(neck);
    const face = new THREE.Group();
    face.position.set(0, 4.13, 0.04);
    face.scale.setScalar(0.82);
    if (!dusk) {
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.63, 0.034, 12, 72, Math.PI * 1.72), gold);
      halo.position.set(0, 0.36, -0.2);
      halo.rotation.z = Math.PI * 0.16;
      face.add(halo);
    }
    const head = new THREE.Mesh(new THREE.LatheGeometry([
      new THREE.Vector2(0.015, -0.47), new THREE.Vector2(0.12, -0.43), new THREE.Vector2(0.23, -0.28),
      new THREE.Vector2(0.31, -0.04), new THREE.Vector2(0.32, 0.18), new THREE.Vector2(0.27, 0.38),
      new THREE.Vector2(0.17, 0.48), new THREE.Vector2(0.06, 0.51), new THREE.Vector2(0, 0.51),
    ], 48), skin);
    head.position.y = -0.015;
    head.castShadow = true;
    face.add(head);

    const hair = new THREE.Group();
    const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.41, 40, 28), hairMaterial);
    hairCap.scale.set(0.94, 0.52, 0.82);
    hairCap.position.set(0, 0.34, -0.065);
    hair.add(hairCap);
    if (dusk) {
      const fringeShape = new THREE.Shape();
      fringeShape.moveTo(-0.31, 0.42);
      fringeShape.bezierCurveTo(-0.22, 0.49, -0.11, 0.43, 0, 0.38);
      fringeShape.bezierCurveTo(0.12, 0.47, 0.25, 0.45, 0.32, 0.39);
      fringeShape.bezierCurveTo(0.24, 0.27, 0.22, 0.18, 0.16, 0.11);
      fringeShape.quadraticCurveTo(0.08, 0.22, 0, 0.27);
      fringeShape.quadraticCurveTo(-0.1, 0.15, -0.16, 0.11);
      fringeShape.bezierCurveTo(-0.25, 0.23, -0.28, 0.34, -0.31, 0.42);
      const fringe = new THREE.Mesh(new THREE.ShapeGeometry(fringeShape, 24), hairMaterial);
      fringe.position.z = 0.315;
      hair.add(fringe);

      for (const side of [-1, 1]) {
        const sideFringe = new THREE.Shape();
        sideFringe.moveTo(side * 0.24, 0.4);
        sideFringe.bezierCurveTo(side * 0.39, 0.27, side * 0.43, 0.1, side * 0.31, -0.13);
        sideFringe.bezierCurveTo(side * 0.26, 0.02, side * 0.17, 0.15, side * 0.12, 0.26);
        sideFringe.quadraticCurveTo(side * 0.17, 0.34, side * 0.24, 0.4);
        const fringe = new THREE.Mesh(new THREE.ShapeGeometry(sideFringe, 20), hairMaterial);
        fringe.position.z = 0.3;
        hair.add(fringe);

        const outerLock = new THREE.Shape();
        outerLock.moveTo(side * 0.23, 0.29);
        outerLock.bezierCurveTo(side * 0.59, -0.08, side * 0.52, -0.88, side * 0.77, -1.39);
        outerLock.bezierCurveTo(side * 1.04, -1.96, side * 1.12, -2.58, side * 0.91, -2.94);
        outerLock.bezierCurveTo(side * 1.23, -2.76, side * 1.34, -2.39, side * 1.16, -1.78);
        outerLock.bezierCurveTo(side * 0.98, -1.08, side * 0.86, -0.31, side * 0.43, 0.22);
        outerLock.quadraticCurveTo(side * 0.31, 0.34, side * 0.23, 0.29);
        const flowingHair = new THREE.Mesh(new THREE.ShapeGeometry(outerLock, 28), hairMaterial);
        flowingHair.position.z = -0.16;
        flowingHair.castShadow = true;
        hair.add(flowingHair);

        const highlight = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.34, 0.16, -0.12), new THREE.Vector3(side * 0.52, -0.48, -0.1),
          new THREE.Vector3(side * 0.66, -1.28, -0.1), new THREE.Vector3(side * 0.91, -2.1, -0.1),
          new THREE.Vector3(side * 1.03, -2.65, -0.1),
        ]);
        hair.add(new THREE.Mesh(new THREE.TubeGeometry(highlight, 28, 0.012, 6, false), hairLight));
      }
    } else {
      const sweptBang = new THREE.Shape();
      sweptBang.moveTo(0.27, 0.44);
      sweptBang.bezierCurveTo(0.14, 0.37, 0.08, 0.3, -0.02, 0.24);
      sweptBang.bezierCurveTo(-0.13, 0.18, -0.23, 0.16, -0.29, 0.2);
      sweptBang.bezierCurveTo(-0.17, 0.24, -0.08, 0.33, 0.03, 0.38);
      sweptBang.quadraticCurveTo(0.17, 0.46, 0.27, 0.44);
      const frontLock = new THREE.Mesh(new THREE.ShapeGeometry(sweptBang, 20), hairMaterial);
      frontLock.position.z = 0.32;
      hair.add(frontLock);
      for (let strand = 0; strand < 6; strand += 1) {
        const startX = -0.2 + strand * 0.08;
        const lock = new THREE.Shape();
        lock.moveTo(startX, 0.32);
        lock.bezierCurveTo(startX - 0.18, 0.12, startX - 0.42, 0.04, startX - 0.72, -0.2);
        lock.bezierCurveTo(startX - 1.02, -0.52, startX - 1.37, -1.08 - strand * 0.035, startX - 1.34, -1.62 - strand * 0.035);
        lock.bezierCurveTo(startX - 1.12, -1.4 - strand * 0.035, startX - 0.96, -0.98 - strand * 0.035, startX - 0.77, -0.72);
        lock.bezierCurveTo(startX - 0.5, -0.34, startX - 0.14, 0.06, startX, 0.32);
        const ribbon = new THREE.Mesh(new THREE.ShapeGeometry(lock, 28), strand === 2 ? hairLight : hairMaterial);
        ribbon.position.z = -0.22 - strand * 0.025;
        ribbon.castShadow = true;
        hair.add(ribbon);
      }
    }
    const tails = new THREE.Group();
    if (dusk) {
      const innerEar = new THREE.MeshStandardMaterial({ color: '#b95d77', roughness: 0.56, side: THREE.DoubleSide });
      for (const side of [-1, 1]) {
        const ear = new THREE.Group();
        const outerShape = new THREE.Shape();
        outerShape.moveTo(-0.16, 0);
        outerShape.bezierCurveTo(-0.22, 0.36, -0.035, 0.78, 0.02, 1.02);
        outerShape.bezierCurveTo(0.18, 0.8, 0.23, 0.36, 0.15, 0);
        outerShape.quadraticCurveTo(0, -0.08, -0.16, 0);
        const outer = new THREE.Mesh(new THREE.ShapeGeometry(outerShape, 20), hairMaterial);
        outer.rotation.z = side * -0.2;
        const innerShape = new THREE.Shape();
        innerShape.moveTo(-0.09, 0.08);
        innerShape.quadraticCurveTo(-0.09, 0.52, 0.025, 0.82);
        innerShape.quadraticCurveTo(0.13, 0.48, 0.09, 0.08);
        innerShape.quadraticCurveTo(0, 0.01, -0.09, 0.08);
        const inner = new THREE.Mesh(new THREE.ShapeGeometry(innerShape, 16), innerEar);
        inner.position.z = 0.025;
        inner.rotation.z = side * -0.2;
        ear.position.set(side * 0.24, 0.58, 0.015);
        ear.add(outer, inner);
        hair.add(ear);
      }
      const tailShape = new THREE.Shape();
      tailShape.moveTo(-0.1, 2.2);
      tailShape.bezierCurveTo(-0.44, 2.55, -0.83, 2.76, -1.02, 2.57);
      tailShape.bezierCurveTo(-1.25, 2.34, -1.07, 1.98, -0.78, 1.91);
      tailShape.bezierCurveTo(-0.84, 2.15, -0.59, 2.34, -0.29, 2.29);
      tailShape.quadraticCurveTo(-0.17, 2.23, -0.1, 2.2);
      const tail = new THREE.Mesh(new THREE.ShapeGeometry(tailShape, 24), accentSilk);
      tail.position.set(-0.02, 1.02, -0.35);
      tail.scale.setScalar(0.58);
      tail.castShadow = true;
      tails.add(tail);
      root.add(tails);
    }
    face.add(hair);

    for (const side of [-1, 1]) {
      const eyeShape = new THREE.Shape();
      eyeShape.moveTo(-0.085, 0);
      eyeShape.bezierCurveTo(-0.035, 0.055, 0.035, 0.052, 0.085, 0);
      eyeShape.bezierCurveTo(0.04, -0.043, -0.035, -0.043, -0.085, 0);
      const eye = new THREE.Mesh(new THREE.ShapeGeometry(eyeShape, 16), eyeWhite);
      eye.position.set(side * 0.13, 0.02, 0.3);
      eye.scale.set(side * (dusk ? 1 : 0.82), dusk ? 1 : 0.82, 1);
      face.add(eye);
      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.027, 20, 16), irisMaterial);
      iris.scale.set(0.82, 1.05, 0.52);
      iris.position.set(side * 0.13, 0.02, 0.32);
      face.add(iris);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.012, 14, 12), faceShadow);
      pupil.position.set(side * 0.13, 0.02, 0.334);
      face.add(pupil);
      const eyeSpark = new THREE.Mesh(new THREE.SphereGeometry(0.009, 10, 8), eyeWhite);
      eyeSpark.position.set(side * 0.13 - 0.009, 0.031, 0.345);
      face.add(eyeSpark);
      const upperLid = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.035, 0.035, 0.31),
        new THREE.Vector3(side * 0.1, 0.075, 0.32),
        new THREE.Vector3(side * 0.19, 0.06, 0.3),
        new THREE.Vector3(side * 0.225, 0.025, 0.28),
      ]);
      face.add(new THREE.Mesh(new THREE.TubeGeometry(upperLid, 14, 0.012, 6, false), hairMaterial));
      const lowerLid = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.04, 0.012, 0.305),
        new THREE.Vector3(side * 0.13, -0.018, 0.31),
        new THREE.Vector3(side * 0.205, 0.006, 0.28),
      ]);
      face.add(new THREE.Mesh(new THREE.TubeGeometry(lowerLid, 12, 0.008, 5, false), faceShadow));
      const browCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.045, 0.14, 0.31),
        new THREE.Vector3(side * 0.14, 0.17, 0.32),
        new THREE.Vector3(side * 0.235, 0.13, 0.29),
      ]);
      face.add(new THREE.Mesh(new THREE.TubeGeometry(browCurve, 12, dusk ? 0.018 : 0.026, 6, false), hairMaterial));

      if (dusk) {
        const earring = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.012, 8, 24), gold);
        earring.position.set(side * 0.31, -0.18, 0.025);
        earring.scale.set(0.68, 1.35, 0.6);
        face.add(earring);
        const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.04, 16, 12), glow);
        pearl.position.set(side * 0.31, -0.32, 0.035);
        face.add(pearl);
      }

      const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), new THREE.MeshBasicMaterial({
        color: dusk ? '#c5759a' : '#d88991', transparent: true, opacity: 0.18, depthWrite: false,
      }));
      cheek.scale.set(1.1, 0.34, 0.09);
      cheek.position.set(side * 0.205, -0.1, 0.265);
      face.add(cheek);
    }
    const noseBridge = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.015, 0.34), new THREE.Vector3(0, -0.09, 0.34), new THREE.Vector3(0, -0.17, 0.32),
    ]);
    face.add(new THREE.Mesh(new THREE.TubeGeometry(noseBridge, 12, 0.011, 6, false), skin));
    const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.027, 16, 12), skin);
    noseTip.scale.set(0.9, 0.65, 0.72);
    noseTip.position.set(0, -0.15, 0.335);
    face.add(noseTip);
    const lipShape = new THREE.Shape();
    lipShape.moveTo(-0.09, 0);
    lipShape.quadraticCurveTo(-0.035, 0.038, 0, 0.014);
    lipShape.quadraticCurveTo(0.035, 0.038, 0.09, 0);
    lipShape.quadraticCurveTo(0.045, -0.047, 0, -0.026);
    lipShape.quadraticCurveTo(-0.045, -0.047, -0.09, 0);
    const lips = new THREE.Mesh(new THREE.ShapeGeometry(lipShape, 12), new THREE.MeshPhysicalMaterial({
      color: dusk ? '#995b62' : '#835c51', roughness: 0.52, clearcoat: 0.12, side: THREE.DoubleSide,
    }));
    lips.position.set(0, -0.245, 0.275);
    lips.scale.set(dusk ? 0.72 : 0.56, dusk ? 0.72 : 0.6, 0.72);
    face.add(lips);

    const tiaraCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.33, 0.27, 0.15), new THREE.Vector3(-0.2, 0.37, 0.19),
      new THREE.Vector3(0, dusk ? 0.34 : 0.29, 0.24), new THREE.Vector3(0.2, 0.37, 0.19), new THREE.Vector3(0.33, 0.27, 0.15),
    ]);
    face.add(new THREE.Mesh(new THREE.TubeGeometry(tiaraCurve, 32, dusk ? 0.022 : 0.03, 8, false), gold));
    const crownGem = new THREE.Mesh(new THREE.OctahedronGeometry(dusk ? 0.065 : 0.085, 1), glow);
    crownGem.position.set(0, dusk ? 0.35 : 0.3, 0.24);
    face.add(crownGem);
    if (dusk) for (const side of [-1, 1]) {
      const pin = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.27, 12), gold);
      pin.position.set(side * 0.31, 0.38, 0.02);
      pin.rotation.z = side * -0.55;
      face.add(pin);
    }
    root.add(face);

    const leadArm = this.createArm(-1, skin, silk, gold, !dusk);
    const rearArm = this.createArm(1, skin, accentSilk, gold, !dusk);
    root.add(leadArm, rearArm);

    const capeShape = new THREE.Shape();
    capeShape.moveTo(-0.12, 3.72);
    capeShape.bezierCurveTo(-1.15, 3.05, -1.42, 1.85, -0.84, 0.12);
    capeShape.quadraticCurveTo(-0.28, 0.52, 0.04, 1.08);
    capeShape.quadraticCurveTo(0.36, 0.45, 0.96, 0.1);
    capeShape.bezierCurveTo(1.38, 1.92, 1.06, 3.02, 0.12, 3.72);
    capeShape.closePath();
    const cape = new THREE.Mesh(new THREE.ShapeGeometry(capeShape, 18), silk);
    cape.position.z = -0.54;
    cape.rotation.y = Math.PI;
    cape.visible = false;
    root.add(cape);

    const weapon = this.createWeapon(gold, glow, dusk);
    weapon.position.set(-0.08, -1.43, 0.12);
    rearArm.add(weapon);
    const aura = new THREE.Mesh(
      new THREE.TorusGeometry(1.4, 0.025, 6, 80),
      new THREE.MeshBasicMaterial({ color: magicColor, transparent: true, opacity: 0.42 }),
    );
    aura.position.y = 0.1;
    aura.rotation.x = Math.PI / 2;
    root.add(aura);

    root.scale.setScalar(1.06);
    return { root, leadArm, rearArm, weapon, cape, hair, face, wingPivots, tails };
  }

  private createArm(side: number, skin: THREE.Material, silk: THREE.Material, gold: THREE.Material, masculine: boolean): THREE.Group {
    const arm = new THREE.Group();
    arm.position.set(side * 0.48, 3.43, 0);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(masculine ? 0.17 : 0.12, masculine ? 0.48 : 0.4, 7, 18), skin);
    upper.position.y = -0.32;
    upper.rotation.z = side * -0.18;
    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(masculine ? 0.12 : 0.08, 0.52, 6, 16), skin);
    forearm.position.set(side * -0.04, -1.02, 0.055);
    forearm.rotation.z = side * 0.1;
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(masculine ? 0.17 : 0.13, 0.022, 8, 24), gold);
    cuff.position.set(side * -0.04, -0.75, 0.06);
    cuff.rotation.x = Math.PI / 2;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(masculine ? 0.12 : 0.105, 18, 14), skin);
    hand.scale.set(0.78, 1.25, 0.68);
    hand.position.set(side * -0.08, -1.39, 0.1);
    arm.add(upper, forearm, cuff, hand);
    if (!masculine) {
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 0.78, 24, 2), silk);
      sleeve.position.set(side * -0.03, -0.38, -0.015);
      sleeve.rotation.z = side * -0.18;
      arm.add(sleeve);
    } else {
      const bracer = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.105, 0.34, 20, 1), gold);
      bracer.position.set(side * -0.04, -0.98, 0.04);
      bracer.rotation.z = side * 0.1;
      arm.add(bracer);
    }
    arm.traverse((part) => {
      if (part instanceof THREE.Mesh) part.castShadow = true;
    });
    return arm;
  }

  private createTaperedLock(curve: THREE.CatmullRomCurve3, radius: number, material: THREE.Material): THREE.Mesh {
    const segments = 48;
    const radialSegments = 12;
    const geometry = new THREE.TubeGeometry(curve, segments, radius, radialSegments, false);
    const positions = geometry.getAttribute('position') as THREE.BufferAttribute;
    const center = new THREE.Vector3();
    const vertex = new THREE.Vector3();

    for (let segment = 0; segment <= segments; segment += 1) {
      const progress = segment / segments;
      curve.getPointAt(progress, center);
      const taper = Math.max(0.06, Math.sin(Math.PI * progress) ** 0.4);
      for (let radial = 0; radial <= radialSegments; radial += 1) {
        const index = segment * (radialSegments + 1) + radial;
        vertex.fromBufferAttribute(positions, index).sub(center).multiplyScalar(taper).add(center);
        positions.setXYZ(index, vertex.x, vertex.y, vertex.z);
      }
    }

    positions.needsUpdate = true;
    geometry.computeVertexNormals();
    const lock = new THREE.Mesh(geometry, material);
    lock.castShadow = true;
    return lock;
  }

  private createWeapon(gold: THREE.Material, glow: THREE.Material, dusk: boolean): THREE.Group {
    const weapon = new THREE.Group();
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.68, 10), gold);
    grip.position.y = 0.04;
    const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), glow);
    pommel.position.y = -0.33;
    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(-0.055, 0);
    bladeShape.quadraticCurveTo(-0.17, 0.92, 0, 1.88);
    bladeShape.quadraticCurveTo(0.18, 0.94, 0.055, 0);
    bladeShape.closePath();
    const bladeGeometry = new THREE.ExtrudeGeometry(bladeShape, { depth: 0.07, bevelEnabled: true, bevelSegments: 2, steps: 1, bevelSize: 0.025, bevelThickness: 0.025 });
    bladeGeometry.translate(0, 0.44, -0.035);
    const bladeMaterial = new THREE.MeshPhysicalMaterial({
      color: dusk ? '#bd7ec3' : '#a9e3dc', emissive: dusk ? '#581d63' : '#1c6b71', emissiveIntensity: 0.75,
      metalness: 0.68, roughness: 0.2, clearcoat: 0.85,
    });
    const blade = new THREE.Mesh(bladeGeometry, bladeMaterial);
    blade.position.y = 0.34;
    const fuller = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.35, 6), glow);
    fuller.position.set(0, 1.46, 0.015);
    const guard = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.035, 8, 28), gold);
    guard.scale.set(1.6, 0.6, 1);
    guard.position.y = 0.39;
    guard.rotation.x = Math.PI / 2;
    weapon.add(grip, pommel, blade, fuller, guard);
    weapon.traverse((part) => {
      if (part instanceof THREE.Mesh) part.castShadow = true;
    });
    return weapon;
  }

  private createImpactFlash(): THREE.Mesh {
    const flash = new THREE.Mesh(
      new THREE.SphereGeometry(1, 32, 24),
      new THREE.MeshBasicMaterial({ color: '#eafcff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    flash.position.set(0, 3, -7);
    flash.scale.setScalar(0.01);
    return flash;
  }

  private createImpactRing(): THREE.Mesh {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.08, 10, 100),
      new THREE.MeshBasicMaterial({ color: '#b5f5ee', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    ring.position.set(0, 2.6, -7);
    ring.rotation.x = Math.PI / 2.4;
    ring.scale.setScalar(0.1);
    return ring;
  }

  private seedEmbers(): void {
    let seed = 42227;
    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let index = 0; index < 920; index += 1) {
      const ember = { x: (random() - 0.5) * 46, y: random() * 16, z: -2 - random() * 28, speed: 0.35 + random() * 1.4, sway: random() * Math.PI * 2 };
      this.embers.push(ember);
      this.emberPositions[index * 3] = ember.x;
      this.emberPositions[index * 3 + 1] = ember.y;
      this.emberPositions[index * 3 + 2] = ember.z;
    }
    this.emberGeometry.attributes['position'].needsUpdate = true;
  }

  private resize(width: number, height: number): void {
    if (!width || !height) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    this.composer?.setSize(width, height);
  }

  private animate = (): void => {
    if (this.disposed) return;
    this.animationFrame = requestAnimationFrame(this.animate);
    const delta = Math.min(this.clock.getDelta(), 0.05);
    this.elapsed += delta;
    const time = Math.min(this.elapsed, DURATION_SECONDS) * TIMELINE_SECONDS / DURATION_SECONDS;
    this.animateCamera(time);
    this.animateDuel(time);
    this.animateEnergyArcs(time);
    this.animateEmbers(delta, time);
    this.animateImpact(time);
    this.composer.render();

    if (!this.completed && this.elapsed >= DURATION_SECONDS) {
      this.completed = true;
      this.onComplete();
    }
  };

  private animateCamera(time: number): void {
    const approach = THREE.MathUtils.smoothstep(time, 0, 6.4);
    const retreat = THREE.MathUtils.smoothstep(time, 17.4, 20);
    const orbit = THREE.MathUtils.smoothstep(time, 2.2, 18.5);
    const angle = -0.68 + orbit * 1.36;
    const distance = THREE.MathUtils.lerp(18.5, 13.1, approach) + retreat * 5.8;
    const closeA = THREE.MathUtils.smoothstep(time, 1.2, 1.9)
      * (1 - THREE.MathUtils.smoothstep(time, 3.1, 3.85));
    const closeB = THREE.MathUtils.smoothstep(time, 9.15, 9.8)
      * (1 - THREE.MathUtils.smoothstep(time, 10.55, 11.2));
    const portrait = Math.max(closeA, closeB);
    const focusX = -3.5;
    const baseX = Math.sin(angle) * distance * 0.52 + this.pointerX * 0.35;
    const baseY = THREE.MathUtils.lerp(1.6, 6.2, THREE.MathUtils.smoothstep(time, 0, 3.1))
      - THREE.MathUtils.smoothstep(time, 4.2, 7.4) * 1.4
      + retreat * 1.7 + this.pointerY * -0.18;
    const baseZ = THREE.MathUtils.lerp(10.5, 3.7, approach) + retreat * 7.6;
    const targetX = THREE.MathUtils.lerp(0, focusX, portrait);
    const targetY = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(2.4, 3.15, THREE.MathUtils.smoothstep(time, 0, 5)),
      3.72,
      portrait,
    );
    const targetZ = THREE.MathUtils.lerp(-7, -6.2, portrait);
    const cameraX = THREE.MathUtils.lerp(baseX, focusX + 0.65 + this.pointerX * 0.08, portrait);
    const cameraY = THREE.MathUtils.lerp(baseY, targetY + 0.42 + this.pointerY * -0.08, portrait);
    const cameraZ = THREE.MathUtils.lerp(baseZ, targetZ + 7.1, portrait);
    this.camera.position.set(cameraX, cameraY, cameraZ);
    this.camera.fov = THREE.MathUtils.lerp(38, 33, portrait);
    this.camera.updateProjectionMatrix();
    this.cameraTarget.set(
      THREE.MathUtils.lerp(0, 0.15, approach) + targetX,
      targetY,
      targetZ,
    );
    this.camera.lookAt(this.cameraTarget);
    const shake = Math.max(
      Math.exp(-Math.pow((time - 6.55) * 2.8, 2)),
      Math.exp(-Math.pow((time - 15.55) * 2.8, 2)),
    ) * 0.2;
    this.camera.position.x += Math.sin(time * 73) * shake;
    this.camera.position.y += Math.cos(time * 61) * shake * 0.62;
  }

  private animateDuel(time: number): void {
    const charge = THREE.MathUtils.smoothstep(time, 2.1, 5.1);
    const clash = THREE.MathUtils.smoothstep(time, 5.25, 6.45);
    const recoil = Math.exp(-Math.pow((time - 6.72) * 1.8, 2));
    const cross = THREE.MathUtils.smoothstep(time, 8.05, 9.2);
    const secondCharge = THREE.MathUtils.smoothstep(time, 10.7, 13.2);
    const finalClash = THREE.MathUtils.smoothstep(time, 14.15, 15.35);
    const finalRecoil = Math.exp(-Math.pow((time - 15.62) * 1.9, 2));
    const settle = THREE.MathUtils.smoothstep(time, 16.25, 18.5);
    const closeA = THREE.MathUtils.smoothstep(time, 1.2, 1.9)
      * (1 - THREE.MathUtils.smoothstep(time, 3.1, 3.85));
    const closeB = THREE.MathUtils.smoothstep(time, 9.15, 9.8)
      * (1 - THREE.MathUtils.smoothstep(time, 10.55, 11.2));
    const unfurl = THREE.MathUtils.smoothstep(time, 2, 4.6);
    const separation = Math.max(1.72, 4.45 - charge * 1.15 - clash * 0.65 + recoil * 0.65
      - secondCharge * 0.45 - finalClash * 0.6 + finalRecoil * 0.65 + settle * 0.5);
    const side = 1 - cross * 2;
    const passLift = Math.sin(Math.PI * THREE.MathUtils.clamp((time - 8.05) / 1.15, 0, 1));
    const finalLeap = Math.sin(Math.PI * THREE.MathUtils.clamp((time - 14.2) / 1.2, 0, 1));
    const slashOne = THREE.MathUtils.smoothstep(time, 4.75, 5.55) * (1 - THREE.MathUtils.smoothstep(time, 6.35, 7.2));
    const slashTwo = THREE.MathUtils.smoothstep(time, 13.2, 14.15) * (1 - THREE.MathUtils.smoothstep(time, 15.25, 16.2));
    const slash = Math.max(slashOne, slashTwo);
    const leap = passLift * 0.78 + finalLeap * 0.82;

    this.dawnImmortal.root.position.x = -separation * side;
    this.duskImmortal.root.position.x = separation * side;
    this.dawnImmortal.root.position.y = -0.05 + Math.sin(time * 1.7) * 0.055 + charge * 0.12 + leap;
    this.duskImmortal.root.position.y = -0.05 + Math.cos(time * 1.8) * 0.05 + secondCharge * 0.1 + leap * 0.92;
    this.dawnImmortal.root.position.z = -6.4 + clash * 0.48 + passLift * 0.35 + finalClash * 0.42;
    this.duskImmortal.root.position.z = -7.3 - clash * 0.18 - passLift * 0.45 + finalClash * 0.12;
    this.dawnImmortal.root.rotation.y = side * (0.65 + clash * 0.2 - finalClash * 0.14) + passLift * 0.55;
    this.duskImmortal.root.rotation.y = -side * (0.65 + clash * 0.18 - finalClash * 0.12) - passLift * 0.52;
    this.dawnImmortal.root.rotation.z = -slash * 0.13 + recoil * 0.1 - finalRecoil * 0.08;
    this.duskImmortal.root.rotation.z = slash * 0.12 - recoil * 0.1 + finalRecoil * 0.09;
    this.dawnImmortal.leadArm.rotation.z = -0.48 - charge * 0.34 + clash * 1.28 - settle * 0.28 + slash * 0.42;
    this.dawnImmortal.rearArm.rotation.z = 0.45 + charge * 0.25 - closeA * 0.95 - clash * 0.22 - slash * 0.32;
    this.duskImmortal.leadArm.rotation.z = 0.5 + secondCharge * 0.42 - finalClash * 1.3 + settle * 0.3 - slash * 0.3;
    this.duskImmortal.rearArm.rotation.z = -0.42 - secondCharge * 0.2 - closeB * 0.52 + finalClash * 0.18 + slash * 0.44;
    this.dawnImmortal.weapon.rotation.z = -0.08 - charge * 0.75 - closeA * 0.3 + clash * 1.42 - settle * 0.36 + slash * 0.55;
    this.duskImmortal.weapon.rotation.z = 0.12 + secondCharge * 0.72 - closeB * 0.25 - finalClash * 1.38 + settle * 0.34 - slash * 0.56;
    this.dawnImmortal.cape.rotation.z = Math.sin(time * 2.2) * 0.045 - clash * 0.1 - leap * 0.08;
    this.duskImmortal.cape.rotation.z = Math.cos(time * 2.1) * 0.05 + finalClash * 0.11 + leap * 0.08;
    this.dawnImmortal.hair.rotation.z = Math.sin(time * 1.8) * 0.025 + clash * 0.035 - leap * 0.08;
    this.duskImmortal.hair.rotation.z = Math.cos(time * 1.7) * 0.03 - finalClash * 0.04 + leap * 0.08;
    this.dawnImmortal.face.rotation.y = Math.sin(time * 0.8) * 0.035 + closeA * 0.16 - clash * 0.08;
    this.duskImmortal.face.rotation.y = Math.cos(time * 0.75) * 0.035 + closeB * 0.16 + finalClash * 0.08;
    this.duskImmortal.tails.rotation.z = Math.sin(time * 2.4) * 0.08 + slash * 0.16;
    for (const immortal of [this.dawnImmortal, this.duskImmortal]) {
      for (const [index, wing] of immortal.wingPivots.entries()) {
        const side = index === 0 ? -1 : 1;
        const spread = immortal === this.duskImmortal ? 0.13 : 0.42;
        const height = immortal === this.duskImmortal ? 0.2 : 0.5;
        wing.scale.x = side * (0.035 + unfurl * spread - recoil * 0.08 - finalRecoil * 0.06);
        wing.scale.y = 0.16 + unfurl * height - recoil * 0.07 - finalRecoil * 0.05;
        wing.rotation.z = side * (0.04 + unfurl * 0.08 - clash * 0.06 + finalClash * 0.035);
      }
    }
  }

  private animateEnergyArcs(time: number): void {
    const firstExchange = THREE.MathUtils.smoothstep(time, 4.9, 5.55)
      * (1 - THREE.MathUtils.smoothstep(time, 7.05, 7.65));
    const secondExchange = THREE.MathUtils.smoothstep(time, 13.55, 14.25)
      * (1 - THREE.MathUtils.smoothstep(time, 16.1, 16.75));
    const progress = time < 10
      ? THREE.MathUtils.smoothstep(time, 5.4, 6.55)
      : THREE.MathUtils.smoothstep(time, 14, 15.45);
    const exchange = Math.max(firstExchange, secondExchange);
    const separation = Math.abs(this.dawnImmortal.root.position.x);

    for (const [index, side] of [-1, 1].entries()) {
      const arc = this.attackArcs[index];
      const bolt = this.attackBolts[index];
      const material = arc.material as THREE.LineBasicMaterial;
      const boltMaterial = bolt.material as THREE.MeshBasicMaterial;
      const sourceX = side * (separation - 1.05);
      const endX = THREE.MathUtils.lerp(sourceX, side * 0.12, progress);
      const endY = 3.12 + Math.sin(time * 3.1 + index) * 0.35;
      const position = arc.geometry.attributes['position'] as THREE.BufferAttribute;
      for (let point = 0; point < position.count; point += 1) {
        const ratio = point / (position.count - 1);
        const wave = Math.sin(time * 13 + ratio * 21 + index * 1.7) * 0.12 * ratio;
        position.setXYZ(
          point,
          THREE.MathUtils.lerp(sourceX, endX, ratio),
          THREE.MathUtils.lerp(3.12, endY, ratio) + wave,
          -5.85 + Math.sin(ratio * Math.PI) * 0.34,
        );
      }
      position.needsUpdate = true;
      material.opacity = exchange * 0.92;
      bolt.position.set(endX, endY, -5.72);
      bolt.scale.setScalar(0.55 + exchange * 0.8 + progress * 0.8);
      boltMaterial.opacity = exchange;
      bolt.visible = exchange > 0.01;
    }
  }

  private animateEmbers(delta: number, time: number): void {
    const positions = this.emberGeometry.attributes['position'] as THREE.BufferAttribute;
    for (let index = 0; index < this.embers.length; index += 1) {
      const ember = this.embers[index];
      ember.y += ember.speed * delta;
      ember.x += Math.sin(time * 0.62 + ember.sway) * delta * 0.26;
      if (ember.y > 16) {
        ember.y = -1.5;
        ember.x = Math.sin(ember.sway * 7.1) * 23;
      }
      positions.setXYZ(index, ember.x, ember.y, ember.z);
    }
    positions.needsUpdate = true;
  }

  private animateImpact(time: number): void {
    const pulse = Math.max(
      Math.exp(-Math.pow((time - 6.5) * 2.15, 2)),
      Math.exp(-Math.pow((time - 15.5) * 2.15, 2)),
    );
    const ringAge = time < 10 ? Math.max(0, time - 6.38) : Math.max(0, time - 15.38);
    const ringPulse = Math.exp(-ringAge * 0.55) * THREE.MathUtils.smoothstep(ringAge, 0, 0.16);
    this.impactFlash.scale.setScalar(0.08 + pulse * 0.52);
    (this.impactFlash.material as THREE.MeshBasicMaterial).opacity = pulse * 0.12;
    this.impactLight.intensity = pulse * 58;
    this.impactRing.scale.setScalar(0.12 + Math.min(ringAge * 3.1, 8));
    (this.impactRing.material as THREE.MeshBasicMaterial).opacity = ringPulse * 0.82;
    this.impactRing.rotation.z = time * 0.27;
  }
};