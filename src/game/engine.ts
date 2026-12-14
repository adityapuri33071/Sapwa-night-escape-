import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createInitialSapwaAI, stepSapwaAI, type SapwaAIContext } from './ai';
import { GameAudioManager } from './audio';
import { buildLevelColliders, getLevelById, LEVELS } from './levels';
import {
  buildLevelEnvironment,
  createCrocodileRig,
  createSapwaRig,
  type CrocodileRig,
  type LevelSceneRig,
  type SapwaRig,
} from './models';
import {
  clamp,
  computeCameraWallPullIn,
  dist2D,
  lerpAngle,
  resolveCircleAABBs,
} from './physics';
import { createProceduralTextures, type ProceduralTextureSet } from './textures';
import type {
  AABB,
  GamePhase,
  GameSettings,
  HidingSpot,
  HudSnapshot,
  LevelConfig,
  RunSummary,
} from './types';

interface ParticleSlot {
  active: boolean;
  life: number;
  maxLife: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  scale: number;
  color: THREE.Color;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onRunEnd: (summary: RunSummary) => void;
  onPhaseChange: (phase: GamePhase) => void;
}

const PARTICLE_POOL_SIZE = 160;
const _dummy = new THREE.Object3D();
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class SapwaGameEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  public audio: GameAudioManager;
  private settings: GameSettings;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private keyLight: THREE.DirectionalLight;
  private textures: ProceduralTextureSet;
  private crocRig: CrocodileRig;
  private sapwaRig: SapwaRig;
  private levelRig: LevelSceneRig | null = null;
  private particlesMesh: THREE.InstancedMesh;
  private particles: ParticleSlot[] = [];
  private particleCursor = 0;

  private phase: GamePhase = 'title';
  private level: LevelConfig = LEVELS[0];
  private colliders: AABB[] = [];
  private sapwaAI: SapwaAIContext;

  // Player kinematic state
  private playerX = 0;
  private playerY = 0;
  private playerZ = 0;
  private playerVy = 0;
  private playerYaw = Math.PI;
  private playerSpeed = 0;
  private playerGrounded = true;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private squashX = 1;
  private squashY = 1;
  private walkCycle = 0;
  private stepDistAccum = 0;

  // Stealth & Hiding state
  private isCrouching = false;
  private isHidden = false;
  private activeHideSpot: HidingSpot | null = null;
  private timesHidden = 0;

  // Progression state
  private keysCollected = 0;
  private doorUnlocked = false;
  private elapsedSeconds = 0;
  private alertBanner: string | null = null;
  private alertBannerTimer = 0;
  private endDelayTimer = 0;
  private pendingOutcome: 'victory' | 'gameover' | null = null;

  // Cinematic director
  private cinematicTime = 0;
  private cinematicWindowCreaked = false;
  private cinematicVoicePlayed = false;
  private readonly cinematicDuration = 11.5;

  // Juice: hitstop & camera shake
  private hitstopTimer = 0;
  private cameraTrauma = 0;
  private snakeHissCooldown = 0;
  private keyAmbientSparkleTimer = 0;

  // Third-person camera state
  private camYaw = 0;
  private camPitch = 0.42;
  private camCurrentPos = new THREE.Vector3(0, 4, 8);
  private camCurrentLook = new THREE.Vector3(0, 1, 0);
  private pointerDragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  // Unified input state (continuous held + edge-triggered)
  private keysHeld = new Set<string>();
  private touchMoveX = 0;
  private touchMoveZ = 0;
  private touchCrouchToggle = false;
  private justPressedJump = false;
  private jumpReleasedThisFrame = false;
  private justPressedHide = false;

  // Loop & lifecycle
  private frameId = 0;
  private disposed = false;
  private lastFrameMs = 0;
  private clockTime = 0;
  private hudEmitAccum = 0;
  private resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    initialSettings: GameSettings,
    callbacks: EngineCallbacks,
  ) {
    this.container = container;
    this.settings = { ...initialSettings };
    this.callbacks = callbacks;
    this.audio = new GameAudioManager(this.settings);
    this.isSoftwareGl = detectSoftwareGl();

    // 1. Renderer setup following software-WebGL + ACES PBR rules
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && this.settings.graphicsQuality !== 'low',
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.94;
    this.applyGraphicsQuality(this.settings.graphicsQuality);

    const w = Math.max(320, container.clientWidth || window.innerWidth);
    const h = Math.max(200, container.clientHeight || window.innerHeight);
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // 2. Scene, Vibrant Playful Twilight Background, Fog & Studio RoomEnvironment
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x132048);
    this.scene.fog = new THREE.FogExp2(0x132048, 0.015);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.42;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(58, w / h, 0.15, 110);

    // 3. Playful Warm/Cool Balanced Cartoon Lighting Rig (rich saturation, no washout!)
    const hemi = new THREE.HemisphereLight(0x88b4ff, 0xd88c4a, 0.62);
    this.scene.add(hemi);

    this.keyLight = new THREE.DirectionalLight(0xffe4ad, 1.05);
    this.keyLight.position.set(8, 16, 10);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 42;
    this.keyLight.shadow.camera.left = -16;
    this.keyLight.shadow.camera.right = 16;
    this.keyLight.shadow.camera.top = 16;
    this.keyLight.shadow.camera.bottom = -16;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    // Cool moonlight fill coming through the north window
    const moonFill = new THREE.DirectionalLight(0x6bb8ff, 0.48);
    moonFill.position.set(-4, 9, -14);
    this.scene.add(moonFill);

    // Warm interior bedside accent light
    const warmLamp = new THREE.PointLight(0xffb84d, 1.7, 14, 1.5);
    warmLamp.position.set(-2.4, 2.3, -5.2);
    this.scene.add(warmLamp);

    // 4. Procedural Textures & Composite Character Rigs
    this.textures = createProceduralTextures(
      this.renderer.capabilities.getMaxAnisotropy(),
    );
    this.crocRig = createCrocodileRig(this.textures);
    this.sapwaRig = createSapwaRig(this.textures);
    this.scene.add(this.crocRig.root);
    this.scene.add(this.sapwaRig.root);

    // 5. Zero-GC Pooled Instanced Particle Ring Buffer
    const pGeo = new THREE.OctahedronGeometry(0.11, 0);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particlesMesh = new THREE.InstancedMesh(pGeo, pMat, PARTICLE_POOL_SIZE);
    this.particlesMesh.frustumCulled = false;
    this.particlesMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.particles.push({
        active: false,
        life: 0,
        maxLife: 1,
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        scale: 0,
        color: new THREE.Color(0xffd166),
      });
      _dummy.position.set(0, -100, 0);
      _dummy.scale.setScalar(0.0001);
      _dummy.updateMatrix();
      this.particlesMesh.setMatrixAt(i, _dummy.matrix);
      this.particlesMesh.setColorAt(i, this.particles[i].color);
    }
    this.scene.add(this.particlesMesh);

    // 6. Load initial Level 1 into Title Showcase
    this.sapwaAI = createInitialSapwaAI(LEVELS[0]);
    this.loadLevel(1);
    this.setupTitleStaging();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // 7. Listeners & ResizeObserver
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    this.renderer.domElement.addEventListener('wheel', this.onWheel, { passive: true });

    this.lastFrameMs = performance.now();
    this.emitHudNow();
    this.scheduleNextFrame();
  }

  // =========================================================================
  // PUBLIC CONTROLS & LIFECYCLE API
  // =========================================================================
  public applySettings(next: GameSettings): void {
    const qualityChanged = next.graphicsQuality !== this.settings.graphicsQuality;
    this.settings = { ...next };
    this.audio.updateSettings(this.settings);
    if (qualityChanged) {
      this.applyGraphicsQuality(this.settings.graphicsQuality);
    }
  }

  private applyGraphicsQuality(quality: GameSettings['graphicsQuality']): void {
    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      return;
    }
    const maxPr = quality === 'low' ? 1 : quality === 'medium' ? 1.5 : 2;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxPr));
    this.renderer.shadowMap.enabled = quality !== 'low';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  }

  public startLevel(levelId: number): void {
    this.audio.unlock();
    this.audio.resetRunFlags();
    this.audio.setAmbienceEnabled(true);
    this.loadLevel(levelId);
    this.setPhase('playing');
    this.clearInputs();
    this.showAlert(`Level ${this.level.id}: ${this.level.title} — Collect 3 Moon Keys!`, 3.4);
    this.emitHudNow();
  }

  public startOpeningCinematic(): void {
    this.audio.unlock();
    this.audio.resetRunFlags();
    this.audio.setAmbienceEnabled(true);
    this.loadLevel(1);
    this.cinematicTime = 0;
    this.cinematicWindowCreaked = false;
    this.cinematicVoicePlayed = false;
    this.setPhase('cinematic');
    this.clearInputs();
    this.emitHudNow();
  }

  public skipCinematicToPlay(): void {
    this.audio.stopActiveVoice();
    this.startLevel(1);
  }

  public returnToTitle(): void {
    this.audio.stopActiveVoice();
    this.audio.setAmbienceEnabled(false);
    this.loadLevel(1);
    this.setupTitleStaging();
    this.setPhase('title');
    this.clearInputs();
    this.emitHudNow();
  }

  public setPaused(paused: boolean): void {
    if (paused && this.phase === 'playing') {
      this.setPhase('paused');
      this.audio.setAmbienceEnabled(false);
      this.clearInputs();
      this.emitHudNow();
    } else if (!paused && this.phase === 'paused') {
      this.setPhase('playing');
      this.audio.setAmbienceEnabled(true);
      this.clearInputs();
      this.emitHudNow();
    }
  }

  public restartLevel(): void {
    this.startLevel(this.level.id);
  }

  // Mobile Touch Control APIs
  public setTouchJoystick(nx: number, nz: number): void {
    this.touchMoveX = clamp(nx, -1, 1);
    this.touchMoveZ = clamp(nz, -1, 1);
  }

  public triggerTouchJump(): void {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    this.justPressedJump = true;
  }

  public triggerTouchHide(): void {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    this.justPressedHide = true;
  }

  public toggleTouchCrouch(): void {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    this.touchCrouchToggle = !this.touchCrouchToggle;
  }

  public rotateCameraByDelta(dx: number, dy: number): void {
    if (this.phase !== 'playing') return;
    this.camYaw -= dx * 0.0065;
    this.camPitch = clamp(this.camPitch + dy * 0.005, 0.16, 0.92);
  }

  private setPhase(next: GamePhase): void {
    this.phase = next;
    const datasetState =
      next === 'victory'
        ? 'gameover'
        : next === 'cinematic'
          ? 'playing'
          : next;
    document.body.dataset.state = datasetState;
    this.callbacks.onPhaseChange(next);
  }

  private showAlert(text: string, seconds = 2.6): void {
    this.alertBanner = text;
    this.alertBannerTimer = seconds;
  }

  // =========================================================================
  // LEVEL LOADING & TITLE STAGING
  // =========================================================================
  private loadLevel(levelId: number): void {
    if (this.levelRig) {
      this.scene.remove(this.levelRig.root);
      this.levelRig.dispose();
      this.levelRig = null;
    }

    this.level = getLevelById(levelId);
    this.colliders = buildLevelColliders(this.level);
    this.levelRig = buildLevelEnvironment(this.level, this.textures);
    this.scene.add(this.levelRig.root);

    // Reset player
    this.playerX = this.level.playerSpawn.x;
    this.playerY = 0;
    this.playerZ = this.level.playerSpawn.z;
    this.playerVy = 0;
    this.playerYaw = this.level.playerSpawn.yaw;
    this.playerSpeed = 0;
    this.playerGrounded = true;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.squashX = 1;
    this.squashY = 1;
    this.isCrouching = false;
    this.touchCrouchToggle = false;
    this.isHidden = false;
    this.activeHideSpot = null;
    this.timesHidden = 0;

    // Reset progress
    this.keysCollected = 0;
    this.doorUnlocked = false;
    this.elapsedSeconds = 0;
    this.endDelayTimer = 0;
    this.pendingOutcome = null;
    this.hitstopTimer = 0;
    this.cameraTrauma = 0;

    // Reset SAPWA AI
    this.sapwaAI = createInitialSapwaAI(this.level);
    this.sapwaRig.root.position.set(this.sapwaAI.x, 0, this.sapwaAI.z);
    this.sapwaRig.root.rotation.y = this.sapwaAI.yaw;

    // Position Crocodile
    this.crocRig.root.position.set(this.playerX, 0, this.playerZ);
    this.crocRig.root.rotation.set(0, this.playerYaw, 0);
    this.crocRig.bodyPivot.rotation.set(0, 0, 0);
    this.crocRig.bodyPivot.position.set(0, 0, 0);
    this.crocRig.contactShadow.visible = true;
    this.crocRig.setExpression('normal');

    // Align third-person camera behind player, already clamped inside walls on frame 0!
    this.camYaw = this.playerYaw + Math.PI;
    this.camPitch = 0.25;
    const dist = this.settings.cameraDistance;
    const initRawX = this.playerX + Math.sin(this.camYaw) * dist * Math.cos(this.camPitch);
    const initRawZ = this.playerZ + Math.cos(this.camYaw) * dist * Math.cos(this.camPitch);
    const initSafe = computeCameraWallPullIn(
      this.playerX,
      this.playerZ,
      initRawX,
      initRawZ,
      this.colliders,
      0.55,
    );
    this.camCurrentPos.set(initSafe.x, 2.35, initSafe.z);
    this.camCurrentLook.set(
      this.playerX - Math.sin(this.camYaw) * 1.45,
      1.5,
      this.playerZ - Math.cos(this.camYaw) * 1.45,
    );
    this.camera.position.copy(this.camCurrentPos);
    this.camera.lookAt(this.camCurrentLook);
  }

  private setupTitleStaging(): void {
    // Stage the cute green crocodile peacefully sleeping face-up on the bed with head resting on the pillow!
    if (this.levelRig?.bedPos) {
      this.crocRig.root.position.set(
        this.levelRig.bedPos.x + 0.1,
        1.16,
        this.levelRig.bedPos.z + 0.35,
      );
      this.crocRig.root.rotation.set(0, 0.15, 0);
      this.crocRig.bodyPivot.rotation.set(-Math.PI / 2, 0, 0);
      this.crocRig.bodyPivot.position.set(0, 0.14, 0.05);
      // Tuck tail flat along mattress instead of sticking down into bed
      this.crocRig.tailSegments.forEach((seg) => {
        seg.rotation.set(0, 0, 0);
      });
      this.crocRig.contactShadow.visible = false;
      this.crocRig.setExpression('sleep');
    }

    // Seat SAPWA smoothly perched on the open windowsill peeking inside!
    this.sapwaRig.root.position.set(
      this.level.windowEntry.x,
      0.88,
      this.level.windowEntry.z - 0.52,
    );
    this.sapwaRig.root.rotation.set(0, 0.18, 0);
    this.sapwaRig.contactShadow.visible = false;
    this.sapwaRig.alertExclaim.visible = false;
    this.sapwaRig.alertQuestion.visible = false;
  }

  // =========================================================================
  // PARTICLE SPAWNING (Zero-GC Ring Buffer)
  // =========================================================================
  private spawnParticles(
    x: number,
    y: number,
    z: number,
    count: number,
    colors: number[],
    speed = 2.6,
    scale = 1.0,
  ): void {
    for (let i = 0; i < count; i++) {
      const slot = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % PARTICLE_POOL_SIZE;
      const angle = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.65) * speed;
      slot.active = true;
      slot.life = 0;
      slot.maxLife = 0.45 + Math.random() * 0.55;
      slot.x = x + (Math.random() - 0.5) * 0.3;
      slot.y = y + Math.random() * 0.3;
      slot.z = z + (Math.random() - 0.5) * 0.3;
      slot.vx = Math.cos(angle) * spd;
      slot.vy = 1.2 + Math.random() * speed * 0.9;
      slot.vz = Math.sin(angle) * spd;
      slot.scale = scale * (0.65 + Math.random() * 0.7);
      slot.color.setHex(colors[i % colors.length]);
    }
  }

  private updateParticles(dt: number): void {
    let dirty = false;
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      dirty = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        _dummy.position.set(0, -100, 0);
        _dummy.scale.setScalar(0.0001);
        _dummy.updateMatrix();
        this.particlesMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      p.vy -= 5.2 * dt;
      p.x += p.vx * dt;
      p.y = Math.max(0.05, p.y + p.vy * dt);
      p.z += p.vz * dt;
      const t = 1 - p.life / p.maxLife;
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.rotation.set(p.life * 5, p.life * 6, 0);
      _dummy.scale.setScalar(Math.max(0.001, p.scale * t));
      _dummy.updateMatrix();
      this.particlesMesh.setMatrixAt(i, _dummy.matrix);
      this.particlesMesh.setColorAt(i, p.color);
    }
    if (dirty) {
      this.particlesMesh.instanceMatrix.needsUpdate = true;
      if (this.particlesMesh.instanceColor) {
        this.particlesMesh.instanceColor.needsUpdate = true;
      }
    }
  }

  // =========================================================================
  // MAIN SIMULATION LOOP (Software-WebGL afterDraw pacing + Clamped dt)
  // =========================================================================
  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(this.tick, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastFrameMs) / 1000;
    this.lastFrameMs = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    this.clockTime += dt;

    // Hitstop pauses gameplay sim while keeping camera shake & visual polish alive
    let simDt = dt;
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      simDt = 0;
    }

    if (this.alertBannerTimer > 0) {
      this.alertBannerTimer = Math.max(0, this.alertBannerTimer - dt);
      if (this.alertBannerTimer === 0) this.alertBanner = null;
    }

    this.cameraTrauma = Math.max(0, this.cameraTrauma - dt * 1.8);

    switch (this.phase) {
      case 'title':
        this.updateTitleShowcase(dt);
        break;
      case 'cinematic':
        this.updateCinematic(dt);
        break;
      case 'playing':
        this.updatePlaying(simDt, dt);
        break;
      case 'victory':
        this.updateVictoryCelebration(dt);
        break;
      case 'gameover':
      case 'paused':
        this.animateWorldAmbient(dt * 0.25);
        break;
    }

    this.updateParticles(dt);
    this.renderer.render(this.scene, this.camera);

    // Throttled HUD updates (<= 10Hz) so React never fights 60fps loop
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.1) {
      this.hudEmitAccum = 0;
      this.emitHudNow();
    }

    this.scheduleNextFrame();
  };

  // =========================================================================
  // TITLE SCREEN LIVE 3D SHOWCASE
  // =========================================================================
  private updateTitleShowcase(dt: number): void {
    this.animateWorldAmbient(dt);
    // Gentle breathing on sleeping crocodile
    const breathe = 1 + Math.sin(this.clockTime * 2.2) * 0.04;
    this.crocRig.bodyPivot.scale.set(1, breathe, 1);
    this.crocRig.tailSegments.forEach((seg, i) => {
      seg.rotation.y = Math.sin(this.clockTime * 1.5 - i * 0.5) * 0.12;
    });

    // SAPWA cheekily bobbing his gangster cap & sunglasses near the moonlit window!
    this.animateSapwaBody(0.5, this.clockTime, false);
    this.sapwaRig.headGroup.rotation.y = Math.sin(this.clockTime * 1.3) * 0.42;
    this.sapwaRig.headGroup.rotation.z = Math.sin(this.clockTime * 2.6) * 0.1;

    // Frame the right two-thirds with sleeping Croc + peeking SAPWA while leaving calm left negative space for title lockup!
    const sway = Math.sin(this.clockTime * 0.35) * 0.85;
    this.camera.position.set(1.6 + sway, 3.35, 3.8 + Math.cos(this.clockTime * 0.35) * 0.45);
    this.camera.lookAt(-2.6, 1.35, -3.6);
  }

  // =========================================================================
  // 9-SCENE SKIPPABLE OPENING CINEMATIC
  // =========================================================================
  private updateCinematic(dt: number): void {
    this.cinematicTime += dt;
    const t = this.cinematicTime;
    this.animateWorldAmbient(dt);

    const bedX = this.levelRig?.bedPos?.x ?? -5.3;
    const bedZ = this.levelRig?.bedPos?.z ?? -3.7;
    const winX = this.level.windowEntry.x;
    const winZ = this.level.windowEntry.z;

    // Keep croc on bed until Scene 8
    if (t < 8.4) {
      this.crocRig.root.position.set(bedX + 0.15, 1.04, bedZ - 0.1);
      this.crocRig.root.rotation.set(0, 0.35, 0);
      this.crocRig.bodyPivot.rotation.set(-Math.PI / 2, 0, 0);
      this.crocRig.bodyPivot.position.set(0, 0.28, -0.55);
      this.crocRig.bodyPivot.scale.set(1, 1 + Math.sin(t * 2.5) * 0.045, 1);
      this.crocRig.setExpression('sleep');
    } else {
      // Scene 8: Crocodile bolts awake with huge shocked cartoon eyes!
      const wakeT = clamp((t - 8.4) / 0.8, 0, 1);
      this.crocRig.root.position.set(bedX + 0.15, 1.04 + Math.sin(wakeT * Math.PI) * 0.75, bedZ - 0.1);
      this.crocRig.bodyPivot.rotation.set(-Math.PI / 2 * (1 - wakeT), 0, 0);
      this.crocRig.bodyPivot.position.set(0, 0.28 * (1 - wakeT), -0.55 * (1 - wakeT));
      this.crocRig.root.rotation.set(0, 0.85, 0);
      this.crocRig.setExpression('shocked');
      this.crocRig.leftArm.rotation.z = -1.3;
      this.crocRig.rightArm.rotation.z = 1.3;
    }

    // Window shutters slowly swing open in Scene 4 (t = 3.2 -> 4.6)
    if (this.levelRig) {
      const openFrac = clamp((t - 3.2) / 1.4, 0, 1);
      this.levelRig.windowShutterLeft.rotation.y = -1.35 * openFrac;
      this.levelRig.windowShutterRight.rotation.y = 1.35 * openFrac;
      if (t >= 3.2 && !this.cinematicWindowCreaked) {
        this.cinematicWindowCreaked = true;
        this.audio.playWindowCreak();
      }
    }

    // SAPWA enters dramatically in Scene 5-6 (t >= 4.6) — silent entrance (voice triggers when spotting Crocodile!)
    if (t < 4.5) {
      this.sapwaRig.root.position.set(winX, 0.6, winZ - 2.6);
      this.sapwaRig.root.rotation.y = 0;
    } else {
      const enterFrac = clamp((t - 4.5) / 1.6, 0, 1);
      this.sapwaRig.root.position.set(
        winX,
        0.7 * (1 - enterFrac),
        winZ - 1.2 + enterFrac * 3.1,
      );
      this.sapwaRig.root.rotation.y = Math.sin(t * 2.5) * 0.22;
      this.animateSapwaBody(enterFrac < 1 ? 3.0 : 0.6, t, false);
      if (t >= 8.4 && !this.cinematicVoicePlayed) {
        this.cinematicVoicePlayed = true;
        this.audio.playSapwaSpotted();
      }
    }

    // Scripted Camera Cuts (Scenes 1–9)
    if (t < 2.2) {
      // Scene 1–2: Exterior moonlit house drifting inward through the window
      const p = t / 2.2;
      this.camera.position.set(winX + 2.2 * (1 - p), 3.2, winZ - 5.2 + p * 6.4);
      this.camera.lookAt(bedX * p, 1.6, bedZ * p - 1.5);
    } else if (t < 3.6) {
      // Scene 3: Cute crocodile sleeping peacefully on bed
      const p = (t - 2.2) / 1.4;
      this.camera.position.set(bedX + 2.6 - p * 0.4, 2.3, bedZ + 2.4);
      this.camera.lookAt(bedX, 1.35, bedZ - 0.4);
    } else if (t < 6.4) {
      // Scene 4–6: Window opens and SAPWA slithers in with gangster swagger!
      const p = (t - 3.6) / 2.8;
      this.camera.position.set(winX + 2.1 - p * 0.8, 2.15, winZ + 4.4 - p * 0.9);
      this.camera.lookAt(winX, 1.65, winZ + 0.4);
    } else if (t < 8.4) {
      // Scene 7: Dramatic close-up on SAPWA's cap, sunglasses & golden chain!
      const p = (t - 6.4) / 2.0;
      this.camera.position.set(
        winX + Math.sin(p * 1.4) * 0.7,
        1.78,
        this.sapwaRig.root.position.z + 1.85,
      );
      this.camera.lookAt(winX, 1.45, this.sapwaRig.root.position.z);
    } else {
      // Scene 8–9: Shocked Crocodile jumps awake!
      this.camera.position.set(bedX + 2.3, 2.2, bedZ + 2.5);
      this.camera.lookAt(bedX + 0.1, 1.6, bedZ - 0.1);
    }

    if (t >= this.cinematicDuration) {
      this.startLevel(1);
    }
  }

  private getCinematicCaption(): string | null {
    if (this.phase !== 'cinematic') return null;
    const t = this.cinematicTime;
    if (t < 2.2) return 'Midnight at the cozy cartoon house...';
    if (t < 3.6) return 'Green Crocodile is fast asleep in his starry pajamas.';
    if (t < 4.7) return 'Creak... the bedroom window slowly swings open!';
    if (t < 6.4) return 'SAPWA the gangster snake slithers inside!';
    if (t < 8.4) return 'Black cap. Dark shades. 24K Gold Chain.';
    return 'GASP! Grab the 3 Moon Keys and escape!';
  }

  // =========================================================================
  // ACTIVE GAMEPLAY UPDATE
  // =========================================================================
  private updatePlaying(simDt: number, realDt: number): void {
    this.animateWorldAmbient(realDt);

    // Handle dramatic post-catch / post-escape beat before modal
    if (this.pendingOutcome) {
      this.endDelayTimer -= realDt;
      if (this.pendingOutcome === 'gameover') {
        this.crocRig.setExpression('shocked');
        this.crocRig.root.position.y = Math.abs(Math.sin(this.clockTime * 18)) * 0.28;
        this.animateSapwaBody(1.2, this.clockTime, true);
      }
      this.updateThirdPersonCamera(realDt);
      if (this.endDelayTimer <= 0) {
        const outcome = this.pendingOutcome;
        this.pendingOutcome = null;
        this.finalizeRun(outcome);
      }
      return;
    }

    if (simDt <= 0) {
      this.updateThirdPersonCamera(realDt);
      return;
    }

    this.elapsedSeconds += simDt;

    // 1. Update Hiding Toggle ([E] / [F] / Touch HIDE button)
    const nearestSpot = this.findNearestHidingSpot();
    if (this.justPressedHide) {
      this.justPressedHide = false;
      if (this.isHidden && this.activeHideSpot) {
        this.isHidden = false;
        this.playerX = this.activeHideSpot.exitX;
        this.playerZ = this.activeHideSpot.exitZ;
        this.activeHideSpot = null;
        this.audio.playHideToggle(false);
        this.spawnParticles(this.playerX, 0.5, this.playerZ, 6, [0x72efdd, 0xffffff], 1.8, 0.7);
      } else if (nearestSpot) {
        this.isHidden = true;
        this.activeHideSpot = nearestSpot;
        this.timesHidden += 1;
        this.playerX = nearestSpot.hideX;
        this.playerZ = nearestSpot.hideZ;
        this.playerY = 0;
        this.playerVy = 0;
        this.playerSpeed = 0;
        this.playerYaw = nearestSpot.facingYaw;
        this.audio.playHideToggle(true);
        this.spawnParticles(this.playerX, 0.5, this.playerZ, 8, [0x06d6a0, 0xffd166], 2.0, 0.8);
      }
    }

    // 2. Player Movement, Crouch & Jump Physics
    const crouchHeld =
      this.keysHeld.has('KeyC') ||
      this.keysHeld.has('ControlLeft') ||
      this.keysHeld.has('ControlRight') ||
      this.touchCrouchToggle;
    this.isCrouching = this.isHidden || crouchHeld;

    const shiftHeld = this.keysHeld.has('ShiftLeft') || this.keysHeld.has('ShiftRight');

    let moveForward = 0;
    let moveRight = 0;
    if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) moveForward += 1;
    if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) moveForward -= 1;
    if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight')) moveRight += 1;
    if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft')) moveRight -= 1;

    // Combine with mobile virtual joystick
    moveRight += this.touchMoveX;
    moveForward -= this.touchMoveZ;

    const inputMag = Math.min(1, Math.hypot(moveRight, moveForward));
    const isTouchRun = Math.hypot(this.touchMoveX, this.touchMoveZ) > 0.78;
    const isRunning = !this.isCrouching && (shiftHeld || isTouchRun) && inputMag > 0.2;

    if (!this.isHidden) {
      const targetSpeed = this.isCrouching ? 2.4 : isRunning ? 6.1 : 4.2;
      if (inputMag > 0.08) {
        const normR = moveRight / Math.max(1, Math.hypot(moveRight, moveForward));
        const normF = moveForward / Math.max(1, Math.hypot(moveRight, moveForward));

        // Camera-relative planar basis
        const camForwardX = -Math.sin(this.camYaw);
        const camForwardZ = -Math.cos(this.camYaw);
        const camRightX = Math.cos(this.camYaw);
        const camRightZ = -Math.sin(this.camYaw);

        const worldDx = camForwardX * normF + camRightX * normR;
        const worldDz = camForwardZ * normF + camRightZ * normR;
        const moveLen = Math.hypot(worldDx, worldDz) || 1;
        const dirX = worldDx / moveLen;
        const dirZ = worldDz / moveLen;

        const actualSpeed = targetSpeed * inputMag;
        this.playerSpeed = THREE.MathUtils.damp(this.playerSpeed, actualSpeed, 14, simDt);

        const nextX = this.playerX + dirX * this.playerSpeed * simDt;
        const nextZ = this.playerZ + dirZ * this.playerSpeed * simDt;
        const resolved = resolveCircleAABBs(
          nextX,
          nextZ,
          0.44,
          this.colliders,
          this.level.bounds,
        );
        const movedDist = dist2D(this.playerX, this.playerZ, resolved.x, resolved.z);
        this.playerX = resolved.x;
        this.playerZ = resolved.z;

        const desiredYaw = Math.atan2(dirX, dirZ);
        this.playerYaw = lerpAngle(this.playerYaw, desiredYaw, 1 - Math.exp(-13 * simDt));

        // Distance-synced walk cycle & footsteps!
        if (this.playerGrounded) {
          this.walkCycle += movedDist * (isRunning ? 4.4 : 3.6);
          this.stepDistAccum += movedDist;
          const stepThreshold = isRunning ? 1.55 : 1.35;
          if (this.stepDistAccum >= stepThreshold) {
            this.stepDistAccum = 0;
            this.audio.playFootstep(isRunning, this.isCrouching);
            if (isRunning) {
              this.spawnParticles(this.playerX, 0.08, this.playerZ, 3, [0xfff3b0, 0xffffff], 1.1, 0.55);
            }
          }
        }
      } else {
        this.playerSpeed = THREE.MathUtils.damp(this.playerSpeed, 0, 14, simDt);
      }

      // Jump with Coyote Time (0.12s), Input Buffering (0.12s), Variable Cut & Squash-and-Stretch!
      if (this.playerGrounded) this.coyoteTimer = 0.12;
      else this.coyoteTimer = Math.max(0, this.coyoteTimer - simDt);

      if (this.justPressedJump) {
        this.justPressedJump = false;
        this.jumpBufferTimer = 0.12;
      } else {
        this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - simDt);
      }

      if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
        this.playerVy = 6.9;
        this.playerGrounded = false;
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
        this.squashX = 0.84;
        this.squashY = 1.2;
        this.audio.playJump();
        this.spawnParticles(this.playerX, 0.1, this.playerZ, 6, [0x72efdd, 0xfff3b0], 1.7, 0.65);
      }

      if (this.jumpReleasedThisFrame) {
        this.jumpReleasedThisFrame = false;
        if (this.playerVy > 0) this.playerVy *= 0.48;
      }

      // Gravity
      if (!this.playerGrounded || this.playerVy > 0) {
        this.playerVy -= 19.5 * simDt;
        this.playerY += this.playerVy * simDt;
        if (this.playerY <= 0) {
          this.playerY = 0;
          this.playerVy = 0;
          this.playerGrounded = true;
          this.squashX = 1.22;
          this.squashY = 0.78;
          this.audio.playFootstep(true, false);
        }
      }
    } else {
      this.justPressedJump = false;
      this.jumpReleasedThisFrame = false;
      this.playerSpeed = 0;
    }

    // Damp squash-and-stretch back to 1
    this.squashX = THREE.MathUtils.damp(this.squashX, 1, 12, simDt);
    this.squashY = THREE.MathUtils.damp(this.squashY, 1, 12, simDt);

    // 3. Animate Crocodile Mesh
    this.animateCrocodilePlaying(simDt);

    // 4. Step SAPWA 7-State Enemy AI!
    const aiEvents = stepSapwaAI(
      this.sapwaAI,
      {
        playerX: this.playerX,
        playerZ: this.playerZ,
        playerHidden: this.isHidden,
        playerCrouching: this.isCrouching,
        playerSpeed: this.playerSpeed,
        playerJumping: !this.playerGrounded,
        playerHideSpotId: this.activeHideSpot?.id ?? null,
      },
      this.level,
      this.colliders,
      simDt,
    );

    if (aiEvents.triggerWindowCreak) {
      this.audio.playWindowCreak();
      this.showAlert('SAPWA has entered the house! Stay out of sight!', 3.2);
    }

    if (aiEvents.triggerSpottedVoice) {
      this.audio.playSapwaSpotted();
    }

    if (aiEvents.stateChangedTo === 'CHASING') {
      this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.35);
      this.showAlert('SAPWA SPOTTED YOU! Run & Hide!', 2.2);
    } else if (aiEvents.stateChangedTo === 'LOST_PLAYER') {
      this.showAlert('Whew! SAPWA lost track of you!', 2.0);
    }

    // Sync SAPWA 3D mesh & animations
    const sapwaY =
      this.sapwaAI.state === 'ENTERING'
        ? Math.max(0, 0.78 * (1 - this.sapwaAI.stateTimer / 1.5))
        : 0;
    this.sapwaRig.contactShadow.visible = sapwaY < 0.15;
    this.sapwaRig.root.position.set(this.sapwaAI.x, sapwaY, this.sapwaAI.z);
    this.sapwaRig.root.rotation.y = this.sapwaAI.yaw;
    this.animateSapwaBody(
      this.sapwaAI.speed,
      this.clockTime,
      this.sapwaAI.state === 'CHASING' || this.sapwaAI.state === 'CATCHING',
    );
    this.sapwaRig.alertExclaim.visible =
      this.sapwaAI.state === 'CHASING' || this.sapwaAI.state === 'CATCHING';
    this.sapwaRig.alertQuestion.visible =
      this.sapwaAI.state === 'INVESTIGATING' || this.sapwaAI.state === 'SEARCHING';

    // Subtle snake slither hiss when SAPWA is close
    const sapwaDist = dist2D(this.playerX, this.playerZ, this.sapwaAI.x, this.sapwaAI.z);
    this.snakeHissCooldown -= simDt;
    if (sapwaDist < 7.5 && this.sapwaAI.speed > 0.5 && this.snakeHissCooldown <= 0) {
      this.audio.playSnakeHiss(1 - sapwaDist / 7.5);
      this.snakeHissCooldown = this.sapwaAI.state === 'CHASING' ? 0.65 : 1.45;
    }

    // Catch trigger -> Hitstop + Shake + Catch Audio + Game Over Beat!
    if (aiEvents.caughtPlayer) {
      this.hitstopTimer = 0.065;
      this.cameraTrauma = 0.95;
      this.audio.playCatch();
      this.spawnParticles(this.playerX, 1.0, this.playerZ, 20, [0xff5964, 0xffd166, 0xffffff], 3.8, 1.1);
      this.showAlert('OH NO! SAPWA CAUGHT YOU!', 2.5);
      this.pendingOutcome = 'gameover';
      this.endDelayTimer = 1.6;
      return;
    }

    // 5. Moon Key Collection
    if (this.levelRig) {
      for (const mk of this.levelRig.moonKeys) {
        if (mk.collected) continue;
        if (dist2D(this.playerX, this.playerZ, mk.baseX, mk.baseZ) < 1.25) {
          mk.collected = true;
          mk.root.visible = false;
          this.keysCollected += 1;
          this.audio.playMoonKey();
          this.spawnParticles(
            mk.baseX,
            1.1,
            mk.baseZ,
            22,
            [0xffdf4d, 0x4cc9f0, 0xffffff, 0xff9f1c],
            3.6,
            1.15,
          );
          this.updateExitDoorLocks();
          if (this.keysCollected >= this.level.keys.length) {
            this.doorUnlocked = true;
            this.levelRig.exitDoor.unlocked = true;
            this.audio.playDoorUnlock();
            this.showAlert('ALL 3 MOON KEYS COLLECTED! Escape through the glowing Exit Door!', 4.0);
          } else {
            this.showAlert(
              `Moon Key Collected! (${this.keysCollected}/${this.level.keys.length})`,
              2.2,
            );
          }
          this.emitHudNow();
        }
      }

      // 6. Exit Door Escape Check
      if (this.doorUnlocked) {
        this.levelRig.exitDoor.doorLeafPivot.rotation.y = THREE.MathUtils.damp(
          this.levelRig.exitDoor.doorLeafPivot.rotation.y,
          -1.45,
          5,
          simDt,
        );
        const dExit = dist2D(
          this.playerX,
          this.playerZ,
          this.level.exitDoor.x,
          this.level.exitDoor.z,
        );
        if (dExit < 1.75) {
          this.audio.playVictory();
          this.spawnParticles(
            this.playerX,
            1.2,
            this.playerZ,
            34,
            [0xffd166, 0x06d6a0, 0x4cc9f0, 0xff5964, 0xf15bb5],
            4.6,
            1.25,
          );
          this.showAlert('YOU ESCAPED!', 3.0);
          this.pendingOutcome = 'victory';
          this.endDelayTimer = 0.7;
          return;
        }
      }
    }

    // 7. Smooth Third-Person Camera Update
    this.updateThirdPersonCamera(realDt);
  }

  private updateExitDoorLocks(): void {
    if (!this.levelRig) return;
    const { lockGems, beaconLight, beaconRing } = this.levelRig.exitDoor;
    for (let i = 0; i < lockGems.length; i++) {
      const mat = lockGems[i].material as THREE.MeshStandardMaterial;
      if (i < this.keysCollected) {
        mat.color.setHex(0xffdf4d);
        mat.emissive.setHex(0xffb703);
        mat.emissiveIntensity = 1.0;
      }
    }
    if (this.keysCollected >= 3) {
      beaconLight.color.setHex(0x06d6a0);
      beaconLight.intensity = 3.2;
      (beaconRing.material as THREE.MeshBasicMaterial).color.setHex(0x06d6a0);
    }
  }

  private animateCrocodilePlaying(dt: number): void {
    this.crocRig.root.position.set(this.playerX, this.playerY, this.playerZ);
    this.crocRig.root.rotation.set(0, this.playerYaw, 0);

    // Crouch / Hide posture
    const targetCrouchY = this.isHidden ? 0.62 : this.isCrouching ? 0.76 : 1.0;
    const scaleY = this.squashY * targetCrouchY;
    const scaleXZ = this.squashX * (this.isCrouching ? 1.08 : 1.0);
    this.crocRig.bodyPivot.scale.set(scaleXZ, scaleY, scaleXZ);
    this.crocRig.bodyPivot.rotation.set(0, 0, 0);
    this.crocRig.bodyPivot.position.set(
      0,
      this.playerSpeed > 0.25 && this.playerGrounded
        ? Math.abs(Math.sin(this.walkCycle)) * 0.08
        : 0,
      0,
    );

    const swing = this.playerSpeed > 0.2 ? Math.sin(this.walkCycle) * 0.65 : 0;
    this.crocRig.leftLeg.rotation.x = swing;
    this.crocRig.rightLeg.rotation.x = -swing;
    this.crocRig.leftArm.rotation.x = -swing * 0.8;
    this.crocRig.rightArm.rotation.x = swing * 0.8;
    this.crocRig.leftArm.rotation.z = this.sapwaAI.state === 'CHASING' ? -0.45 : 0;
    this.crocRig.rightArm.rotation.z = this.sapwaAI.state === 'CHASING' ? 0.45 : 0;

    // Wagging cartoon crocodile tail!
    this.crocRig.tailSegments.forEach((seg, idx) => {
      const rate = this.playerSpeed > 0.2 ? 6.5 : 2.2;
      const amp = this.playerSpeed > 0.2 ? 0.26 : 0.1;
      seg.rotation.y = Math.sin(this.clockTime * rate - idx * 0.6) * amp;
    });

    // Dynamic funny cartoon expressions!
    if (this.sapwaAI.state === 'CHASING') {
      this.crocRig.setExpression('shocked');
    } else if (this.isHidden || this.isCrouching) {
      this.crocRig.setExpression('sneaky');
    } else {
      this.crocRig.setExpression('normal');
    }

    // Contact shadow shrinks slightly while jumping
    const shadowScale = clamp(1 - this.playerY * 0.25, 0.45, 1);
    this.crocRig.contactShadow.scale.setScalar(shadowScale);
    this.crocRig.contactShadow.position.y = -this.playerY + 0.018;
    void dt;
  }

  private animateSapwaBody(speed: number, time: number, aggressive: boolean): void {
    const slitherRate = aggressive ? 10.5 : speed > 0.3 ? 6.5 : 2.6;
    const slitherAmp = speed > 0.3 ? (aggressive ? 0.34 : 0.24) : 0.08;

    this.sapwaRig.segments.forEach((seg, idx) => {
      if (idx === 0) {
        seg.position.x = Math.sin(time * slitherRate) * slitherAmp * 0.35;
      } else {
        seg.position.x = Math.sin(time * slitherRate - idx * 0.72) * slitherAmp * (0.45 + idx * 0.15);
      }
    });

    // Funny overconfident gangster head swag & flickering forked tongue!
    this.sapwaRig.headGroup.position.x = Math.sin(time * slitherRate) * slitherAmp * 0.35;
    this.sapwaRig.headGroup.position.y = 1.48 + Math.sin(time * (aggressive ? 9 : 4.2)) * 0.055;
    this.sapwaRig.headGroup.rotation.z = Math.sin(time * 4.2) * (aggressive ? 0.16 : 0.08);
    this.sapwaRig.jaw.rotation.x = aggressive
      ? 0.22 + Math.abs(Math.sin(time * 12)) * 0.28
      : 0.06 + Math.max(0, Math.sin(time * 2.5)) * 0.1;

    const tongueFlick = Math.sin(time * (aggressive ? 16 : 7));
    this.sapwaRig.tongue.visible = tongueFlick > 0.25;
    this.sapwaRig.tongue.scale.z = 0.65 + Math.max(0, tongueFlick) * 0.75;

    // Gleaming golden chain gentle bounce
    this.sapwaRig.chainGroup.position.x = this.sapwaRig.headGroup.position.x * 0.85;
    this.sapwaRig.chainGroup.position.y = 1.08 + Math.sin(time * 6.5) * 0.025;
  }

  private animateWorldAmbient(dt: number): void {
    if (!this.levelRig) return;

    // Floating & rotating magical golden Moon Keys + golden sparkle particles
    this.keyAmbientSparkleTimer -= dt;
    const emitSparkles = this.keyAmbientSparkleTimer <= 0;
    if (emitSparkles) this.keyAmbientSparkleTimer = 0.26;

    for (const mk of this.levelRig.moonKeys) {
      if (mk.collected) continue;
      mk.keyBody.rotation.y += dt * 1.9;
      mk.keyBody.position.y = 1.08 + Math.sin(this.clockTime * 3.1 + mk.baseX) * 0.18;
      mk.ring.rotation.z -= dt * 1.1;
      if (emitSparkles) {
        this.spawnParticles(mk.baseX, mk.keyBody.position.y, mk.baseZ, 1, [0xffdf4d, 0xfff3b0], 0.9, 0.52);
      }
    }

    // Gentle rotation on exit lock gems
    for (const gem of this.levelRig.exitDoor.lockGems) {
      gem.rotation.y += dt * 2.0;
    }
  }

  private updateVictoryCelebration(dt: number): void {
    this.animateWorldAmbient(dt);
    // Happy jumping & spinning crocodile victory dance!
    this.crocRig.setExpression('happy');
    this.crocRig.root.position.y = Math.abs(Math.sin(this.clockTime * 7.5)) * 0.65;
    this.crocRig.root.rotation.y += dt * 3.2;
    this.crocRig.leftArm.rotation.z = -1.25 + Math.sin(this.clockTime * 14) * 0.35;
    this.crocRig.rightArm.rotation.z = 1.25 - Math.sin(this.clockTime * 14) * 0.35;

    if (Math.random() < 0.3) {
      this.spawnParticles(
        this.playerX,
        1.7,
        this.playerZ,
        2,
        [0xffd166, 0x06d6a0, 0x4cc9f0, 0xff5964, 0xf15bb5],
        3.2,
        0.95,
      );
    }

    // Celebratory orbit camera around happy crocodile
    const a = this.clockTime * 0.9;
    this.camera.position.set(
      this.playerX + Math.sin(a) * 3.6,
      2.3,
      this.playerZ + Math.cos(a) * 3.6,
    );
    this.camera.lookAt(this.playerX, 1.15, this.playerZ);
  }

  private updateThirdPersonCamera(dt: number): void {
    const baseDist = this.isHidden
      ? Math.max(2.9, this.settings.cameraDistance * 0.62)
      : this.settings.cameraDistance;
    const horizDist = baseDist * Math.cos(this.camPitch);
    const vertHeight = 1.35 + baseDist * Math.sin(this.camPitch);

    const anchorX = this.playerX;
    const anchorY = this.playerY + (this.isCrouching ? 1.05 : 1.38);
    const anchorZ = this.playerZ;

    const rawCamX = anchorX + Math.sin(this.camYaw) * horizDist;
    const rawCamZ = anchorZ + Math.cos(this.camYaw) * horizDist;

    // Pull camera in smoothly before walls so it never clips outside the house!
    const safeXZ = computeCameraWallPullIn(
      anchorX,
      anchorZ,
      rawCamX,
      rawCamZ,
      this.colliders,
      0.55,
    );

    const bob =
      this.playerSpeed > 4.2 && this.playerGrounded
        ? Math.sin(this.clockTime * 11) * 0.08
        : 0;

    // Look slightly ahead of crocodile along camera forward so room & SAPWA are cleanly framed
    const lookForwardX = -Math.sin(this.camYaw) * 1.45;
    const lookForwardZ = -Math.cos(this.camYaw) * 1.45;

    _vec3A.set(safeXZ.x, Math.min(3.75, anchorY + vertHeight - 0.95 + bob), safeXZ.z);
    _vec3B.set(anchorX + lookForwardX, anchorY + 0.12, anchorZ + lookForwardZ);

    const smoothAlpha = 1 - Math.exp(-10.5 * dt);
    this.camCurrentPos.lerp(_vec3A, smoothAlpha);
    this.camCurrentLook.lerp(_vec3B, smoothAlpha);

    // Subtle running FOV boost
    const targetFov = this.playerSpeed > 4.8 ? 63 : this.isHidden ? 52 : 58;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
      this.camera.updateProjectionMatrix();
    }

    // Decaying trauma*trauma camera shake
    const shake = this.cameraTrauma * this.cameraTrauma;
    const shakeX = (Math.sin(this.clockTime * 47) * 0.22) * shake;
    const shakeY = (Math.cos(this.clockTime * 53) * 0.18) * shake;

    this.camera.position.set(
      this.camCurrentPos.x + shakeX,
      this.camCurrentPos.y + shakeY,
      this.camCurrentPos.z,
    );
    this.camera.lookAt(this.camCurrentLook);
  }

  private finalizeRun(outcome: 'victory' | 'gameover'): void {
    if (outcome === 'gameover') {
      this.audio.playGameOver();
    }
    this.audio.setAmbienceEnabled(false);
    this.setPhase(outcome);
    this.clearInputs();
    this.callbacks.onRunEnd({
      outcome,
      levelId: this.level.id,
      levelTitle: this.level.title,
      keysCollected: this.keysCollected,
      totalKeys: this.level.keys.length,
      elapsedSeconds: Number(this.elapsedSeconds.toFixed(1)),
      bestTime: null,
      timesHidden: this.timesHidden,
      hasNextLevel: this.level.id < LEVELS.length,
    });
    this.emitHudNow();
  }

  private findNearestHidingSpot(): HidingSpot | null {
    let best: HidingSpot | null = null;
    let bestD = Infinity;
    for (const spot of this.level.hidingSpots) {
      const d = dist2D(this.playerX, this.playerZ, spot.interactX, spot.interactZ);
      if (d <= spot.radius && d < bestD) {
        best = spot;
        bestD = d;
      }
    }
    return best;
  }

  private emitHudNow(): void {
    const spot = this.isHidden ? this.activeHideSpot : this.findNearestHidingSpot();
    const dExit = dist2D(
      this.playerX,
      this.playerZ,
      this.level.exitDoor.x,
      this.level.exitDoor.z,
    );
    let nearbyDoorPrompt: string | null = null;
    if (this.phase === 'playing' && dExit < 2.8) {
      nearbyDoorPrompt = this.doorUnlocked
        ? 'Exit Door Unlocked — Walk through to Escape!'
        : `Exit Door Locked — Find ${this.level.keys.length - this.keysCollected} more Moon Key(s)`;
    }

    this.callbacks.onHudUpdate({
      phase: this.phase,
      levelId: this.level.id,
      levelTitle: this.level.title,
      keysCollected: this.keysCollected,
      totalKeys: this.level.keys.length,
      doorUnlocked: this.doorUnlocked,
      isHidden: this.isHidden,
      isCrouching: this.isCrouching,
      isRunning: this.playerSpeed > 4.6,
      nearbyHideLabel: spot ? spot.label : null,
      nearbyDoorPrompt,
      sapwaState: this.sapwaAI.state,
      sapwaDistance: Math.round(
        dist2D(this.playerX, this.playerZ, this.sapwaAI.x, this.sapwaAI.z),
      ),
      alertBanner: this.alertBanner,
      elapsedSeconds: Math.floor(this.elapsedSeconds),
      cinematicCaption: this.getCinematicCaption(),
      cinematicProgress:
        this.phase === 'cinematic'
          ? clamp(this.cinematicTime / this.cinematicDuration, 0, 1)
          : 0,
    });
  }

  // =========================================================================
  // INPUT HANDLERS (Window-level WASD/Arrows, Focus-loss cleanup, Mouse Look)
  // =========================================================================
  private clearInputs(): void {
    this.keysHeld.clear();
    this.touchMoveX = 0;
    this.touchMoveZ = 0;
    this.justPressedJump = false;
    this.jumpReleasedThisFrame = false;
    this.justPressedHide = false;
    this.pointerDragging = false;
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (
      ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)
    ) {
      e.preventDefault();
    }
    this.audio.unlock();

    if (this.phase === 'cinematic') {
      if (e.code === 'Space' || e.code === 'Escape' || e.code === 'Enter') {
        this.skipCinematicToPlay();
      }
      return;
    }

    if (this.phase === 'playing') {
      if (!this.keysHeld.has(e.code)) {
        if (e.code === 'Space') this.justPressedJump = true;
        if (e.code === 'KeyE' || e.code === 'KeyF') this.justPressedHide = true;
        if (e.code === 'Escape' || e.code === 'KeyP') this.setPaused(true);
        if (e.code === 'KeyR') this.restartLevel();
      }
      this.keysHeld.add(e.code);
    } else if (this.phase === 'paused') {
      if (e.code === 'Escape' || e.code === 'KeyP') {
        this.setPaused(false);
      }
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keysHeld.delete(e.code);
    if (e.code === 'Space' && this.phase === 'playing') {
      this.jumpReleasedThisFrame = true;
    }
  };

  private onWindowBlur = (): void => {
    // Release held keys cleanly without auto-opening pause modal
    this.clearInputs();
  };

  private onVisibilityChange = (): void => {
    if (document.hidden) {
      this.clearInputs();
    }
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    this.pointerDragging = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (!this.pointerDragging || this.phase !== 'playing') return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.rotateCameraByDelta(dx, dy);
  };

  private onPointerUp = (): void => {
    this.pointerDragging = false;
  };

  private onWheel = (e: WheelEvent): void => {
    if (this.phase !== 'playing') return;
    this.settings.cameraDistance = clamp(
      this.settings.cameraDistance + e.deltaY * 0.004,
      3.5,
      8.5,
    );
  };

  private handleResize(): void {
    const w = Math.max(320, this.container.clientWidth || window.innerWidth);
    const h = Math.max(200, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    this.renderer.domElement.removeEventListener('wheel', this.onWheel);
    this.audio.dispose();
    if (this.levelRig) this.levelRig.dispose();
    this.textures.dispose();
    this.particlesMesh.geometry.dispose();
    (this.particlesMesh.material as THREE.Material).dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
