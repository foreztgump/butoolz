'use client';

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ResizableBox, ResizeCallbackData } from 'react-resizable';
import 'react-resizable/css/styles.css'; // Import default resizable styles
import {
  VolumeX,
  Volume2,
  Mic,
  Bell,
  X,
  Play,
  Pause, // Renamed from Stop for clarity
  RotateCcw, // Reset icon
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { pickCue, COMPLETION_BEEP, COUNTDOWN_BEEP } from '../cues';
import { TimerAudio } from '../timerAudio';
import type { AudioMode, TimerPreset } from '../types'; // Import types

// --- Constants ---
const DEFAULT_INITIAL_SIZE = { width: 192, height: 130 };
const DEFAULT_YELLOW_THRESHOLD = 10;
const DEFAULT_RED_THRESHOLD = 5;
const INTERVAL_MS = 50; // Timer update frequency

// Animation constants
const WARNING_PULSE_DURATION = 1.5;
const CRITICAL_PULSE_DURATION = 1.0;
const DEFAULT_TRANSITION_DURATION = 0.3;
const BOX_PULSE_SCALE = 1.02;
const PULSE_EASE = "easeInOut" as const;
const TRANSPARENT_BG = 'rgba(0, 0, 0, 0)';
const INFINITE_REPEAT = Infinity;
const WARNING_BG_COLORS = [
  'rgba(250, 204, 21, 0.6)',
  'rgba(250, 204, 21, 0.2)',
  'rgba(250, 204, 21, 0.6)',
];
const CRITICAL_BG_COLORS = [
  'rgba(239, 68, 68, 0.7)',
  'rgba(239, 68, 68, 0.3)',
  'rgba(239, 68, 68, 0.7)',
];

// --- Draggable Wrapper Component (Internal) ---
// Define interfaces for DraggableWrapper props and data
interface DraggableWrapperProps {
  children: React.ReactNode;
  defaultPosition?: { x: number; y: number };
  onStop?: (e: DraggableEvent, data: DraggableData) => void;
  handleClassName?: string; // Optional class name for the drag handle
}

// Placeholder types for DraggableEvent and DraggableData if react-draggable is not directly used
type DraggableEvent = MouseEvent | TouchEvent; // Basic placeholder
type DraggableData = { x: number; y: number; deltaX: number; deltaY: number; lastX: number; lastY: number }; // Basic placeholder

// Helper to get coordinates from Mouse or Touch events
function getEventCoordinates(e: MouseEvent | TouchEvent | React.MouseEvent | React.TouchEvent): { x: number, y: number } | null {
    if ('touches' in e && e.touches.length > 0) {
      return { x: e.touches[0].clientX, y: e.touches[0].clientY };
    } else if ('clientX' in e) {
      return { x: e.clientX, y: e.clientY };
    }
    return null; // Should not happen for supported event types
}

// Simple internal DraggableWrapper using basic state
const DraggableWrapper: React.FC<DraggableWrapperProps> = React.memo(({ children, defaultPosition = {x:0, y:0}, onStop, handleClassName }) => {
  const [position, setPosition] = useState(defaultPosition);
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<{ x: number, y: number } | null>(null);
  const posStartRef = useRef<{ x: number, y: number } | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null); // Ref for the draggable element

  // --- Unified Drag Start Logic ---
  const handleDragStart = (e: React.MouseEvent | React.TouchEvent) => {
    const coords = getEventCoordinates(e);
    if (!coords) return;

    const targetElement = e.target as HTMLElement;

    // --- Prevent drag start on interactive elements AND RESIZE HANDLE ---
    let currentElement: HTMLElement | null = targetElement;
    let isHandleOrInteractive = false;
    while (currentElement && currentElement !== wrapperRef.current) {
      const tagName = currentElement.tagName.toUpperCase();
      const role = currentElement.getAttribute('role');
      const isResizeHandle = currentElement.classList.contains('react-resizable-handle');
      if (tagName === 'BUTTON' || tagName === 'INPUT' || tagName === 'A' || role === 'slider' || isResizeHandle) {
        isHandleOrInteractive = true;
        break;
      }
      currentElement = currentElement.parentElement;
    }
    if (isHandleOrInteractive) return;
    // --- End Check ---

    // Determine if the event target is within the designated handle area (if specified)
    const dragInitiatorElement = handleClassName ? wrapperRef.current?.querySelector(`.${handleClassName}`) : wrapperRef.current;
    const canStartDrag = dragInitiatorElement?.contains(targetElement);

    // Check for left mouse button on mouse events
    const isLeftMouseButton = !('touches' in e) && e.button !== 0;

    if (canStartDrag && !isLeftMouseButton) {
      setIsDragging(true);
      dragStartRef.current = coords;
      posStartRef.current = { ...position };
      document.body.style.userSelect = 'none'; // Prevent text selection during drag
      document.body.style.cursor = 'grabbing';
      e.stopPropagation(); // Prevent potential parent handlers
      // For touch events, prevent default page scroll/zoom behavior
      if ('touches' in e) {
        // e.preventDefault(); // Caution: might prevent intended scroll on handle-less elements
      }
    }
  };

  // --- Unified Drag Move Logic ---
  const handleDragMove = useCallback((e: MouseEvent | TouchEvent) => {
    if (!isDragging || !dragStartRef.current || !posStartRef.current) return;

    const coords = getEventCoordinates(e);
    if (!coords) return;

    // Prevent page scroll during touch drag
    if ('touches' in e) {
        e.preventDefault();
    }

    const deltaX = coords.x - dragStartRef.current.x;
    const deltaY = coords.y - dragStartRef.current.y;
    const newPos = {
      x: posStartRef.current.x + deltaX,
      y: posStartRef.current.y + deltaY,
    };
    setPosition(newPos);
  }, [isDragging]); // Dependency: only isDragging

  // --- Unified Drag End Logic ---
  const handleDragEnd = useCallback((e: MouseEvent | TouchEvent) => {
    if (!isDragging || !dragStartRef.current || !posStartRef.current) return;

    // Get final coordinates, use dragStart if move event didn't provide coords (e.g., simple tap)
    // Note: For touch end, there are no coords in the event itself.
    // We rely on the last position calculated during touchmove.
    const lastKnownPos = position; // Use the latest state

    const deltaX = lastKnownPos.x - posStartRef.current.x;
    const deltaY = lastKnownPos.y - posStartRef.current.y;

    const data: DraggableData = {
        x: lastKnownPos.x,
        y: lastKnownPos.y,
        deltaX: deltaX,
        deltaY: deltaY,
        lastX: posStartRef.current.x,
        lastY: posStartRef.current.y
    };

    // Call onStop callback
    // Need to pass a generic or placeholder event if the original isn't suitable
    onStop?.(e as DraggableEvent, data);

    // Reset state
    setIsDragging(false);
    dragStartRef.current = null;
    posStartRef.current = null;
    document.body.style.userSelect = '';
    document.body.style.cursor = '';
  }, [isDragging, onStop, position]); // Add position dependency for calculating final delta


  // --- Attach/Detach Event Listeners ---
  useEffect(() => {
    if (isDragging) {
      // Use window listeners for broader capture area
      window.addEventListener('mousemove', handleDragMove, { passive: false });
      window.addEventListener('mouseup', handleDragEnd);
      window.addEventListener('touchmove', handleDragMove, { passive: false }); // passive: false to allow preventDefault
      window.addEventListener('touchend', handleDragEnd);
      window.addEventListener('touchcancel', handleDragEnd); // Handle cancellation
    } else {
       window.removeEventListener('mousemove', handleDragMove);
       window.removeEventListener('mouseup', handleDragEnd);
       window.removeEventListener('touchmove', handleDragMove);
       window.removeEventListener('touchend', handleDragEnd);
       window.removeEventListener('touchcancel', handleDragEnd);
       // Reset styles just in case end didn't fire correctly
       document.body.style.userSelect = '';
       document.body.style.cursor = '';
    }
    // Cleanup function
    return () => {
      window.removeEventListener('mousemove', handleDragMove);
      window.removeEventListener('mouseup', handleDragEnd);
      window.removeEventListener('touchmove', handleDragMove);
      window.removeEventListener('touchend', handleDragEnd);
      window.removeEventListener('touchcancel', handleDragEnd);
      // Ensure styles are reset on unmount if dragging
      if (isDragging) {
         document.body.style.userSelect = '';
         document.body.style.cursor = '';
      }
    };
  }, [isDragging, handleDragMove, handleDragEnd]); // Add handlers to dependency array

  // Use useMemo for transform style to avoid recalculation on every render
  const transformStyle = useMemo(() => ({
    transform: `translate(${position.x}px, ${position.y}px)`,
    position: 'absolute' as 'absolute',
    left: 0,
    top: 0,
    cursor: isDragging ? 'grabbing' : (handleClassName ? 'grab' : 'default')
    // Apply grab cursor only if a handle is defined or if dragging
  }), [position, isDragging, handleClassName]);

  return (
    <div
      ref={wrapperRef}
      style={transformStyle}
      onMouseDown={handleDragStart} // Attach unified handler
      onTouchStart={handleDragStart} // Attach unified handler
    >
      {children}
    </div>
  );
});
DraggableWrapper.displayName = 'DraggableWrapper';
// --- End Draggable Wrapper Component ---


