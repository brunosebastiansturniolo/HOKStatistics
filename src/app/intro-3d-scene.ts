import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

type PetalState = {
  x: number;
  y: number;
  z: number;
  fall: number;
  drift: number;
  turn: number;
  spin: number;
  scale: number;
};

export class IntroThreeScene {
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(42, 1, 0.1, 180);
  private readonly renderer: THREE.WebGLRenderer;
  private readonly composer: EffectComposer;
  private readonly clock = new THREE.Clock();
  private readonly resizeObserver: ResizeObserver;
  private readonly petalStates: PetalState[] = [];
  private readonly petals: THREE.InstancedMesh;
  private readonly cameraTarget = new THREE.Vector3(0, 4.1, -6);
  private animationFrame = 0;
  private elapsed = 0;
  private pointerX = 0;
  private pointerY = 0;
  private disposed = false;

  constructor(private readonly host: HTMLDivElement, onReady: () => void) {
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      stencil: false,
      depth: true,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.domElement.className = 'intro-three-canvas';
    this.renderer.domElement.setAttribute('aria-hidden', 'true');
    this.host.appendChild(this.renderer.domElement);

    this.scene.background = new THREE.Color('#090d19');
    this.scene.fog = new THREE.FogExp2('#171827', 0.012);
    this.camera.position.set(0, 5.2, 20);
    this.camera.lookAt(this.cameraTarget);

    this.addLighting();
    this.addMoonAndCelestialRibbon();
    this.addMountainRanges();
    this.addPagoda();
    this.addForest();
    this.addAtmosphere();
    this.petals = this.addPetals();

    const size = this.host.getBoundingClientRect();
    this.resize(size.width, size.height);
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.composer.addPass(new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, size.width), Math.max(1, size.height)),
      1.05,
      0.82,
      0.12,
    ));
    this.composer.addPass(new OutputPass());

    this.resizeObserver = new ResizeObserver((entries) => {
      const bounds = entries[0]?.contentRect;
      if (bounds) this.resize(bounds.width, bounds.height);
    });
    this.resizeObserver.observe(this.host);
    this.animate();
    onReady();
  }

  setPointer(x: number, y: number): void {
    this.pointerX = x;
    this.pointerY = y;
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
    this.scene.add(new THREE.HemisphereLight('#d8d8ff', '#171323', 1.85));

    const moonLight = new THREE.PointLight('#f5d6a1', 170, 72, 1.55);
    moonLight.position.set(-6, 9, -18);
    moonLight.castShadow = true;
    moonLight.shadow.mapSize.set(2048, 2048);
    moonLight.shadow.bias = -0.00015;
    this.scene.add(moonLight);

    const rimLight = new THREE.DirectionalLight('#a5bde6', 2.3);
    rimLight.position.set(8, 14, 8);
    rimLight.castShadow = true;
    rimLight.shadow.mapSize.set(4096, 4096);
    rimLight.shadow.camera.left = -28;
    rimLight.shadow.camera.right = 28;
    rimLight.shadow.camera.top = 24;
    rimLight.shadow.camera.bottom = -18;
    rimLight.shadow.bias = -0.0002;
    this.scene.add(rimLight);

    const warmFill = new THREE.PointLight('#ef9f79', 36, 35, 2);
    warmFill.position.set(2, 1.5, 5);
    this.scene.add(warmFill);
  }

  private addMoonAndCelestialRibbon(): void {
    const moon = new THREE.Mesh(
      new THREE.SphereGeometry(4.4, 96, 72),
      new THREE.MeshStandardMaterial({
        color: '#efdfbf',
        emissive: '#ad8d68',
        emissiveIntensity: 0.65,
        roughness: 0.92,
        metalness: 0,
      }),
    );
    moon.position.set(-6.3, 9.2, -25);
    this.scene.add(moon);

    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(5.15, 64, 48),
      new THREE.MeshBasicMaterial({
        color: '#e9c99a',
        transparent: true,
        opacity: 0.095,
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    halo.position.copy(moon.position);
    this.scene.add(halo);

    const ribbonPoints: THREE.Vector3[] = [];
    for (let index = 0; index <= 150; index += 1) {
      const t = index / 150;
      const angle = t * Math.PI * 3.2;
      const radius = 5.2 + Math.sin(t * Math.PI * 2) * 0.8;
      ribbonPoints.push(new THREE.Vector3(
        moon.position.x + Math.cos(angle) * radius,
        moon.position.y + Math.sin(angle) * radius * 0.43,
        moon.position.z + Math.sin(angle * 0.63) * 1.8,
      ));
    }
    const ribbonCurve = new THREE.CatmullRomCurve3(ribbonPoints);
    const ribbon = new THREE.Mesh(
      new THREE.TubeGeometry(ribbonCurve, 380, 0.035, 8, false),
      new THREE.MeshStandardMaterial({
        color: '#e7c68b',
        emissive: '#d9a968',
        emissiveIntensity: 3.1,
        metalness: 0.6,
        roughness: 0.3,
      }),
    );
    this.scene.add(ribbon);
  }

  private addMountainRanges(): void {
    this.addMountainLayer('#666276', '#24283a', -30, 0.6, 3, 0.9);
    this.addMountainLayer('#514e63', '#1d2434', -19, 1.8, 2, 1.1);
    this.addMountainLayer('#343a4e', '#111a2b', -8, 2.5, 1, 1.2);

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(90, 90, 1, 1),
      new THREE.MeshStandardMaterial({ color: '#121a27', roughness: 1 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.2, -8);
    ground.receiveShadow = true;
    this.scene.add(ground);
  }

  private addMountainLayer(
    lightColor: string,
    darkColor: string,
    z: number,
    peakHeight: number,
    seed: number,
    opacity: number,
  ): void {
    const shape = new THREE.Shape();
    shape.moveTo(-40, -2);
    for (let index = 0; index <= 80; index += 1) {
      const x = -40 + index;
      const wave = Math.sin((x + seed * 5) * 0.34) * 0.7
        + Math.sin((x - seed * 3) * 0.91) * 0.38
        + Math.sin((x + seed) * 1.73) * 0.15;
      const ridge = 2.3 + wave * peakHeight + Math.max(0, Math.sin((x + seed) * 0.22)) * peakHeight * 0.48;
      shape.lineTo(x, ridge);
    }
    shape.lineTo(40, -2);
    shape.closePath();

    const geometry = new THREE.ShapeGeometry(shape, 2);
    const positions = geometry.getAttribute('position');
    const colors: number[] = [];
    const high = new THREE.Color(lightColor);
    const low = new THREE.Color(darkColor);
    for (let index = 0; index < positions.count; index += 1) {
      const mix = THREE.MathUtils.smoothstep(positions.getY(index), -1, 7.5);
      const color = low.clone().lerp(high, mix);
      colors.push(color.r, color.g, color.b);
    }
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    const mountain = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      roughness: 1,
      transparent: opacity < 1,
      opacity,
      depthWrite: opacity >= 1,
    }));
    mountain.position.z = z;
    mountain.receiveShadow = true;
    this.scene.add(mountain);
  }

  private addPagoda(): void {
    const pagoda = new THREE.Group();
    pagoda.position.set(-3.1, 0, -12.8);
    pagoda.scale.setScalar(1.05);

    const wallMaterial = new THREE.MeshStandardMaterial({ color: '#272332', roughness: 0.76 });
    const roofMaterial = new THREE.MeshStandardMaterial({
      color: '#6f4651',
      roughness: 0.38,
      metalness: 0.38,
      emissive: '#341b2b',
      emissiveIntensity: 0.48,
    });
    const goldMaterial = new THREE.MeshStandardMaterial({
      color: '#d6ad70',
      emissive: '#b66b3d',
      emissiveIntensity: 1.2,
      metalness: 0.72,
      roughness: 0.25,
    });

    const base = new THREE.Mesh(new THREE.BoxGeometry(5.8, 1.45, 3.6), wallMaterial);
    base.position.y = 0.72;
    base.castShadow = true;
    base.receiveShadow = true;
    pagoda.add(base);

    for (const x of [-2.4, -0.8, 0.8, 2.4]) {
      const column = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 2.25, 12), goldMaterial);
      column.position.set(x, 1.7, 1.25);
      column.castShadow = true;
      pagoda.add(column);

      const window = new THREE.Mesh(
        new THREE.BoxGeometry(0.3, 0.76, 0.12),
        new THREE.MeshBasicMaterial({ color: '#ffc984', toneMapped: false }),
      );
      window.position.set(x, 0.87, 1.84);
      pagoda.add(window);
    }

    const levels = [
      { y: 1.7, width: 7.5, height: 0.8 },
      { y: 3.25, width: 5.5, height: 0.68 },
      { y: 4.55, width: 3.65, height: 0.58 },
    ];
    for (const level of levels) {
      const roof = new THREE.Mesh(this.createRoofGeometry(level.width, level.height), roofMaterial);
      roof.position.y = level.y;
      roof.castShadow = true;
      roof.receiveShadow = true;
      pagoda.add(roof);

      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), goldMaterial);
      finial.position.set(0, level.y + level.height * 0.58, 0);
      pagoda.add(finial);
    }

    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.17, 1.1, 10), goldMaterial);
    spire.position.y = 5.95;
    pagoda.add(spire);

    const lantern = new THREE.PointLight('#ffad69', 24, 10, 2);
    lantern.position.set(0, 1.4, 2.1);
    pagoda.add(lantern);
    this.scene.add(pagoda);
  }

  private createRoofGeometry(width: number, height: number): THREE.BufferGeometry {
    const half = width / 2;
    const shape = new THREE.Shape();
    shape.moveTo(-half * 1.12, 0);
    shape.lineTo(-half * 0.78, height * 0.13);
    shape.lineTo(-half * 0.48, height * 0.32);
    shape.lineTo(-half * 0.2, height * 0.8);
    shape.lineTo(0, height);
    shape.lineTo(half * 0.2, height * 0.8);
    shape.lineTo(half * 0.48, height * 0.32);
    shape.lineTo(half * 0.78, height * 0.13);
    shape.lineTo(half * 1.12, 0);
    shape.lineTo(half * 0.88, height * 0.08);
    shape.lineTo(0, height * 0.57);
    shape.lineTo(-half * 0.88, height * 0.08);
    shape.closePath();
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: 2.6, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2 });
    geometry.translate(0, 0, -1.3);
    return geometry;
  }

  private addForest(): void {
    const treeGeometry = new THREE.ConeGeometry(0.72, 3.1, 7, 1);
    const treeMaterial = new THREE.MeshStandardMaterial({ color: '#182331', roughness: 0.96 });
    const trees = new THREE.InstancedMesh(treeGeometry, treeMaterial, 190);
    trees.receiveShadow = true;
    const transform = new THREE.Object3D();
    let seed = 7241;
    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let index = 0; index < trees.count; index += 1) {
      const x = (random() - 0.5) * 42;
      const z = -4 - random() * 15;
      const scale = 0.55 + random() * 1.5;
      transform.position.set(x, 0.25 + scale * 1.15, z);
      transform.rotation.y = random() * Math.PI;
      transform.scale.set(scale, scale, scale);
      transform.updateMatrix();
      trees.setMatrixAt(index, transform.matrix);
    }
    trees.instanceMatrix.needsUpdate = true;
    this.scene.add(trees);
  }

  private addAtmosphere(): void {
    const starPositions = new Float32Array(4200 * 3);
    const starColors = new Float32Array(4200 * 3);
    const warm = new THREE.Color('#f5d7a2');
    const cool = new THREE.Color('#a9c5e8');
    for (let index = 0; index < 4200; index += 1) {
      starPositions[index * 3] = (Math.random() - 0.5) * 78;
      starPositions[index * 3 + 1] = Math.random() * 32 - 1;
      starPositions[index * 3 + 2] = -12 - Math.random() * 55;
      const color = warm.clone().lerp(cool, Math.random());
      starColors[index * 3] = color.r;
      starColors[index * 3 + 1] = color.g;
      starColors[index * 3 + 2] = color.b;
    }
    const starGeometry = new THREE.BufferGeometry();
    starGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    starGeometry.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
    const stars = new THREE.Points(starGeometry, new THREE.PointsMaterial({
      size: 0.075,
      vertexColors: true,
      transparent: true,
      opacity: 0.86,
      sizeAttenuation: true,
      depthWrite: false,
    }));
    this.scene.add(stars);

    const mistTexture = this.createMistTexture();
    for (let index = 0; index < 7; index += 1) {
      const material = new THREE.MeshBasicMaterial({
        map: mistTexture,
        color: index % 2 ? '#c1b7c9' : '#a9bdca',
        transparent: true,
        opacity: 0.105 + (index % 3) * 0.035,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      const cloud = new THREE.Mesh(new THREE.PlaneGeometry(58, 11), material);
      cloud.position.set((index - 3) * 3.5, 0.4 + (index % 3) * 1.4, -4 - index * 3.2);
      cloud.rotation.y = (index % 2 ? 1 : -1) * 0.12;
      cloud.rotation.z = (index % 2 ? 1 : -1) * 0.035;
      cloud.userData['mistIndex'] = index;
      this.scene.add(cloud);
    }

    const beamMaterial = new THREE.MeshBasicMaterial({
      color: '#e9c992',
      transparent: true,
      opacity: 0.035,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    for (let index = 0; index < 5; index += 1) {
      const beam = new THREE.Mesh(new THREE.PlaneGeometry(1.2 + index * 0.34, 24), beamMaterial.clone());
      beam.position.set(-8 + index * 2.5, 10, -15 - index * 0.5);
      beam.rotation.z = -0.22 + index * 0.07;
      beam.rotation.y = 0.1;
      beam.userData['beamIndex'] = index;
      this.scene.add(beam);
    }
  }

  private createMistTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D is not available for the 3D mist texture.');
    const gradient = context.createRadialGradient(128, 64, 8, 128, 64, 128);
    gradient.addColorStop(0, 'rgba(255,255,255,0.68)');
    gradient.addColorStop(0.48, 'rgba(255,255,255,0.24)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 256, 128);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }

  private addPetals(): THREE.InstancedMesh {
    const shape = new THREE.Shape();
    shape.moveTo(0, -0.34);
    shape.bezierCurveTo(-0.27, -0.14, -0.31, 0.28, 0, 0.46);
    shape.bezierCurveTo(0.3, 0.23, 0.25, -0.15, 0, -0.34);
    const geometry = new THREE.ShapeGeometry(shape, 12);
    const material = new THREE.MeshStandardMaterial({
      color: '#c87a88',
      emissive: '#5e263d',
      emissiveIntensity: 0.38,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.86,
      roughness: 0.5,
      metalness: 0.15,
    });
    const petals = new THREE.InstancedMesh(geometry, material, 280);
    petals.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const transform = new THREE.Object3D();
    for (let index = 0; index < petals.count; index += 1) {
      const state: PetalState = {
        x: (Math.random() - 0.5) * 38,
        y: Math.random() * 21 - 1,
        z: 5 - Math.random() * 25,
        fall: 0.65 + Math.random() * 1.85,
        drift: (Math.random() - 0.5) * 0.48,
        turn: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 1.8,
        scale: 0.09 + Math.random() * 0.19,
      };
      this.petalStates.push(state);
      transform.position.set(state.x, state.y, state.z);
      transform.rotation.set(Math.random() * Math.PI, state.turn, Math.random() * Math.PI);
      transform.scale.set(state.scale, state.scale * (1.3 + Math.random()), state.scale);
      transform.updateMatrix();
      petals.setMatrixAt(index, transform.matrix);
    }
    petals.instanceMatrix.needsUpdate = true;
    this.scene.add(petals);
    return petals;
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

    const introduction = THREE.MathUtils.smoothstep(this.elapsed, 0, 7.5);
    const cameraZ = THREE.MathUtils.lerp(20, 13.2, introduction);
    this.camera.position.set(
      Math.sin(this.elapsed * 0.13) * 0.85 + this.pointerX * 1.35,
      5.2 + Math.sin(this.elapsed * 0.24) * 0.32 - this.pointerY * 0.8,
      cameraZ,
    );
    this.cameraTarget.set(this.pointerX * 0.42, 4.1 + Math.sin(this.elapsed * 0.18) * 0.16 - this.pointerY * 0.2, -6);
    this.camera.lookAt(this.cameraTarget);

    const transform = new THREE.Object3D();
    for (let index = 0; index < this.petalStates.length; index += 1) {
      const state = this.petalStates[index];
      state.y -= state.fall * delta;
      state.x += (state.drift + Math.sin(this.elapsed * 0.7 + index) * 0.16) * delta;
      state.turn += state.spin * delta;
      if (state.y < -3.2) {
        state.y = 17 + Math.random() * 7;
        state.x = (Math.random() - 0.5) * 38;
        state.z = 5 - Math.random() * 25;
      }
      transform.position.set(state.x, state.y, state.z);
      transform.rotation.set(Math.sin(this.elapsed + index) * 0.8, state.turn, Math.cos(this.elapsed * 0.7 + index) * 0.65);
      transform.scale.set(state.scale, state.scale * 1.55, state.scale);
      transform.updateMatrix();
      this.petals.setMatrixAt(index, transform.matrix);
    }
    this.petals.instanceMatrix.needsUpdate = true;

    this.scene.traverse((object) => {
      const index = object.userData['mistIndex'];
      if (typeof index === 'number') {
        object.position.x = (index - 3) * 3.5 + Math.sin(this.elapsed * 0.12 + index) * 3.2;
        object.position.y = 0.4 + (index % 3) * 1.4 + Math.sin(this.elapsed * 0.18 + index) * 0.36;
      }
      const beamIndex = object.userData['beamIndex'];
      if (typeof beamIndex === 'number') {
        const material = (object as THREE.Mesh).material as THREE.MeshBasicMaterial;
        material.opacity = 0.025 + (Math.sin(this.elapsed * 0.8 + beamIndex) + 1) * 0.018;
      }
    });

    this.composer.render();
  };
}