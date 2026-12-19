export const WORLD_WIDTH = 960;
export const WORLD_HEIGHT = 512;
export const TILE = 32;

export type ScreenMode = 'TITLE' | 'PLAYING' | 'PAUSED' | 'COMPLETED';

export type SpikeDir = 'up' | 'down' | 'left' | 'right';

export type PlatformKind =
  | 'solid'
  | 'disappear'     // vanishes / drops when approached or stepped on
  | 'collapse'      // shakes and collapses after stepping on it
  | 'moving'        // moves back-and-forth OR triggered once
  | 'falling_block' // ceiling block or anvil that slams down when triggered
  | 'moving_wall'   // wall that shoots out to block/push when triggered
  | 'invisible'     // hidden kaizo block until bumped or revealed
  | 'fake_solid';   // looks solid, player falls right through!

export interface PlatformDef {
  id?: string;
  x: number; // pixel coords (helpers convert tile coords)
  y: number;
  w: number;
  h: number;
  kind?: PlatformKind;
  // Trigger rectangle (if omitted, triggers when player touches/nears platform)
  triggerX?: number;
  triggerY?: number;
  triggerW?: number;
  triggerH?: number;
  // Delay in seconds before disappear/collapse/drop executes
  delay?: number;
  // Movement params for 'moving', 'falling_block', 'moving_wall'
  toX?: number;
  toY?: number;
  speed?: number; // px/s
  pingPong?: boolean;
  startTriggered?: boolean;
  // Visual hint (subtle crack, seam, etc.)
  hint?: boolean;
  // Reset when player passes away / restarts (always true on level reload)
  respawnDelay?: number;
  // If true, kills player on fast slam/crush
  deadlyOnFall?: boolean;
  // Move back gently after waiting
  returnDelay?: number;
}

export interface SpikeDef {
  id?: string;
  x: number;
  y: number;
  w: number; // multiple of 16 or 32
  h: number;
  dir?: SpikeDir;
  hidden?: boolean; // starts retracted until triggered
  fake?: boolean;   // harmless decoy spike!
  triggerX?: number;
  triggerY?: number;
  triggerW?: number;
  triggerH?: number;
  popDelay?: number;
  popSpeed?: number; // px/s
  retractAfter?: number; // optional retract seconds
  // Moving spike bar
  toX?: number;
  toY?: number;
  moveSpeed?: number;
}

export interface SawDef {
  x: number;
  y: number;
  r: number;
  toX?: number;
  toY?: number;
  speed?: number;
  triggerX?: number;
  triggerY?: number;
  triggerW?: number;
  triggerH?: number;
  chaseOnce?: boolean;
}

export interface SpringDef {
  x: number;
  y: number;
  w?: number;
  power?: number; // upward velocity (positive number, applied against gravity)
}

export interface CheckpointDef {
  x: number;
  y: number;
  fake?: boolean; // trolls player when touched!
  trollAction?: 'collapse_floor' | 'spawn_spikes' | 'launch' | 'laugh';
  targetIds?: string[];
}

export interface GravityZoneDef {
  x: number;
  y: number;
  w: number;
  h: number;
  dir: 1 | -1; // 1 = normal, -1 = inverted ceiling gravity
  visible?: boolean;
}

export interface ReverseZoneDef {
  x: number;
  y: number;
  w: number;
  h: number;
  visible?: boolean;
}

export interface DoorMoveStep {
  triggerX: number;
  triggerY: number;
  triggerW: number;
  triggerH: number;
  toX: number;
  toY: number;
  speed?: number;
  instant?: boolean;
  message?: string;
}

export interface DoorDef {
  x: number;
  y: number;
  fake?: boolean; // decoy door that laughs & vanishes / explodes!
  moves?: DoorMoveStep[];
}

export interface LevelDef {
  id: number;
  name: string;
  tier: 'Tutorial' | 'Basic' | 'Tricky' | 'Troll' | 'Advanced' | 'Extreme' | 'Devil' | 'Encore';
  spawn: { x: number; y: number };
  door: DoorDef;
  fakeDoors?: DoorDef[];
  doubleJump?: boolean;
  startGravity?: 1 | -1;
  startReversed?: boolean;
  hintText?: string;
  platforms: PlatformDef[];
  spikes: SpikeDef[];
  saws?: SawDef[];
  springs?: SpringDef[];
  checkpoints?: CheckpointDef[];
  gravityZones?: GravityZoneDef[];
  reverseZones?: ReverseZoneDef[];
}

export interface LevelProgress {
  bestTime: number;
  minDeaths: number;
}

export type TouchMode = 'auto' | 'on' | 'off';

export interface GameSettings {
  soundEnabled: boolean;
  volume: number; // 0..1
  touchMode: TouchMode;
  ghostMarkers: boolean;
  screenShake: boolean;
  unlockAll: boolean;
}

export interface SaveData {
  unlockedLevel: number;
  completedLevels: Record<number, LevelProgress>;
  totalDeaths: number;
  currentLevel: number;
  settings: GameSettings;
}

export interface HudSnapshot {
  levelId: number;
  levelName: string;
  tier: LevelDef['tier'];
  totalLevels: number;
  deaths: number;
  totalDeaths: number;
  time: number;
  doubleJump: boolean;
  gravityDir: 1 | -1;
  reversedControls: boolean;
  canDoubleJump: boolean;
  completedTime?: number;
  completedDeaths?: number;
  isNewBestTime?: boolean;
  isNewBestDeaths?: boolean;
}

export interface InputState {
  left: boolean;
  right: boolean;
  jumpHeld: boolean;
  jumpPressed: boolean; // edge trigger consumed by engine
}