// --- Timer Component Props ---
interface TimerProps {
  id: string; // Unique instance ID from the store
  preset: TimerPreset; // Contains title, startTime, sound config, thresholds
  position: { x: number; y: number }; // Initial position from store
  size: { width: number; height: number }; // Initial size from store
  onClose: (id: string) => void; // Callback to remove timer from store
  onPositionChange: (id: string, pos: { x: number; y: number }) => void; // Callback to update position in store
  onSizeChange: (id: string, size: { width: number; height: number }) => void; // Callback to update size in store
  // Global settings (could come from another store/context later)
  globalVolume?: number;
  globalAudioMode?: AudioMode;
}

// --- Utility Functions ---
function formatTime(totalSeconds: number): string {
  if (totalSeconds <= 0) return '00.0';
  const secs = Math.floor(totalSeconds);
  const tenths = Math.floor((totalSeconds - secs) * 10);
  const paddedSecs = secs < 10 ? `0${secs}` : `${secs}`;
  return `${paddedSecs}.${tenths}`;
}

// --- Main Timer Component ---
const Timer: React.FC<TimerProps> = React.memo(({
  id,
  preset,
  position,
  size: initialSizeFromStore,
  onClose,
  onPositionChange,
  onSizeChange,
  globalVolume = 0.5,
  globalAudioMode = 'voice',
}) => {
  // --- State ---
  const [timeLeft, setTimeLeft] = useState<number>(preset.initialTime);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [currentSize, setCurrentSize] = useState(initialSizeFromStore || DEFAULT_INITIAL_SIZE);
  const [localVolume, setLocalVolume] = useState<number>(globalVolume);
  const [localAudioMode, setLocalAudioMode] = useState<AudioMode>(globalAudioMode);
  const [isMuted, setIsMuted] = useState<boolean>(globalVolume === 0);

  // --- Refs for timing and preventing sound duplicates ---
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const startTimeTimestampRef = useRef<number>(0);
  const timeElapsedBeforePauseRef = useRef<number>(0);
  const lastWholeSecondNotifiedRef = useRef<number | null>(null);

  // --- Audio Setup ---
  const audioFileMap = useMemo(() => {
      const map: Record<string, string> = {};
      const { completionSound, warningSound, countdownSounds } = preset;
      if (completionSound) map[completionSound] = `/audio/${completionSound}.mp3`;
      if (warningSound) map[warningSound] = `/audio/${warningSound}.mp3`;
      if (countdownSounds) {
          Object.values(countdownSounds).forEach(alias => {
              if(alias && !map[alias]) map[alias] = `/audio/${alias}.mp3`;
          });
      }
       map[COUNTDOWN_BEEP] = `/audio/${COUNTDOWN_BEEP}.mp3`;
       map[COMPLETION_BEEP] = `/audio/${COMPLETION_BEEP}.mp3`;
      return map;
  }, [preset]);

  const [audio] = useState(() => new TimerAudio());
  useEffect(() => () => audio.release(), [audio]);

  // --- Size Scaling Calculation ---
  const scaleFactor = useMemo(() => {
    const initialWidth = preset.initialSize?.width || DEFAULT_INITIAL_SIZE.width;
    if (!initialWidth || initialWidth === 0) return 1;
    return Math.max(0.7, Math.min(2.0, currentSize.width / initialWidth));
  }, [currentSize.width, preset.initialSize]);

  // Base sizes for UI elements
  const baseTimeFontSizeRem = 1.875;
  const baseHeaderTextSizeRem = 0.75;
  const baseIconSizePx = 14;
  const baseCloseIconSizePx = 16;
  const baseSliderWidthPx = 40;

   // --- Clear Interval Function ---
   const clearIntervalRef = useCallback(() => {
       if (intervalRef.current) {
           clearInterval(intervalRef.current);
           intervalRef.current = null;
       }
   }, []);

   // --- Timer Logic Effect ---
   useEffect(() => {
      if (!isRunning) {
          clearIntervalRef();
          return;
      }

      const tick = () => {
          const currentTime = performance.now();
          const startTimestamp = startTimeTimestampRef.current;

          if (startTimestamp === 0) {
              console.error(`[${id}] Timer running but startTimestamp is 0! Stopping.`);
              setIsRunning(false);
              return;
          }

          const elapsedSinceStart = (currentTime - startTimestamp) / 1000;
          const totalElapsedTime = timeElapsedBeforePauseRef.current + elapsedSinceStart;
          let newTimeLeft = preset.initialTime - totalElapsedTime;

          if (isNaN(newTimeLeft)) {
             console.error(`[${id}] newTimeLeft became NaN! Stopping timer.`);
             setIsRunning(false);
             return;
          }

          const prevWholeSecond = lastWholeSecondNotifiedRef.current;
          const newWholeSecond = Math.floor(Math.max(0, newTimeLeft));

          if (prevWholeSecond !== null && prevWholeSecond > newWholeSecond) {
              const cue = pickCue({ previousSecond: prevWholeSecond, newSecond: newWholeSecond }, preset, localAudioMode);
              if (cue && !isMuted) audio.play(audioFileMap[cue]);
               lastWholeSecondNotifiedRef.current = newWholeSecond;
          } else if (prevWholeSecond === null) {
               lastWholeSecondNotifiedRef.current = newWholeSecond;
          }

          if (newTimeLeft <= 0) {
              // Timer reached zero. Only reset state here.
              // Sound playing is handled entirely by the countdown logic above.
              
              setTimeLeft(preset.initialTime);
              timeElapsedBeforePauseRef.current = 0;
              startTimeTimestampRef.current = performance.now(); // Reset start time for immediate restart if needed
              lastWholeSecondNotifiedRef.current = Math.floor(preset.initialTime);
          } else {
              setTimeLeft(newTimeLeft);
          }
      };

      intervalRef.current = setInterval(tick, INTERVAL_MS);

      return () => clearIntervalRef();

   }, [isRunning, preset, id, audio, audioFileMap, isMuted, localAudioMode, clearIntervalRef]);


  // --- Audio Volume Effect ---
   useEffect(() => {
       audio.setVolume(isMuted ? 0 : localVolume);
   }, [localVolume, isMuted, audio]);

  // --- Handlers ---
  const handleStart = useCallback(() => {
      if (!isRunning && timeLeft > 0) {
          audio.unlock(Object.values(audioFileMap));
          startTimeTimestampRef.current = performance.now();
          lastWholeSecondNotifiedRef.current = Math.floor(timeLeft);
          setIsRunning(true);
      }
  }, [isRunning, timeLeft, audio, audioFileMap]);

  const handlePause = useCallback(() => {
      if (isRunning) {
          clearIntervalRef();
          if (startTimeTimestampRef.current > 0) {
             const elapsedSinceStart = (performance.now() - startTimeTimestampRef.current) / 1000;
             timeElapsedBeforePauseRef.current += elapsedSinceStart;
          }
          startTimeTimestampRef.current = 0;
          setIsRunning(false);
      }
  }, [isRunning, clearIntervalRef]);

  const handleReset = useCallback(() => {
      if (isRunning) {
          // Timer is running: Reset time tracking but keep interval running
          timeElapsedBeforePauseRef.current = 0;
          startTimeTimestampRef.current = performance.now(); // Reset start time to now
          lastWholeSecondNotifiedRef.current = Math.floor(preset.initialTime); // Reset notification tracking
          // NOTE: We don't call setTimeLeft directly, the next interval tick will update it based on the reset refs.
      } else {
          // Timer is stopped: Perform the original full reset
          clearIntervalRef();
          setIsRunning(false);
          setTimeLeft(preset.initialTime);
          timeElapsedBeforePauseRef.current = 0;
          startTimeTimestampRef.current = 0;
          lastWholeSecondNotifiedRef.current = null;
      }
  }, [isRunning, preset.initialTime, clearIntervalRef]); // Add isRunning dependency

  const handleDragStop = useCallback((e: DraggableEvent, data: DraggableData) => {
     onPositionChange(id, { x: data.x, y: data.y });
  }, [id, onPositionChange]);

  const handleResizeStop = useCallback((event: React.SyntheticEvent, data: ResizeCallbackData) => {
      const newSize = { width: Math.round(data.size.width), height: Math.round(data.size.height) };
      setCurrentSize(newSize);
      onSizeChange(id, newSize);
  }, [id, onSizeChange]);

  const handleClose = useCallback(() => {
      clearIntervalRef();
      onClose(id);
  }, [id, onClose, clearIntervalRef]);

  // --- Calculate Visual Warning State ---
  const warningState = useMemo(() => {
    if (timeLeft <= 0) return 'default';
    const currentWholeSecond = Math.floor(timeLeft);
    const redT = preset.redThreshold ?? DEFAULT_RED_THRESHOLD;
    const yellowT = preset.yellowThreshold ?? DEFAULT_YELLOW_THRESHOLD;
    if (currentWholeSecond < redT) return 'red';
    if (currentWholeSecond < yellowT) return 'yellow';
    return 'default';
  }, [timeLeft, preset.redThreshold, preset.yellowThreshold]);


  // --- Animation Variants & Dynamic Classes ---
  const shouldReduceMotion = useReducedMotion();
  const steadyTransition = { duration: DEFAULT_TRANSITION_DURATION };
  const textBackgroundVariants = {
    default: { backgroundColor: TRANSPARENT_BG, transition: steadyTransition },
    yellow: shouldReduceMotion ? { backgroundColor: WARNING_BG_COLORS[0], transition: steadyTransition } : { backgroundColor: WARNING_BG_COLORS, transition: { duration: WARNING_PULSE_DURATION, repeat: INFINITE_REPEAT, ease: PULSE_EASE } },
    red: shouldReduceMotion ? { backgroundColor: CRITICAL_BG_COLORS[0], transition: steadyTransition } : { backgroundColor: CRITICAL_BG_COLORS, transition: { duration: CRITICAL_PULSE_DURATION, repeat: INFINITE_REPEAT, ease: PULSE_EASE } }
  };

  const boxPulseVariants = {
    default: { scale: 1, transition: { duration: DEFAULT_TRANSITION_DURATION } },
    red: { scale: [1, BOX_PULSE_SCALE, 1], transition: { duration: CRITICAL_PULSE_DURATION, ease: PULSE_EASE, repeat: INFINITE_REPEAT } }
  };

  // --- DEFINE NEW innerBoxClasses --- Includes styles previously on ResizableBox
  const innerBoxClasses = useMemo(() => {
      return `
        flex flex-col flex-grow h-full w-full // Layout classes
        bg-[hsl(240_10%_6%)] text-card-foreground // Re-apply explicit HSL value for dark card bg as workaround
        border rounded-lg shadow-lg overflow-hidden // Border, rounding, shadow, overflow
        transition-colors duration-300 // Smooth border color transition
        isolate // Creates new stacking context
        ${warningState === 'red' ? 'border-red-500' :
        warningState === 'yellow' ? 'border-amber-400' :
        'border-border'} // Dynamic border color
      `;
  }, [warningState]);

  return (
    <DraggableWrapper
      defaultPosition={position}
      onStop={handleDragStop}
      handleClassName="timer-drag-handle"
    >
      <ResizableBox
        width={currentSize.width}
        height={currentSize.height}
        minConstraints={[DEFAULT_INITIAL_SIZE.width * 0.7, DEFAULT_INITIAL_SIZE.height * 0.7]}
        maxConstraints={[DEFAULT_INITIAL_SIZE.width * 2.5, DEFAULT_INITIAL_SIZE.height * 2.5]}
        onResizeStop={handleResizeStop}
        className="relative shadow-lg overflow-hidden"
        axis="both"
        handle={(
            <div className="react-resizable-handle absolute bottom-0 right-0 w-4 h-4 cursor-nwse-resize bg-primary/20 hover:bg-primary/50 rounded-tl-md border-l border-t border-primary/50 z-10" />
        )}
      >
        <motion.div
          animate={warningState === 'red' && !shouldReduceMotion ? 'red' : 'default'}
          variants={boxPulseVariants}
          className="relative w-full h-full"
        >
           <div className={`${innerBoxClasses} w-full h-full`}>

              {/* Header: Drag Handle, Title, Controls */}
              <div className="timer-drag-handle bg-muted/50 p-1 border-b border-border flex justify-between items-center flex-shrink-0 space-x-1">
                 {/* Title (takes available space) */}
                 <h3
                   className="font-semibold truncate flex-grow pl-1 text-foreground/80"
                   title={preset.title}
                   style={{ fontSize: `${Math.max(0.6, baseHeaderTextSizeRem * scaleFactor)}rem` }}
                 >
                     {preset.title}
                 </h3>
                 {/* Controls (fixed size icons/buttons) */}
                 <div className="flex items-center flex-shrink-0">
                    <Button variant="ghost" size="icon" onClick={() => setIsMuted(!isMuted)} title={isMuted ? "Unmute" : "Mute"} aria-label={`Mute ${preset.title} timer`} aria-pressed={isMuted} className="h-6 w-6">
                      {isMuted ?
                        <VolumeX style={{ width: `${Math.max(10, Math.round(baseIconSizePx * scaleFactor))}px`, height: 'auto' }}/> :
                        <Volume2 style={{ width: `${Math.max(10, Math.round(baseIconSizePx * scaleFactor))}px`, height: 'auto' }}/>
                      }
                    </Button>
                    <input
                      type="range" min="0" max="1" step="0.05"
                      value={localVolume}
                      disabled={isMuted}
                      onChange={(e) => setLocalVolume(parseFloat(e.target.value))}
                      className="h-1.5 cursor-pointer disabled:opacity-50 accent-primary mx-1"
                      style={{ width: `${Math.max(25, Math.round(baseSliderWidthPx * scaleFactor))}px` }}
                      title={`Volume: ${Math.round(localVolume * 100)}%`}
                      role="slider"
                      aria-valuenow={localVolume}
                      aria-valuemin={0}
                      aria-valuemax={1}
                      aria-label="Volume control"
                    />
                    <Button variant="ghost" size="icon" onClick={() => setLocalAudioMode(prev => prev === 'voice' ? 'beep' : 'voice')} title={`Switch to ${localAudioMode === 'voice' ? 'Beep' : 'Voice'} Mode`} aria-label={`Switch ${preset.title} timer to ${localAudioMode === 'voice' ? 'beep' : 'voice'} mode`} className="h-6 w-6">
                      {localAudioMode === 'voice' ?
                        <Mic style={{ width: `${Math.max(10, Math.round(baseIconSizePx * scaleFactor))}px`, height: 'auto' }}/> :
                        <Bell style={{ width: `${Math.max(10, Math.round(baseIconSizePx * scaleFactor))}px`, height: 'auto' }}/>
                      }
                    </Button>
                    <Button variant="ghost" size="icon" onClick={handleClose} title="Close Timer" aria-label={`Close ${preset.title} timer`} className="h-6 w-6 text-destructive hover:bg-destructive/10">
                      <X style={{ width: `${Math.max(12, Math.round(baseCloseIconSizePx * scaleFactor))}px`, height: 'auto' }}/>
                    </Button>
                 </div>
              </div>

              {/* Body: Timer Display and Action Buttons */}
              <div className="flex-grow flex flex-col justify-center items-center p-1 space-y-1 overflow-hidden">
                 {/* Timer Value with Animated Background */}
                 <motion.div
                   className="mb-1 px-2 py-0.5 rounded"
                   variants={textBackgroundVariants}
                   animate={warningState}
                   style={{ originX: 0.5, originY: 0.5 }}
                 >
                   <div
                     className="font-mono font-bold text-center text-foreground tabular-nums"
                     style={{
                       fontSize: `${Math.max(1.25, baseTimeFontSizeRem * scaleFactor)}rem`,
                       lineHeight: '1',
                       userSelect: 'none',
                       WebkitUserSelect: 'none',
                       MozUserSelect: 'none',
                     }}>
                       {formatTime(timeLeft)}
                   </div>
                 </motion.div>

                 {/* Action Buttons */}
                 <div className="flex justify-center space-x-1 flex-shrink-0">
                    {!isRunning ? (
                      <Button size="sm" onClick={handleStart} disabled={timeLeft <= 0} className="bg-green-600 hover:bg-green-700 text-white px-2 py-0.5 h-6" title="Start/Resume Timer">
                        <Play className="w-4 h-4 mr-1" /> Start
                      </Button>
                    ) : (
                      <Button size="sm" onClick={handlePause} className="bg-orange-500 hover:bg-orange-600 text-white px-2 py-0.5 h-6" title="Pause Timer">
                         <Pause className="w-4 h-4 mr-1" /> Pause
                      </Button>
                    )}
                    <Button size="sm" onClick={handleReset} variant="outline" className="px-2 py-0.5 h-6 hover:bg-blue-500 hover:text-white" title="Reset Timer">
                      <RotateCcw className="w-4 h-4 mr-1" /> Reset
                    </Button>
                 </div>
              </div>
           </div>
        </motion.div>
      </ResizableBox>
    </DraggableWrapper>
  );
});

Timer.displayName = 'Timer';

export default Timer; 