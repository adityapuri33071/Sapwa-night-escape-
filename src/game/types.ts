export type GamePhase =
  | 'title'
  | 'cinematic'
  | 'playing'
  | 'paused'
  | 'victory'
  | 'gameover';

export type SapwaAIState =
  | 'ENTERING'
  | 'PATROLLING'
  | 'INVESTIGATING'
  | 'CHASING'
  | 'SEARCHING'
  | 'LOST_PLAYER'
  | 'CATCHING';

export type GraphicsQuality = 'low' | 'medium' | 'high';
export type TouchControlsMode = 'auto' | 'always' | 'off';

export type AudioSlotId =
  | 'sapwaSpotted'
  | 'moonKey'
  | 'victory'
  | 'gameOver'
  | 'catch';

export interface AudioSlotStatus {
  id: AudioSlotId;
  label: string;
  sourceType: 'bundled-audio' | 'custom-upload' | 'synth-fallback';
  fileName: string | null;
  locked: boolean;
}

export interface Vec2 {
  x: number;
  z: number;
}

export interface AABB {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
  blocksSight: boolean;
  isWall?: boolean;
}

export type PropKind =
  | 'bed'
  | 'wardrobe'
  | 'nightstand'
  | 'dresser'
  | 'sofa'
  | 'table'
  | 'tv_stand'
  | 'bookshelf'
  | 'kitchen_counter'
  | 'fridge'
  | 'crate_stack'
  | 'toy_chest'
  | 'plant';

export interface FurnitureProp {
  id: string;
  kind: PropKind;
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  rotationY?: number;
  color?: number;
  accentColor?: number;
  blocksSight: boolean;
}

export interface HidingSpot {
  id: string;
  label: string;
  kind: 'under_bed' | 'wardrobe' | 'behind_furniture';
  interactX: number;
  interactZ: number;
  hideX: number;
  hideZ: number;
  exitX: number;
  exitZ: number;
  radius: number;
  facingYaw: number;
}

export interface MoonKeySpawn {
  id: string;
  x: number;
  z: number;
  label: string;
}

export interface RoomZone {
  id: string;
  name: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  floorTheme: 'wood' | 'checker' | 'carpet_teal' | 'carpet_coral' | 'playmat';
  wallColor: number;
  accentColor: number;
}

export interface WallSegment {
  id: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  color?: number;
  hasWindow?: boolean;
  isDoorFrame?: boolean;
}

export interface LevelConfig {
  id: number;
  title: string;
  subtitle: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  rooms: RoomZone[];
  walls: WallSegment[];
  props: FurnitureProp[];
  hidingSpots: HidingSpot[];
  keys: MoonKeySpawn[];
  playerSpawn: { x: number; z: number; yaw: number };
  windowEntry: {
    x: number;
    z: number;
    entryTargetX: number;
    entryTargetZ: number;
    facingYaw: number;
  };
  exitDoor: {
    x: number;
    z: number;
    facingYaw: number;
    width: number;
  };
  patrolWaypoints: Vec2[];
  aiTuning: {
    patrolSpeed: number;
    investigateSpeed: number;
    chaseSpeed: number;
    visionRange: number;
    visionHalfAngleDeg: number;
    hearingRadiusWalk: number;
    hearingRadiusRun: number;
    catchRadius: number;
    enterDuration: number;
    searchDuration: number;
  };
}

export interface GameSettings {
  masterVolume: number;
  sfxVolume: number;
  voiceVolume: number;
  muted: boolean;
  graphicsQuality: GraphicsQuality;
  cameraDistance: number;
  touchControlsMode: TouchControlsMode;
}

export interface SaveData {
  unlockedLevel: number;
  completedLevels: number[];
  bestTimes: Record<number, number>;
  settings: GameSettings;
}

export interface HudSnapshot {
  phase: GamePhase;
  levelId: number;
  levelTitle: string;
  keysCollected: number;
  totalKeys: number;
  doorUnlocked: boolean;
  isHidden: boolean;
  isCrouching: boolean;
  isRunning: boolean;
  nearbyHideLabel: string | null;
  nearbyDoorPrompt: string | null;
  sapwaState: SapwaAIState;
  sapwaDistance: number;
  alertBanner: string | null;
  elapsedSeconds: number;
  cinematicCaption: string | null;
  cinematicProgress: number;
}

export interface RunSummary {
  outcome: 'victory' | 'gameover';
  levelId: number;
  levelTitle: string;
  keysCollected: number;
  totalKeys: number;
  elapsedSeconds: number;
  bestTime: number | null;
  timesHidden: number;
  hasNextLevel: boolean;
}
