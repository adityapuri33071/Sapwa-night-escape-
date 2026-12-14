import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canSapwaSeePlayer,
  createInitialSapwaAI,
  stepSapwaAI,
} from './ai';
import { buildLevelColliders, LEVELS } from './levels';
import {
  computeCameraWallPullIn,
  findGridPath,
  hasLineOfSight,
  resolveCircleAABBs,
} from './physics';
import { DEFAULT_SAVE_DATA, recordLevelCompletion } from './storage';
import type { AABB } from './types';

test('resolveCircleAABBs pushes player cleanly out of wall colliders', () => {
  const wall: AABB = {
    id: 'w',
    minX: 2,
    maxX: 3,
    minZ: -5,
    maxZ: 5,
    height: 4,
    blocksSight: true,
    isWall: true,
  };
  const resolved = resolveCircleAABBs(1.85, 0, 0.45, [wall]);
  assert.ok(resolved.x <= 1.56, `expected x <= 1.56, got ${resolved.x}`);
  assert.equal(resolved.z, 0);
});

test('hasLineOfSight blocks SAPWA vision through solid walls', () => {
  const wall: AABB = {
    id: 'divider',
    minX: -0.2,
    maxX: 0.2,
    minZ: -4,
    maxZ: 4,
    height: 4,
    blocksSight: true,
    isWall: true,
  };
  assert.equal(hasLineOfSight(-2, 0, 2, 0, [wall]), false);
  assert.equal(hasLineOfSight(-2, 0, -1, 2, [wall]), true);
});

test('computeCameraWallPullIn pulls camera in before clipping through walls', () => {
  const southWall: AABB = {
    id: 'south',
    minX: -10,
    maxX: 10,
    minZ: 6.8,
    maxZ: 7.2,
    height: 4,
    blocksSight: true,
    isWall: true,
  };
  const safe = computeCameraWallPullIn(0, 5.0, 0, 9.5, [southWall], 0.5);
  assert.ok(safe.z < 6.8, `expected camera z < 6.8, got ${safe.z}`);
});

test('SAPWA 7-state AI transitions through ENTERING -> PATROLLING -> INVESTIGATING -> CHASING -> SEARCHING -> LOST_PLAYER -> PATROLLING', () => {
  const lvl = LEVELS[0];
  const colliders = buildLevelColliders(lvl);
  const ai = createInitialSapwaAI(lvl);

  assert.equal(ai.state, 'ENTERING');

  // Step through ENTERING and verify window creak fires once, and spotted voice does NOT fire on entry
  let creakCount = 0;
  let spottedDuringEntry = 0;
  for (let i = 0; i < 40; i++) {
    const ev = stepSapwaAI(
      ai,
      {
        playerX: -6,
        playerZ: 5,
        playerHidden: true,
        playerCrouching: true,
        playerSpeed: 0,
        playerJumping: false,
        playerHideSpotId: 'hide_dresser',
      },
      lvl,
      colliders,
      0.1,
    );
    if (ev.triggerWindowCreak) creakCount += 1;
    if (ev.triggerSpottedVoice) spottedDuringEntry += 1;
  }
  assert.equal(creakCount, 1, 'Window creak must fire once on entry');
  assert.equal(spottedDuringEntry, 0, 'SAPWA voice must NOT play on window entry');
  assert.equal(ai.state, 'PATROLLING');

  // Noise triggers INVESTIGATING when player runs behind SAPWA
  ai.x = 0;
  ai.z = -3;
  ai.yaw = Math.PI; // facing North away from player
  const invEv = stepSapwaAI(
    ai,
    {
      playerX: 0,
      playerZ: 1.5,
      playerHidden: false,
      playerCrouching: false,
      playerSpeed: 6.0,
      playerJumping: false,
      playerHideSpotId: null,
    },
    lvl,
    colliders,
    0.05,
  );
  assert.equal(ai.state, 'INVESTIGATING');
  assert.equal(invEv.stateChangedTo, 'INVESTIGATING');
  assert.equal(invEv.triggerSpottedVoice, false);

  // Direct clear sightline triggers CHASING and SAPWA spotted voice!
  ai.x = 0;
  ai.z = -3.0;
  ai.yaw = 0; // facing +Z
  const spotEv = stepSapwaAI(
    ai,
    {
      playerX: 0,
      playerZ: -1.0,
      playerHidden: false,
      playerCrouching: false,
      playerSpeed: 2.0,
      playerJumping: false,
      playerHideSpotId: null,
    },
    lvl,
    colliders,
    0.05,
  );
  assert.equal(ai.state, 'CHASING');
  assert.equal(spotEv.triggerSpottedVoice, true, 'SAPWA voice must trigger when spotting crocodile');

  // Player hides out of immediate sight -> visits SEARCHING -> LOST_PLAYER -> PATROLLING
  const visitedStates: string[] = [];
  for (let i = 0; i < 85; i++) {
    stepSapwaAI(
      ai,
      {
        playerX: -5.5,
        playerZ: 5.9,
        playerHidden: true,
        playerCrouching: true,
        playerSpeed: 0,
        playerJumping: false,
        playerHideSpotId: 'hide_dresser',
      },
      lvl,
      colliders,
      0.1,
    );
    if (visitedStates[visitedStates.length - 1] !== ai.state) {
      visitedStates.push(ai.state);
    }
  }
  assert.ok(visitedStates.includes('SEARCHING'), `expected SEARCHING in ${visitedStates}`);
  assert.ok(visitedStates.includes('LOST_PLAYER'), `expected LOST_PLAYER in ${visitedStates}`);
  assert.equal(ai.state, 'PATROLLING');
});

