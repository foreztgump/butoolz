// app/shapedoctor/solver.worker.ts - Optimized Backtracking Version

import * as workerpool from 'workerpool';
// @ts-ignore - Ignore missing types for mathjs if not critical
import { combinations as mathCombinations } from 'mathjs';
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

// --- Utility Function: Generate Combinations ---
function* combinations<T>(arr: T[], k: number): Generator<T[]> {
    if (k < 0 || k > arr.length) {
        return;
    }
    if (k === 0) {
        yield [];
        return;
    }
    if (k === arr.length) {
        yield arr;
        return;
    }
    
    const first = arr[0];
    const rest = arr.slice(1);
    
    // Combinations including the first element
    for (const combo of combinations(rest, k - 1)) {
        yield [first, ...combo];
    }
    
    // Combinations excluding the first element
    for (const combo of combinations(rest, k)) {
        yield combo;
    }
}

// State variable to store precomputed data for each shape (Now managed by context)
// let allShapeData: ShapeDataMap = new Map(); // Remove global state

// ponytail: workerpool defines no isCancelled, so this is false today. Real Cancel is a follow-up.
const isTaskCancelled = () => Boolean((workerpool as any).isCancelled?.());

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

// Helper to calculate combinations safely
function calculateTotalCombinations(n: number, k: number): number {
    if (k < 0 || k > n) {
        return 0;
    }
    if (k === 0 || k === n) {
        return 1;
    }
    if (k > n / 2) {
        k = n - k; // Optimization
    }
    try {
        // Use a library or careful implementation for large numbers if needed
        // For moderate N (like 24 choose 11), standard numbers should be okay
        // but using a library like mathjs is safer.
        const result = mathCombinations(n, k);
        if (typeof result === 'number' && isFinite(result)) {
             return result;
        }
         console.warn(`[Combinations] Calculation resulted in non-finite number for C(${n}, ${k}). Reporting 0.`);
        return 0; // Or throw error / handle appropriately
    } catch (e) {
        console.error(`[Combinations] Error calculating C(${n}, ${k}):`, e);
        return 0; // Indicate failure
    }
}

// --- Internal Solver Logic (Adapted from previous exports) ---

// Internal function for Exact Tiling (now processes combinations passed to it)
// Note: This function itself is NOT parallel, the loop over combinations is removed
const solveExactTilingCombination = (
  combination: string[], // Array of shape IDs for *this specific* combination
  kValue: number,
  context: SolverTaskContext
): SolutionRecord | null => {
    // console.log(`[Worker solveExactTilingCombination] Solving for combination: ${combination.join(', ')}`);
    try {
      // --- Add cancellation check early ---
      if ((workerpool as any).isCancelled && (workerpool as any).isCancelled()) {
          // console.log("[Worker solveExactTilingCombination] Cancelled before DLX execution.");
          return null; 
      }
      // ---------------------------------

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
        // console.log(`[Worker solveExactTilingCombination] Solution FOUND for combination: ${combination.join(', ')}`);
        return result.solutions[0]; // Return the first solution found for this combo
      } else if (result.error) {
         console.error(`[Worker solveExactTilingCombination] DLX error for combination ${combination.join(', ')}:`, result.error);
         // Decide if this should throw or just return null
         return null;
      } else {
        // console.log(`[Worker solveExactTilingCombination] No solution for combination: ${combination.join(', ')}`);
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
    const taskStartTime = Date.now();
    const originatingSolverType = task.data.originatingSolverType; // Extract type
    let finalResult: SerializedSolutionRecord | SerializedSolutionRecord[] | null = null; // Variable to store the final result (serialized)

    try {
        switch (task.type) {
            case 'DLX_BATCH':
                const { combinations, kValue, context } = task.data;
                const totalInBatch = combinations.length;
                let batchSolution: SerializedSolutionRecord | null = null; // Use Serialized type
                // console.log(`[Worker processParallelTask] Processing DLX_BATCH with ${totalInBatch} combinations.`);

                for (let i = 0; i < combinations.length; i++) {
                    // -- Check cancellation WITHIN loop --
                    if ((workerpool as any).isCancelled && (workerpool as any).isCancelled()) {
                        // console.log("[Worker processParallelTask] DLX_BATCH cancelled during loop.");
                        return null; // Exit if cancelled, returning null
                    }
                    // --------------------------------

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
                const branchSolutions = searchMaximalBranch(task.data, isTaskCancelled);
                // console.log("[Worker processParallelTask] BACKTRACKING_BRANCH finished.");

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
        finalResult = null; // Return null on error

    } finally {
         const taskEndTime = Date.now();
         // console.log(`[Worker processParallelTask] Finished task type ${task.type} in ${taskEndTime - taskStartTime}ms`);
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