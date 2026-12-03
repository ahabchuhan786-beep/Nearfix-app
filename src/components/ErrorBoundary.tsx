import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected application error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('NearFix ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#f5f6f8] dark:bg-[#111718] flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl p-6 space-y-4 text-center shadow-sm">
            <div className="w-11 h-11 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 flex items-center justify-center mx-auto text-amber-700 dark:text-amber-300">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h1 className="text-base font-semibold text-stone-900 dark:text-stone-100">
                NearFix encountered an issue
              </h1>
              <p className="text-xs text-stone-600 dark:text-stone-400 break-words">
                {this.state.errorMessage}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0f766e] hover:bg-[#115e59] rounded-xl"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reload NearFix</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    localStorage.removeItem('nearfix_superapp_state_v2');
                    localStorage.removeItem('dropr_superapp_state_v2');
                    localStorage.removeItem('nearfix_rider_profile_state_v1');
                  } catch {
                    // ignore storage errors
                  }
                  window.location.reload();
                }}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-stone-700 dark:text-stone-200 bg-stone-100 dark:bg-[#1f2829] border border-stone-200 dark:border-[#2a3738] rounded-xl"
              >
                <span>Reset Cache &amp; Reload</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
