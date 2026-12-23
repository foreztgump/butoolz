// Pure parts of Maximal Placement, shared by the worker and the page.
import { countSetBits, findLowestSetBitIndex, translateShapeBitmask } from './bitmaskUtils';
import { HEX_GRID_COORDS, TOTAL_TILES } from './shapedoctor.config';
import type {
  BacktrackingBranchPayload,
  PlacementRecord,
  PotentialShape,
  ShapeDataMap,
  SolutionRecord,
  SolverTaskContext,
} from './types';

const SHAPE_TILE_COUNT = 4;
export const LAYOUT_CAP = 500;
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

/** No search can place more: one of each shape, and four free tiles per shape. */
export const maximalUpperBound = ({ potentials, lockedTilesMask, initialGridState }: SolverTaskContext): number => {
  const freeTiles = TOTAL_TILES - countSetBits(lockedTilesMask | initialGridState);
  return Math.min(potentials.length, Math.floor(freeTiles / SHAPE_TILE_COUNT));
};

interface Layout {
  gridState: unknown;
  maxShapes?: number;
}

/** The layouts with the most shapes so far, one per grid state, at most LAYOUT_CAP of them. */
export interface LayoutCollection<T extends Layout> {
  maxShapes: number;
  layouts: Map<T['gridState'], T>;
}

const keepLayout = <T extends Layout>(collection: LayoutCollection<T>, layout: T) => {
  const count = layout.maxShapes ?? 0;
  if (count === 0 || count < collection.maxShapes) return;
  if (count > collection.maxShapes) {
    collection.layouts.clear();
    collection.maxShapes = count;
  }
  if (collection.layouts.size < LAYOUT_CAP && !collection.layouts.has(layout.gridState)) {
    collection.layouts.set(layout.gridState, layout);
  }
};

/** What was collected plus one more branch. Changes neither argument. */
export const mergeLayouts = <T extends Layout>(collected: LayoutCollection<T>, branch: T[]): LayoutCollection<T> => {
  const merged = { maxShapes: collected.maxShapes, layouts: new Map(collected.layouts) };
  branch.forEach((layout) => keepLayout(merged, layout));
  return merged;
};

/** More searching cannot change the answer: no higher count exists and no more layouts are kept. */
export const isSettled = <T extends Layout>(collection: LayoutCollection<T>, upperBound: number): boolean =>
  collection.maxShapes === upperBound && collection.layouts.size >= LAYOUT_CAP;

/** Resolves as soon as the answer is settled, without waiting for the branches still running. */
export const collectMaximalLayouts = <T extends Layout>(
  branches: PromiseLike<T[] | null>[],
  upperBound: number,
  onBranchDone: (doneCount: number, failure?: unknown) => void,
): Promise<LayoutCollection<T>> =>
  new Promise((resolve) => {
    let collected: LayoutCollection<T> = { maxShapes: 0, layouts: new Map() };
    let doneCount = 0;
    let isResolved = false;
    const finish = (found: T[] | null, failure?: unknown) => {
      if (isResolved) return;
      collected = mergeLayouts(collected, found ?? []);
      doneCount += 1;
      onBranchDone(doneCount, failure);
      isResolved = doneCount === branches.length || isSettled(collected, upperBound);
      if (isResolved) resolve(collected);
    };
    branches.forEach((branch) => branch.then(finish, (failure: unknown) => finish(null, failure)));
    if (branches.length === 0) resolve(collected);
  });

interface BranchSearch {
  context: SolverTaskContext;
  placed: PlacementRecord[];
  found: LayoutCollection<SolutionRecord>;
  upperBound: number;
  onNodeVisited: () => void;
}

/** False when the shapes left cannot improve on what is kept. */
const canStillCount = ({ context, placed, found }: BranchSearch, potentialIndex: number): boolean => {
  const reachable = placed.length + context.potentials.length - potentialIndex;
  const needed = found.layouts.size < LAYOUT_CAP ? found.maxShapes : found.maxShapes + 1;
  return reachable >= needed;
};

const backtrack = (search: BranchSearch, potentialIndex: number, gridState: bigint) => {
  search.onNodeVisited();
  if (isSettled(search.found, search.upperBound) || !canStillCount(search, potentialIndex)) return;
  const { potentials, shapeDataMap } = search.context;
  if (potentialIndex >= potentials.length) {
    keepLayout(search.found, { gridState, placements: [...search.placed], maxShapes: search.placed.length });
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

/** The layouts with the most shapes in one branch, or null when nothing can be placed. */
export const searchMaximalBranch = (
  { context, startPlacements, startPotentialIndex = 0 }: BacktrackingBranchPayload,
  onNodeVisited: () => void = () => {},
): SolutionRecord[] | null => {
  const search: BranchSearch = {
    context,
    placed: [...startPlacements],
    found: { maxShapes: 0, layouts: new Map() },
    upperBound: maximalUpperBound(context),
    onNodeVisited,
  };
  const gridState = startPlacements.reduce((grid, p) => grid | p.placementMask, context.initialGridState);
  backtrack(search, startPotentialIndex, gridState);
  return search.found.layouts.size > 0 ? Array.from(search.found.layouts.values()) : null;
};
