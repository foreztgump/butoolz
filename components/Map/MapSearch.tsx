'use client'

import React, { useState, useEffect, useId, useRef } from 'react'
import type { AggregatedMarkerData } from '@/lib/map-data'
import { Input } from "@/components/ui/input" // Assuming Shadcn Input
// Use standard div for scrolling for now
import { ScrollArea } from "@/components/ui/scroll-area" // Import ScrollArea
import { SearchIcon } from 'lucide-react'
import { getSearchKeyAction, NO_ACTIVE_RESULT } from './searchKeyboard'

interface MapSearchProps {
  allMarkers: AggregatedMarkerData[]
  isLoading: boolean
  error: string | null
  onSelect: (lat: number, lng: number) => void // Callback when result is clicked
}

const MapSearch: React.FC<MapSearchProps> = ({ 
  allMarkers, 
  isLoading, 
  error, 
  onSelect 
}) => {
  const [searchTerm, setSearchTerm] = useState('')
  const [searchResults, setSearchResults] = useState<AggregatedMarkerData[]>([])
  const [activeIndex, setActiveIndex] = useState(NO_ACTIVE_RESULT)
  const [isOpen, setIsOpen] = useState(false)
  const listboxId = useId()
  const searchContainerRef = useRef<HTMLDivElement>(null);

  // Debounce search term updates slightly to avoid excessive filtering on fast typing
  const debouncedSearchTerm = useDebounce(searchTerm, 200); 

  // Filter markers based on the debounced search term
  useEffect(() => {
    setActiveIndex(NO_ACTIVE_RESULT) // The old index would point at a different marker
    if (isLoading || error || !debouncedSearchTerm) {
      setSearchResults([]);
      return;
    }

    const lowerCaseSearch = debouncedSearchTerm.toLowerCase();
    const filtered = allMarkers.filter(marker => 
      marker.title?.toLowerCase().includes(lowerCaseSearch) || 
      marker.popup?.toLowerCase().includes(lowerCaseSearch)
    );
    setSearchResults(filtered);

  }, [debouncedSearchTerm, allMarkers, isLoading, error]);

  const closeResults = () => {
    setIsOpen(false)
    setActiveIndex(NO_ACTIVE_RESULT)
  }

  // Handle clicking outside to close results
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (searchContainerRef.current && !searchContainerRef.current.contains(event.target as Node)) {
        closeResults();
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [searchContainerRef]);

  const handleSelectResult = (marker: AggregatedMarkerData) => {
    onSelect(marker.lat, marker.lng)
    setSearchTerm('') // Clear search term after selection
    setSearchResults([]) // Clear results
    closeResults()
  }

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (!searchTerm || event.nativeEvent.isComposing) return
    const action = getSearchKeyAction(event.key, activeIndex, searchResults.length)
    if (!action) return
    if (action.type === 'close') {
      closeResults() // Leaves the default action alone, so Tab still moves focus
      return
    }
    event.preventDefault()
    if (action.type === 'choose') {
      handleSelectResult(searchResults[action.index])
      return
    }
    setIsOpen(true)
    setActiveIndex(action.index)
  }

  const showResults = isOpen && searchTerm.length > 0 && !isLoading && !error;

  return (
    <div 
      ref={searchContainerRef}
      // Responsive positioning: Top-left offset on small, top-right on medium+
      className="absolute top-4 left-16 right-4 z-[1000] 
                 md:left-auto md:right-4 md:w-80 
                 bg-background/80 backdrop-blur-sm rounded-md p-1 shadow-lg"
    >
      <div className="relative">
        <SearchIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="text"
          placeholder="Search markers by title..."
          value={searchTerm}
          onChange={(e) => {
            setSearchTerm(e.target.value)
            setActiveIndex(NO_ACTIVE_RESULT) // The old results stay until the debounce ends, so Enter must not choose one
            setIsOpen(true)
          }}
          onFocus={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          role="combobox"
          aria-label="Search markers"
          aria-autocomplete="list"
          aria-expanded={showResults && searchResults.length > 0}
          aria-controls={listboxId}
          aria-activedescendant={activeIndex === NO_ACTIVE_RESULT ? undefined : getOptionId(listboxId, activeIndex)}
          autoComplete="off"
          className="w-full pl-9 pr-4 py-2 border"
          disabled={isLoading || !!error}
        />
      </div>

      {isOpen && isLoading && <div className="absolute mt-1 w-[calc(100%-0.5rem)] left-1 rounded-md bg-popover p-2 text-sm text-muted-foreground shadow-md">Loading all marker data...</div>}
      {isOpen && error && <div className="absolute mt-1 w-[calc(100%-0.5rem)] left-1 rounded-md bg-destructive p-2 text-sm text-destructive-foreground shadow-md">{error}</div>}

      {showResults && (
        <div className="absolute mt-1 w-[calc(100%-0.5rem)] left-1 rounded-md bg-[hsl(var(--popover))] text-[hsl(var(--popover-foreground))] shadow-md">
          <ScrollArea className="h-60 w-full p-2">
            {searchResults.length > 0 ? (
              <SearchResultList
                listboxId={listboxId}
                results={searchResults}
                activeIndex={activeIndex}
                onSelect={handleSelectResult}
              />
            ) : (
              <p className="p-2 text-sm text-[hsl(var(--muted-foreground))] text-center">No results found.</p>
            )}
          </ScrollArea>
        </div>
      )}
    </div>
  )
}

const getOptionId = (listboxId: string, index: number) => `${listboxId}-option-${index}`

interface SearchResultListProps {
  listboxId: string
  results: AggregatedMarkerData[]
  activeIndex: number
  onSelect: (marker: AggregatedMarkerData) => void
}

const SearchResultList: React.FC<SearchResultListProps> = ({ listboxId, results, activeIndex, onSelect }) => {
  // Focus stays in the input, so the browser does not scroll to the active option itself
  useEffect(() => {
    document.getElementById(getOptionId(listboxId, activeIndex))?.scrollIntoView({ block: 'nearest' })
  }, [listboxId, activeIndex])

  return (
    <ul id={listboxId} role="listbox" aria-label="Search results">
      {results.map((marker, index) => (
        <li
          key={`${marker.categorySlug}-${index}-${marker.lat}`}
          id={getOptionId(listboxId, index)}
          role="option"
          aria-selected={index === activeIndex}
          onClick={() => onSelect(marker)}
          className="cursor-pointer p-2 rounded text-sm hover:bg-[hsl(var(--accent))] aria-selected:bg-[hsl(var(--accent))] aria-selected:outline-2 aria-selected:-outline-offset-2 aria-selected:outline-[hsl(var(--ring))]"
        >
          {marker.title || 'Untitled Marker'}
          <span className="text-xs text-[hsl(var(--muted-foreground))] ml-1">({marker.popup.split('<br>')[0]})</span>
        </li>
      ))}
    </ul>
  )
}

// Simple debounce hook
function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);

  return debouncedValue;
}


export default MapSearch 