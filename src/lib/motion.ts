import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

export const motionPresets = Object.freeze({
  quick: Object.freeze({ duration: 0.2, ease: 'power2.out' }),
  reveal: Object.freeze({ duration: 0.65, ease: 'power3.out' }),
  cinematic: Object.freeze({ duration: 1.05, ease: 'power3.inOut' }),
  stagger: 0.08,
});

let registered = false;
export function initializeMotion() {
  if (typeof window === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
  if (!registered) {
    gsap.registerPlugin(ScrollTrigger);
    registered = true;
  }
  return { gsap, ScrollTrigger };
}

type Motion = NonNullable<ReturnType<typeof initializeMotion>>;
type Cleanup = () => void;
const scopes = new WeakMap<Element, Cleanup>();

// Each scope owns only its own animations and listeners. Content stays visible
// when JavaScript is unavailable or reduced motion is requested.
export function mountMotion(scope: Element, setup: (motion: Motion) => void | Cleanup): Cleanup {
  scopes.get(scope)?.();
  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  let context: ReturnType<typeof gsap.context> | undefined;
  let cleanup: void | Cleanup;
  let disposed = false;
  const stop = () => {
    try { if (typeof cleanup === 'function') cleanup(); }
    finally {
      cleanup = undefined;
      context?.revert();
      context = undefined;
    }
  };
  const start = () => {
    if (disposed || context || !scope.isConnected) return;
    const motion = initializeMotion();
    if (!motion) return;
    context = gsap.context(() => {}, scope);
    try { context.add(() => { cleanup = setup(motion); }); }
    catch (error) { stop(); throw error; }
  };
  const sync = () => { if (preference.matches) stop(); else start(); };
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    preference.removeEventListener('change', sync);
    window.removeEventListener('pagehide', stop);
    window.removeEventListener('pageshow', sync);
    scopes.delete(scope);
    stop();
  };
  scopes.set(scope, dispose);
  preference.addEventListener('change', sync);
  window.addEventListener('pagehide', stop);
  window.addEventListener('pageshow', sync);
  try { sync(); } catch (error) { dispose(); throw error; }
  return dispose;
}
