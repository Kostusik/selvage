import { BufferAttribute, BufferGeometry, Color, DataTexture, DirectionalLight, DoubleSide, HemisphereLight, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshPhysicalMaterial, NoColorSpace, PCFSoftShadowMap, PerspectiveCamera, RepeatWrapping, RGBAFormat, Scene, SRGBColorSpace, WebGLRenderer } from 'three';
import { Cloth, type ClothShape } from './sim';
import type { Look } from './look';
import { weaveTile } from './weave';

const tiles = new Map<string, { map: DataTexture; bump: DataTexture; cm: number }>();
function textures({ weave, warp, weft }: Look) {
  const key = `${weave}${warp}${weft}`;
  let t = tiles.get(key);
  if (!t) {
    const tile = weaveTile(weave, warp, weft);
    const make = (data: Uint8ClampedArray<ArrayBuffer>, space: typeof SRGBColorSpace | typeof NoColorSpace) => {
      const x = new DataTexture(new Uint8Array(data.buffer), tile.size, tile.size, RGBAFormat);
      x.colorSpace = space;
      x.wrapS = x.wrapT = RepeatWrapping;
      x.generateMipmaps = true;
      x.minFilter = LinearMipmapLinearFilter;
      x.magFilter = LinearFilter;
      x.anisotropy = 8;
      x.needsUpdate = true;
      return x;
    };
    tiles.set(key, (t = { map: make(tile.colour, SRGBColorSpace), bump: make(tile.height, NoColorSpace), cm: tile.cm }));
  }
  return t;
}

/** One cloth in the scene: the simulation, and the surface drawn over its points. */
export class Piece {
  readonly sim: Cloth;
  readonly mesh: Mesh<BufferGeometry, MeshPhysicalMaterial>;
  private readonly normal: Float32Array;
  private readonly uv: Float32Array;
  constructor(readonly look: Look, shape: Omit<ClothShape, 'gsm'>, /** Magnifies the weave. */ private readonly zoom: number, wind: number) {
    const { cols, rows } = shape;
    this.sim = new Cloth({ ...shape, gsm: look.gsm }, wind);
    this.normal = new Float32Array(this.sim.pos.length);
    this.uv = new Float32Array(cols * rows * 2);
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(this.sim.pos, 3));
    g.setAttribute('normal', new BufferAttribute(this.normal, 3));
    g.setAttribute('uv', new BufferAttribute(this.uv, 2));
    const index: number[] = [];
    for (let j = 0; j < rows - 1; j++)
      for (let i = 0; i < cols - 1; i++) {
        const a = j * cols + i;
        index.push(a, a + cols, a + 1, a + 1, a + cols, a + cols + 1);
      }
    g.setIndex(index);
    const t = textures(look);
    const soft = look.weave === 'velvet';
    const shiny = look.weave === 'satin';
    const m = new MeshPhysicalMaterial({ map: t.map, bumpMap: t.bump, bumpScale: look.weave === 'cord' || look.weave === 'waffle' ? 5 : shiny ? 0.6 : 2, side: DoubleSide, roughness: shiny ? 0.34 : 0.86, sheen: soft ? 1 : shiny ? 0.5 : 0.25, sheenRoughness: soft ? 0.42 : 0.6, sheenColor: new Color(look.warp).lerp(new Color('#ffffff'), soft ? 0.35 : 0.5), specularIntensity: shiny ? 1 : 0.25 });
    this.mesh = new Mesh(g, m);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.layout();
    this.refresh();
  }
  /** Texture coordinates are centimetres of cloth, so a check keeps its size whatever the length. */
  private layout() {
    const { cols, rows, width } = this.sim.shape;
    const { cm } = textures(this.look);
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const k = (j * cols + i) * 2;
        this.uv[k] = ((i / (cols - 1)) * width * 100) / cm / this.zoom;
        this.uv[k + 1] = ((j / (rows - 1)) * this.sim.length * 100) / cm / this.zoom;
      }
    this.mesh.geometry.attributes['uv'].needsUpdate = true;
  }
  setLength(metres: number) {
    if (Math.abs(metres - this.sim.length) < 1e-4) return;
    this.sim.setLength(metres);
    this.layout();
  }
  refresh() {
    const { cols, rows } = this.sim.shape;
    const { pos } = this.sim;
    const n = this.normal;
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const p = (j * cols + i) * 3;
        const l = i ? p - 3 : p;
        const r = i < cols - 1 ? p + 3 : p;
        const u = j ? p - cols * 3 : p;
        const d = j < rows - 1 ? p + cols * 3 : p;
        const ax = pos[r] - pos[l];
        const ay = pos[r + 1] - pos[l + 1];
        const az = pos[r + 2] - pos[l + 2];
        const bx = pos[u] - pos[d];
        const by = pos[u + 1] - pos[d + 1];
        const bz = pos[u + 2] - pos[d + 2];
        const x = ay * bz - az * by;
        const y = az * bx - ax * bz;
        const z = ax * by - ay * bx;
        const s = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
        n[p] = x * s;
        n[p + 1] = y * s;
        n[p + 2] = z * s;
      }
    this.mesh.geometry.attributes['position'].needsUpdate = true;
    this.mesh.geometry.attributes['normal'].needsUpdate = true;
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

