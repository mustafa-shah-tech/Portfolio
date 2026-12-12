import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { initializeMotion } from './motion';

let activeCleanup: (() => void) | undefined;

export function setupSmoothScroll() {
  activeCleanup?.();
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const desktop = matchMedia('(hover: hover) and (pointer: fine) and (min-width: 901px)');
  const root = document.documentElement;
  let lenis: Lenis | undefined;
  let frame = 0;
  const destroy = () => {
    cancelAnimationFrame(frame);
    lenis?.destroy();
    lenis = undefined;
    root.classList.remove('smooth-scroll-active');
  };
  const sync = () => {
    if (preference.matches || !desktop.matches || root.classList.contains('drawer-active')) {
      destroy();
      return;
    }
    if (lenis) return;
    const motion = initializeMotion();
    if (!motion) return;
    lenis = new Lenis({ smoothWheel: true, syncTouch: false, lerp: 0.12, autoRaf: false, prevent: node => !!node.closest('dialog, textarea, select, [data-lenis-prevent]') });
    root.classList.add('smooth-scroll-active');
    lenis.on('scroll', motion.ScrollTrigger.update);
    const tick = (time: number) => {
      lenis?.raf(time);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  };
  const observer = new MutationObserver(sync);
  observer.observe(root, { attributes: true, attributeFilter: ['class'] });
  preference.addEventListener('change', sync);
  desktop.addEventListener('change', sync);
  window.addEventListener('pagehide', destroy);
  window.addEventListener('pageshow', sync);
  const cleanup = () => {
    observer.disconnect();
    preference.removeEventListener('change', sync);
    desktop.removeEventListener('change', sync);
    window.removeEventListener('pagehide', destroy);
    window.removeEventListener('pageshow', sync);
    destroy();
    if (activeCleanup === cleanup) activeCleanup = undefined;
  };
  activeCleanup = cleanup;
  try { sync(); } catch (error) { cleanup(); throw error; }
  return cleanup;
}
