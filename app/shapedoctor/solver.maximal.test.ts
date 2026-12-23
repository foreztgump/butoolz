import {
  LAYOUT_CAP,
  LayoutCollection,
  collectMaximalLayouts,
  isSettled,
  maximalUpperBound,
  mergeLayouts,
  precomputeShapeData,
  searchMaximalBranch,
  splitMaximalPlacement,
} from './solver.maximal';
import { HEX_GRID_COORDS, PREDEFINED_SHAPES } from './shapedoctor.config';
import type { PotentialShape, SolutionRecord, SolverTaskContext } from './types';

const SHAPE_SIZE = 4;
const BOARD_SPAN = 7;
const HEX_DIRECTIONS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]];
const TILE_IDS = HEX_GRID_COORDS.map((coord) => coord.id).sort((a, b) => a - b);
const COORD_BY_ID = new Map(HEX_GRID_COORDS.map((coord) => [coord.id, coord]));
const ID_BY_COORD = new Map(HEX_GRID_COORDS.map((coord) => [`${coord.q},${coord.r}`, coord.id]));

const maskOf = (tileIds: number[]) => tileIds.reduce((mask, id) => mask | (1n << BigInt(id - 1)), 0n);
const tileIdsOf = (mask: bigint) => TILE_IDS.filter((id) => (mask & maskOf([id])) !== 0n);
const tilesExcept = (openTileIds: number[]) => TILE_IDS.filter((id) => !openTileIds.includes(id));
const predefined = (shapeNumber: number) =>
  TILE_IDS.filter((id) => PREDEFINED_SHAPES[shapeNumber - 1][id - 1] === '1');

const toPotential = (tileIds: number[], index: number): PotentialShape => {
  const canonicalForm = TILE_IDS.map((id) => (tileIds.includes(id) ? '1' : '0')).join('');
  return { id: `${canonicalForm}::instance_${index}`, canonicalForm, bitmask: maskOf(tileIds), svgPath: '' };
};

const contextFor = (shapes: number[][], lockedTileIds: number[]) => {
  const potentials = shapes.map(toPotential);
  const lockedTilesMask = maskOf(lockedTileIds);
  const shapeDataMap = precomputeShapeData(potentials, lockedTilesMask);
  return { shapeDataMap, potentials, lockedTilesMask, initialGridState: 0n };
};

const emptyCollection = (): LayoutCollection<SolutionRecord> => ({ maxShapes: 0, layouts: new Map() });

/** One thread's version of the page: search the branches in turn, merge, stop once settled. */
const searchInTurn = (context: SolverTaskContext, onNodeVisited?: () => void) => {
  let collected = emptyCollection();
  for (const branch of splitMaximalPlacement(context)) {
    collected = mergeLayouts(collected, searchMaximalBranch(branch, onNodeVisited) ?? []);
    if (isSettled(collected, maximalUpperBound(context))) break;
  }
  return { maxShapes: collected.maxShapes, solutions: Array.from(collected.layouts.values()) };
};

const solve = (shapes: number[][], lockedTileIds: number[] = []) => searchInTurn(contextFor(shapes, lockedTileIds));

/** Oracle: every way to slide the drawn tiles onto open tiles of the board. */
const translationsOf = (tileIds: number[], lockedTileIds: number[] = []): number[][] => {
  const cells = tileIds.map((id) => COORD_BY_ID.get(id)!);
  const shifts = Array.from({ length: BOARD_SPAN * 2 + 1 }, (_, i) => i - BOARD_SPAN);
  return shifts.flatMap((dq) =>
    shifts
      .map((dr) => cells.map((cell) => ID_BY_COORD.get(`${cell.q + dq},${cell.r + dr}`)))
      .filter((moved) => moved.every((id) => id !== undefined && !lockedTileIds.includes(id)))
      .map((moved) => (moved as number[]).sort((a, b) => a - b)),
  );
};

