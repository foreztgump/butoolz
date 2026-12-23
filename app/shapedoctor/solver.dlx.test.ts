import { countSetBits, shapeStringToBitmask } from './bitmaskUtils';
import { PREDEFINED_SHAPES, TOTAL_TILES } from './shapedoctor.config';
import { findExactKTilingSolutions } from './solver.dlx';
import { precomputeShapeData } from './solver.maximal';

const FULL_BOARD = (1n << BigInt(TOTAL_TILES)) - 1n;
const ONE_ANSWER_LIMIT_MS = 500;

/** One exact tiling job as the worker builds it: each copy of a shape is its own instance. */
const tileBoard = (shapeNumbers: number[]) => {
  const potentials = shapeNumbers.map((shapeNumber, index) => {
    const canonicalForm = PREDEFINED_SHAPES[shapeNumber - 1];
    const bitmask = shapeStringToBitmask(canonicalForm);
    return { id: `${canonicalForm}::instance_${index}`, canonicalForm, bitmask, svgPath: '' };
  });
  const shapeData = precomputeShapeData(potentials, 0n);
  const byInstance = new Map(potentials.map((p) => [p.id, shapeData.get(p.canonicalForm)!]));
  return findExactKTilingSolutions(potentials.length, byInstance, [], potentials, 0n, 0n);
};

describe('exact tiling', () => {
  it('answers with one full tiling when repeated shapes allow a million orderings of it', () => {
    const shapeNumbers = [...Array(8).fill(2), ...Array(3).fill(30)];
    const startedAt = Date.now();

    const { solutions, error } = tileBoard(shapeNumbers);

    expect(Date.now() - startedAt).toBeLessThan(ONE_ANSWER_LIMIT_MS);
    expect(error).toBeUndefined();
    expect(solutions).toHaveLength(1);
    const [{ gridState, placements }] = solutions;
    expect(gridState).toBe(FULL_BOARD);
    expect(placements.reduce((tiles, p) => tiles + countSetBits(p.placementMask), 0)).toBe(TOTAL_TILES);
    expect(new Set(placements.map((p) => p.shapeId)).size).toBe(shapeNumbers.length);
  });

  it('returns nothing when the shapes cannot tile the board', () => {
    const { solutions, error } = tileBoard([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);

    expect(error).toBeUndefined();
    expect(solutions).toEqual([]);
  });
});