/** Camera, light and the pieces that hang in front of them. The rail is the line y = 0; `height` metres are visible below `top`. */
export class Stage {
  readonly renderer: WebGLRenderer;
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(18, 1, 0.5, 60);
  readonly pieces: Piece[] = [];
  private readonly sun = new DirectionalLight('#fff7ea', 2.9);
  width = 1;
  height = 1;
  constructor(canvas: HTMLCanvasElement, options: { transparent?: boolean; keep?: boolean } = {}) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: !!options.transparent, preserveDrawingBuffer: !!options.keep, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFSoftShadowMap;
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1536, 1536);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.012;
    this.sun.shadow.radius = 6;
    this.scene.add(new HemisphereLight('#ffffff', '#d3daff', 1.75), this.sun, this.sun.target);
  }
  view(cssWidth: number, cssHeight: number, metres: number, top: number, ratio = Math.min(devicePixelRatio, 2)) {
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(cssWidth, cssHeight, false);
    this.height = metres;
    this.width = (metres * cssWidth) / cssHeight;
    const cy = top - metres / 2;
    const z = metres / 2 / Math.tan((this.camera.fov * Math.PI) / 360);
    this.camera.aspect = cssWidth / cssHeight;
    this.camera.position.set(0, cy, z);
    this.camera.lookAt(0, cy, 0);
    this.camera.updateProjectionMatrix();
    const half = Math.max(this.width, metres) * 0.62;
    this.sun.position.set(-half * 1.25, cy + half * 1.05, half * 1.5);
    this.sun.target.position.set(0, cy, 0);
    Object.assign(this.sun.shadow.camera, { left: -half * 1.3, right: half * 1.3, top: half * 1.3, bottom: -half * 1.3, near: 0.1, far: half * 6 });
    this.sun.shadow.camera.updateProjectionMatrix();
  }
  add(piece: Piece) {
    this.pieces.push(piece);
    this.scene.add(piece.mesh);
    return piece;
  }
  remove(piece: Piece) {
    this.pieces.splice(this.pieces.indexOf(piece), 1);
    this.scene.remove(piece.mesh);
    piece.dispose();
  }
  /** Where a point of the canvas (0 to 1) lies on the plane of the cloth. */
  at(u: number, v: number): [number, number] {
    return [(u - 0.5) * this.width, this.camera.position.y + (0.5 - v) * this.height];
  }
  render(seconds: number) {
    for (const p of this.pieces) {
      if (!p.mesh.visible) continue;
      p.sim.advance(seconds);
      p.refresh();
    }
    this.renderer.render(this.scene, this.camera);
  }
  dispose() {
    for (const p of [...this.pieces]) this.remove(p);
    this.renderer.dispose();
  }
}
