import * as THREE from 'three';

/**
 * Three.js 3D Voxel Renderer
 * Uses THREE.InstancedMesh for high performance rendering of cells as illuminated 3D voxels.
 */
export class Renderer3D {
  constructor(container, engine) {
    this.container = container;
    this.engine = engine;
    this.isActive = false;

    // Three.js core components
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.instancedMesh = null;
    this.dummy = new THREE.Object3D();
    this.colorHelper = new THREE.Color();

    // Orbit control state (lightweight manual orbit)
    this.isDragging = false;
    this.previousMousePosition = { x: 0, y: 0 };
    this.spherical = { radius: 140, theta: Math.PI / 4, phi: Math.PI / 3 };

    this.init();
  }

  init() {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    // Scene
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x06080d);
    this.scene.fog = new THREE.FogExp2(0x06080d, 0.0035);

    // Camera
    this.camera = new THREE.PerspectiveCamera(50, width / height, 1, 1000);
    this.updateCameraPosition();

    // Renderer
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.2;
    this.container.appendChild(this.renderer.domElement);

    // Lights
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
    this.scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0x00f0ff, 1.5);
    dirLight.position.set(100, 150, 100);
    this.scene.add(dirLight);

    const dirLight2 = new THREE.DirectionalLight(0xff0077, 1.0);
    dirLight2.position.set(-100, -50, -100);
    this.scene.add(dirLight2);

    // Floor Grid helper
    const gridHelper = new THREE.GridHelper(this.engine.width, this.engine.width / 5, 0x00f0ff, 0x1e293b);
    gridHelper.position.y = -0.5;
    this.scene.add(gridHelper);

    // InstancedMesh for all cells
    const maxInstances = this.engine.size;
    const geometry = new THREE.BoxGeometry(0.88, 0.88, 0.88);
    const material = new THREE.MeshStandardMaterial({
      roughness: 0.2,
      metalness: 0.8,
      emissiveIntensity: 0.6
    });

    this.instancedMesh = new THREE.InstancedMesh(geometry, material, maxInstances);
    this.instancedMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.instancedMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(maxInstances * 3), 3);
    this.scene.add(this.instancedMesh);

    // Setup mouse interaction for orbit
    this.setupControls();

    window.addEventListener('resize', () => this.onResize());
  }

  onGridResized() {
    if (!this.scene) return;
    if (this.instancedMesh) {
      this.scene.remove(this.instancedMesh);
      this.instancedMesh.geometry.dispose();
      this.instancedMesh.material.dispose();
    }
    const maxInstances = this.engine.size;
    const geometry = new THREE.BoxGeometry(0.88, 0.88, 0.88);
    const material = new THREE.MeshStandardMaterial({
      roughness: 0.2,
      metalness: 0.8,
      emissiveIntensity: 0.6
    });
    this.instancedMesh = new THREE.InstancedMesh(geometry, material, maxInstances);
    this.instancedMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.instancedMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(maxInstances * 3), 3);
    this.scene.add(this.instancedMesh);
  }

  updateCameraPosition() {
    this.spherical.phi = Math.max(0.1, Math.min(Math.PI / 2 - 0.05, this.spherical.phi));
    const r = this.spherical.radius;
    const sinPhi = Math.sin(this.spherical.phi);
    const cosPhi = Math.cos(this.spherical.phi);
    const sinTheta = Math.sin(this.spherical.theta);
    const cosTheta = Math.cos(this.spherical.theta);

    this.camera.position.set(
      r * sinPhi * sinTheta,
      r * cosPhi,
      r * sinPhi * cosTheta
    );
    this.camera.lookAt(0, 0, 0);
  }

  setupControls() {
    const dom = this.renderer.domElement;

    dom.addEventListener('mousedown', (e) => {
      this.isDragging = true;
      this.previousMousePosition = { x: e.clientX, y: e.clientY };
    });

    window.addEventListener('mousemove', (e) => {
      if (!this.isDragging || !this.isActive) return;
      const deltaX = e.clientX - this.previousMousePosition.x;
      const deltaY = e.clientY - this.previousMousePosition.y;

      this.spherical.theta -= deltaX * 0.008;
      this.spherical.phi -= deltaY * 0.008;
      this.updateCameraPosition();

      this.previousMousePosition = { x: e.clientX, y: e.clientY };
    });

    window.addEventListener('mouseup', () => {
      this.isDragging = false;
    });

    dom.addEventListener('wheel', (e) => {
      if (!this.isActive) return;
      e.preventDefault();
      this.spherical.radius += e.deltaY * 0.1;
      this.spherical.radius = Math.max(30, Math.min(300, this.spherical.radius));
      this.updateCameraPosition();
    }, { passive: false });
  }

  onResize() {
    if (!this.renderer || !this.camera) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  show() {
    this.isActive = true;
    this.container.classList.remove('hidden');
    this.onResize();
  }

  hide() {
    this.isActive = false;
    this.container.classList.add('hidden');
  }

  /**
   * Sync grid instances from LifeEngine
   */
  updateMesh() {
    if (!this.isActive) return;

    const w = this.engine.width;
    const h = this.engine.height;
    const halfW = w / 2;
    const halfH = h / 2;
    const dummy = this.dummy;
    const mesh = this.instancedMesh;
    const color = this.colorHelper;

    let instanceIdx = 0;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const state = this.engine.getCell(x, y);
        const idx = y * w + x;

        if (state === 1) {
          const age = this.engine.getCellAge(x, y);

          // Height / elevation based on age
          const heightScale = Math.min(3.5, 1.0 + age * 0.08);
          dummy.position.set(x - halfW, heightScale / 2, y - halfH);
          dummy.scale.set(0.9, heightScale, 0.9);
          dummy.updateMatrix();
          mesh.setMatrixAt(idx, dummy.matrix);

          // Dynamic colors
          if (age <= 2) {
            color.setHex(0x00f0ff); // Cyan
          } else if (age <= 8) {
            color.setHex(0x39ff14); // Lime
          } else if (age <= 20) {
            color.setHex(0xffb703); // Gold
          } else {
            color.setHex(0xff007f); // Magenta
          }
          mesh.setColorAt(idx, color);
        } else {
          // Hide dead cell
          dummy.position.set(0, -9999, 0);
          dummy.scale.set(0, 0, 0);
          dummy.updateMatrix();
          mesh.setMatrixAt(idx, dummy.matrix);
        }
        instanceIdx++;
      }
    }

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  render() {
    if (!this.isActive || !this.renderer) return;
    this.updateMesh();
    this.renderer.render(this.scene, this.camera);
  }
}
