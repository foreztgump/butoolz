// Pure parts of Maximal Placement, shared by the worker and the page.
import { countSetBits, findLowestSetBitIndex, translateShapeBitmask } from './bitmaskUtils';
import { HEX_GRID_COORDS } from './shapedoctor.config';
import type {
  BacktrackingBranchPayload,
  PlacementRecord,
  PotentialShape,
  ShapeDataMap,
  SolutionRecord,
  SolverTaskContext,
} from './types';

const SHAPE_TILE_COUNT = 4;
const RAW_SOLUTION_LIMIT = 30000;
const AFTER_FIRST_SHAPE = 1;

// Bit i of a mask is tile id i + 1, and HEX_GRID_COORDS is not listed in id order.
const COORDS_BY_BIT = new Map(HEX_GRID_COORDS.map((coord) => [coord.id - 1, coord]));

const findValidPlacements = (shapeMask: bigint, lockedTilesMask: bigint): bigint[] => {
  const tileCount = countSetBits(shapeMask);
  if (tileCount !== SHAPE_TILE_COUNT) {
    console.warn(`[Precompute] Skipping shape with ${tileCount} tiles, not ${SHAPE_TILE_COUNT}.`);
    return [];
  }
  const anchor = COORDS_BY_BIT.get(findLowestSetBitIndex(shapeMask))!;
  return Array.from(COORDS_BY_BIT.values(), (target) =>
    translateShapeBitmask(shapeMask, target.q - anchor.q, target.r - anchor.r),
  ).filter((mask) => countSetBits(mask) === SHAPE_TILE_COUNT && (mask & lockedTilesMask) === 0n);
};

/** Every position each distinct shape can take on the unlocked tiles. */
export const precomputeShapeData = (potentials: PotentialShape[], lockedTilesMask: bigint): ShapeDataMap => {
  const shapeData: ShapeDataMap = new Map();
  for (const { canonicalForm, bitmask } of potentials) {
    if (shapeData.has(canonicalForm)) continue;
    const validPlacements = findValidPlacements(bitmask, lockedTilesMask);
    shapeData.set(canonicalForm, { id: canonicalForm, canonicalBitmask: bitmask, validPlacements });
  }
  return shapeData;
};

/** One branch that skips the first shape, and one for each place it can go. */
export const splitMaximalPlacement = (context: SolverTaskContext): BacktrackingBranchPayload[] => {
  const firstShape = context.potentials[0];
  if (!firstShape) return [];
  const toBranch = (startPlacements: PlacementRecord[]): BacktrackingBranchPayload => ({
    startPlacements,
    startPotentialIndex: AFTER_FIRST_SHAPE,
    context,
    originatingSolverType: 'maximal',
  });
  const placements = context.shapeDataMap.get(firstShape.canonicalForm)?.validPlacements ?? [];
  return [
    toBranch([]),
    ...placements.map((placementMask) => toBranch([{ shapeId: firstShape.id, placementMask }])),
  ];
};

interface BranchSearch {
  context: SolverTaskContext;
  placed: PlacementRecord[];
  best: SolutionRecord[];
  isCancelled: () => boolean;
}

const recordSolution = ({ best, placed }: BranchSearch, gridState: bigint) => {
  const count = placed.length;
  const bestCount = best[0]?.maxShapes ?? 0;
  if (count === 0 || count < bestCount) return;
  if (count > bestCount) best.length = 0;
  if (best.length < RAW_SOLUTION_LIMIT) {
    best.push({ gridState, placements: [...placed], maxShapes: count });
  }
};

const backtrack = (search: BranchSearch, potentialIndex: number, gridState: bigint) => {
  if (search.isCancelled()) return;
  const { potentials, shapeDataMap } = search.context;
  if (potentialIndex >= potentials.length) {
    recordSolution(search, gridState);
    return;
  }
  const { id, canonicalForm } = potentials[potentialIndex];
  for (const placementMask of shapeDataMap.get(canonicalForm)?.validPlacements ?? []) {
    if ((gridState & placementMask) !== 0n) continue;
    search.placed.push({ shapeId: id, placementMask });
    backtrack(search, potentialIndex + 1, gridState | placementMask);
    search.placed.pop();
  }
  backtrack(search, potentialIndex + 1, gridState);
};

const uniqueByGridState = (solutions: SolutionRecord[]): SolutionRecord[] => {
  const unique = new Map<bigint, SolutionRecord>();
  for (const solution of solutions) {
    if (!unique.has(solution.gridState)) unique.set(solution.gridState, solution);
  }
  return Array.from(unique.values());
};

/** The layouts with the most shapes in one branch, or null when nothing can be placed. */
export const searchMaximalBranch = (
  { context, startPlacements, startPotentialIndex = 0 }: BacktrackingBranchPayload,
  isCancelled: () => boolean = () => false,
): SolutionRecord[] | null => {
  const search: BranchSearch = { context, placed: [...startPlacements], best: [], isCancelled };
  const gridState = startPlacements.reduce((grid, p) => grid | p.placementMask, context.initialGridState);
  backtrack(search, startPotentialIndex, gridState);
  return search.best.length > 0 ? uniqueByGridState(search.best) : null;
};
