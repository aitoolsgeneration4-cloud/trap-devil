import { sound } from './audio';
import {
  CheckpointDef,
  DoorDef,
  GravityZoneDef,
  HudSnapshot,
  InputState,
  LevelDef,
  PlatformDef,
  ReverseZoneDef,
  SawDef,
  SpikeDef,
  SpringDef,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './types';

// Physics tuned for crisp, responsive Level-Devil style platforming
// Max single-jump height: ~99px (3.1 tiles), horizontal distance: ~176px (5.5 tiles)
const GRAVITY = 1580;
const MAX_FALL = 740;
const MOVE_ACCEL_GROUND = 2400;
const MOVE_DECEL_GROUND = 2600;
const MOVE_ACCEL_AIR = 1750;
const MOVE_DECEL_AIR = 820;
const MAX_SPEED_X = 248;
const JUMP_VEL = 560;
const DOUBLE_JUMP_VEL = 520;
const COYOTE_TIME = 0.1;
const JUMP_BUFFER_TIME = 0.12;
const FIXED_DT = 1 / 60;

const PLAYER_W = 22;
const PLAYER_H = 28;
const DOOR_W = 34;
const DOOR_H = 48;

const FUNNY_DEATH_LINES = [
  'OOPS!',
  'BONK!',
  'NICE TRY',
  'CLASSIC',
  'TOO SLOW',
  'GOTCHA!',
  'SO CLOSE',
  'OUCH!',
  'HEH HEH',
  'WHOOPS',
  'NOPE!',
  'TRAP!',
];

interface RuntimePlatform extends PlatformDef {
  startX: number;
  startY: number;
  vx: number;
  vy: number;
  triggered: boolean;
  timer: number;
  active: boolean; // false once vanished / collapsed
  revealed: boolean; // for invisible blocks
  forward: boolean; // ping-pong direction
  shaking: boolean;
  fallVel: number;
  waitingReturn: boolean;
  returnTimer: number;
}

interface RuntimeSpike extends SpikeDef {
  baseX: number;
  baseY: number;
  curX: number;
  curY: number;
  popped: boolean;
  popProgress: number; // 0 hidden .. 1 fully visible
  triggered: boolean;
  timer: number;
  retractTimer: number;
  forward: boolean;
}

interface RuntimeSaw extends SawDef {
  startX: number;
  startY: number;
  angle: number;
  forward: boolean;
  triggered: boolean;
  done: boolean;
}

interface RuntimeSpring extends SpringDef {
  w: number;
  power: number;
  bounceTimer: number;
}

interface RuntimeCheckpoint extends CheckpointDef {
  triggered: boolean;
  laughTimer: number;
}

interface RuntimeDoor extends DoorDef {
  startX: number;
  startY: number;
  curX: number;
  curY: number;
  stepTriggered: boolean[];
  targetX: number;
  targetY: number;
  moveSpeed: number;
  scurrying: boolean;
  gone: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity: number;
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface GhostMark {
  x: number;
  y: number;
  age: number;
}

function rectsOverlap(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number
): boolean {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

function circleRectOverlap(
  cx: number,
  cy: number,
  cr: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number
): boolean {
  const nearestX = Math.max(rx, Math.min(cx, rx + rw));
  const nearestY = Math.max(ry, Math.min(cy, ry + rh));
  const dx = cx - nearestX;
  const dy = cy - nearestY;
  return dx * dx + dy * dy < cr * cr;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onDeath: (levelId: number, deaths: number) => void;
  onComplete: (levelId: number, time: number, deaths: number) => void;
}

export class TrapDevilEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: EngineCallbacks;
  private totalLevels = 105;

  private level!: LevelDef;
  private platforms: RuntimePlatform[] = [];
  private spikes: RuntimeSpike[] = [];
  private saws: RuntimeSaw[] = [];
  private springs: RuntimeSpring[] = [];
  private checkpoints: RuntimeCheckpoint[] = [];
  private gravityZones: GravityZoneDef[] = [];
  private reverseZones: ReverseZoneDef[] = [];
  private door!: RuntimeDoor;
  private fakeDoors: RuntimeDoor[] = [];

  // Player state
  private px = 0;
  private py = 0;
  private vx = 0;
  private vy = 0;
  private facing: 1 | -1 = 1;
  private onGround = false;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private hasDoubleJump = false;
  private gravityDir: 1 | -1 = 1;
  private reversedControls = false;
  private scaleX = 1;
  private scaleY = 1;
  private runCycle = 0;
  private blinkTimer = 2.5;
  private panicTimer = 0;

  // Game loop & status
  private rafId: number | null = null;
  private lastTs = 0;
  private accumulator = 0;
  private mode: 'TITLE' | 'PLAYING' | 'PAUSED' | 'COMPLETED' = 'TITLE';
  private levelTime = 0;
  private deaths = 0;
  private totalDeaths = 0;
  private dead = false;
  private deathTimer = 0;
  private hitstopTimer = 0;
  private victoryTimer = 0;
  private worldAnimTime = 0;

  // Juice
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private particles: Particle[] = [];
  private floats: FloatingText[] = [];
  private ghosts: GhostMark[] = [];
  private screenShakeEnabled = true;
  private ghostMarkersEnabled = true;
  private hudEmitTimer = 0;

  // Ambient clouds
  private clouds = [
    { x: 90, y: 74, w: 72, speed: 6 },
    { x: 340, y: 120, w: 96, speed: 4.5 },
    { x: 640, y: 66, w: 80, speed: 7 },
    { x: 830, y: 148, w: 64, speed: 5 },
  ];

  // Demo scene state
  private demoT = 0;
  private demoDoorShift = 0;

  private input: InputState = {
    left: false,
    right: false,
    jumpHeld: false,
    jumpPressed: false,
  };

  constructor(canvas: HTMLCanvasElement, callbacks: EngineCallbacks, totalLevels: number) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D context unavailable');
    this.ctx = context;
    this.callbacks = callbacks;
    this.totalLevels = totalLevels;
    this.canvas.width = WORLD_WIDTH;
    this.canvas.height = WORLD_HEIGHT;
  }

  public setOptions(opts: { screenShake: boolean; ghostMarkers: boolean; totalDeaths: number }): void {
    this.screenShakeEnabled = opts.screenShake;
    this.ghostMarkersEnabled = opts.ghostMarkers;
    this.totalDeaths = opts.totalDeaths;
  }

  public setMode(mode: 'TITLE' | 'PLAYING' | 'PAUSED' | 'COMPLETED'): void {
    this.mode = mode;
    if (mode === 'TITLE') {
      this.particles = [];
      this.floats = [];
    }
  }

  public loadLevel(level: LevelDef, resetDeaths = true): void {
    this.level = level;
    if (resetDeaths) {
      this.deaths = 0;
      this.ghosts = [];
    }
    this.resetEntities();
    this.emitHud();
  }

  public restartLevel(countDeath = false): void {
    if (countDeath && !this.dead) {
      this.deaths += 1;
      this.totalDeaths += 1;
      this.callbacks.onDeath(this.level.id, this.deaths);
    }
    this.resetEntities();
    this.emitHud();
  }

  public triggerInstantRespawnIfDead(): boolean {
    if (this.dead && this.deathTimer > 0.14) {
      this.resetEntities();
      this.emitHud();
      return true;
    }
    return false;
  }

  private resetEntities(): void {
    const lvl = this.level;
    this.px = lvl.spawn.x;
    this.py = lvl.spawn.y;
    this.vx = 0;
    this.vy = 0;
    this.facing = 1;
    this.onGround = false;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.hasDoubleJump = !!lvl.doubleJump;
    this.gravityDir = lvl.startGravity ?? 1;
    this.reversedControls = !!lvl.startReversed;
    this.scaleX = 1;
    this.scaleY = 1;
    this.dead = false;
    this.deathTimer = 0;
    this.hitstopTimer = 0;
    this.victoryTimer = 0;
    this.levelTime = 0;
    this.panicTimer = 0;
    this.particles = [];
    this.floats = [];
    this.input.jumpPressed = false;

    this.platforms = lvl.platforms.map((p) => ({
      ...p,
      kind: p.kind ?? 'solid',
      startX: p.x,
      startY: p.y,
      vx: 0,
      vy: 0,
      triggered: !!p.startTriggered,
      timer: 0,
      active: true,
      revealed: p.kind !== 'invisible',
      forward: true,
      shaking: false,
      fallVel: 0,
      waitingReturn: false,
      returnTimer: 0,
    }));

    this.spikes = lvl.spikes.map((s) => ({
      ...s,
      dir: s.dir ?? 'up',
      baseX: s.x,
      baseY: s.y,
      curX: s.x,
      curY: s.y,
      popped: !s.hidden,
      popProgress: s.hidden ? 0 : 1,
      triggered: false,
      timer: 0,
      retractTimer: 0,
      forward: true,
    }));

    this.saws = (lvl.saws ?? []).map((s) => ({
      ...s,
      startX: s.x,
      startY: s.y,
      angle: 0,
      forward: true,
      triggered: !s.triggerW,
      done: false,
    }));

    this.springs = (lvl.springs ?? []).map((sp) => ({
      ...sp,
      w: sp.w ?? 28,
      power: sp.power ?? 760,
      bounceTimer: 0,
    }));

    this.checkpoints = (lvl.checkpoints ?? []).map((cp) => ({
      ...cp,
      triggered: false,
      laughTimer: 0,
    }));

    this.gravityZones = lvl.gravityZones ?? [];
    this.reverseZones = lvl.reverseZones ?? [];

    this.door = {
      ...lvl.door,
      startX: lvl.door.x,
      startY: lvl.door.y,
      curX: lvl.door.x,
      curY: lvl.door.y,
      stepTriggered: (lvl.door.moves ?? []).map(() => false),
      targetX: lvl.door.x,
      targetY: lvl.door.y,
      moveSpeed: 320,
      scurrying: false,
      gone: false,
    };

    this.fakeDoors = (lvl.fakeDoors ?? []).map((fd) => ({
      ...fd,
      startX: fd.x,
      startY: fd.y,
      curX: fd.x,
      curY: fd.y,
      stepTriggered: [],
      targetX: fd.x,
      targetY: fd.y,
      moveSpeed: 300,
      scurrying: false,
      gone: false,
    }));
  }

  public setInput(partial: Partial<InputState>): void {
    if (partial.left !== undefined) this.input.left = partial.left;
    if (partial.right !== undefined) this.input.right = partial.right;
    if (partial.jumpHeld !== undefined) this.input.jumpHeld = partial.jumpHeld;
    if (partial.jumpPressed) {
      this.input.jumpPressed = true;
      this.triggerInstantRespawnIfDead();
    }
  }

  public clearInputs(): void {
    this.input.left = false;
    this.input.right = false;
    this.input.jumpHeld = false;
    this.input.jumpPressed = false;
  }

  public start(): void {
    if (this.rafId !== null) return;
    this.lastTs = performance.now();
    const tick = (ts: number) => {
      const rawDt = (ts - this.lastTs) / 1000;
      this.lastTs = ts;
      const dt = Math.min(0.05, Math.max(0, rawDt));

      this.accumulator += dt;
      while (this.accumulator >= FIXED_DT) {
        this.step(FIXED_DT);
        this.accumulator -= FIXED_DT;
      }

      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private emitHud(extra?: Partial<HudSnapshot>): void {
    if (!this.level) return;
    this.callbacks.onHudUpdate({
      levelId: this.level.id,
      levelName: this.level.name,
      tier: this.level.tier,
      totalLevels: this.totalLevels,
      deaths: this.deaths,
      totalDeaths: this.totalDeaths,
      time: this.levelTime,
      doubleJump: !!this.level.doubleJump,
      gravityDir: this.gravityDir,
      reversedControls: this.reversedControls,
      canDoubleJump: this.hasDoubleJump,
      ...extra,
    });
  }

  private step(dt: number): void {
    this.worldAnimTime += dt;
    for (const c of this.clouds) {
      c.x += c.speed * dt;
      if (c.x > WORLD_WIDTH + 40) c.x = -c.w - 40;
    }

    if (this.mode === 'TITLE') {
      this.demoT += dt;
      this.updateParticles(dt);
      return;
    }

    if (this.mode === 'PAUSED') return;

    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);

    if (this.mode === 'COMPLETED') {
      this.victoryTimer += dt;
      this.updateParticles(dt);
      this.updateFloats(dt);
      return;
    }

    // Hitstop freeze frame for juicy impacts
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    if (this.dead) {
      this.deathTimer += dt;
      this.updateParticles(dt);
      this.updateFloats(dt);
      if (this.deathTimer >= 0.44) {
        this.resetEntities();
        this.emitHud();
      }
      return;
    }

    this.levelTime += dt;
    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.05) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }

    // Blink & panic timers
    this.blinkTimer -= dt;
    if (this.blinkTimer <= -0.11) this.blinkTimer = 2.2 + Math.random() * 2.5;
    if (this.panicTimer > 0) this.panicTimer = Math.max(0, this.panicTimer - dt);

    // Update traps & platforms first so we can apply carried deltas
    this.updatePlatforms(dt);
    this.updateSpikes(dt);
    this.updateSaws(dt);
    this.updateSprings(dt);
    this.updateDoors(dt);
    this.updateCheckpoints(dt);

    // Player movement & collisions
    this.updatePlayer(dt);

    // Check zones
    this.checkZones();

    // Hazards & exit check
    if (!this.dead) {
      this.checkHazards();
    }
    if (!this.dead) {
      this.checkDoorWin();
    }

    // Particles & floating text
    this.updateParticles(dt);
    this.updateFloats(dt);
  }

  private addShake(intensity: number, duration = 0.14): void {
    if (!this.screenShakeEnabled) return;
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTimer = Math.max(this.shakeTimer, duration);
  }

  private spawnBurst(x: number, y: number, color: string, count: number, speed = 220, grav = 780): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.35 + Math.random() * 0.85);
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 60 * this.gravityDir,
        size: Math.random() < 0.45 ? 6 : 4,
        color,
        life: 0,
        maxLife: 0.28 + Math.random() * 0.34,
        gravity: grav,
      });
    }
  }

  private spawnFloat(x: number, y: number, text: string, color = '#0d3b3e'): void {
    this.floats.push({
      x: Math.max(56, Math.min(WORLD_WIDTH - 56, x)),
      y: Math.max(36, Math.min(WORLD_HEIGHT - 24, y)),
      text,
      color,
      life: 0,
      maxLife: 0.72,
    });
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  private updateFloats(dt: number): void {
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      f.life += dt;
      f.y -= 34 * dt;
      if (f.life >= f.maxLife) {
        this.floats.splice(i, 1);
      }
    }
  }

  private isPlayerInTrigger(
    tx?: number,
    ty?: number,
    tw?: number,
    th?: number,
    fallbackX?: number,
    fallbackY?: number,
    fallbackW?: number,
    fallbackH?: number
  ): boolean {
    if (tx !== undefined && ty !== undefined && tw !== undefined && th !== undefined) {
      return rectsOverlap(this.px, this.py, PLAYER_W, PLAYER_H, tx, ty, tw, th);
    }
    if (fallbackX !== undefined && fallbackY !== undefined && fallbackW !== undefined && fallbackH !== undefined) {
      return rectsOverlap(this.px, this.py, PLAYER_W, PLAYER_H, fallbackX, fallbackY, fallbackW, fallbackH);
    }
    return false;
  }

  private updatePlatforms(dt: number): void {
    for (const p of this.platforms) {
      p.vx = 0;
      p.vy = 0;
      if (!p.active) {
        if (p.respawnDelay && p.respawnDelay > 0) {
          p.timer += dt;
          if (p.timer >= p.respawnDelay) {
            p.active = true;
            p.triggered = false;
            p.shaking = false;
            p.timer = 0;
            p.x = p.startX;
            p.y = p.startY;
            p.fallVel = 0;
          }
        }
        continue;
      }

      if (p.kind === 'disappear') {
        if (!p.triggered) {
          const pad = p.triggerW ? 0 : 12;
          const hit = this.isPlayerInTrigger(
            p.triggerX,
            p.triggerY,
            p.triggerW,
            p.triggerH,
            p.x - pad,
            p.y - 10,
            p.w + pad * 2,
            p.h + 20
          );
          if (hit) {
            p.triggered = true;
            p.shaking = true;
            p.timer = 0;
            this.panicTimer = 0.5;
            sound.playTrap();
          }
        } else {
          p.timer += dt;
          if (p.timer >= (p.delay ?? 0.08)) {
            p.active = false;
            p.timer = 0;
            this.spawnBurst(p.x + p.w / 2, p.y + p.h / 2, '#0d3b3e', 10, 140, 500);
          }
        }
      } else if (p.kind === 'collapse') {
        if (!p.triggered) {
          const steppedOn =
            this.gravityDir === 1
              ? rectsOverlap(this.px + 2, this.py + PLAYER_H - 1, PLAYER_W - 4, 5, p.x, p.y, p.w, 8)
              : rectsOverlap(this.px + 2, this.py - 4, PLAYER_W - 4, 5, p.x, p.y + p.h - 8, p.w, 8);
          if (steppedOn || (p.triggerW && this.isPlayerInTrigger(p.triggerX, p.triggerY, p.triggerW, p.triggerH))) {
            p.triggered = true;
            p.shaking = true;
            p.timer = 0;
            sound.playTrap();
          }
        } else {
          p.timer += dt;
          if (p.timer >= (p.delay ?? 0.24)) {
            p.shaking = false;
            p.fallVel += 950 * dt;
            const dy = p.fallVel * dt;
            p.y += dy;
            p.vy = dy / dt;
            if (p.y > WORLD_HEIGHT + 120) {
              p.active = false;
              p.timer = 0;
            }
          }
        }
      } else if (p.kind === 'moving' || p.kind === 'moving_wall') {
        if (!p.triggered && p.triggerW) {
          if (this.isPlayerInTrigger(p.triggerX, p.triggerY, p.triggerW, p.triggerH)) {
            p.triggered = true;
            this.panicTimer = 0.45;
            sound.playTrap();
          }
        }
        if (p.triggered && p.toX !== undefined && p.toY !== undefined) {
          const speed = p.speed ?? (p.kind === 'moving_wall' ? 420 : 120);
          const tx = p.forward ? p.toX : p.startX;
          const ty = p.forward ? p.toY : p.startY;
          const dx = tx - p.x;
          const dy = ty - p.y;
          const dist = Math.hypot(dx, dy);
          if (dist <= speed * dt) {
            p.vx = (tx - p.x) / dt;
            p.vy = (ty - p.y) / dt;
            p.x = tx;
            p.y = ty;
            if (p.pingPong) {
              p.forward = !p.forward;
            } else if (p.kind === 'moving_wall' && dist > 0.1) {
              this.addShake(4, 0.1);
              sound.playSlam();
            }
          } else if (dist > 0.01) {
            const stepX = (dx / dist) * speed * dt;
            const stepY = (dy / dist) * speed * dt;
            p.x += stepX;
            p.y += stepY;
            p.vx = stepX / dt;
            p.vy = stepY / dt;
          }
        }
      } else if (p.kind === 'falling_block') {
        if (!p.triggered) {
          const hit = this.isPlayerInTrigger(
            p.triggerX,
            p.triggerY,
            p.triggerW,
            p.triggerH,
            p.x - 16,
            p.y,
            p.w + 32,
            WORLD_HEIGHT
          );
          if (hit) {
            p.triggered = true;
            p.shaking = true;
            p.timer = 0;
            this.panicTimer = 0.55;
            sound.playTrap();
          }
        } else if (!p.waitingReturn) {
          p.timer += dt;
          if (p.timer >= (p.delay ?? 0.06)) {
            p.shaking = false;
            const targetY = p.toY ?? WORLD_HEIGHT - p.h;
            const speed = p.speed ?? 680;
            if (p.y < targetY) {
              const stepY = Math.min(speed * dt, targetY - p.y);
              p.y += stepY;
              p.vy = stepY / dt;
              if (p.y >= targetY) {
                this.addShake(6, 0.16);
                sound.playSlam();
                this.spawnBurst(p.x + p.w / 2, p.y + p.h, '#0d3b3e', 10, 160, 420);
                if (p.returnDelay) {
                  p.waitingReturn = true;
                  p.returnTimer = 0;
                }
              }
            }
          }
        } else {
          p.returnTimer += dt;
          if (p.returnTimer >= (p.returnDelay ?? 1.2)) {
            const retSpeed = 140;
            const dy = p.startY - p.y;
            if (Math.abs(dy) <= retSpeed * dt) {
              p.y = p.startY;
              p.waitingReturn = false;
              p.triggered = false;
              p.timer = 0;
            } else {
              p.y += Math.sign(dy) * retSpeed * dt;
            }
          }
        }
      }
    }
  }

  private updateSpikes(dt: number): void {
    for (const s of this.spikes) {
      // Moving spike bars
      if (s.toX !== undefined && s.toY !== undefined) {
        const speed = s.moveSpeed ?? 120;
        const tx = s.forward ? s.toX : s.baseX;
        const ty = s.forward ? s.toY : s.baseY;
        const dx = tx - s.curX;
        const dy = ty - s.curY;
        const dist = Math.hypot(dx, dy);
        if (dist <= speed * dt) {
          s.curX = tx;
          s.curY = ty;
          s.forward = !s.forward;
        } else if (dist > 0.01) {
          s.curX += (dx / dist) * speed * dt;
          s.curY += (dy / dist) * speed * dt;
        }
      }

      if (!s.hidden) continue;

      if (!s.triggered) {
        const padX = s.triggerW ? 0 : 42;
        const padY = s.triggerH ? 0 : 88;
        const hit = this.isPlayerInTrigger(
          s.triggerX,
          s.triggerY,
          s.triggerW,
          s.triggerH,
          s.curX - padX,
          s.curY - padY,
          s.w + padX * 2,
          s.h + padY * 2
        );
        if (hit) {
          s.triggered = true;
          s.timer = 0;
          this.panicTimer = 0.45;
        }
      } else {
        s.timer += dt;
        if (s.timer >= (s.popDelay ?? 0)) {
          if (!s.popped) {
            s.popped = true;
            sound.playSpikePop();
          }
          const speed = (s.popSpeed ?? 360) / Math.max(12, s.h);
          s.popProgress = Math.min(1, s.popProgress + speed * dt);
          if (s.retractAfter && s.popProgress >= 1) {
            s.retractTimer += dt;
            if (s.retractTimer >= s.retractAfter) {
              s.popProgress = 0;
              s.triggered = false;
              s.popped = false;
              s.retractTimer = 0;
            }
          }
        }
      }
    }
  }

  private updateSaws(dt: number): void {
    for (const s of this.saws) {
      s.angle += dt * 11;
      if (!s.triggered && s.triggerW) {
        if (this.isPlayerInTrigger(s.triggerX, s.triggerY, s.triggerW, s.triggerH)) {
          s.triggered = true;
          sound.playTrap();
        }
      }
      if (!s.triggered || s.done || s.toX === undefined || s.toY === undefined) continue;
      const speed = s.speed ?? 180;
      const tx = s.forward ? s.toX : s.startX;
      const ty = s.forward ? s.toY : s.startY;
      const dx = tx - s.x;
      const dy = ty - s.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= speed * dt) {
        s.x = tx;
        s.y = ty;
        if (s.chaseOnce) {
          s.done = true;
        } else {
          s.forward = !s.forward;
        }
      } else {
        s.x += (dx / dist) * speed * dt;
        s.y += (dy / dist) * speed * dt;
      }
    }
  }

  private updateSprings(dt: number): void {
    for (const sp of this.springs) {
      if (sp.bounceTimer > 0) sp.bounceTimer = Math.max(0, sp.bounceTimer - dt);
      if (rectsOverlap(this.px, this.py, PLAYER_W, PLAYER_H, sp.x, sp.y - 6, sp.w, 18)) {
        const hitCondition = this.gravityDir === 1 ? this.vy >= -20 : this.vy <= 20;
        if (hitCondition && sp.bounceTimer <= 0.12) {
          this.vy = -sp.power * this.gravityDir;
          this.onGround = false;
          this.hasDoubleJump = !!this.level.doubleJump;
          this.scaleX = 0.72;
          this.scaleY = 1.32;
          sp.bounceTimer = 0.25;
          sound.playSpring();
          this.spawnBurst(sp.x + sp.w / 2, sp.y, '#e5a02c', 6, 120, 260);
        }
      }
    }
  }

  private updateCheckpoints(dt: number): void {
    for (const cp of this.checkpoints) {
      if (cp.laughTimer > 0) cp.laughTimer = Math.max(0, cp.laughTimer - dt);
      if (!cp.triggered && rectsOverlap(this.px, this.py, PLAYER_W, PLAYER_H, cp.x - 4, cp.y - 44, 28, 48)) {
        cp.triggered = true;
        if (cp.fake) {
          cp.laughTimer = 1.4;
          sound.playTrollLaugh();
          this.panicTimer = 0.7;
          this.spawnFloat(cp.x + 12, cp.y - 54, 'FAKE!', '#d93838');
          if (cp.trollAction === 'launch') {
            this.vy = -680 * this.gravityDir;
          } else if (cp.trollAction === 'collapse_floor' && cp.targetIds) {
            for (const p of this.platforms) {
              if (p.id && cp.targetIds.includes(p.id)) {
                p.triggered = true;
                p.shaking = true;
                p.timer = p.delay ?? 0.08;
              }
            }
          } else if (cp.trollAction === 'spawn_spikes' && cp.targetIds) {
            for (const s of this.spikes) {
              if (s.id && cp.targetIds.includes(s.id)) {
                s.triggered = true;
                s.popped = true;
                s.popProgress = 1;
              }
            }
          }
        } else {
          this.spawnFloat(cp.x + 12, cp.y - 54, 'SAVED?', '#0d3b3e');
          sound.playClick();
        }
      }
    }
  }

  private updateDoors(dt: number): void {
    const d = this.door;
    if (d.moves) {
      for (let i = 0; i < d.moves.length; i++) {
        const m = d.moves[i];
        if (!d.stepTriggered[i] && rectsOverlap(this.px, this.py, PLAYER_W, PLAYER_H, m.triggerX, m.triggerY, m.triggerW, m.triggerH)) {
          d.stepTriggered[i] = true;
          d.targetX = m.toX;
          d.targetY = m.toY;
          d.moveSpeed = m.speed ?? 380;
          sound.playTrollLaugh();
          this.panicTimer = 0.65;
          this.spawnFloat(d.curX + DOOR_W / 2, d.curY - 12, m.message ?? 'NOPE!', '#d93838');
          if (m.instant) {
            this.spawnBurst(d.curX + DOOR_W / 2, d.curY + DOOR_H / 2, '#e5a02c', 12, 160, 200);
            d.curX = m.toX;
            d.curY = m.toY;
            this.spawnBurst(d.curX + DOOR_W / 2, d.curY + DOOR_H / 2, '#e5a02c', 10, 140, 200);
          }
        }
      }
    }

    const dx = d.targetX - d.curX;
    const dy = d.targetY - d.curY;
    const dist = Math.hypot(dx, dy);
    if (dist > 1) {
      d.scurrying = true;
      const step = Math.min(dist, d.moveSpeed * dt);
      d.curX += (dx / dist) * step;
      d.curY += (dy / dist) * step;
    } else {
      d.curX = d.targetX;
      d.curY = d.targetY;
      d.scurrying = false;
    }

    for (const fd of this.fakeDoors) {
      if (fd.gone) continue;
      if (rectsOverlap(this.px, this.py, PLAYER_W, PLAYER_H, fd.curX + 2, fd.curY + 4, DOOR_W - 4, DOOR_H - 4)) {
        fd.gone = true;
        sound.playTrollLaugh();
        this.spawnBurst(fd.curX + DOOR_W / 2, fd.curY + DOOR_H / 2, '#d93838', 18, 220, 400);
        this.spawnFloat(fd.curX + DOOR_W / 2, fd.curY - 10, 'FAKE DOOR!', '#d93838');
        this.addShake(5, 0.14);
      }
    }
  }

  private getSolidPlatforms(): RuntimePlatform[] {
    return this.platforms.filter((p) => p.active && p.kind !== 'fake_solid' && p.revealed);
  }

  private updatePlayer(dt: number): void {
    // Handle input direction (with optional reverse-controls troll!)
    let moveDir = 0;
    if (this.input.left) moveDir -= 1;
    if (this.input.right) moveDir += 1;
    if (this.reversedControls) moveDir *= -1;

    if (moveDir !== 0) {
      this.facing = moveDir > 0 ? 1 : -1;
      const accel = this.onGround ? MOVE_ACCEL_GROUND : MOVE_ACCEL_AIR;
      this.vx += moveDir * accel * dt;
      if (Math.abs(this.vx) > MAX_SPEED_X) {
        this.vx = Math.sign(this.vx) * MAX_SPEED_X;
      }
    } else {
      const decel = this.onGround ? MOVE_DECEL_GROUND : MOVE_DECEL_AIR;
      if (Math.abs(this.vx) <= decel * dt) {
        this.vx = 0;
      } else {
        this.vx -= Math.sign(this.vx) * decel * dt;
      }
    }

    // Coyote & jump buffer
    if (this.onGround) {
      this.coyoteTimer = COYOTE_TIME;
      this.hasDoubleJump = !!this.level.doubleJump;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    if (this.input.jumpPressed) {
      this.jumpBufferTimer = JUMP_BUFFER_TIME;
      this.input.jumpPressed = false;
    } else {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    }

    // Perform jump
    if (this.jumpBufferTimer > 0) {
      if (this.coyoteTimer > 0) {
        this.vy = -JUMP_VEL * this.gravityDir;
        this.onGround = false;
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
        this.scaleX = 0.8;
        this.scaleY = 1.24;
        sound.playJump(false);
        this.spawnBurst(this.px + PLAYER_W / 2, this.gravityDir === 1 ? this.py + PLAYER_H : this.py, '#f3fbf6', 4, 80, 120 * this.gravityDir);
      } else if (this.hasDoubleJump) {
        this.hasDoubleJump = false;
        this.vy = -DOUBLE_JUMP_VEL * this.gravityDir;
        this.jumpBufferTimer = 0;
        this.scaleX = 0.82;
        this.scaleY = 1.22;
        sound.playJump(true);
        this.spawnBurst(this.px + PLAYER_W / 2, this.py + PLAYER_H / 2, '#f3fbf6', 7, 130, 80 * this.gravityDir);
      }
    }

    // Variable jump height when releasing early
    if (!this.input.jumpHeld) {
      if (this.gravityDir === 1 && this.vy < -180) {
        this.vy *= 0.72;
      } else if (this.gravityDir === -1 && this.vy > 180) {
        this.vy *= 0.72;
      }
    }

    // Apply gravity
    this.vy += GRAVITY * this.gravityDir * dt;
    if (this.vy > MAX_FALL) this.vy = MAX_FALL;
    if (this.vy < -MAX_FALL) this.vy = -MAX_FALL;

    // Carry player if standing on a moving platform
    const prevGround = this.onGround;
    if (prevGround) {
      for (const p of this.platforms) {
        if (!p.active || (p.vx === 0 && p.vy === 0)) continue;
        if (p.kind !== 'moving' && p.kind !== 'collapse') continue;
        const standing =
          this.gravityDir === 1
            ? Math.abs(this.py + PLAYER_H - p.y) <= 4 && this.px + PLAYER_W > p.x + 1 && this.px < p.x + p.w - 1
            : Math.abs(this.py - (p.y + p.h)) <= 4 && this.px + PLAYER_W > p.x + 1 && this.px < p.x + p.w - 1;
        if (standing) {
          this.px += p.vx * dt;
          this.py += p.vy * dt;
          break;
        }
      }
    }

    const solids = this.getSolidPlatforms();

    // Move X
    this.px += this.vx * dt;
    if (this.px < 0) {
      this.px = 0;
      this.vx = 0;
    } else if (this.px + PLAYER_W > WORLD_WIDTH) {
      this.px = WORLD_WIDTH - PLAYER_W;
      this.vx = 0;
    }
    for (const p of solids) {
      if (rectsOverlap(this.px, this.py, PLAYER_W, PLAYER_H, p.x, p.y, p.w, p.h)) {
        if (this.vx > 0) {
          this.px = p.x - PLAYER_W;
          this.vx = 0;
        } else if (this.vx < 0) {
          this.px = p.x + p.w;
          this.vx = 0;
        } else if (p.vx > 0) {
          this.px = p.x + p.w;
        } else if (p.vx < 0) {
          this.px = p.x - PLAYER_W;
        }
      }
    }

    // Check hidden invisible kaizo blocks before Y resolution
    for (const p of this.platforms) {
      if (!p.active || p.kind !== 'invisible' || p.revealed) continue;
      const nextY = this.py + this.vy * dt;
      if (rectsOverlap(this.px, nextY, PLAYER_W, PLAYER_H, p.x, p.y, p.w, p.h)) {
        // Reveal when player jumps into its underside!
        if ((this.gravityDir === 1 && this.vy < 0 && this.py >= p.y + p.h - 10) || (this.gravityDir === -1 && this.vy > 0 && this.py + PLAYER_H <= p.y + 10)) {
          p.revealed = true;
          this.vy = 40 * this.gravityDir;
          this.py = this.gravityDir === 1 ? p.y + p.h : p.y - PLAYER_H;
          this.addShake(4, 0.1);
          sound.playBump();
          this.spawnFloat(p.x + p.w / 2, p.y - 8, 'BONK!', '#d93838');
          this.spawnBurst(p.x + p.w / 2, p.y + p.h, '#e5a02c', 6, 110, 250);
          return;
        }
      }
    }

    // Move Y
    this.py += this.vy * dt;
    this.onGround = false;

    const updatedSolids = this.getSolidPlatforms();
    for (const p of updatedSolids) {
      if (!rectsOverlap(this.px, this.py, PLAYER_W, PLAYER_H, p.x, p.y, p.w, p.h)) continue;
      if (this.vy > 0) {
        this.py = p.y - PLAYER_H;
        this.vy = 0;
        if (this.gravityDir === 1) this.onGround = true;
      } else if (this.vy < 0) {
        this.py = p.y + p.h;
        this.vy = 0;
        if (this.gravityDir === -1) this.onGround = true;
      } else if (p.kind === 'falling_block' && p.vy > 200) {
        this.die('SQUISHED!');
        return;
      }
    }

    // Check falling block crushing player
    for (const p of this.platforms) {
      if (!p.active || p.kind !== 'falling_block' || p.vy <= 180) continue;
      if (rectsOverlap(this.px + 2, this.py + 2, PLAYER_W - 4, PLAYER_H - 4, p.x, p.y, p.w, p.h + 4)) {
        this.die(p.deadlyOnFall === false ? 'BONK!' : 'CRUSHED!');
        return;
      }
    }

    // Check wall crush (player jammed inside moving wall and another solid)
    for (const p of updatedSolids) {
      if (rectsOverlap(this.px + 4, this.py + 4, PLAYER_W - 8, PLAYER_H - 8, p.x, p.y, p.w, p.h)) {
        this.die('SQUISHED!');
        return;
      }
    }

    // Landing juice
    if (!prevGround && this.onGround) {
      this.scaleX = 1.24;
      this.scaleY = 0.78;
      sound.playLand();
    }

    // Smoothly return squash-and-stretch to (1,1)
    this.scaleX += (1 - this.scaleX) * Math.min(1, dt * 16);
    this.scaleY += (1 - this.scaleY) * Math.min(1, dt * 16);

    // Run cycle
    if (this.onGround && Math.abs(this.vx) > 20) {
      this.runCycle += dt * (Math.abs(this.vx) / 22);
    } else {
      this.runCycle = 0;
    }

    // Fall out of bounds
    if (this.py > WORLD_HEIGHT + 44 || this.py + PLAYER_H < -64) {
      this.die('BYE BYE!');
    }
  }

  private checkZones(): void {
    const cx = this.px + PLAYER_W / 2;
    const cy = this.py + PLAYER_H / 2;
    for (const z of this.gravityZones) {
      if (cx >= z.x && cx <= z.x + z.w && cy >= z.y && cy <= z.y + z.h) {
        if (this.gravityDir !== z.dir) {
          this.gravityDir = z.dir;
          this.onGround = false;
          this.vy *= 0.35;
          sound.playGravityFlip();
          this.spawnFloat(cx, cy - 22, z.dir === -1 ? 'FLIP ↑' : 'FLIP ↓', '#0d3b3e');
        }
      }
    }
    let insideRev = false;
    for (const z of this.reverseZones) {
      if (cx >= z.x && cx <= z.x + z.w && cy >= z.y && cy <= z.y + z.h) {
        insideRev = true;
      }
    }
    const targetRev = this.level.startReversed ? !insideRev : insideRev;
    if (targetRev !== this.reversedControls && this.reverseZones.length > 0) {
      this.reversedControls = targetRev;
      sound.playTrap();
      this.spawnFloat(cx, cy - 24, targetRev ? '← SWAPPED →' : 'NORMAL', '#d93838');
    }
  }

  private checkHazards(): void {
    // Forgiving inner player hitbox
    const hx = this.px + 4;
    const hy = this.py + 5;
    const hw = PLAYER_W - 8;
    const hh = PLAYER_H - 8;

    for (const s of this.spikes) {
      if (s.fake) continue;
      if (s.hidden && s.popProgress < 0.35) continue;
      const effH = s.h * s.popProgress;
      let sx = s.curX + 4;
      let sy = s.curY + 6;
      let sw = Math.max(4, s.w - 8);
      let sh = Math.max(4, effH - 6);
      if (s.dir === 'up') {
        sy = s.curY + (s.h - effH) + 5;
        sh = Math.max(4, effH - 5);
      } else if (s.dir === 'down') {
        sy = s.curY;
        sh = Math.max(4, effH - 5);
      } else if (s.dir === 'left' || s.dir === 'right') {
        sx = s.curX + 5;
        sy = s.curY + 4;
        sw = Math.max(4, s.w - 10);
        sh = Math.max(4, s.h - 8);
      }
      if (rectsOverlap(hx, hy, hw, hh, sx, sy, sw, sh)) {
        this.die();
        return;
      }
    }

    for (const saw of this.saws) {
      if (circleRectOverlap(saw.x, saw.y, saw.r - 4, hx, hy, hw, hh)) {
        this.die('CHOPPED!');
        return;
      }
    }
  }

  private checkDoorWin(): void {
    if (this.door.scurrying) return;
    if (rectsOverlap(this.px, this.py, PLAYER_W, PLAYER_H, this.door.curX + 4, this.door.curY + 6, DOOR_W - 8, DOOR_H - 6)) {
      this.mode = 'COMPLETED';
      this.victoryTimer = 0;
      sound.playWin();
      this.spawnBurst(this.door.curX + DOOR_W / 2, this.door.curY + DOOR_H / 2, '#e5a02c', 22, 260, 420);
      this.spawnBurst(this.door.curX + DOOR_W / 2, this.door.curY + DOOR_H / 2, '#0d3b3e', 14, 220, 480);
      this.spawnBurst(this.door.curX + DOOR_W / 2, this.door.curY + DOOR_H / 2, '#f3fbf6', 12, 200, 320);
      this.callbacks.onComplete(this.level.id, this.levelTime, this.deaths);
      this.emitHud();
    }
  }

  private die(customLine?: string): void {
    if (this.dead) return;
    this.dead = true;
    this.deathTimer = 0;
    this.hitstopTimer = 0.045;
    this.deaths += 1;
    this.totalDeaths += 1;
    this.ghosts.push({ x: this.px + PLAYER_W / 2, y: this.py + PLAYER_H / 2, age: 0 });
    if (this.ghosts.length > 6) this.ghosts.shift();
    sound.playDeath();
    this.addShake(8, 0.22);
    this.spawnBurst(this.px + PLAYER_W / 2, this.py + PLAYER_H / 2, '#0f1717', 16, 260, 720);
    this.spawnBurst(this.px + PLAYER_W / 2, this.py + PLAYER_H / 2, '#f3fbf6', 4, 150, 420);
    this.spawnBurst(this.px + PLAYER_W / 2, this.py + PLAYER_H / 2, '#d93838', 5, 190, 520);
    const line = customLine ?? FUNNY_DEATH_LINES[Math.floor(Math.random() * FUNNY_DEATH_LINES.length)];
    this.spawnFloat(this.px + PLAYER_W / 2, this.py - 12, line, '#d93838');
    this.callbacks.onDeath(this.level.id, this.deaths);
    this.emitHud();
  }

  // ==================== PIXEL ART RENDERER ====================

  private render(): void {
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;

    ctx.save();
    if (this.shakeTimer > 0 && this.screenShakeEnabled) {
      const mag = this.shakeIntensity * (this.shakeTimer / 0.22);
      ctx.translate(
        Math.round((Math.random() - 0.5) * mag * 2),
        Math.round((Math.random() - 0.5) * mag * 2)
      );
    }

    this.drawBackground(ctx);

    if (this.mode === 'TITLE') {
      this.renderTitleDemo(ctx);
      ctx.restore();
      return;
    }

    // Subtle gravity & reverse zones
    this.drawZones(ctx);

    // Rail lines for moving platforms & saws
    this.drawRails(ctx);

    // Subtle ghost death markers from current session attempts
    if (this.ghostMarkersEnabled) {
      this.drawGhosts(ctx);
    }

    // Spikes
    this.drawSpikes(ctx);

    // Checkpoints
    this.drawCheckpoints(ctx);

    // Springs
    this.drawSprings(ctx);

    // Fake & Real Doors
    for (const fd of this.fakeDoors) {
      if (!fd.gone) this.drawDoor(ctx, fd.curX, fd.curY, true, false);
    }
    this.drawDoor(ctx, this.door.curX, this.door.curY, false, this.door.scurrying);

    // Platforms
    this.drawPlatforms(ctx);

    // Saw blades
    this.drawSaws(ctx);

    // Player
    if (!this.dead) {
      this.drawPlayer(ctx, this.px, this.py, this.facing, this.gravityDir, this.scaleX, this.scaleY, this.runCycle, this.panicTimer > 0);
    }

    // Particles & funny floating text
    this.drawParticles(ctx);
    this.drawFloats(ctx);

    // Subtle tutorial / mechanic hint on canvas
    if (this.level.hintText && this.mode === 'PLAYING' && this.levelTime < 8) {
      const alpha = this.levelTime < 6 ? 0.72 : Math.max(0, 0.72 * (1 - (this.levelTime - 6) / 2));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = 'bold 14px "Silkscreen", "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#0d3b3e';
      ctx.fillText(this.level.hintText, WORLD_WIDTH / 2, 72);
      ctx.restore();
    }

    ctx.restore();
  }

  private drawBackground(ctx: CanvasRenderingContext2D): void {
    // Classic light mint green background with retro pixel bands
    ctx.fillStyle = '#c9ebd8';
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    // Soft sky bands
    ctx.fillStyle = '#c0e6d1';
    ctx.fillRect(0, 0, WORLD_WIDTH, 110);
    ctx.fillStyle = '#d3f0e0';
    ctx.fillRect(0, 360, WORLD_WIDTH, WORLD_HEIGHT - 360);

    // Subtle retro pixel grid dots
    ctx.fillStyle = '#b4dcc5';
    for (let x = 16; x < WORLD_WIDTH; x += 32) {
      for (let y = 16; y < WORLD_HEIGHT; y += 32) {
        ctx.fillRect(x, y, 2, 2);
      }
    }

    // Slow pixel clouds
    ctx.fillStyle = '#dcf5e7';
    for (const c of this.clouds) {
      const cx = Math.round(c.x);
      const cy = Math.round(c.y);
      ctx.fillRect(cx, cy + 8, c.w, 12);
      ctx.fillRect(cx + 12, cy, c.w - 24, 10);
    }

    // Subtle inner arcade border frame
    ctx.strokeStyle = 'rgba(13, 59, 62, 0.14)';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, WORLD_WIDTH - 4, WORLD_HEIGHT - 4);
  }

  private drawZones(ctx: CanvasRenderingContext2D): void {
    for (const z of this.gravityZones) {
      if (z.visible === false) continue;
      ctx.save();
      ctx.fillStyle = z.dir === -1 ? 'rgba(20, 100, 106, 0.13)' : 'rgba(229, 160, 44, 0.12)';
      ctx.fillRect(z.x, z.y, z.w, z.h);
      ctx.strokeStyle = z.dir === -1 ? 'rgba(13, 59, 62, 0.3)' : 'rgba(229, 160, 44, 0.45)';
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 2;
      ctx.strokeRect(z.x + 1, z.y + 1, z.w - 2, z.h - 2);
      ctx.setLineDash([]);
      ctx.fillStyle = z.dir === -1 ? '#0d3b3e' : '#9c6509';
      ctx.font = 'bold 14px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(z.dir === -1 ? '▲' : '▼', z.x + z.w / 2, z.y + z.h / 2 + 5);
      ctx.restore();
    }

    for (const z of this.reverseZones) {
      if (z.visible === false) continue;
      ctx.save();
      ctx.fillStyle = 'rgba(217, 56, 56, 0.09)';
      ctx.fillRect(z.x, z.y, z.w, z.h);
      ctx.strokeStyle = 'rgba(217, 56, 56, 0.35)';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 2;
      ctx.strokeRect(z.x + 1, z.y + 1, z.w - 2, z.h - 2);
      ctx.setLineDash([]);
      ctx.fillStyle = '#a82626';
      ctx.font = 'bold 13px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('⇄', z.x + z.w / 2, z.y + z.h / 2 + 5);
      ctx.restore();
    }
  }

  private drawRails(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.strokeStyle = 'rgba(13, 59, 62, 0.25)';
    ctx.setLineDash([4, 6]);
    ctx.lineWidth = 2;
    for (const p of this.platforms) {
      if (p.kind === 'moving' && p.toX !== undefined && p.toY !== undefined) {
        ctx.beginPath();
        ctx.moveTo(p.startX + p.w / 2, p.startY + p.h / 2);
        ctx.lineTo(p.toX + p.w / 2, p.toY + p.h / 2);
        ctx.stroke();
      }
    }
    for (const s of this.saws) {
      if (s.toX !== undefined && s.toY !== undefined && !s.chaseOnce) {
        ctx.beginPath();
        ctx.moveTo(s.startX, s.startY);
        ctx.lineTo(s.toX, s.toY);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  private drawGhosts(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.fillStyle = 'rgba(13, 59, 62, 0.22)';
    for (const g of this.ghosts) {
      const gx = Math.round(g.x);
      const gy = Math.round(g.y);
      ctx.fillRect(gx - 5, gy - 5, 3, 3);
      ctx.fillRect(gx + 2, gy - 5, 3, 3);
      ctx.fillRect(gx - 2, gy - 2, 4, 4);
      ctx.fillRect(gx - 5, gy + 2, 3, 3);
      ctx.fillRect(gx + 2, gy + 2, 3, 3);
    }
    ctx.restore();
  }

  private drawPlatforms(ctx: CanvasRenderingContext2D): void {
    for (const p of this.platforms) {
      if (!p.active || !p.revealed) continue;

      let ox = 0;
      let oy = 0;
      if (p.shaking) {
        ox = Math.round((Math.random() - 0.5) * 4);
        oy = Math.round((Math.random() - 0.5) * 3);
      }

      const x = Math.round(p.x + ox);
      const y = Math.round(p.y + oy);
      const w = Math.round(p.w);
      const h = Math.round(p.h);

      // Base dark teal block
      ctx.fillStyle = p.kind === 'invisible' ? '#d98a1c' : '#0d3b3e';
      ctx.fillRect(x, y, w, h);

      // Top highlight pixel bevel
      ctx.fillStyle = p.kind === 'invisible' ? '#f5bc5e' : '#1b6469';
      ctx.fillRect(x, y, w, Math.min(4, h));

      // Left subtle highlight
      if (w > 12) {
        ctx.fillStyle = p.kind === 'invisible' ? '#f5bc5e' : '#145357';
        ctx.fillRect(x, y, 2, h);
      }

      // Bottom shadow bevel
      ctx.fillStyle = p.kind === 'invisible' ? '#8c5308' : '#072224';
      ctx.fillRect(x, y + h - Math.min(4, h), w, Math.min(4, h));

      // Pixel brick / tile seams
      ctx.fillStyle = '#092c2e';
      if (p.kind !== 'invisible') {
        for (let bx = x + 32; bx < x + w - 2; bx += 32) {
          ctx.fillRect(bx, y + 4, 2, Math.max(0, h - 8));
        }
        for (let by = y + 32; by < y + h - 2; by += 32) {
          ctx.fillRect(x + 2, by, Math.max(0, w - 4), 2);
        }
      } else {
        // Question mark / kaizo outline
        ctx.fillStyle = '#5c3603';
        ctx.font = 'bold 14px "Silkscreen", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('!', x + w / 2, y + h / 2 + 5);
      }

      // Subtle visual details per trap type
      if (p.kind === 'collapse' && p.hint) {
        ctx.fillStyle = '#072224';
        ctx.fillRect(x + w * 0.28, y + 4, 2, 10);
        ctx.fillRect(x + w * 0.32, y + 10, 6, 2);
        ctx.fillRect(x + w * 0.68, y + 4, 2, 12);
      }
      if (p.kind === 'falling_block') {
        // Subtle angry pixel brow/eyes on crusher block
        ctx.fillStyle = '#072224';
        ctx.fillRect(x + 6, y + h - 14, 6, 6);
        ctx.fillRect(x + w - 12, y + h - 14, 6, 6);
        ctx.fillStyle = '#e0483a';
        ctx.fillRect(x + 8, y + h - 12, 2, 2);
        ctx.fillRect(x + w - 10, y + h - 12, 2, 2);
        // Bottom metallic teeth
        for (let tx = x + 4; tx < x + w - 4; tx += 12) {
          ctx.fillStyle = '#1b6469';
          ctx.fillRect(tx, y + h - 4, 6, 4);
        }
      }
      if (p.kind === 'moving') {
        // Rivets on moving platform
        ctx.fillStyle = '#c9ebd8';
        ctx.fillRect(x + 6, y + Math.floor(h / 2) - 2, 3, 3);
        ctx.fillRect(x + w - 9, y + Math.floor(h / 2) - 2, 3, 3);
      }
      if (p.kind === 'fake_solid') {
        // Almost identical to solid! Tiny subtle pixel dot in corner if observant
        ctx.fillStyle = '#144b4f';
        ctx.fillRect(x + 4, y + 4, 2, 2);
      }
    }
  }

  private drawSpikes(ctx: CanvasRenderingContext2D): void {
    for (const s of this.spikes) {
      if (s.hidden && s.popProgress <= 0.02) continue;
      const dir = s.dir ?? 'up';
      const toothW = 16;
      const isHorizontal = dir === 'left' || dir === 'right';
      const count = Math.max(1, Math.floor((isHorizontal ? s.h : s.w) / toothW));
      const pop = s.hidden ? s.popProgress : 1;

      for (let i = 0; i < count; i++) {
        ctx.save();
        const bodyColor = s.fake ? '#185458' : '#0b2d30';
        const tipColor = s.fake ? '#348085' : '#e0483a';

        if (dir === 'up') {
          const sx = Math.round(s.curX + i * toothW);
          const sh = Math.round(s.h * pop);
          const sy = Math.round(s.curY + (s.h - sh));
          ctx.beginPath();
          ctx.moveTo(sx, sy + sh);
          ctx.lineTo(sx + toothW / 2, sy);
          ctx.lineTo(sx + toothW, sy + sh);
          ctx.closePath();
          ctx.fillStyle = bodyColor;
          ctx.fill();
          // Crimson pixel tip
          ctx.beginPath();
          ctx.moveTo(sx + toothW / 2 - 3, sy + Math.min(sh, 8));
          ctx.lineTo(sx + toothW / 2, sy);
          ctx.lineTo(sx + toothW / 2 + 3, sy + Math.min(sh, 8));
          ctx.closePath();
          ctx.fillStyle = tipColor;
          ctx.fill();
        } else if (dir === 'down') {
          const sx = Math.round(s.curX + i * toothW);
          const sh = Math.round(s.h * pop);
          const sy = Math.round(s.curY);
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx + toothW / 2, sy + sh);
          ctx.lineTo(sx + toothW, sy);
          ctx.closePath();
          ctx.fillStyle = bodyColor;
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(sx + toothW / 2 - 3, sy + sh - Math.min(sh, 8));
          ctx.lineTo(sx + toothW / 2, sy + sh);
          ctx.lineTo(sx + toothW / 2 + 3, sy + sh - Math.min(sh, 8));
          ctx.closePath();
          ctx.fillStyle = tipColor;
          ctx.fill();
        } else if (dir === 'left') {
          const sy = Math.round(s.curY + i * toothW);
          const sw = Math.round(s.w * pop);
          const sx = Math.round(s.curX + (s.w - sw));
          ctx.beginPath();
          ctx.moveTo(sx + sw, sy);
          ctx.lineTo(sx, sy + toothW / 2);
          ctx.lineTo(sx + sw, sy + toothW);
          ctx.closePath();
          ctx.fillStyle = bodyColor;
          ctx.fill();
          ctx.fillStyle = tipColor;
          ctx.fillRect(sx, sy + toothW / 2 - 2, 5, 4);
        } else {
          const sy = Math.round(s.curY + i * toothW);
          const sw = Math.round(s.w * pop);
          const sx = Math.round(s.curX);
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx + sw, sy + toothW / 2);
          ctx.lineTo(sx, sy + toothW);
          ctx.closePath();
          ctx.fillStyle = bodyColor;
          ctx.fill();
          ctx.fillStyle = tipColor;
          ctx.fillRect(sx + sw - 5, sy + toothW / 2 - 2, 5, 4);
        }
        ctx.restore();
      }
    }
  }

  private drawSaws(ctx: CanvasRenderingContext2D): void {
    for (const s of this.saws) {
      ctx.save();
      ctx.translate(Math.round(s.x), Math.round(s.y));
      ctx.rotate(s.angle);
      const teeth = 8;
      ctx.fillStyle = '#0b2d30';
      ctx.beginPath();
      for (let i = 0; i < teeth * 2; i++) {
        const rad = i % 2 === 0 ? s.r : s.r - 6;
        const a = (i * Math.PI) / teeth;
        const x = Math.cos(a) * rad;
        const y = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#e0483a';
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(4, s.r * 0.42), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f3fbf6';
      ctx.fillRect(-3, -3, 6, 6);
      ctx.restore();
    }
  }

  private drawSprings(ctx: CanvasRenderingContext2D): void {
    for (const sp of this.springs) {
      const stretch = sp.bounceTimer > 0.1 ? 8 : 0;
      const x = Math.round(sp.x);
      const y = Math.round(sp.y - stretch);
      // Coils
      ctx.fillStyle = '#0d3b3e';
      ctx.fillRect(x + 4, y + 6, sp.w - 8, 4);
      ctx.fillRect(x + 8, y + 10, sp.w - 16, 4 + stretch);
      // Top bounce cap
      ctx.fillStyle = '#e5a02c';
      ctx.fillRect(x, y, sp.w, 6);
      ctx.fillStyle = '#ffe08a';
      ctx.fillRect(x + 2, y + 1, sp.w - 4, 2);
    }
  }

  private drawCheckpoints(ctx: CanvasRenderingContext2D): void {
    for (const cp of this.checkpoints) {
      const x = Math.round(cp.x);
      const y = Math.round(cp.y);
      // Pole
      ctx.fillStyle = '#0d3b3e';
      ctx.fillRect(x, y - 42, 4, 42);
      // Flag
      const flagColor = cp.triggered && cp.fake ? '#d93838' : cp.triggered ? '#22a669' : '#e5a02c';
      ctx.fillStyle = flagColor;
      ctx.fillRect(x + 4, y - 40, 22, 14);
      ctx.fillStyle = '#f3fbf6';
      if (cp.triggered && cp.fake) {
        ctx.fillRect(x + 9, y - 36, 3, 3);
        ctx.fillRect(x + 17, y - 36, 3, 3);
        ctx.fillRect(x + 10, y - 30, 9, 2);
      } else {
        ctx.fillRect(x + 10, y - 35, 8, 4);
      }
      // Base
      ctx.fillStyle = '#072224';
      ctx.fillRect(x - 4, y - 4, 12, 4);
    }
  }

  private drawDoor(ctx: CanvasRenderingContext2D, x: number, y: number, isFake: boolean, scurrying: boolean): void {
    const dx = Math.round(x);
    const dy = Math.round(y);
    const bob = Math.sin(this.worldAnimTime * 4) * 2;

    // Subtle scurrying legs if troll door is running away!
    if (scurrying) {
      const legShift = Math.sin(this.worldAnimTime * 34) * 5;
      ctx.fillStyle = '#0f1717';
      ctx.fillRect(dx + 8 + legShift, dy + DOOR_H - 2, 5, 10);
      ctx.fillRect(dx + DOOR_W - 13 - legShift, dy + DOOR_H - 2, 5, 10);
    }

    // Outer retro frame
    ctx.fillStyle = isFake ? '#8f2424' : '#0d3b3e';
    ctx.fillRect(dx - 3, dy - 3, DOOR_W + 6, DOOR_H + 3);

    // Amber archway trim
    ctx.fillStyle = isFake ? '#d93838' : '#e5a02c';
    ctx.fillRect(dx, dy, DOOR_W, DOOR_H);

    // Dark doorway interior
    ctx.fillStyle = isFake ? '#2b0909' : '#072224';
    ctx.fillRect(dx + 5, dy + 6, DOOR_W - 10, DOOR_H - 6);

    // Inner glow shimmer
    ctx.fillStyle = isFake ? 'rgba(217,56,56,0.35)' : 'rgba(229,160,44,0.35)';
    ctx.fillRect(dx + 9, dy + 10, DOOR_W - 18, DOOR_H - 12);

    // Doorknob / keyhole
    ctx.fillStyle = '#f3fbf6';
    ctx.fillRect(dx + DOOR_W - 11, dy + 26, 4, 4);

    // Tiny pixel beckoning arrow above door
    if (!isFake && !scurrying) {
      ctx.fillStyle = '#0d3b3e';
      const ay = Math.round(dy - 14 + bob);
      ctx.fillRect(dx + DOOR_W / 2 - 2, ay, 4, 6);
      ctx.fillRect(dx + DOOR_W / 2 - 6, ay + 4, 12, 2);
      ctx.fillRect(dx + DOOR_W / 2 - 4, ay + 6, 8, 2);
      ctx.fillRect(dx + DOOR_W / 2 - 2, ay + 8, 4, 2);
    }
  }

  private drawPlayer(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    facing: 1 | -1,
    gravDir: 1 | -1,
    sx: number,
    sy: number,
    runCycle: number,
    panic: boolean
  ): void {
    ctx.save();
    const cx = x + PLAYER_W / 2;
    const pivotY = gravDir === 1 ? y + PLAYER_H : y;
    ctx.translate(Math.round(cx), Math.round(pivotY));
    ctx.scale(sx, sy * gravDir);

    const w = PLAYER_W;
    const h = PLAYER_H;
    const bx = -w / 2;
    const by = -h;

    // Tiny crimson devil horns on top of head
    ctx.fillStyle = '#d93838';
    ctx.fillRect(bx + 3, by - 4, 4, 4);
    ctx.fillRect(bx + w - 7, by - 4, 4, 4);

    // Double jump indicator dot floating behind player when available
    if (this.mode === 'PLAYING' && this.level.doubleJump && this.hasDoubleJump && !this.onGround) {
      ctx.fillStyle = '#e5a02c';
      ctx.fillRect(-facing * 15, by + 10, 4, 4);
    }

    // Reverse control warning icon above head
    if (this.mode === 'PLAYING' && this.reversedControls) {
      ctx.fillStyle = '#d93838';
      ctx.font = 'bold 12px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('⇄', 0, by - 10);
    }

    // Black pixel body
    ctx.fillStyle = '#0f1717';
    ctx.fillRect(bx, by, w, h - 6);

    // Legs (animated!)
    const swing = Math.sin(runCycle * 2.2) * 3.5;
    ctx.fillRect(bx + 3 + swing, by + h - 6, 5, 6);
    ctx.fillRect(bx + w - 8 - swing, by + h - 6, 5, 6);

    // Cute white eyes (blink or panic!)
    const isBlinking = this.blinkTimer <= 0 && !panic;
    const eyeShift = facing * 2;
    const eyeY = by + 7;
    const eyeH = isBlinking ? 2 : panic ? 8 : 6;
    ctx.fillStyle = '#f3fbf6';
    ctx.fillRect(bx + 4 + eyeShift, eyeY, 5, eyeH);
    ctx.fillRect(bx + 12 + eyeShift, eyeY, 5, eyeH);

    // Pupils
    if (!isBlinking) {
      ctx.fillStyle = '#0f1717';
      const pupilShift = facing === 1 ? 2 : 0;
      ctx.fillRect(bx + 4 + eyeShift + pupilShift, eyeY + (panic ? 3 : 2), 2, 3);
      ctx.fillRect(bx + 12 + eyeShift + pupilShift, eyeY + (panic ? 3 : 2), 2, 3);
    }

    ctx.restore();
  }

  private drawParticles(ctx: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      const alpha = Math.max(0, 1 - p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x - p.size / 2), Math.round(p.y - p.size / 2), p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  private drawFloats(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.font = 'bold 14px "Silkscreen", "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    for (const f of this.floats) {
      const alpha = Math.max(0, 1 - f.life / f.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#eaf7f0';
      ctx.fillText(f.text, Math.round(f.x) + 1, Math.round(f.y) + 1);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, Math.round(f.x), Math.round(f.y));
    }
    ctx.restore();
  }

  // Live animated background scene on Title Screen
  private renderTitleDemo(ctx: CanvasRenderingContext2D): void {
    const floorY = 416;

    // Ground platforms with gap
    ctx.fillStyle = '#0d3b3e';
    ctx.fillRect(0, floorY, 416, 96);
    ctx.fillRect(512, floorY, 448, 96);
    ctx.fillStyle = '#1b6469';
    ctx.fillRect(0, floorY, 416, 4);
    ctx.fillRect(512, floorY, 448, 4);

    // Decorative left wall & ceiling accent blocks
    ctx.fillStyle = '#0d3b3e';
    ctx.fillRect(0, 0, 32, floorY);
    ctx.fillRect(928, 0, 32, floorY);
    ctx.fillRect(240, 260, 96, 24);
    ctx.fillStyle = '#1b6469';
    ctx.fillRect(240, 260, 96, 4);

    // Spikes inside pit and near right side
    for (let i = 0; i < 6; i++) {
      const sx = 416 + i * 16;
      ctx.beginPath();
      ctx.moveTo(sx, floorY + 32);
      ctx.lineTo(sx + 8, floorY + 12);
      ctx.lineTo(sx + 16, floorY + 32);
      ctx.closePath();
      ctx.fillStyle = '#0b2d30';
      ctx.fill();
      ctx.fillStyle = '#e0483a';
      ctx.fillRect(sx + 6, floorY + 12, 4, 6);
    }

    // Animated looping player jumping over pit
    const loop = this.demoT % 4.5;
    let dx = 110 + (loop / 4.5) * 660;
    let dy = floorY - PLAYER_H;
    let face: 1 | -1 = 1;
    let panic = false;
    if (loop > 1.75 && loop < 2.65) {
      const jt = (loop - 1.75) / 0.9;
      dy -= Math.sin(jt * Math.PI) * 96;
    }
    if (loop > 3.1 && loop < 3.9) {
      this.demoDoorShift = Math.min(82, (loop - 3.1) * 180);
      panic = true;
    } else if (loop >= 3.9) {
      this.demoDoorShift = 82;
    } else {
      this.demoDoorShift = 0;
    }

    // Cheeky door that runs away slightly on demo!
    const doorX = 760 + this.demoDoorShift;
    this.drawDoor(ctx, doorX, floorY - DOOR_H, false, loop > 3.1 && loop < 3.55);

    // Demo spikes popping slightly
    const pop = loop > 1.2 && loop < 2.4 ? Math.min(1, (loop - 1.2) * 5) : 0;
    if (pop > 0) {
      const sh = Math.round(28 * pop);
      const sx = 280;
      const sy = floorY - sh;
      ctx.beginPath();
      ctx.moveTo(sx, floorY);
      ctx.lineTo(sx + 8, sy);
      ctx.lineTo(sx + 16, floorY);
      ctx.closePath();
      ctx.fillStyle = '#0b2d30';
      ctx.fill();
      ctx.fillStyle = '#e0483a';
      ctx.fillRect(sx + 6, sy, 4, 6);
    }

    if (dx > WORLD_WIDTH - 90) face = -1;
    this.drawPlayer(ctx, dx, dy, face, 1, 1, 1, this.demoT * 8, panic);
  }
}