/** Oracle: tries every placement, and no placement, for every shape. */
const exhaustiveMax = (shapes: number[][], lockedTileIds: number[]): number => {
  const options = shapes.map((shape) => translationsOf(shape, lockedTileIds));
  const best = (index: number, used: number[]): number => {
    if (index === options.length) return 0;
    const fitting = options[index].filter((tiles) => tiles.every((id) => !used.includes(id)));
    return fitting.reduce(
      (max, tiles) => Math.max(max, 1 + best(index + 1, [...used, ...tiles])),
      best(index + 1, used),
    );
  };
  return best(0, []);
};

const neighboursOf = (tileId: number): number[] => {
  const { q, r } = COORD_BY_ID.get(tileId)!;
  const found = HEX_DIRECTIONS.map(([dq, dr]) => ID_BY_COORD.get(`${q + dq},${r + dr}`));
  return found.filter((id): id is number => id !== undefined);
};

const connectedShapes = (size: number): number[][] => {
  if (size === 1) return TILE_IDS.map((id) => [id]);
  const grown = connectedShapes(size - 1).flatMap((shape) =>
    shape
      .flatMap(neighboursOf)
      .filter((id) => !shape.includes(id))
      .map((id) => [...shape, id].sort((a, b) => a - b)),
  );
  return Array.from(new Map(grown.map((shape) => [shape.join(), shape])).values());
};

const permutations = <T>(items: T[]): T[][] =>
  items.length <= 1
    ? [items]
    : items.flatMap((item, i) =>
        permutations([...items.slice(0, i), ...items.slice(i + 1)]).map((rest) => [item, ...rest]),
      );

const placementKeys = (masks: bigint[]) => masks.map((mask) => tileIdsOf(mask).join()).sort();

describe('maximal placement count', () => {
  it.each([
    { numbers: [2, 1], expected: 2 },
    { numbers: [35, 30, 12, 1], expected: 4 },
  ])('places $expected shapes for predefined shapes $numbers', ({ numbers, expected }) => {
    const result = solve(numbers.map(predefined));

    expect(result.maxShapes).toBe(expected);
  });

  it('reports the same maximum for every order the shapes are added in', () => {
    const locked = tilesExcept(TILE_IDS.slice(0, 24));
    const orders = permutations([35, 30, 12, 1]);

    const maxima = orders.map((order) => solve(order.map(predefined), locked).maxShapes);

    expect(new Set(maxima)).toEqual(new Set([exhaustiveMax([35, 30, 12, 1].map(predefined), locked)]));
  });

  it.each([
    { numbers: [2, 1], open: TILE_IDS },
    { numbers: [1, 2, 3], open: TILE_IDS.slice(0, 13) },
    { numbers: [20, 5, 31], open: TILE_IDS.slice(14, 34) },
    { numbers: [35, 30, 12, 1], open: TILE_IDS.slice(20) },
    { numbers: [7, 7, 18, 26, 33], open: TILE_IDS.slice(0, 22) },
  ])('matches an exhaustive search for predefined shapes $numbers', ({ numbers, open }) => {
    const locked = tilesExcept(open);

    const result = solve(numbers.map(predefined), locked);

    expect(result.maxShapes).toBe(exhaustiveMax(numbers.map(predefined), locked));
  });
});

describe('placements of a drawn shape', () => {
  it('finds all 30 positions of a shape drawn on tiles 14, 18, 21 and 25', () => {
    const potential = toPotential([14, 18, 21, 25], 0);

    const data = precomputeShapeData([potential], 0n).get(potential.canonicalForm);

    expect(data?.validPlacements).toHaveLength(30);
  });

  it('finds every translation of every connected 4-tile shape, wherever it is drawn', () => {
    const shapes = connectedShapes(SHAPE_SIZE);
    const potentials = shapes.map(toPotential);

    const data = precomputeShapeData(potentials, 0n);

    const wrong = shapes.filter((shape, i) => {
      const found = data.get(potentials[i].canonicalForm)?.validPlacements ?? [];
      return placementKeys(found).join(';') !== translationsOf(shape).map((tiles) => tiles.join()).sort().join(';');
    });
    expect(shapes.length).toBeGreaterThan(1000);
    expect(wrong).toEqual([]);
  });
});

