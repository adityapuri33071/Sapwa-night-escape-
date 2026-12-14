import type { AABB, LevelConfig, Vec2 } from './types';

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function dist2D(ax: number, az: number, bx: number, bz: number): number {
  return Math.hypot(bx - ax, bz - az);
}

export function normalizeAngle(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function lerpAngle(current: number, target: number, alpha: number): number {
  const diff = normalizeAngle(target - current);
  return current + diff * clamp(alpha, 0, 1);
}

/**
 * Resolves a moving circle in the XZ plane against a list of AABBs with smooth sliding.
 */
export function resolveCircleAABBs(
  x: number,
  z: number,
  radius: number,
  colliders: AABB[],
  bounds?: { minX: number; maxX: number; minZ: number; maxZ: number },
): Vec2 {
  let rx = x;
  let rz = z;

  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < colliders.length; i++) {
      const box = colliders[i];
      const closestX = clamp(rx, box.minX, box.maxX);
      const closestZ = clamp(rz, box.minZ, box.maxZ);
      const dx = rx - closestX;
      const dz = rz - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        if (distSq > 1e-8) {
          const d = Math.sqrt(distSq);
          const overlap = radius - d;
          rx += (dx / d) * overlap;
          rz += (dz / d) * overlap;
        } else {
          // Center is inside AABB; push out along shortest axis
          const penLeft = rx - box.minX;
          const penRight = box.maxX - rx;
          const penTop = rz - box.minZ;
          const penBottom = box.maxZ - rz;
          const minPen = Math.min(penLeft, penRight, penTop, penBottom);
          if (minPen === penLeft) rx = box.minX - radius;
          else if (minPen === penRight) rx = box.maxX + radius;
          else if (minPen === penTop) rz = box.minZ - radius;
          else rz = box.maxZ + radius;
        }
      }
    }
  }

  if (bounds) {
    rx = clamp(rx, bounds.minX + radius + 0.25, bounds.maxX - radius - 0.25);
    rz = clamp(rz, bounds.minZ + radius + 0.25, bounds.maxZ - radius - 0.25);
  }

  return { x: rx, z: rz };
}

/**
 * Slab intersection test between 2D segment (ax,az)->(bx,bz) and an AABB.
 * Returns parameter t in [0, 1] of first hit, or null if no hit.
 */
