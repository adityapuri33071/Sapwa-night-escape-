import {
  dist2D,
  findGridPath,
  hasLineOfSight,
  lerpAngle,
  normalizeAngle,
  resolveCircleAABBs,
} from './physics';
import type { AABB, LevelConfig, SapwaAIState, Vec2 } from './types';

export interface SapwaPerceptionInput {
  playerX: number;
  playerZ: number;
  playerHidden: boolean;
  playerCrouching: boolean;
  playerSpeed: number;
  playerJumping: boolean;
  playerHideSpotId: string | null;
}

export interface SapwaAIContext {
  state: SapwaAIState;
  x: number;
  z: number;
  yaw: number;
  speed: number;
  stateTimer: number;
  waypointIndex: number;
  targetPos: Vec2 | null;
  lastKnownPlayerPos: Vec2 | null;
  sawPlayerEnterHideSpotId: string | null;
  path: Vec2[];
  pathRepathTimer: number;
  entryVoiceTriggered: boolean;
  searchLookPhase: number;
  alertPulse: number;
}

export interface SapwaStepEvents {
  triggerWindowCreak: boolean;
  triggerSpottedVoice: boolean;
  caughtPlayer: boolean;
  stateChangedTo: SapwaAIState | null;
}

export function createInitialSapwaAI(level: LevelConfig): SapwaAIContext {
  return {
    state: 'ENTERING',
    x: level.windowEntry.x,
    z: level.windowEntry.z,
    yaw: level.windowEntry.facingYaw,
    speed: 0,
    stateTimer: 0,
    waypointIndex: 0,
    targetPos: {
      x: level.windowEntry.entryTargetX,
      z: level.windowEntry.entryTargetZ,
    },
    lastKnownPlayerPos: null,
    sawPlayerEnterHideSpotId: null,
    path: [],
    pathRepathTimer: 0,
    entryVoiceTriggered: false,
    searchLookPhase: 0,
    alertPulse: 0,
  };
}

/**
 * Checks whether SAPWA can see the crocodile using distance, FOV cone, hiding status,
 * and wall/furniture line-of-sight occlusion.
 */
export function canSapwaSeePlayer(
  ai: SapwaAIContext,
  input: SapwaPerceptionInput,
  level: LevelConfig,
  colliders: AABB[],
): boolean {
  if (input.playerHidden) {
    // Hidden crocodile is safe unless SAPWA literally watched them dive into this spot and walked right up!
    if (
      ai.sawPlayerEnterHideSpotId &&
      ai.sawPlayerEnterHideSpotId === input.playerHideSpotId &&
      dist2D(ai.x, ai.z, input.playerX, input.playerZ) < 1.9
    ) {
      return true;
    }
    return false;
  }

  const d = dist2D(ai.x, ai.z, input.playerX, input.playerZ);
  const effectiveRange = input.playerCrouching
    ? level.aiTuning.visionRange * 0.72
    : level.aiTuning.visionRange;

  if (d > effectiveRange) return false;

  // Close-range peripheral awareness (still blocked by walls!)
  const angleToPlayer = Math.atan2(input.playerX - ai.x, input.playerZ - ai.z);
  const angleDiff = Math.abs(normalizeAngle(angleToPlayer - ai.yaw));
  const halfFovRad = (level.aiTuning.visionHalfAngleDeg * Math.PI) / 180;

  if (d > 2.2 && angleDiff > halfFovRad) {
    return false;
  }

  return hasLineOfSight(ai.x, ai.z, input.playerX, input.playerZ, colliders, !input.playerCrouching);
}

/**
 * Checks whether SAPWA hears player footsteps or jumping.
 */
export function canSapwaHearPlayer(
  ai: SapwaAIContext,
  input: SapwaPerceptionInput,
  level: LevelConfig,
): boolean {
  if (input.playerHidden) return false;
  const d = dist2D(ai.x, ai.z, input.playerX, input.playerZ);

  if (input.playerJumping && d <= level.aiTuning.hearingRadiusRun) {
    return true;
  }
  if (input.playerCrouching) {
    // Crouching is super quiet
    return input.playerSpeed > 0.5 && d <= 1.25;
  }
  if (input.playerSpeed >= 4.2) {
    return d <= level.aiTuning.hearingRadiusRun;
  }
  if (input.playerSpeed >= 0.8) {
    return d <= level.aiTuning.hearingRadiusWalk;
  }
  return false;
}

function transitionTo(ai: SapwaAIContext, next: SapwaAIState): SapwaAIState | null {
  if (ai.state === next) return null;
  ai.state = next;
  ai.stateTimer = 0;
  ai.path = [];
  ai.pathRepathTimer = 0;
  if (next === 'CHASING') ai.alertPulse = 1;
  return next;
}

