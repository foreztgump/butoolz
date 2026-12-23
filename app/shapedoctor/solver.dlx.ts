// app/shapedoctor/solver.dlx.ts
// Dedicated solver for finding EXACT K-shape tilings using dancing-links.

import { DancingLinks, type Result } from 'dancing-links';
import { 
    ShapeData, 
    PlacementRecord, 
    SolutionRecord // ADD SolutionRecord back
} from './types'; // REMOVE .js
import { 
    bitmaskToTileIds, 
    countSetBits 
} from './bitmaskUtils'; // REMOVE .js
import { TOTAL_TILES } from './shapedoctor.config'; // REMOVE .js

// KEEP local ShapeInput definition
interface ShapeInput { id: string };
type ShapeDataMap = Map<string, ShapeData>; // Keep local definition

// --- Matrix Generation for dancing-links ---
const buildDancingLinksConstraints = (
    allShapeData: ShapeDataMap, // Use local type
    shapesToTileWith: ShapeInput[], // Use local type
    initialGridState: bigint, 
    lockedTilesMask: bigint
): { constraints: { data: PlacementRecord, row: (0 | 1)[] }[], columnCount: number } => {
    // Calculate available tiles
    const availableTiles = new Set<number>();
    for (let i = 1; i <= TOTAL_TILES; i++) {
        if (!((lockedTilesMask >> BigInt(i - 1)) & 1n)) { // Check if the bit for tile i is NOT set in lockedTilesMask
            availableTiles.add(i);
        }
    }
    const availableTileCount = availableTiles.size;
    if (availableTileCount === 0) {
        return { constraints: [], columnCount: 0 };
    }

    const constraints: { data: PlacementRecord, row: (0 | 1)[] }[] = [];
    const columnIndexMap: Map<string, number> = new Map();
    let currentColumnIndex = 0;

    // --- Define Column Indices --- 
    // 1. The K Shape *INSTANCES* (Primary Items)
    const shapeInstanceIndexToData = new Map<number, { shapeId: string, instanceIndex: number }>();
    // 1. The K Shapes (Primary Items)
    shapesToTileWith.forEach((shape, index) => {
        const colName = `shape_instance_${index}`; // Unique column for each instance
        columnIndexMap.set(colName, currentColumnIndex);
        shapeInstanceIndexToData.set(currentColumnIndex, { shapeId: shape.id, instanceIndex: index });
        currentColumnIndex++;
    });
    // 2. The Available Tiles (Primary Items)
    for (const tileId of availableTiles) {
        // Check if the available tile is already occupied initially
        if (((initialGridState >> BigInt(tileId - 1)) & 1n)) {
             throw new Error(`Cannot find exact tiling: Available Tile ${tileId} is initially occupied.`);
        }
        const colName = `tile_${tileId}`;
        columnIndexMap.set(colName, currentColumnIndex++);
    }
    
    const numColumns = currentColumnIndex; // Total number of primary items

    // --- Define Rows (Constraints) ---
    // Iterate through each shape *instance* provided
    shapesToTileWith.forEach((shapeInstance, instanceIndex) => {
        const shapeId = shapeInstance.id;
        const shapeData = allShapeData.get(shapeId); // Get data using the ID
        if (!shapeData || !shapeData.validPlacements) {
            console.warn(`[Build Constraints] No shape data or valid placements found for shape ID: ${shapeId} (instance ${instanceIndex}). Skipping.`);
            return; // continue the forEach loop
        }

        // Get the column index specific to this *instance*
        const shapeInstanceColName = `shape_instance_${instanceIndex}`;
        const shapeInstanceColIndex = columnIndexMap.get(shapeInstanceColName);
        if (shapeInstanceColIndex === undefined) {
            console.error(`[Build Constraints] CRITICAL: Could not find column index for ${shapeInstanceColName}. This should not happen.`);
            return; // continue the forEach loop
        }

        for (const placementMask of shapeData.validPlacements) {

            if ((initialGridState & placementMask) === 0n) {
                const coveredTileIds = bitmaskToTileIds(placementMask);
                let allCoveredTilesAvailable = true;
                for(const tileId of coveredTileIds) {
                    const tileColName = `tile_${tileId}`;
                    if (!columnIndexMap.has(tileColName)) {
                        allCoveredTilesAvailable = false;
                        break;
                    }
                }

                if (allCoveredTilesAvailable) {
                    const row = new Array(numColumns).fill(0) as (0 | 1)[]; 
                    
                    // 1. Set the shape *instance* column
                    row[shapeInstanceColIndex] = 1;

                    // 2. Set the covered tile columns
                    for(const tileId of coveredTileIds) {
                        const tileColName = `tile_${tileId}`;
                        const tileColIndex = columnIndexMap.get(tileColName)!;
                        row[tileColIndex] = 1;
                    }

                    constraints.push({
                        data: { shapeId: shapeId, placementMask }, // Store original shape ID
                        row: row // Assign the correctly typed row
                    });
                }
            }
        }
    }); // End forEach loop over shape instances
    
    return { constraints, columnCount: numColumns }; 
};


