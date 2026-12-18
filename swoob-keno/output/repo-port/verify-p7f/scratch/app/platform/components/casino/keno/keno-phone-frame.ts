/**
 * The keno frame's height on a phone (below `md`). The route passes `phoneScroll`
 * to the immersive shell, so on a phone the frame sizes itself and the page
 * scrolls past the back link and the demo band above it.
 *
 * The height is the box the shell gives a viewport-fit scene: the dynamic
 * viewport minus the TopNav clearance (4rem, the shell's `pt-16`) and the bottom
 * nav clearance (4.5rem plus the safe area, the shell's bottom padding). It never
 * drops below 664px, the shortest portrait height look N lays out without its
 * pennants, rows, risk rail and chart running into each other. A shorter phone
 * scrolls a little further instead.
 */
export const KENO_PHONE_FRAME_HEIGHT =
	"max-md:h-[max(664px,calc(100dvh-8.5rem-env(safe-area-inset-bottom)))]";
