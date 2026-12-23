// app/shapedoctor/solver.worker.ts - Optimized Backtracking Version

import * as workerpool from 'workerpool';
import { findExactKTilingSolutions } from './solver.dlx';
import { precomputeShapeData, searchMaximalBranch } from './solver.maximal';
import { 
  // Core Types
  PotentialShape,
  ShapeData,
  ShapeDataMap, 
  SolutionRecord, 
  // Parallel Task Communication Types
  SolverTaskContext,
  DLXBatchPayload,
  WorkerTaskPayload,
  WorkerMessageType,
  WorkerParallelResultMessage,
  WorkerParallelProgressMessage,
  WorkerParallelErrorMessage,
  WorkerParallelLogMessage,
  WorkerParallelResponseMessage,
  SerializedSolutionRecord,
} from './types';

// DEFINE ONLY types not exported from types.ts if needed
interface ShapeInput { id: string }; // Used internally by solver.dlx

// Define the type for the taskData specific to runCombinatorialExactTiling
// Based on the data passed from page.tsx
// REMOVE THIS INTERFACE as it references the old type and seems unused now
/*
interface ExactTilingTaskData extends SolverExecDataExactTiling {
    k: number;
    shapesToTileWith: { id: string }[];
}
*/

// State variable to store precomputed data for each shape (Now managed by context)
// let allShapeData: ShapeDataMap = new Map(); // Remove global state

// --- NEW Exported Function: Initialize Context ---
const initializeSolverContext = async (
  potentials: PotentialShape[],
  lockedTilesMaskStr: string // Expect string due to workerpool serialization
): Promise<ShapeDataMap> => {
  // console.log("[Worker Initialize] Received initialization request.");
  try {
    const lockedTilesMask = BigInt(lockedTilesMaskStr);
    const shapeDataMap = precomputeShapeData(potentials, lockedTilesMask);
    // We return the map directly; the workerpool promise handles the async nature.
    // console.log("[Worker Initialize] Context initialized successfully.");
    return shapeDataMap;
  } catch (error) {
    console.error("[Worker Initialize] Error during initialization:", error);
    throw error; // Re-throw to make it a worker error
  }
};

// --- Internal Solver Logic (Adapted from previous exports) ---

// Internal function for Exact Tiling (now processes combinations passed to it)
// Note: This function itself is NOT parallel, the loop over combinations is removed
const solveExactTilingCombination = (
  combination: string[], // Array of shape IDs for *this specific* combination
  kValue: number,
  context: SolverTaskContext
): SolutionRecord | null => {
    try {
      const { shapeDataMap, initialGridState, lockedTilesMask } = context;

      // The shapes to use are defined by the combination array
      const shapesToUseInput: ShapeInput[] = combination.map(id => ({ id }));

      // Need to map the incoming shape IDs (like shapeA::110...) to their canonical forms
      // to look up precomputed data in shapeDataMap.
      const shapeDataMapForCombination: ShapeDataMap = new Map();
      const canonicalFormsInCombination = new Set<string>();

      for (const fullShapeId of combination) {
         const parts = fullShapeId.split('::');
         if (parts.length === 2) {
             const canonicalForm = parts[0]; // Assuming ID format is canonical::uniqueifier or similar
             // TODO: Adjust canonicalForm extraction if ID format differs
             const precomputedData = shapeDataMap.get(canonicalForm);
             if (precomputedData) {
                 // We map the *instance ID* (fullShapeId) to the *precomputed canonical data*
                 // This allows buildDancingLinksConstraints to use the correct data for each instance.
                 shapeDataMapForCombination.set(fullShapeId, precomputedData);
                 canonicalFormsInCombination.add(canonicalForm);
             } else {
                 console.warn(`[Worker solveExactTilingCombination] Precomputed data not found for canonical form ${canonicalForm} (from ${fullShapeId})`);
             }
         } else {
             console.warn(`[Worker solveExactTilingCombination] Invalid shape ID format for lookup: ${fullShapeId}`);
         }
      }
      
      // Check if we actually found data for k unique canonical forms
      // This check might be redundant if the combination generation ensures k shapes are passed.
      // if (canonicalFormsInCombination.size !== kValue) {
      //     console.warn(`[Worker solveExactTilingCombination] Combination provided ${combination.length} IDs, but only mapped to ${canonicalFormsInCombination.size} unique canonical forms with data. Expected ${kValue}.`);
          // Potentially return null or handle error
      // }

      const result = findExactKTilingSolutions(
        kValue,
        shapeDataMapForCombination, // Pass the map keyed by INSTANCE ID
        [], // initialConstraints - not used in current dlx impl
        shapesToUseInput, // Array of { id: instanceId } for buildConstraints
        initialGridState,
        lockedTilesMask
      );

      if (result.solutions && result.solutions.length > 0) {
        return result.solutions[0]; // Return the first solution found for this combo
      } else if (result.error) {
         console.error(`[Worker solveExactTilingCombination] DLX error for combination ${combination.join(', ')}:`, result.error);
         // Decide if this should throw or just return null
         return null;
      } else {
        return null;
      }

    } catch (error) {
        console.error(`[Worker solveExactTilingCombination] Unexpected error processing combination ${combination.join(', ')}:`, error);
        // Decide how to handle unexpected errors - throw? log? return null?
        return null;
    }
};

