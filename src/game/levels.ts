import { LEVELS_21_105 } from './levelPacks';
import { LevelDef, PlatformDef, SpikeDef, WORLD_HEIGHT, WORLD_WIDTH } from './types';

const FLOOR_Y = 416;
const DOOR_H = 48;
const PLAYER_H = 28;

const wallL = (): PlatformDef => ({ x: 0, y: 0, w: 32, h: WORLD_HEIGHT, kind: 'solid' });
const wallR = (): PlatformDef => ({ x: WORLD_WIDTH - 32, y: 0, w: 32, h: WORLD_HEIGHT, kind: 'solid' });
const ceil = (h = 32): PlatformDef => ({ x: 0, y: 0, w: WORLD_WIDTH, h, kind: 'solid' });
const solid = (x: number, y: number, w: number, h: number): PlatformDef => ({ x, y, w, h, kind: 'solid' });
const spUp = (x: number, y: number, w = 32, h = 24, extra?: Partial<SpikeDef>): SpikeDef => ({
  x,
  y: y - h,
  w,
  h,
  dir: 'up',
  ...extra,
});
const spDown = (x: number, y: number, w = 32, h = 24, extra?: Partial<SpikeDef>): SpikeDef => ({
  x,
  y,
  w,
  h,
  dir: 'down',
  ...extra,
});