export function segmentIntersectsAABB(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  box: AABB,
): number | null {
  const dx = bx - ax;
  const dz = bz - az;
  let tmin = 0;
  let tmax = 1;

  if (Math.abs(dx) < 1e-8) {
    if (ax < box.minX || ax > box.maxX) return null;
  } else {
    const invD = 1 / dx;
    let t1 = (box.minX - ax) * invD;
    let t2 = (box.maxX - ax) * invD;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  if (Math.abs(dz) < 1e-8) {
    if (az < box.minZ || az > box.maxZ) return null;
  } else {
    const invD = 1 / dz;
    let t1 = (box.minZ - az) * invD;
    let t2 = (box.maxZ - az) * invD;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  return tmin;
}

/**
 * Returns true if line-of-sight between two XZ positions is clear of all sight-blocking AABBs.
 */
export function hasLineOfSight(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  colliders: AABB[],
  ignoreLowFurniture = false,
): boolean {
  for (let i = 0; i < colliders.length; i++) {
    const box = colliders[i];
    if (!box.blocksSight) continue;
    if (ignoreLowFurniture && !box.isWall && box.height < 1.5) continue;
    if (segmentIntersectsAABB(ax, az, bx, bz, box) !== null) {
      return false;
    }
  }
  return true;
}

/**
 * Pulls camera inward along XZ segment from anchor to desired camera position if walls block it.
 */
export function computeCameraWallPullIn(
  anchorX: number,
  anchorZ: number,
  desiredX: number,
  desiredZ: number,
  colliders: AABB[],
  margin = 0.45,
): Vec2 {
  let closestT = 1;
  for (let i = 0; i < colliders.length; i++) {
    const box = colliders[i];
    if (!box.isWall) continue;
    const hitT = segmentIntersectsAABB(anchorX, anchorZ, desiredX, desiredZ, box);
    if (hitT !== null && hitT < closestT) {
      closestT = hitT;
    }
  }
  if (closestT < 1) {
    const totalDist = dist2D(anchorX, anchorZ, desiredX, desiredZ);
    const safeT =
      totalDist > 0.01 ? clamp(closestT - margin / totalDist, 0.18, 1) : 1;
    return {
      x: anchorX + (desiredX - anchorX) * safeT,
      z: anchorZ + (desiredZ - anchorZ) * safeT,
    };
  }
  return { x: desiredX, z: desiredZ };
}

/**
 * Lightweight 2D grid BFS pathfinder used for both SAPWA navigation around furniture/walls
 * and deterministic level walkability verification.
 */
export function findGridPath(
  start: Vec2,
  goal: Vec2,
  level: LevelConfig,
  colliders: AABB[],
  agentRadius = 0.55,
  cellSize = 1.0,
): Vec2[] | null {
  const { minX, maxX, minZ, maxZ } = level.bounds;
  const cols = Math.ceil((maxX - minX) / cellSize);
  const rows = Math.ceil((maxZ - minZ) / cellSize);

  const toCell = (p: Vec2) => ({
    c: clamp(Math.floor((p.x - minX) / cellSize), 0, cols - 1),
    r: clamp(Math.floor((p.z - minZ) / cellSize), 0, rows - 1),
  });
  const toWorld = (c: number, r: number): Vec2 => ({
    x: minX + (c + 0.5) * cellSize,
    z: minZ + (r + 0.5) * cellSize,
  });

  const isCellBlocked = (c: number, r: number): boolean => {
    const w = toWorld(c, r);
    for (let i = 0; i < colliders.length; i++) {
      const b = colliders[i];
      if (
        w.x + agentRadius > b.minX &&
        w.x - agentRadius < b.maxX &&
        w.z + agentRadius > b.minZ &&
        w.z - agentRadius < b.maxZ
      ) {
        return true;
      }
    }
    return false;
  };

  const s = toCell(start);
  const g = toCell(goal);

  const keyOf = (c: number, r: number) => r * cols + c;
  const startKey = keyOf(s.c, s.r);
  const goalKey = keyOf(g.c, g.r);

  if (startKey === goalKey) return [goal];

  const visited = new Uint8Array(cols * rows);
  const parent = new Int32Array(cols * rows).fill(-1);
  const queue: number[] = [startKey];
  visited[startKey] = 1;

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [1, 1],
    [-1, 1],
    [1, -1],
    [-1, -1],
  ];

  let head = 0;
  let found = false;
  while (head < queue.length) {
    const curr = queue[head++];
    if (curr === goalKey) {
      found = true;
      break;
    }
    const cc = curr % cols;
    const cr = Math.floor(curr / cols);

    for (let d = 0; d < dirs.length; d++) {
      const nc = cc + dirs[d][0];
      const nr = cr + dirs[d][1];
      if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
      const nKey = keyOf(nc, nr);
      if (visited[nKey]) continue;
      if (nKey !== goalKey && isCellBlocked(nc, nr)) continue;
      // Avoid corner-cutting diagonals through blocked orthogonal neighbors
      if (dirs[d][0] !== 0 && dirs[d][1] !== 0) {
        if (isCellBlocked(cc + dirs[d][0], cr) || isCellBlocked(cc, cr + dirs[d][1])) {
          continue;
        }
      }
      visited[nKey] = 1;
      parent[nKey] = curr;
      queue.push(nKey);
    }
  }

  if (!found) return null;

  const path: Vec2[] = [];
  let trace = goalKey;
  while (trace !== -1 && trace !== startKey) {
    const tc = trace % cols;
    const tr = Math.floor(trace / cols);
    path.push(toWorld(tc, tr));
    trace = parent[trace];
  }
  path.reverse();
  if (path.length > 0) {
    path[path.length - 1] = { x: goal.x, z: goal.z };
  }
  return path;
}