// --- Function: findExactKTilingSolutions --- 
// Refactored version for exact cover with k specific shapes
export function findExactKTilingSolutions(
    k: number,                     // Target number of shapes
    shapeDataMap: ShapeDataMap,    // Precomputed placements for ALL potential shapes
    _initialConstraints: PlacementRecord[], // Marked unused
    shapesToUse: ShapeInput[],       // List of shapes TO USE for tiling (should have length k)
    initialGridState: bigint = 0n, 
    lockedTilesMask: bigint = 0n   
): { solutions: SolutionRecord[], error?: string } { 
    if (k !== shapesToUse.length) {
        console.error(`[DLX findExactKTilingSolutions] Mismatch: k is ${k} but shapesToUse has ${shapesToUse.length} items!`);
        return { solutions: [], error: `Input mismatch: k=${k}, number of shapes provided=${shapesToUse.length}` };
    }
     const startTime = Date.now();
    try {
        // Build constraints using only the shapesToUse and available tiles
        const { constraints, columnCount } = buildDancingLinksConstraints(
            shapeDataMap,
            shapesToUse,
            initialGridState,
            lockedTilesMask
        );

        if (constraints.length === 0 || columnCount === 0) {
             return { solutions: [] };
         }
         
        let dlxSolutions: Result<PlacementRecord>[][] = [];
        try {
            const dlx = new DancingLinks<PlacementRecord>();
            const solver = dlx.createSolver({ columns: columnCount });
            for (const constraint of constraints) {
                solver.addBinaryConstraint(constraint.data, constraint.row);
            }
            // Every tiling of one combination fills the same tiles, so one is the whole answer.
            // findAll also lists each ordering of repeated shapes: 967,680 for one full board.
            dlxSolutions = solver.findOne();
        } catch(dlxError) {
            console.error("[DLX findExactKTilingSolutions] Error calling findOne:", dlxError);
            return { solutions: [], error: `DLX Solver Error: ${dlxError instanceof Error ? dlxError.message : String(dlxError)}` };
        }
        
        // Convert the single dlx solution (if found) to SolutionRecord format
        const formattedSolutions: SolutionRecord[] = [];
        for (const solutionItems of dlxSolutions) {
            const placements: PlacementRecord[] = solutionItems.map(item => item.data);

            if (placements.length === k) {
                const finalGridState = placements.reduce((acc, p) => acc | p.placementMask, initialGridState);
                formattedSolutions.push({ gridState: finalGridState, placements });
            } else {
                console.warn(`[DLX findExactKTilingSolutions] Solution found by findOne has ${placements.length} items, expected ${k}. Discarding.`); // Corrected message
            }
        }

        return { solutions: formattedSolutions };

    } catch (error) {
        const errorEndTime = Date.now();
        console.error("[DLX findExactKTilingSolutions] Error:", error);
        return { 
            solutions: [], 
            error: `Error in findExactKTilingSolutions: ${error instanceof Error ? error.message : String(error)} (Took ${errorEndTime - startTime}ms)` 
        };
     }
} 