describe('locked tiles', () => {
  const LOCKED = [5, 19, 26, 40];

  it('offers no placement that covers a locked tile', () => {
    const potentials = PREDEFINED_SHAPES.map((_, i) => toPotential(predefined(i + 1), i));

    const data = precomputeShapeData(potentials, maskOf(LOCKED));

    const placements = Array.from(data.values()).flatMap((shape) => shape.validPlacements);
    expect(placements.length).toBeGreaterThan(0);
    expect(placements.filter((mask) => (mask & maskOf(LOCKED)) !== 0n)).toEqual([]);
  });

  it('returns no solution that covers a locked tile', () => {
    const shapes = [35, 30, 12, 1].map(predefined);

    const { solutions } = solve(shapes, LOCKED);

    expect(solutions.length).toBeGreaterThan(0);
    expect(solutions.filter((solution) => (solution.gridState & maskOf(LOCKED)) !== 0n)).toEqual([]);
  });
});

/** Park-Miller generator, so a failing case can be run again. */
const seededRandom = (seed: number) => () => (seed = (seed * 48271) % 2147483647) / 2147483647;

const randomCase = (seed: number) => {
  const random = seededRandom(seed);
  const pick = (count: number) => Math.floor(random() * count);
  const shapes = Array.from({ length: 2 + pick(4) }, () => predefined(1 + pick(PREDEFINED_SHAPES.length)));
  const open = new Set([1 + pick(TILE_IDS.length)]);
  const openCount = 8 + pick(17);
  while (open.size < openCount) {
    const border = Array.from(open).flatMap(neighboursOf).filter((id) => !open.has(id));
    open.add(border[pick(border.length)]);
  }
  return { seed, shapes, locked: tilesExcept(Array.from(open)) };
};

const isPlacementOf = (shape: number[], tiles: number[]) =>
  translationsOf(shape).some((moved) => moved.join() === tiles.join());

/** Why a layout is wrong, or nothing when it is a legal one with `count` shapes. */
const faultsOf = (layout: SolutionRecord, shapes: number[][], lockedTileIds: number[], count: number) => {
  const used = layout.placements.flatMap((placement) => tileIdsOf(placement.placementMask));
  const shapeIndexes = layout.placements.map((placement) => Number(placement.shapeId.split('_').pop()));
  return [
    layout.placements.length !== count && 'wrong shape count',
    new Set(shapeIndexes).size !== count && 'a shape used twice',
    new Set(used).size !== used.length && 'overlap',
    used.some((id) => lockedTileIds.includes(id)) && 'locked tile covered',
    maskOf(used) !== layout.gridState && 'grid state does not match the placements',
    layout.placements.some((p, i) => !isPlacementOf(shapes[shapeIndexes[i]], tileIdsOf(p.placementMask))) &&
      'not the drawn shape',
  ].filter(Boolean);
};

const predefinedUpTo = (count: number) => Array.from({ length: count }, (_, i) => predefined(i + 1));

describe('early stop', () => {
  const CASES = Array.from({ length: 60 }, (_, i) => randomCase(i + 1));

  it('reports the same maximum as an exhaustive search on random small boards', () => {
    const wrong = CASES.filter(
      ({ shapes, locked }) => solve(shapes, locked).maxShapes !== exhaustiveMax(shapes, locked),
    ).map(({ seed }) => seed);

    expect(wrong).toEqual([]);
  });

  it('returns only legal layouts on random small boards', () => {
    const faults = CASES.flatMap(({ seed, shapes, locked }) => {
      const { maxShapes, solutions } = solve(shapes, locked);
      return solutions.flatMap((layout) => faultsOf(layout, shapes, locked, maxShapes).map((f) => `${seed}: ${f}`));
    });

    expect(faults).toEqual([]);
  });

  it('returns 500 different legal layouts of 8 shapes on the empty board', () => {
    const shapes = predefinedUpTo(8);

    const { maxShapes, solutions } = solve(shapes);

    expect(maxShapes).toBe(8);
    expect(solutions).toHaveLength(LAYOUT_CAP);
    expect(new Set(solutions.map((layout) => layout.gridState)).size).toBe(LAYOUT_CAP);
    expect(solutions.flatMap((layout) => faultsOf(layout, shapes, [], 8))).toEqual([]);
  });
});