// Handcrafted iconic levels 1–20
const LEVELS_1_20: LevelDef[] = [
  // Level 1: Easy tutorial
  {
    id: 1,
    name: 'First Steps',
    tier: 'Tutorial',
    hintText: 'WALK TO THE DOOR. SIMPLE, RIGHT?',
    spawn: { x: 84, y: FLOOR_Y - PLAYER_H },
    door: { x: 836, y: FLOOR_Y - DOOR_H },
    platforms: [
      wallL(),
      wallR(),
      solid(32, FLOOR_Y, 896, 96),
      solid(416, FLOOR_Y - 56, 128, 56),
    ],
    spikes: [],
  },

  // Level 2: First classic disappearing floor!
  {
    id: 2,
    name: 'Watch Your Step',
    tier: 'Basic',
    hintText: 'TRUST NOTHING.',
    spawn: { x: 84, y: FLOOR_Y - PLAYER_H },
    door: { x: 836, y: FLOOR_Y - DOOR_H },
    platforms: [
      wallL(),
      wallR(),
      solid(32, FLOOR_Y, 340, 96),
      {
        x: 372,
        y: FLOOR_Y,
        w: 112,
        h: 96,
        kind: 'disappear',
        triggerX: 356,
        triggerY: FLOOR_Y - 64,
        triggerW: 64,
        triggerH: 80,
        delay: 0.09,
      },
      solid(484, FLOOR_Y, 444, 96),
    ],
    spikes: [],
  },

  // Level 3: Surprise popup spikes
  {
    id: 3,
    name: 'Sharp Surprise',
    tier: 'Basic',
    spawn: { x: 84, y: FLOOR_Y - PLAYER_H },
    door: { x: 836, y: FLOOR_Y - DOOR_H },
    platforms: [wallL(), wallR(), solid(32, FLOOR_Y, 896, 96)],
    spikes: [
      spUp(340, FLOOR_Y, 32, 24),
      spUp(560, FLOOR_Y, 32, 26, {
        hidden: true,
        triggerX: 500,
        triggerY: FLOOR_Y - 88,
        triggerW: 110,
        triggerH: 96,
        popSpeed: 360,
      }),
    ],
  },

  // Level 4: Troll door scoots away!
  {
    id: 4,
    name: 'Runaway Exit',
    tier: 'Basic',
    spawn: { x: 84, y: FLOOR_Y - PLAYER_H },
    door: {
      x: 680,
      y: FLOOR_Y - DOOR_H,
      moves: [
        {
          triggerX: 590,
          triggerY: 280,
          triggerW: 110,
          triggerH: 150,
          toX: 848,
          toY: FLOOR_Y - DOOR_H,
          speed: 320,
          message: 'NOPE!',
        },
      ],
    },
    platforms: [wallL(), wallR(), solid(32, FLOOR_Y, 896, 96)],
    spikes: [
      spUp(320, FLOOR_Y, 48, 24),
      spUp(768, FLOOR_Y, 32, 24, {
        hidden: true,
        triggerX: 720,
        triggerY: FLOOR_Y - 80,
        triggerW: 90,
        triggerH: 96,
        popSpeed: 400,
      }),
    ],
  },

  // Level 5: Collapsing bridge
  {
    id: 5,
    name: 'Shaky Bridge',
    tier: 'Basic',
    spawn: { x: 80, y: FLOOR_Y - PLAYER_H },
    door: { x: 836, y: FLOOR_Y - DOOR_H },
    platforms: [
      wallL(),
      wallR(),
      solid(32, FLOOR_Y, 180, 96),
      { x: 244, y: FLOOR_Y, w: 96, h: 24, kind: 'collapse', delay: 0.28, hint: true },
      { x: 372, y: FLOOR_Y - 24, w: 96, h: 24, kind: 'collapse', delay: 0.28, hint: true },
      { x: 500, y: FLOOR_Y - 48, w: 96, h: 24, kind: 'collapse', delay: 0.28, hint: true },
      { x: 628, y: FLOOR_Y - 24, w: 96, h: 24, kind: 'collapse', delay: 0.28, hint: true },
      solid(756, FLOOR_Y, 172, 96),
    ],
    spikes: [],
  },

  // Level 6: Dropping ceiling block
  {
    id: 6,
    name: 'Heads Up',
    tier: 'Basic',
    spawn: { x: 80, y: FLOOR_Y - PLAYER_H },
    door: { x: 836, y: FLOOR_Y - DOOR_H },
    platforms: [
      wallL(),
      wallR(),
      ceil(32),
      solid(32, FLOOR_Y, 896, 96),
      {
        x: 340,
        y: 32,
        w: 80,
        h: 72,
        kind: 'falling_block',
        toY: FLOOR_Y - 72,
        speed: 640,
        triggerX: 320,
        triggerY: 160,
        triggerW: 120,
        triggerH: 260,
        delay: 0.08,
        deadlyOnFall: true,
        returnDelay: 1.1,
      },
      {
        x: 610,
        y: 32,
        w: 80,
        h: 72,
        kind: 'falling_block',
        toY: FLOOR_Y - 72,
        speed: 700,
        triggerX: 590,
        triggerY: 160,
        triggerW: 120,
        triggerH: 260,
        delay: 0.06,
        deadlyOnFall: true,
        returnDelay: 1.1,
      },
    ],
    spikes: [spUp(492, FLOOR_Y, 32, 24)],
  },

  // Level 7: Kaizo invisible bump block
  {
    id: 7,
    name: 'Air Brick',
    tier: 'Basic',
    spawn: { x: 80, y: FLOOR_Y - PLAYER_H },
    door: { x: 836, y: FLOOR_Y - DOOR_H },
    platforms: [
      wallL(),
      wallR(),
      solid(32, FLOOR_Y, 240, 96),
      solid(368, FLOOR_Y, 224, 96),
      solid(688, FLOOR_Y, 240, 96),
      { x: 300, y: FLOOR_Y - 116, w: 32, h: 32, kind: 'invisible' },
      { x: 620, y: FLOOR_Y - 116, w: 32, h: 32, kind: 'invisible' },
    ],
    spikes: [
      spUp(272, FLOOR_Y + 48, 96, 24),
      spUp(592, FLOOR_Y + 48, 96, 24),
    ],
  },

  // Level 8: Fake checkpoint!
  {
    id: 8,
    name: 'Free Checkpoint',
    tier: 'Basic',
    spawn: { x: 80, y: FLOOR_Y - PLAYER_H },
    door: { x: 836, y: FLOOR_Y - DOOR_H },
    platforms: [
      wallL(),
      wallR(),
      solid(32, FLOOR_Y, 400, 96),
      { id: 'lvl8_drop', x: 432, y: FLOOR_Y, w: 96, h: 96, kind: 'collapse', delay: 0.12, hint: true },
      solid(528, FLOOR_Y, 400, 96),
    ],
    checkpoints: [
      {
        x: 468,
        y: FLOOR_Y,
        fake: true,
        trollAction: 'collapse_floor',
        targetIds: ['lvl8_drop'],
      },
    ],
    spikes: [
      spUp(240, FLOOR_Y, 32, 24),
      spUp(672, FLOOR_Y, 32, 24, { hidden: true, popSpeed: 390 }),
    ],
  },

  // Level 9: Fake solid floor & real gap
  {
    id: 9,
    name: 'Hollow Ground',
    tier: 'Basic',
    spawn: { x: 80, y: FLOOR_Y - PLAYER_H },
    door: { x: 836, y: FLOOR_Y - DOOR_H },
    platforms: [
      wallL(),
      wallR(),
      solid(32, FLOOR_Y, 220, 96),
      { x: 252, y: FLOOR_Y, w: 96, h: 96, kind: 'fake_solid' },
      solid(348, FLOOR_Y, 180, 96),
      { x: 528, y: FLOOR_Y, w: 96, h: 96, kind: 'fake_solid' },
      solid(624, FLOOR_Y, 304, 96),
    ],
    spikes: [],
  },

  // Level 10: Moving wall ambush
  {
    id: 10,
    name: 'Closing In',
    tier: 'Basic',
    spawn: { x: 80, y: FLOOR_Y - PLAYER_H },
    door: { x: 840, y: FLOOR_Y - DOOR_H },
    platforms: [
      wallL(),
      wallR(),
      solid(32, FLOOR_Y, 896, 96),
      {
        x: 540,
        y: FLOOR_Y - 196,
        w: 44,
        h: 112,
        kind: 'moving_wall',
        toX: 540,
        toY: FLOOR_Y - 112,
        speed: 420,
        triggerX: 430,
        triggerY: 220,
        triggerW: 120,
        triggerH: 200,
      },
      solid(448, FLOOR_Y - 56, 64, 20),
      solid(664, FLOOR_Y - 56, 80, 20),
    ],
    spikes: [
      spUp(272, FLOOR_Y, 32, 24),
      spUp(704, FLOOR_Y, 32, 24, { hidden: true, popSpeed: 400 }),
    ],
  },

  // Level 11: Intro to Double Jump!
  {
    id: 11,
    name: 'Twice as High',
    tier: 'Tricky',
    doubleJump: true,
    hintText: 'DOUBLE JUMP ENABLED — PRESS JUMP AGAIN MID-AIR!',
    spawn: { x: 80, y: FLOOR_Y - PLAYER_H },
    door: { x: 828, y: 184 - DOOR_H },
    platforms: [
      wallL(),
      wallR(),
      solid(32, FLOOR_Y, 200, 96),
      solid(320, 320, 128, 24),
      solid(532, 250, 128, 24),
      solid(740, 184, 188, 24),
      solid(232, WORLD_HEIGHT - 16, 696, 16),
    ],
    spikes: [
      spUp(232, WORLD_HEIGHT - 16, 696, 26),
      spUp(580, 250, 32, 22, { hidden: true, popSpeed: 390 }),
    ],
  },

  // Level 12: Spike wave chase
  {
    id: 12,
    name: 'Teeth Wave',
    tier: 'Tricky',
    spawn: { x: 80, y: FLOOR_Y - PLAYER_H },
    door: { x: 840, y: FLOOR_Y - DOOR_H },
    platforms: [
      wallL(),
      wallR(),
      solid(32, FLOOR_Y, 896, 96),
      solid(340, FLOOR_Y - 72, 96, 20),
      solid(560, FLOOR_Y - 72, 96, 20),
    ],
    spikes: [
      spUp(220, FLOOR_Y, 48, 26, { hidden: true, triggerX: 160, triggerY: 300, triggerW: 120, triggerH: 130, popSpeed: 380 }),
      spUp(380, FLOOR_Y, 48, 26, { hidden: true, triggerX: 300, triggerY: 300, triggerW: 120, triggerH: 130, popSpeed: 400 }),
      spUp(520, FLOOR_Y, 48, 26, { hidden: true, triggerX: 460, triggerY: 300, triggerW: 120, triggerH: 130, popSpeed: 420 }),
      spUp(680, FLOOR_Y, 48, 26, { hidden: true, triggerX: 600, triggerY: 300, triggerW: 120, triggerH: 130, popSpeed: 440 }),
    ],
  },

  // Level 13: Moving platform express
  {
    id: 13,
    name: 'Shifting Ride',
    tier: 'Tricky',
    spawn: { x: 76, y: FLOOR_Y - PLAYER_H },
    door: { x: 840, y: FLOOR_Y - DOOR_H },
    platforms: [
      wallL(),
      wallR(),
      solid(32, FLOOR_Y, 160, 96),
      {
        x: 224,
        y: FLOOR_Y - 12,
        w: 96,
        h: 22,
        kind: 'moving',
        toX: 424,
        toY: FLOOR_Y - 12,
        speed: 125,
        pingPong: true,
        startTriggered: true,
      },
      {
        x: 560,
        y: FLOOR_Y - 64,
        w: 96,
        h: 22,
        kind: 'moving',
        toX: 560,
        toY: FLOOR_Y - 8,
        speed: 95,
        pingPong: true,
        startTriggered: true,
      },
      solid(736, FLOOR_Y, 192, 96),
      solid(192, WORLD_HEIGHT - 16, 544, 16),
    ],
    spikes: [
      spUp(192, WORLD_HEIGHT - 16, 544, 24),
      spDown(340, 260, 48, 24),
    ],
  },

  // Level 14: Door bounces UP!
  {
    id: 14,
    name: 'Sky Escape',
    tier: 'Tricky',
    doubleJump: true,
    spawn: { x: 80, y: FLOOR_Y - PLAYER_H },
    door: {
      x: 828,
      y: FLOOR_Y - DOOR_H,
      moves: [
        {
          triggerX: 740,
          triggerY: 300,
          triggerW: 120,
          triggerH: 130,
          toX: 828,
          toY: 200 - DOOR_H,
          speed: 420,
          message: 'NOPE!',
        },
      ],
    },
    platforms: [
      wallL(),
      wallR(),
      solid(32, FLOOR_Y, 896, 96),
      solid(780, 200, 148, 22),
      solid(610, 290, 112, 22),
    ],
    spikes: [
      spUp(290, FLOOR_Y, 48, 24),
      spUp(490, FLOOR_Y, 48, 24, { hidden: true, popSpeed: 400 }),
    ],
  },

  // Level 15: Falling anvils + spikes
  {
    id: 15,
    name: 'Heavy Metal',
    tier: 'Tricky',
    spawn: { x: 76, y: FLOOR_Y - PLAYER_H },
    door: { x: 840, y: FLOOR_Y - DOOR_H },
    platforms: [
      wallL(),
      wallR(),
      ceil(32),
      solid(32, FLOOR_Y, 896, 96),
      {
        x: 240, y: 32, w: 68, h: 64, kind: 'falling_block', toY: FLOOR_Y - 64, speed: 680,
        triggerX: 224, triggerY: 120, triggerW: 100, triggerH: 300, delay: 0.08, deadlyOnFall: true, returnDelay: 1.0,
      },
      {
        x: 420, y: 32, w: 68, h: 64, kind: 'falling_block', toY: FLOOR_Y - 64, speed: 700,
        triggerX: 404, triggerY: 120, triggerW: 100, triggerH: 300, delay: 0.07, deadlyOnFall: true, returnDelay: 1.0,
      },
      {
        x: 600, y: 32, w: 68, h: 64, kind: 'falling_block', toY: FLOOR_Y - 64, speed: 720,
        triggerX: 584, triggerY: 120, triggerW: 100, triggerH: 300, delay: 0.06, deadlyOnFall: true, returnDelay: 1.0,
      },
    ],
    spikes: [
      spUp(348, FLOOR_Y, 32, 22),
      spUp(528, FLOOR_Y, 32, 22, { hidden: true, popSpeed: 400 }),
      spUp(720, FLOOR_Y, 32, 22),
    ],
  },

  // Level 16: First Gravity Flip!
  {
    id: 16,
    name: 'Ceiling Walk',
    tier: 'Tricky',
    hintText: 'GRAVITY ZONE AHEAD — WALK ON THE CEILING!',
    spawn: { x: 80, y: FLOOR_Y - PLAYER_H },
    door: { x: 840, y: FLOOR_Y - DOOR_H },
    gravityZones: [
      { x: 256, y: 48, w: 64, h: FLOOR_Y - 48, dir: -1, visible: true },
      { x: 640, y: 48, w: 64, h: FLOOR_Y - 48, dir: 1, visible: true },
    ],
    platforms: [
      wallL(),
      wallR(),
      ceil(48),
      solid(32, FLOOR_Y, 896, 96),
      solid(448, 48, 48, 64),
    ],
    spikes: [
      spUp(320, FLOOR_Y, 320, 26),
      spDown(740, 48, 64, 24),
    ],
  },

  // Level 17: Spinning saw blade intro
  {
    id: 17,
    name: 'Buzz Saw',
    tier: 'Tricky',
    spawn: { x: 76, y: FLOOR_Y - PLAYER_H },
    door: { x: 840, y: FLOOR_Y - DOOR_H },
    platforms: [wallL(), wallR(), solid(32, FLOOR_Y, 896, 96)],
    spikes: [spUp(456, FLOOR_Y, 48, 22)],
    saws: [
      { x: 280, y: 270, r: 20, toX: 280, toY: 392, speed: 120 },
      { x: 640, y: 392, r: 20, toX: 640, toY: 260, speed: 135 },
    ],
  },

  // Level 18: Fake door decoy!
  {
    id: 18,
    name: 'Imposter Door',
    tier: 'Tricky',
    doubleJump: true,
    spawn: { x: 80, y: FLOOR_Y - PLAYER_H },
    door: { x: 468, y: 212 - DOOR_H },
    fakeDoors: [{ x: 840, y: FLOOR_Y - DOOR_H, fake: true }],
    platforms: [
      wallL(),
      wallR(),
      solid(32, FLOOR_Y, 896, 96),
      solid(240, 310, 112, 22),
      solid(412, 212, 148, 22),
      solid(616, 310, 112, 22),
    ],
    spikes: [
      spUp(340, FLOOR_Y, 48, 22),
      spUp(580, FLOOR_Y, 48, 22, { hidden: true, popSpeed: 400 }),
    ],
  },

  // Level 19: Spring launch into careful gap
  {
    id: 19,
    name: 'Boing!',
    tier: 'Tricky',
    spawn: { x: 80, y: FLOOR_Y - PLAYER_H },
    door: { x: 836, y: 268 - DOOR_H },
    platforms: [
      wallL(),
      wallR(),
      ceil(32),
      solid(32, FLOOR_Y, 200, 96),
      solid(320, 268, 128, 24),
      solid(560, 268, 112, 24),
      solid(760, 268, 168, 24),
      solid(232, WORLD_HEIGHT - 16, 696, 16),
    ],
    springs: [
      { x: 184, y: FLOOR_Y - 14, w: 32, power: 750 },
    ],
    spikes: [
      spUp(232, WORLD_HEIGHT - 16, 696, 26),
      spDown(240, 32, 112, 26),
      spUp(596, 268, 32, 22, { hidden: true, popSpeed: 380 }),
    ],
  },

  // Level 20: Chapter 1 mini-boss combo!
  {
    id: 20,
    name: 'Mini Devil',
    tier: 'Tricky',
    doubleJump: true,
    spawn: { x: 76, y: FLOOR_Y - PLAYER_H },
    door: {
      x: 840,
      y: FLOOR_Y - DOOR_H,
      moves: [
        {
          triggerX: 770,
          triggerY: 310,
          triggerW: 110,
          triggerH: 130,
          toX: 466,
          toY: 224 - DOOR_H,
          speed: 440,
          message: 'SIKE!',
        },
      ],
    },
    platforms: [
      wallL(),
      wallR(),
      solid(32, FLOOR_Y, 220, 96),
      { x: 284, y: FLOOR_Y, w: 96, h: 24, kind: 'collapse', delay: 0.28, hint: true },
      solid(412, FLOOR_Y, 148, 96),
      { x: 592, y: FLOOR_Y, w: 96, h: 24, kind: 'disappear', delay: 0.14 },
      solid(720, FLOOR_Y, 208, 96),
      solid(408, 224, 148, 22),
      solid(252, WORLD_HEIGHT - 16, 160, 16),
      solid(560, WORLD_HEIGHT - 16, 160, 16),
    ],
    spikes: [
      spUp(252, WORLD_HEIGHT - 16, 160, 24),
      spUp(560, WORLD_HEIGHT - 16, 160, 24),
      spUp(468, FLOOR_Y, 32, 24, { hidden: true, popSpeed: 400 }),
    ],
    saws: [
      { x: 640, y: 240, r: 16, toX: 640, toY: 375, speed: 120 },
    ],
  },
];

export const LEVELS: LevelDef[] = [...LEVELS_1_20, ...LEVELS_21_105];
export const TOTAL_LEVELS = LEVELS.length;
