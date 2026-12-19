import {
  CheckpointDef,
  DoorDef,
  GravityZoneDef,
  LevelDef,
  PlatformDef,
  ReverseZoneDef,
  SawDef,
  SpikeDef,
  SpringDef,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './types';

// Floor & border helpers (pixel coordinates aligned to 32px grid)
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

// Deterministic hash for tasteful variation without randomness bugs
function pick(seed: number, mod: number): number {
  const v = Math.abs(Math.sin(seed * 12.9898 + 78.233) * 43758.5453);
  return Math.floor((v - Math.floor(v)) * mod);
}

function getTier(id: number): LevelDef['tier'] {
  if (id <= 40) return 'Troll';
  if (id <= 60) return 'Advanced';
  if (id <= 80) return 'Extreme';
  if (id <= 100) return 'Devil';
  return 'Encore';
}

const NAMES_21_105: string[] = [
  // 21-40: Difficult troll challenges
  'Trust Issues', 'Step Carefully', 'Almost There', 'Second Guess', 'The Big Slide',
  'Mind the Gap', 'Heavy Roof', 'Sneaky Floor', 'Upside Down', 'Double Trouble',
  'Fake Hope', 'Door Dash', 'Loose Tiles', 'Jump Bait', 'Low Clearance',
  'Saw Corridor', 'Spring Trap', 'Backtrack', 'Shaky Ground', 'Troll Gate',
  // 41-60: Advanced traps and puzzles
  'Flip & Run', 'Mirror Walk', 'Twin Doors', 'Falling Sky', 'Crush Hour',
  'Paper Bridge', 'Hidden Teeth', 'Echo Jump', 'Saw Dance', 'Blind Leap',
  'Trap Stair', 'Switcheroo', 'Wrong Way', 'Ceiling Crawl', 'Sky Islands',
  'Panic Button', 'Ghost Flag', 'Tight Squeeze', 'Gravity Maze', 'Door Roulette',
  // 61-80: Extremely difficult levels
  'Devil Sprint', 'Razor Alley', 'Sky Fall', 'Triple Fake', 'Blade Runner',
  'Flip Flop', 'Broken Floor', 'Iron Rain', 'Needle Hop', 'Zero Margin',
  'Mean Doors', 'Spike Wave', 'Speed Check', 'Wall Slam', 'Chaos Bridge',
  'Gravity Pit', 'Dark Humor', 'Double Bluff', 'Final Exam', 'No Mercy',
  // 81-100: Impossible devil challenges
  'Hellway', 'Mad House', 'Pure Spite', 'Trap Symphony', 'Cursed Door',
  'Saw Storm', 'Floor Is Gone', 'Gravity Hell', 'Trickster', 'Pixel Perfect',
  'Deceit', 'Doom Drop', 'Reverse Curse', 'Iron Jaws', 'Devil Jump',
  'Shatter Run', 'Last Laugh', 'The Gauntlet', 'Almost God', "Devil's Throne",
  // 101-105: Bonus Encore
  'Encore I: Echo', 'Encore II: Flip', 'Encore III: Rush', 'Encore IV: Bluff', 'Encore V: Legend',
];

function buildArchetypeLevel(id: number): LevelDef {
  const idx = id - 21;
  const name = NAMES_21_105[idx] ?? `Challenge ${id}`;
  const tier = getTier(id);
  const diff = Math.min(1, (id - 20) / 85); // 0..1 difficulty scale

  // Select archetype ensuring neighbors are always visually & mechanically distinct
  const arch = (id * 3 + Math.floor(id / 7)) % 14;

  const platforms: PlatformDef[] = [wallL(), wallR()];
  const spikes: SpikeDef[] = [];
  const saws: SawDef[] = [];
  const springs: SpringDef[] = [];
  const checkpoints: CheckpointDef[] = [];
  const gravityZones: GravityZoneDef[] = [];
  const reverseZones: ReverseZoneDef[] = [];
  const fakeDoors: DoorDef[] = [];
  let spawn = { x: 64, y: FLOOR_Y - PLAYER_H };
  let door: DoorDef = { x: 856, y: FLOOR_Y - DOOR_H };
  let doubleJump = false;
  let startGravity: 1 | -1 = 1;
  let startReversed = false;

  const v = pick(id, 4); // variation offset 0..3

  switch (arch) {
    case 0: {
      // Disappearing floor wave + popup spikes
      platforms.push(solid(32, FLOOR_Y, 128, 96));
      let x = 160;
      const segs = 5 + (diff > 0.5 ? 1 : 0);
      const segW = 96;
      const gapW = 32;
      for (let i = 0; i < segs; i++) {
        const yOff = (i % 2 === 0 ? 0 : -28 - (v % 2) * 16);
        const py = FLOOR_Y + yOff;
        const isCollapse = (i + id) % 2 === 0;
        if (isCollapse) {
          platforms.push({
            x,
            y: py,
            w: segW,
            h: 24,
            kind: 'collapse',
            delay: Math.max(0.16, 0.34 - diff * 0.14),
            hint: true,
          });
        } else {
          platforms.push({
            x,
            y: py,
            w: segW,
            h: 24,
            kind: 'disappear',
            triggerX: x + 16,
            triggerY: py - 80,
            triggerW: 48,
            triggerH: 96,
            delay: Math.max(0.08, 0.18 - diff * 0.08),
          });
        }
        if (i === 1 || i === 3) {
          spikes.push(spUp(x + 32, py, 32, 22, { hidden: true, triggerX: x - 12, triggerY: py - 70, triggerW: 72, triggerH: 86, popSpeed: 380 }));
        }
        x += segW + gapW;
      }
      platforms.push(solid(Math.min(820, x - 16), FLOOR_Y, WORLD_WIDTH - Math.min(820, x - 16), 96));
      door = {
        x: 862,
        y: FLOOR_Y - DOOR_H,
        moves: [
          { triggerX: 790, triggerY: 260, triggerW: 110, triggerH: 180, toX: 820, toY: FLOOR_Y - 124, instant: false, speed: 360, message: 'HOP!' },
        ],
      };
      // Step-up box so player can always reach shifted door
      platforms.push(solid(740, FLOOR_Y - 56, 56, 20));
      platforms.push(solid(808, FLOOR_Y - 76, 88, 20));
      if (door.moves) {
        door.moves[0].toX = 836;
        door.moves[0].toY = FLOOR_Y - 76 - DOOR_H;
      }
      break;
    }

    case 1: {
      // Gravity Flip Corridor!
      platforms.push(ceil(48));
      platforms.push(solid(32, FLOOR_Y, 900, 96));
      const flip1 = 230 + v * 16;
      const flip2 = 540 + (v % 3) * 20;
      gravityZones.push({ x: flip1, y: 48, w: 64, h: FLOOR_Y - 48, dir: -1, visible: true });
      gravityZones.push({ x: flip2, y: 48, w: 64, h: FLOOR_Y - 48, dir: 1, visible: true });
      // Floor spikes under inverted zone
      spikes.push(spUp(flip1 + 64, FLOOR_Y, flip2 - flip1 - 64, 26));
      // Ceiling spikes where you shouldn't jump early
      spikes.push(spDown(flip1 - 96, 48, 64, 24));
      spikes.push(spDown(flip2 + 76, 48, 96, 24));
      // Ceiling obstacle block inside flipped section
      platforms.push(solid(flip1 + 148, 48, 48, 86));
      // Falling ceiling block near finish
      platforms.push({
        x: 720,
        y: 48,
        w: 64,
        h: 72,
        kind: 'falling_block',
        toY: FLOOR_Y - 72,
        speed: 620 + diff * 180,
        triggerX: 690,
        triggerY: 160,
        triggerW: 96,
        triggerH: 260,
        delay: 0.08,
        deadlyOnFall: true,
        returnDelay: 1.1,
      });
      if (diff > 0.45) {
        spikes.push(spUp(640, FLOOR_Y, 32, 22, { hidden: true, popSpeed: 420 }));
      }
      door = { x: 856, y: FLOOR_Y - DOOR_H };
      break;
    }

    case 2: {
      // Kaizo Invisible Blocks + Moving Door
      platforms.push(solid(32, FLOOR_Y, 210, 96));
      platforms.push(solid(320, FLOOR_Y, 170, 96));
      platforms.push(solid(580, FLOOR_Y, 140, 96));
      platforms.push(solid(800, FLOOR_Y, 130, 96));
      // Spikes in pits
      spikes.push(spUp(242, FLOOR_Y + 48, 78, 24));
      spikes.push(spUp(490, FLOOR_Y + 48, 90, 24));
      spikes.push(spUp(720, FLOOR_Y + 48, 80, 24));
      // Invisible troll blocks placed high enough to bonk rushed jumps
      platforms.push({ x: 256, y: FLOOR_Y - 118, w: 32, h: 32, kind: 'invisible' });
      platforms.push({ x: 516, y: FLOOR_Y - 122, w: 32, h: 32, kind: 'invisible' });
      if (diff > 0.3) {
        platforms.push({ x: 742, y: FLOOR_Y - 116, w: 32, h: 32, kind: 'invisible' });
      }
      // Subtle floor popup spike on middle island
      spikes.push(spUp(388, FLOOR_Y, 32, 22, { hidden: true, popSpeed: 390, triggerX: 350, triggerY: FLOOR_Y - 72, triggerW: 80, triggerH: 80 }));
      // Fake block overhead
      platforms.push({ x: 608, y: FLOOR_Y - 140, w: 48, h: 24, kind: 'fake_solid' });
      door = {
        x: 846,
        y: FLOOR_Y - DOOR_H,
        moves: [
          { triggerX: 790, triggerY: 310, triggerW: 90, triggerH: 120, toX: 380, toY: FLOOR_Y - DOOR_H, speed: 460 + diff * 140, message: 'BACK!' },
        ],
      };
      break;
    }

    case 3: {
      // Double Jump Vertical Tower & Saw Weave
      doubleJump = true;
      platforms.push(solid(32, FLOOR_Y, 200, 96));
      // Stepped platforms going up and across
      const steps = [
        { x: 230, y: 344, w: 96 },
        { x: 410, y: 268, w: 96 },
        { x: 600, y: 204, w: 112 },
        { x: 780, y: 148, w: 148 },
      ];
      steps.forEach((st, i) => {
        if (i === 1 || (diff > 0.45 && i === 2)) {
          platforms.push({ x: st.x, y: st.y, w: st.w, h: 22, kind: 'collapse', delay: Math.max(0.24, 0.4 - diff * 0.14), hint: true });
        } else {
          platforms.push(solid(st.x, st.y, st.w, 22));
        }
      });
      // Floor spikes across bottom safety pit
      spikes.push(spUp(232, WORLD_HEIGHT - 16, 696, 26));
      platforms.push(solid(232, WORLD_HEIGHT - 16, 696, 16));
      // Saw blades guarding vertical climb
      saws.push({
        x: 368,
        y: 190,
        r: 18,
        toX: 368,
        toY: 390,
        speed: 120 + diff * 110,
      });
      saws.push({
        x: 552,
        y: 350,
        r: 18,
        toX: 552,
        toY: 130,
        speed: 135 + diff * 120,
      });
      if (diff > 0.35) {
        saws.push({
          x: 742,
          y: 100,
          r: 16,
          toX: 742,
          toY: 260,
          speed: 145 + diff * 110,
        });
      }
      door = { x: 846, y: 148 - DOOR_H };
      break;
    }

    case 4: {
      // Falling Ceiling Anvils Gauntlet
      platforms.push(ceil(32));
      platforms.push(solid(32, FLOOR_Y, 896, 96));
      const count = 4 + (diff > 0.5 ? 1 : 0);
      const spacing = Math.floor(580 / count);
      for (let i = 0; i < count; i++) {
        const bx = 210 + i * spacing;
        const fast = 560 + diff * 260 + (i % 2) * 80;
        platforms.push({
          x: bx,
          y: 32,
          w: 64,
          h: 64,
          kind: 'falling_block',
          toY: FLOOR_Y - 64,
          speed: fast,
          triggerX: bx - 16 + (v % 2) * 14,
          triggerY: 140,
          triggerW: 96,
          triggerH: 290,
          delay: Math.max(0.03, 0.14 - diff * 0.08),
          deadlyOnFall: true,
          returnDelay: 1.0,
        });
        if (i < count - 1) {
          spikes.push(spUp(bx + 76, FLOOR_Y, 24, 22, { hidden: i % 2 === 1, popSpeed: 400 }));
        }
      }
      door = { x: 856, y: FLOOR_Y - DOOR_H };
      break;
    }

    case 5: {
      // Fake Checkpoint Ambush + Moving Wall
      platforms.push(solid(32, FLOOR_Y, 896, 96));
      // Fake floor section right next to checkpoint
      platforms[platforms.length - 1] = solid(32, FLOOR_Y, 410, 96);
      platforms.push({
        id: `cpfloor_${id}`,
        x: 442,
        y: FLOOR_Y,
        w: 96,
        h: 96,
        kind: 'collapse',
        delay: 0.25,
        hint: true,
      });
      platforms.push(solid(538, FLOOR_Y, 390, 96));
      checkpoints.push({
        x: 476,
        y: FLOOR_Y,
        fake: true,
        trollAction: v % 2 === 0 ? 'collapse_floor' : 'spawn_spikes',
        targetIds: v % 2 === 0 ? [`cpfloor_${id}`] : [`cpspike_${id}`],
      });
      spikes.push(spUp(554, FLOOR_Y, 48, 26, { id: `cpspike_${id}`, hidden: true, triggerX: 999, triggerY: 999, triggerW: 1, triggerH: 1, popSpeed: 460 }));
      // First spike trap before checkpoint
      spikes.push(spUp(240, FLOOR_Y, 32, 24));
      spikes.push(spUp(340, FLOOR_Y, 32, 22, { hidden: true, popSpeed: 380 }));
      // Wall slams down near door forcing jump over it
      platforms.push({
        x: 720,
        y: FLOOR_Y - 128,
        w: 36,
        h: 96,
        kind: 'moving_wall',
        toX: 720,
        toY: FLOOR_Y - 96,
        speed: 380,
        triggerX: 610,
        triggerY: 220,
        triggerW: 110,
        triggerH: 200,
      });
      platforms.push(solid(632, FLOOR_Y - 56, 56, 20));
      door = {
        x: 856,
        y: FLOOR_Y - DOOR_H,
        moves: [
          { triggerX: 780, triggerY: 280, triggerW: 90, triggerH: 140, toX: 840, toY: FLOOR_Y - 112 - DOOR_H, speed: 340, message: 'UP!' },
        ],
      };
      platforms.push(solid(816, FLOOR_Y - 112, 88, 20));
      break;
    }

    case 6: {
      // Reverse Controls Madness!
      platforms.push(ceil(32));
      platforms.push(solid(32, FLOOR_Y, 180, 96));
      platforms.push(solid(280, FLOOR_Y - 24, 150, 120));
      platforms.push(solid(510, FLOOR_Y, 160, 96));
      platforms.push(solid(750, FLOOR_Y - 24, 178, 120));
      reverseZones.push({ x: 190, y: 80, w: 300 + (diff > 0.5 ? 230 : 0), h: WORLD_HEIGHT - 80, visible: true });
      spikes.push(spUp(212, FLOOR_Y + 48, 68, 24));
      spikes.push(spUp(430, FLOOR_Y + 48, 80, 24));
      spikes.push(spUp(670, FLOOR_Y + 48, 80, 24));
      spikes.push(spUp(340, FLOOR_Y - 24, 32, 22));
      spikes.push(spUp(576, FLOOR_Y, 32, 22, { hidden: true, popSpeed: 380 }));
      door = { x: 848, y: FLOOR_Y - 24 - DOOR_H };
      break;
    }

    case 7: {
      // Moving Platform Ballet + Sneaky Ceiling Spikes
      platforms.push(solid(32, FLOOR_Y, 130, 96));
      platforms.push(solid(804, FLOOR_Y, 124, 96));
      platforms.push({
        x: 196,
        y: FLOOR_Y - 20,
        w: 88,
        h: 22,
        kind: 'moving',
        toX: 332,
        toY: FLOOR_Y - 20,
        speed: 95 + diff * 95,
        pingPong: true,
        startTriggered: true,
      });
      platforms.push({
        x: 452,
        y: FLOOR_Y - 76,
        w: 88,
        h: 22,
        kind: 'moving',
        toX: 452,
        toY: FLOOR_Y - 12,
        speed: 85 + diff * 80,
        pingPong: true,
        startTriggered: true,
      });
      platforms.push({
        x: 590,
        y: FLOOR_Y - 40,
        w: 88,
        h: 22,
        kind: 'moving',
        toX: 696,
        toY: FLOOR_Y - 40,
        speed: 105 + diff * 90,
        pingPong: true,
        startTriggered: true,
      });
      // Floor spikes below
      platforms.push(solid(162, WORLD_HEIGHT - 16, 642, 16));
      spikes.push(spUp(162, WORLD_HEIGHT - 16, 642, 26));
      // Overhead spike bar forcing timed jumps
      platforms.push(solid(320, 172, 96, 24));
      spikes.push(spDown(320, 196, 96, 22));
      platforms.push(solid(580, 180, 80, 24));
      spikes.push(spDown(580, 204, 80, 22, { hidden: true, triggerX: 520, triggerY: 200, triggerW: 160, triggerH: 220, popSpeed: 400 }));
      door = { x: 848, y: FLOOR_Y - DOOR_H };
      break;
    }

    case 8: {
      // Decoy Doors Roulette!
      platforms.push(solid(32, FLOOR_Y, 896, 96));
      platforms.push(solid(256, 290, 144, 24));
      platforms.push(solid(528, 220, 160, 24));
      platforms.push(solid(740, 290, 188, 24));
      doubleJump = true;
      // Fake doors look tempting on lower floor and left ledge
      fakeDoors.push({ x: 848, y: FLOOR_Y - DOOR_H, fake: true });
      fakeDoors.push({ x: 312, y: 290 - DOOR_H, fake: true });
      if (v % 2 === 0) {
        door = { x: 592, y: 220 - DOOR_H };
        fakeDoors.push({ x: 828, y: 290 - DOOR_H, fake: true });
      } else {
        door = { x: 828, y: 290 - DOOR_H };
        fakeDoors.push({ x: 592, y: 220 - DOOR_H, fake: true });
      }
      spikes.push(spUp(210, FLOOR_Y, 48, 22));
      spikes.push(spUp(440, FLOOR_Y, 48, 22, { hidden: true, popSpeed: 420 }));
      spikes.push(spUp(640, FLOOR_Y, 64, 22));
      saws.push({ x: 460, y: 260, r: 16, toX: 460, toY: 365, speed: 120 + diff * 100 });
      break;
    }

    case 9: {
      // Spring Launch Into Ceiling Spike Troll
      platforms.push(ceil(32));
      platforms.push(solid(32, FLOOR_Y, 200, 96));
      platforms.push(solid(232, WORLD_HEIGHT - 16, 496, 16));
      spikes.push(spUp(232, WORLD_HEIGHT - 16, 496, 26));
      platforms.push(solid(352, 296, 96, 22));
      platforms.push(solid(560, 260, 108, 22));
      platforms.push(solid(728, FLOOR_Y, 200, 96));
      springs.push({ x: 184, y: FLOOR_Y - 14, w: 32, power: 760 });
      springs.push({ x: 400, y: 296 - 14, w: 32, power: 680 });
      // Deadly ceiling spike right above first spring if you drift too far up-right
      spikes.push(spDown(200, 32, 128, 26));
      spikes.push(spDown(432, 32, 112, 26));
      // Hidden spike on middle island
      spikes.push(spUp(588, 260, 32, 22, { hidden: true, popSpeed: 390 }));
      door = {
        x: 840,
        y: FLOOR_Y - DOOR_H,
        moves: [
          { triggerX: 740, triggerY: 280, triggerW: 110, triggerH: 150, toX: 600, toY: 260 - DOOR_H, instant: true, message: 'POOF!' },
        ],
      };
      break;
    }

    case 10: {
      // Saw Blade Chase Sprint!
      platforms.push(ceil(32));
      platforms.push(solid(32, FLOOR_Y, 896, 96));
      // Hurdle steps & floor spikes
      spikes.push(spUp(256, FLOOR_Y, 32, 24));
      spikes.push(spUp(448, FLOOR_Y, 32, 24));
      spikes.push(spUp(640, FLOOR_Y, 48, 24));
      // Collapsing high bypass blocks
      platforms.push({ x: 320, y: FLOOR_Y - 76, w: 80, h: 20, kind: 'collapse', delay: 0.35, hint: true });
      platforms.push({ x: 520, y: FLOOR_Y - 92, w: 80, h: 20, kind: 'collapse', delay: 0.35, hint: true });
      // Giant chase saw triggered once player moves right
      saws.push({
        x: 42,
        y: FLOOR_Y - 30,
        r: 28,
        toX: 820,
        toY: FLOOR_Y - 30,
        speed: 145 + diff * 80,
        triggerX: 140,
        triggerY: 0,
        triggerW: 120,
        triggerH: WORLD_HEIGHT,
        chaseOnce: true,
      });
      door = { x: 862, y: FLOOR_Y - DOOR_H };
      break;
    }

    case 11: {
      // Dual-Level Gravity Maze
      platforms.push(ceil(32));
      platforms.push(solid(32, FLOOR_Y, 220, 96));
      platforms.push(solid(252, FLOOR_Y, 456, 96));
      platforms.push(solid(708, FLOOR_Y, 220, 96));
      // Mid divider
      platforms.push(solid(340, 210, 280, 24));
      gravityZones.push({ x: 240, y: 210, w: 56, h: 206, dir: -1, visible: true });
      gravityZones.push({ x: 660, y: 32, w: 56, h: 200, dir: 1, visible: true });
      spikes.push(spUp(340, FLOOR_Y, 280, 26));
      spikes.push(spDown(460, 32, 64, 24));
      spikes.push(spUp(448, 210, 64, 22, { hidden: true, triggerX: 390, triggerY: 120, triggerW: 140, triggerH: 100, popSpeed: 390 }));
      if (diff > 0.4) {
        saws.push({ x: 768, y: 240, r: 18, toX: 768, toY: 380, speed: 120 + diff * 110 });
      }
      door = { x: 856, y: FLOOR_Y - DOOR_H };
      break;
    }

    case 12: {
      // Triple Troll Door Chase
      platforms.push(solid(32, FLOOR_Y, 896, 96));
      platforms.push(solid(180, 316, 120, 22));
      platforms.push(solid(420, 244, 120, 22));
      platforms.push(solid(660, 316, 120, 22));
      doubleJump = true;
      spikes.push(spUp(240, FLOOR_Y, 32, 22, { hidden: true, popSpeed: 400 }));
      spikes.push(spUp(480, FLOOR_Y, 48, 22));
      spikes.push(spUp(700, FLOOR_Y, 32, 22, { hidden: true, popSpeed: 400 }));
      door = {
        x: 848,
        y: FLOOR_Y - DOOR_H,
        moves: [
          { triggerX: 780, triggerY: 300, triggerW: 100, triggerH: 130, toX: 462, toY: 244 - DOOR_H, instant: false, speed: 460, message: 'WHOA!' },
          { triggerX: 410, triggerY: 150, triggerW: 130, triggerH: 110, toX: 222, toY: 316 - DOOR_H, instant: false, speed: 440, message: 'NOPE!' },
          { triggerX: 170, triggerY: 220, triggerW: 120, triggerH: 110, toX: 702, toY: 316 - DOOR_H, instant: true, message: 'OK FINE' },
        ],
      };
      break;
    }

    default: {
      // Grand Devil Combo (Disappear + Falling Block + Hidden Spikes + Saw + Moving Door)
      doubleJump = id % 2 === 0;
      platforms.push(solid(32, FLOOR_Y, 148, 96));
      platforms.push({ x: 212, y: FLOOR_Y - 12, w: 96, h: 24, kind: 'disappear', delay: Math.max(0.1, 0.2 - diff * 0.08) });
      platforms.push(solid(348, FLOOR_Y, 128, 96));
      platforms.push({ x: 516, y: FLOOR_Y - 24, w: 88, h: 24, kind: 'collapse', delay: Math.max(0.18, 0.34 - diff * 0.12), hint: true });
      platforms.push(solid(644, FLOOR_Y, 112, 96));
      platforms.push(solid(796, FLOOR_Y, 132, 96));

      // Floor pit spikes
      spikes.push(spUp(180, WORLD_HEIGHT - 16, 168, 24));
      platforms.push(solid(180, WORLD_HEIGHT - 16, 168, 16));
      spikes.push(spUp(476, WORLD_HEIGHT - 16, 168, 24));
      platforms.push(solid(476, WORLD_HEIGHT - 16, 168, 16));

      // Hidden spike ambush
      spikes.push(spUp(396, FLOOR_Y, 32, 24, { hidden: true, popSpeed: 420 }));
      spikes.push(spUp(684, FLOOR_Y, 32, 24, { hidden: true, popSpeed: 440 }));

      // Falling anvil above middle island
      platforms.push({
        x: 376,
        y: 32,
        w: 72,
        h: 64,
        kind: 'falling_block',
        toY: FLOOR_Y - 64,
        speed: 680 + diff * 180,
        triggerX: 356,
        triggerY: 160,
        triggerW: 112,
        triggerH: 260,
        delay: 0.06,
        deadlyOnFall: true,
        returnDelay: 1.0,
      });

      // Saw orbiting right gap
      saws.push({ x: 774, y: 260, r: 16, toX: 774, toY: 392, speed: 130 + diff * 120 });

      door = {
        x: 846,
        y: FLOOR_Y - DOOR_H,
        moves: [
          { triggerX: 790, triggerY: 310, triggerW: 90, triggerH: 120, toX: 846, toY: FLOOR_Y - 120 - DOOR_H, speed: 380, message: 'TRY UP!' },
        ],
      };
      platforms.push(solid(804, FLOOR_Y - 120, 108, 22));
      platforms.push(solid(688, FLOOR_Y - 72, 64, 20));
      if (id === 100 || id === 105) {
        // Grand finale bonus fake door!
        fakeDoors.push({ x: 846, y: FLOOR_Y - DOOR_H, fake: true });
      }
      break;
    }
  }

  return {
    id,
    name,
    tier,
    spawn,
    door,
    fakeDoors: fakeDoors.length > 0 ? fakeDoors : undefined,
    doubleJump,
    startGravity,
    startReversed,
    platforms,
    spikes,
    saws: saws.length > 0 ? saws : undefined,
    springs: springs.length > 0 ? springs : undefined,
    checkpoints: checkpoints.length > 0 ? checkpoints : undefined,
    gravityZones: gravityZones.length > 0 ? gravityZones : undefined,
    reverseZones: reverseZones.length > 0 ? reverseZones : undefined,
  };
}

export const LEVELS_21_105: LevelDef[] = Array.from({ length: 85 }, (_, i) => buildArchetypeLevel(21 + i));
