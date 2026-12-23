'use client'

import React, { useMemo } from 'react'
import { Marker, Popup } from 'react-leaflet'
import type { MapMarkerData } from '@/lib/map-data'
import { createLeafletIcon } from '@/lib/map-data'
import L from 'leaflet'
import MarkerPopup from './MarkerPopup'
import type { LeafletEventHandlerFnMap } from 'leaflet' // Import type for event handlers

interface MarkerLayerProps {
  categorySlug: string
  markers: MapMarkerData[] // Keep the array identity stable, or React.memo below stops working
}

const MarkerLayer: React.FC<MarkerLayerProps> = ({ categorySlug, markers }) => {
  // Create the icon instance only once per categorySlug
  const icon = useMemo(() => createLeafletIcon(categorySlug), [categorySlug])

  // Optimization: Return null if no markers to render
  if (markers.length === 0) {
    return null;
  }

  return (
    <>
      {markers.map((marker, index) => {
        // Define event handlers for each marker
        const eventHandlers: LeafletEventHandlerFnMap = {
          popupopen: (e) => {
            const popup = e.popup;
            // Need a slight delay for the content to render in the DOM
            setTimeout(() => {
              const img = popup.getElement()?.querySelector('img');
              if (img && !img.complete) { // Check if image exists and isn't already loaded
                const handleLoad = () => {
                  popup.update();
                  // Clean up the listener after it runs once
                  img.removeEventListener('load', handleLoad);
                  // console.log('Popup updated after image load');
                };
                img.addEventListener('load', handleLoad);
              }
            }, 0); // Minimal delay
          },
          // Optional: Add popupclose handler for more robust cleanup if needed
        };

        return (
          <Marker
            key={`${categorySlug}-${index}-${marker.lat}-${marker.lng}`}
            position={[marker.lat, marker.lng]}
            icon={icon}
            title={marker.title} // Used for browser tooltip on hover
            eventHandlers={eventHandlers} // Add event handlers
          >
            <Popup>
              <MarkerPopup 
                title={marker.title}
                popup={marker.popup}
                img={marker.img}
              />
            </Popup>
          </Marker>
        )
      })}
    </>
  )
}

export default React.memo(MarkerLayer) // Memoize for performance 