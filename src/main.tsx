import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

declare global {
  interface Window {
    gm_authFailure?: () => void;
  }
}

window.gm_authFailure = () => {
  window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
};

const origConsoleError = console.error.bind(console);
console.error = (...args: unknown[]) => {
  const joined = args.map((a) => String(a)).join(' ');
  if (/OverQuotaMapError|QuotaExceededError|OVER_QUERY_LIMIT/i.test(joined)) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
  origConsoleError(...args);
};

// Reveal subtle horizontal scrollbar only while user is actively swiping/scrolling sideways
const swipeTimers = new WeakMap<HTMLElement, number>();
const markSwiping = (target: EventTarget | null) => {
  if (!(target instanceof HTMLElement)) return;
  const el = target.closest('[class*="overflow-x-auto"], .swipe-scroll') as HTMLElement | null;
  const scroller = el || (target.scrollWidth > target.clientWidth + 2 ? target : null);
  if (!scroller || scroller.scrollWidth <= scroller.clientWidth + 2) return;

  scroller.classList.add('is-swiping');
  const prev = swipeTimers.get(scroller);
  if (prev) window.clearTimeout(prev);
  swipeTimers.set(
    scroller,
    window.setTimeout(() => {
      scroller.classList.remove('is-swiping');
    }, 900)
  );
};

if (typeof document !== 'undefined') {
  document.addEventListener('scroll', (e) => markSwiping(e.target), {
    capture: true,
    passive: true,
  });
  document.addEventListener('touchmove', (e) => markSwiping(e.target), {
    capture: true,
    passive: true,
  });
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