// --- NEW Main Worker Entry Point for Parallel Tasks ---
const processParallelTask = async (task: WorkerTaskPayload): Promise<SerializedSolutionRecord | SerializedSolutionRecord[] | null> => {
    const originatingSolverType = task.data.originatingSolverType; // Extract type
    let finalResult: SerializedSolutionRecord | SerializedSolutionRecord[] | null = null; // Variable to store the final result (serialized)

    try {
        switch (task.type) {
            case 'DLX_BATCH':
                const { combinations, kValue, context } = task.data;
                const totalInBatch = combinations.length;
                let batchSolution: SerializedSolutionRecord | null = null; // Use Serialized type

                for (let i = 0; i < combinations.length; i++) {
                    const combination = combinations[i];
                    const solution = solveExactTilingCombination(combination, kValue, context);
                    
                    if (solution) {
                        // Solution found! Serialize and prepare to return.
                        batchSolution = {
                           ...solution,
                           gridState: solution.gridState.toString(), // Serialize BigInt
                           placements: solution.placements.map(p => ({ 
                               ...p, 
                               placementMask: p.placementMask.toString() // Serialize BigInt
                           }))
                        }; // No type assertion needed, shape matches SerializedSolutionRecord
                        break; // Stop processing this batch
                    }
                }

                // --- Emit progress AFTER loop completes --- 
                // Report the total number of combinations processed in THIS batch
                workerpool.workerEmit({ 
                    type: 'PARALLEL_PROGRESS',
                    payload: { checked: totalInBatch } // Report batch size as 'checked'
                } as WorkerParallelProgressMessage);
                // -----------------------------------------

                finalResult = batchSolution; // Set the result for this batch (serialized solution or null)
                break;

            case 'BACKTRACKING_BRANCH':
                const branchSolutions = searchMaximalBranch(task.data);

                // Serialize the entire array of solutions, or keep null if no solutions found
                finalResult = branchSolutions ? branchSolutions.map(solution => ({
                    ...solution,
                    gridState: solution.gridState.toString(), // Serialize BigInt for gridState
                    placements: solution.placements.map(p => ({
                        ...p,
                        placementMask: p.placementMask.toString() // Serialize BigInt for placementMask
                    }))
                })) : null; // Type matches SerializedSolutionRecord[] | null
                break;

            default:
                console.error("[Worker processParallelTask] Unknown task type received:", task);
                // Optionally emit error message
                workerpool.workerEmit({ 
                    type: 'PARALLEL_ERROR', 
                    payload: { message: `Unknown task type: ${(task as any).type}` } 
                } as WorkerParallelErrorMessage);
                finalResult = null; // Return null on unknown type
        }

    } catch (error: any) {
        const isCancellation = error instanceof workerpool.Promise.CancellationError || error.name === 'CancellationError';
        if (!isCancellation) {
            console.error(`[Worker processParallelTask] Error processing task type ${task.type}:`, error);
            // Optionally emit error message
            workerpool.workerEmit({ 
                type: 'PARALLEL_ERROR', 
                payload: { 
                    message: `Error in task ${task.type}: ${error.message}`,
                    originalTaskType: task.type 
                } 
            } as WorkerParallelErrorMessage);
        }
        throw error; // A null result would read as "nothing fits here"
    }
    
    // Return the final result (serialized solution(s) or null)
    return finalResult;
};


// --- Worker Registration (Updated) ---
workerpool.worker({
  initializeSolverContext: initializeSolverContext,
  processParallelTask: processParallelTask
});

// console.log('[Solver Worker] Worker updated for parallel tasks and ready.'); // Keep commented