test('SAPWA cannot see a hidden crocodile in a hiding spot', () => {
  const lvl = LEVELS[0];
  const colliders = buildLevelColliders(lvl);
  const ai = createInitialSapwaAI(lvl);
  ai.state = 'PATROLLING';
  ai.x = -2.5;
  ai.z = -2.5;
  ai.yaw = -Math.PI / 2;

  const visible = canSapwaSeePlayer(
    ai,
    {
      playerX: -4.8,
      playerZ: -2.7,
      playerHidden: true,
      playerCrouching: true,
      playerSpeed: 0,
      playerJumping: false,
      playerHideSpotId: 'hide_under_bed',
    },
    lvl,
    colliders,
  );
  assert.equal(visible, false);
});

test('SAPWA enters CATCHING and fires caughtPlayer when reaching unhidden crocodile', () => {
  const lvl = LEVELS[0];
  const colliders = buildLevelColliders(lvl);
  const ai = createInitialSapwaAI(lvl);
  ai.state = 'CHASING';
  ai.x = 1.0;
  ai.z = 3.0;
  ai.yaw = 0;

  const ev = stepSapwaAI(
    ai,
    {
      playerX: 1.0,
      playerZ: 3.4,
      playerHidden: false,
      playerCrouching: false,
      playerSpeed: 0,
      playerJumping: false,
      playerHideSpotId: null,
    },
    lvl,
    colliders,
    0.05,
  );
  assert.equal(ai.state, 'CATCHING');
  assert.equal(ev.caughtPlayer, true);
});

test('All 3 levels have verified open paths from spawn to all 3 Moon Keys and Exit Door', () => {
  for (const lvl of LEVELS) {
    const colliders = buildLevelColliders(lvl);
    assert.equal(lvl.keys.length, 3, `Level ${lvl.id} must have 3 Moon Keys`);

    for (const key of lvl.keys) {
      const pathToKey = findGridPath(
        { x: lvl.playerSpawn.x, z: lvl.playerSpawn.z },
        { x: key.x, z: key.z },
        lvl,
        colliders,
        0.4,
        0.75,
      );
      assert.ok(
        pathToKey && pathToKey.length > 0,
        `Level ${lvl.id}: Moon Key "${key.label}" must be reachable from spawn`,
      );
    }

    const exitApproach = {
      x: lvl.exitDoor.x,
      z: lvl.exitDoor.z - 1.2,
    };
    const pathToExit = findGridPath(
      { x: lvl.playerSpawn.x, z: lvl.playerSpawn.z },
      exitApproach,
      lvl,
      colliders,
      0.4,
      0.75,
    );
    assert.ok(
      pathToExit && pathToExit.length > 0,
      `Level ${lvl.id}: Exit Door must be reachable from spawn`,
    );
  }
});

test('Save progression unlocks next level and keeps best clear time', () => {
  const after1 = recordLevelCompletion(DEFAULT_SAVE_DATA, 1, 42.3);
  assert.equal(after1.unlockedLevel, 2);
  assert.deepEqual(after1.completedLevels, [1]);
  assert.equal(after1.bestTimes[1], 42.3);

  const after1Faster = recordLevelCompletion(after1, 1, 31.4);
  assert.equal(after1Faster.bestTimes[1], 31.4);
});