describe('search effort', () => {
  const NODE_CEILING = 20_000;

  const nodesToSolve = (shapes: number[][], lockedTileIds: number[] = []) => {
    let nodes = 0;
    const result = searchInTurn(contextFor(shapes, lockedTileIds), () => void (nodes += 1));
    return { nodes, ...result };
  };

  it('settles predefined shapes 1 to 8 on the empty board within a fixed number of nodes', () => {
    const { nodes, maxShapes } = nodesToSolve(predefinedUpTo(8));

    expect(maxShapes).toBe(8);
    expect(nodes).toBeLessThan(NODE_CEILING);
  });

  it('stops at the number of shapes that fit the unlocked tiles', () => {
    // A tighter board than the empty one: 2.1 million nodes, and 17.6 million if the bound ignored locked tiles.
    const LOCKED_BOARD_CEILING = 4_000_000;

    const { nodes, maxShapes, solutions } = nodesToSolve(predefinedUpTo(12), [1, 3, 6, 10, 13]);

    expect(maxShapes).toBe(9);
    expect(solutions).toHaveLength(LAYOUT_CAP);
    expect(nodes).toBeLessThan(LOCKED_BOARD_CEILING);
  });
});

describe('merging branch results', () => {
  const layout = (gridState: string, maxShapes: number) => ({ gridState, maxShapes });
  const nothing = { maxShapes: 0, layouts: new Map<string, ReturnType<typeof layout>>() };
  const statesOf = (collection: typeof nothing) => Array.from(collection.layouts.keys());

  it('keeps only the layouts with the most shapes, one per grid state', () => {
    const first = mergeLayouts(nothing, [layout('a', 2), layout('b', 2)]);

    const second = mergeLayouts(first, [layout('c', 3), layout('c', 3)]);
    const third = mergeLayouts(second, [layout('d', 2), layout('e', 3)]);

    expect(third.maxShapes).toBe(3);
    expect(statesOf(third)).toEqual(['c', 'e']);
    expect(statesOf(first)).toEqual(['a', 'b']);
  });

  it('keeps at most 500 layouts and counts as settled only then', () => {
    const almost = mergeLayouts(nothing, Array.from({ length: LAYOUT_CAP - 1 }, (_, i) => layout(`${i}`, 4)));

    const full = mergeLayouts(almost, [layout('x', 4), layout('y', 4)]);

    expect(isSettled(almost, 4)).toBe(false);
    expect(full.layouts.size).toBe(LAYOUT_CAP);
    expect(isSettled(full, 4)).toBe(true);
    expect(isSettled(full, 5)).toBe(false);
  });

  const enough = Array.from({ length: LAYOUT_CAP }, (_, i) => layout(`${i}`, 4));
  const stillRunning = () => new Promise<never>(() => {});

  it('answers as soon as the result is settled, without waiting for other branches', async () => {
    const branches = [stillRunning(), Promise.resolve(enough), stillRunning()];

    const collected = await collectMaximalLayouts(branches, 4, () => {});

    expect(collected.layouts.size).toBe(LAYOUT_CAP);
  });

  it('waits for every branch when the result is not settled, and reports a failed one', async () => {
    const crash = new Error('worker crashed');
    const failures: unknown[] = [];
    const branches = [Promise.resolve([layout('a', 2)]), Promise.reject(crash), Promise.resolve(null)];

    const collected = await collectMaximalLayouts(branches, 4, (_, failure) => failure && failures.push(failure));

    expect(statesOf(collected)).toEqual(['a']);
    expect(failures).toEqual([crash]);
  });
});