function moveTowardTarget(
  ai: SapwaAIContext,
  target: Vec2,
  moveSpeed: number,
  dt: number,
  level: LevelConfig,
  colliders: AABB[],
): boolean {
  const distToGoal = dist2D(ai.x, ai.z, target.x, target.z);
  if (distToGoal < 0.45) {
    ai.speed = 0;
    return true;
  }

  ai.pathRepathTimer -= dt;
  const directClear = hasLineOfSight(ai.x, ai.z, target.x, target.z, colliders, false);
  let steerTarget = target;

  if (!directClear) {
    if (ai.path.length === 0 || ai.pathRepathTimer <= 0) {
      const computed = findGridPath({ x: ai.x, z: ai.z }, target, level, colliders, 0.52, 1.0);
      ai.path = computed ?? [target];
      ai.pathRepathTimer = 0.55;
    }
    while (ai.path.length > 1 && dist2D(ai.x, ai.z, ai.path[0].x, ai.path[0].z) < 0.65) {
      ai.path.shift();
    }
    steerTarget = ai.path[0] ?? target;
  } else {
    ai.path = [];
  }

  const dx = steerTarget.x - ai.x;
  const dz = steerTarget.z - ai.z;
  const len = Math.hypot(dx, dz);
  if (len > 0.001) {
    const step = Math.min(moveSpeed * dt, len);
    const desiredYaw = Math.atan2(dx, dz);
    ai.yaw = lerpAngle(ai.yaw, desiredYaw, 1 - Math.exp(-9 * dt));

    const nextX = ai.x + (dx / len) * step;
    const nextZ = ai.z + (dz / len) * step;
    const resolved = resolveCircleAABBs(nextX, nextZ, 0.48, colliders, level.bounds);
    ai.x = resolved.x;
    ai.z = resolved.z;
    ai.speed = moveSpeed;
  }
  return dist2D(ai.x, ai.z, target.x, target.z) < 0.55;
}

/**
 * Advances SAPWA's 7-state enemy AI by dt seconds.
 */
