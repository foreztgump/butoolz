"use client"

import React, { useState, useEffect } from "react"
import { Cookies } from "react-cookie-consent" // Only import Cookies helper
import { Button } from "@/components/ui/button"
import { CONSENT_COOKIE_NAME, consentGrant } from "@/lib/consent"

// Declare Gtag type on window
declare global {
  interface Window {
    gtag: (...args: any[]) => void
    dataLayer: any[]
  }
}

// Helper function to update Google Consent Mode
const updateConsent = (granted: boolean) => {
  if (typeof window !== "undefined" && typeof window.gtag === "function") {
    window.gtag("consent", "update", consentGrant(granted))
  } else {
    console.error("gtag function not found on window for consent update.")
  }
}

const CONSENT_EXPIRY_DAYS = 150
const BANNER_DELAY_MS = 4000; // 4 seconds

const CookieConsentBanner: React.FC = () => {
  const [showBanner, setShowBanner] = useState(false) // Start hidden

  useEffect(() => {
    if (Cookies.get(CONSENT_COOKIE_NAME) !== undefined) return

    const timer = setTimeout(() => setShowBanner(true), BANNER_DELAY_MS)
    return () => clearTimeout(timer)
  }, [])

  const saveChoice = (granted: boolean) => {
    updateConsent(granted)
    Cookies.set(CONSENT_COOKIE_NAME, String(granted), { expires: CONSENT_EXPIRY_DAYS })
    setShowBanner(false)
  }

  if (!showBanner) {
    return null
  }

  // Render custom banner UI - Using brighter explicit dark colors
  return (
    <div
      role="dialog"
      aria-live="polite"
      aria-label="Cookie Consent Banner"
      // Brighter background and border
      className="dark fixed bottom-0 left-0 right-0 z-50 w-full p-4 bg-neutral-800 border-t border-neutral-600 flex items-center justify-between gap-4 animate-fade-in"
    >
      <p className="text-sm flex-grow text-neutral-200"> {/* Brighter text */}
        This website uses cookies to enhance the user experience and analyze
        website traffic. By clicking "Accept", you agree to our use of cookies.
      </p>
      <div className="flex flex-shrink-0 gap-2 items-center">
        {/* Brighter explicit button styles for dark theme */}
        <Button
          variant="outline"
          size="sm"
          onClick={() => saveChoice(false)}
          // Brighter outline-like dark theme styles
          className="bg-transparent border border-neutral-500 text-neutral-200 hover:bg-neutral-700 hover:text-neutral-100 focus-visible:ring-neutral-400"
        >
          Decline
        </Button>
        <Button
          variant="default"
          size="sm"
          onClick={() => saveChoice(true)}
          // Brighter default-like dark theme styles (white button)
          className="bg-white text-black hover:bg-neutral-200 focus-visible:ring-white"
        >
          Accept
        </Button>
      </div>
    </div>
  )
}

export default CookieConsentBanner 