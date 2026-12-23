import { precomputeShapeData, searchMaximalBranch, splitMaximalPlacement } from './solver.maximal';
import { HEX_GRID_COORDS, PREDEFINED_SHAPES } from './shapedoctor.config';
import type { PotentialShape } from './types';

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

/** Drives the solver the way the page does: precompute, split, search every branch, keep the best. */
const solve = (shapes: number[][], lockedTileIds: number[] = []) => {
  const potentials = shapes.map(toPotential);
  const lockedTilesMask = maskOf(lockedTileIds);
  const shapeDataMap = precomputeShapeData(potentials, lockedTilesMask);
  const context = { shapeDataMap, potentials, lockedTilesMask, initialGridState: 0n };
  const found = splitMaximalPlacement(context).flatMap((branch) => searchMaximalBranch(branch) ?? []);
  const maxShapes = found.reduce((max, solution) => Math.max(max, solution.maxShapes ?? 0), 0);
  return { maxShapes, solutions: found.filter((solution) => solution.maxShapes === maxShapes) };
};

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