export function stepSapwaAI(
  ai: SapwaAIContext,
  input: SapwaPerceptionInput,
  level: LevelConfig,
  colliders: AABB[],
  dt: number,
): SapwaStepEvents {
  const events: SapwaStepEvents = {
    triggerWindowCreak: false,
    triggerSpottedVoice: false,
    caughtPlayer: false,
    stateChangedTo: null,
  };

  ai.stateTimer += dt;
  ai.alertPulse = Math.max(0, ai.alertPulse - dt * 1.5);

  const seesPlayer = ai.state !== 'ENTERING' && canSapwaSeePlayer(ai, input, level, colliders);
  const hearsPlayer = ai.state !== 'ENTERING' && canSapwaHearPlayer(ai, input, level);

  // Track if SAPWA saw the crocodile duck into a hiding spot while actively chasing
  if (ai.state === 'CHASING' && input.playerHidden && input.playerHideSpotId) {
    if (dist2D(ai.x, ai.z, input.playerX, input.playerZ) < 5.5) {
      ai.sawPlayerEnterHideSpotId = input.playerHideSpotId;
    }
  } else if (!input.playerHidden) {
    ai.sawPlayerEnterHideSpotId = null;
  }

  switch (ai.state) {
    // STATE 1 – ENTERING (window creak only; SAPWA voice plays only when spotting crocodile!)
    case 'ENTERING': {
      if (!ai.entryVoiceTriggered && ai.stateTimer >= 0.25) {
        ai.entryVoiceTriggered = true;
        events.triggerWindowCreak = true;
      }
      const progress = Math.min(1, ai.stateTimer / Math.max(0.8, level.aiTuning.enterDuration * 0.65));
      ai.x = level.windowEntry.x + (level.windowEntry.entryTargetX - level.windowEntry.x) * progress;
      ai.z = level.windowEntry.z + (level.windowEntry.entryTargetZ - level.windowEntry.z) * progress;
      ai.yaw = level.windowEntry.facingYaw + Math.sin(ai.stateTimer * 3.5) * 0.35;
      ai.speed = progress < 1 ? 1.8 : 0;

      if (ai.stateTimer >= level.aiTuning.enterDuration) {
        events.stateChangedTo = transitionTo(ai, 'PATROLLING');
      }
      break;
    }

    // STATE 2 – PATROLLING
    case 'PATROLLING': {
      if (seesPlayer) {
        ai.lastKnownPlayerPos = { x: input.playerX, z: input.playerZ };
        events.stateChangedTo = transitionTo(ai, 'CHASING');
        events.triggerSpottedVoice = true;
        break;
      }
      if (hearsPlayer) {
        ai.targetPos = { x: input.playerX, z: input.playerZ };
        events.stateChangedTo = transitionTo(ai, 'INVESTIGATING');
        break;
      }

      const wp = level.patrolWaypoints[ai.waypointIndex % level.patrolWaypoints.length];
      const arrived = moveTowardTarget(ai, wp, level.aiTuning.patrolSpeed, dt, level, colliders);
      if (arrived) {
        ai.waypointIndex = (ai.waypointIndex + 1) % level.patrolWaypoints.length;
      }
      break;
    }

    // STATE 3 – INVESTIGATING
    case 'INVESTIGATING': {
      if (seesPlayer) {
        ai.lastKnownPlayerPos = { x: input.playerX, z: input.playerZ };
        events.stateChangedTo = transitionTo(ai, 'CHASING');
        events.triggerSpottedVoice = true;
        break;
      }
      if (hearsPlayer) {
        ai.targetPos = { x: input.playerX, z: input.playerZ };
      }

      const goal = ai.targetPos ?? level.patrolWaypoints[ai.waypointIndex];
      const arrived = moveTowardTarget(ai, goal, level.aiTuning.investigateSpeed, dt, level, colliders);
      if (arrived || ai.stateTimer > 6.5) {
        ai.searchLookPhase = ai.yaw;
        events.stateChangedTo = transitionTo(ai, 'SEARCHING');
      }
      break;
    }

    // STATE 4 – CHASING
    case 'CHASING': {
      const d = dist2D(ai.x, ai.z, input.playerX, input.playerZ);
      const canCatchNow =
        d <= level.aiTuning.catchRadius &&
        (!input.playerHidden ||
          (ai.sawPlayerEnterHideSpotId !== null &&
            ai.sawPlayerEnterHideSpotId === input.playerHideSpotId)) &&
        hasLineOfSight(ai.x, ai.z, input.playerX, input.playerZ, colliders, true);

      if (canCatchNow) {
        ai.speed = 0;
        ai.yaw = Math.atan2(input.playerX - ai.x, input.playerZ - ai.z);
        events.stateChangedTo = transitionTo(ai, 'CATCHING');
        events.caughtPlayer = true;
        break;
      }

      if (seesPlayer) {
        ai.lastKnownPlayerPos = { x: input.playerX, z: input.playerZ };
        ai.stateTimer = 0; // keep chase fresh while visible
      }

      const chaseGoal = ai.lastKnownPlayerPos ?? { x: input.playerX, z: input.playerZ };
      const reachedLastKnown = moveTowardTarget(
        ai,
        chaseGoal,
        level.aiTuning.chaseSpeed,
        dt,
        level,
        colliders,
      );

      if (!seesPlayer && (reachedLastKnown || ai.stateTimer > 2.2)) {
        ai.searchLookPhase = ai.yaw;
        events.stateChangedTo = transitionTo(ai, 'SEARCHING');
      }
      break;
    }

    // STATE 5 – SEARCHING
    case 'SEARCHING': {
      if (seesPlayer) {
        ai.lastKnownPlayerPos = { x: input.playerX, z: input.playerZ };
        events.stateChangedTo = transitionTo(ai, 'CHASING');
        events.triggerSpottedVoice = true;
        break;
      }
      if (hearsPlayer) {
        ai.targetPos = { x: input.playerX, z: input.playerZ };
        events.stateChangedTo = transitionTo(ai, 'INVESTIGATING');
        break;
      }

      // Look left and right suspiciously
      ai.speed = 0;
      ai.yaw = ai.searchLookPhase + Math.sin(ai.stateTimer * 2.4) * 1.15;

      if (ai.stateTimer >= level.aiTuning.searchDuration) {
        ai.sawPlayerEnterHideSpotId = null;
        events.stateChangedTo = transitionTo(ai, 'LOST_PLAYER');
      }
      break;
    }

    // STATE 6 – LOST_PLAYER
    case 'LOST_PLAYER': {
      if (seesPlayer) {
        ai.lastKnownPlayerPos = { x: input.playerX, z: input.playerZ };
        events.stateChangedTo = transitionTo(ai, 'CHASING');
        events.triggerSpottedVoice = true;
        break;
      }
      ai.speed = 0;
      // Comedic head shake before resuming patrol
      ai.yaw = ai.searchLookPhase + Math.sin(ai.stateTimer * 8.0) * 0.35;
      if (ai.stateTimer >= 1.5) {
        events.stateChangedTo = transitionTo(ai, 'PATROLLING');
      }
      break;
    }

    // STATE 7 – CATCHING
    case 'CATCHING': {
      ai.speed = 0;
      ai.yaw = Math.atan2(input.playerX - ai.x, input.playerZ - ai.z);
      break;
    }
  }

  return events;
}
