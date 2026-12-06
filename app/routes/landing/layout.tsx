import { Outlet } from "react-router"

import { HeroBackground } from "./components/hero-background"

/**
 * The layout of the landing page (/) and onboarding (/welcome): the shader
 * background, rendered once here so it keeps running, without reloading,
 * while the user moves between them. Fixed, so it stays put while a long
 * onboarding step scrolls.
 *
 * In a view transition the page above it is what animates (it's named
 * landing-page), while the background stays live underneath; data-landing tells
 * app.css the new page is in this layout.
 */
export default function LandingLayout() {
  return (
    <div data-landing className="relative isolate min-h-svh">
      <HeroBackground className="fixed inset-0 -z-10" />
      <div className="[view-transition-name:landing-page]">
        <Outlet />
      </div>
    </div>
  )
}
