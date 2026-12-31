import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { isDynamicImportError } from '../../utils/lazyWithRetry';
import { reportClientError, sanitiseTelemetryText } from '../../utils/superAgentClient';
import { LogicPrismLogo, SCHOOL_INFO } from './SchoolBrandMark';

interface Props {
  children: ReactNode;
  inline?: boolean;
  sectionLabel?: string;
  resetKey?: string;
  onReset?: () => void;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public override state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  public override componentDidUpdate(prevProps: Props) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, message: '' });
    }
  }

  public override componentDidCatch(error: Error, info: ErrorInfo) {
    const safeMessage = sanitiseTelemetryText(
      error?.message || 'Unexpected UI error',
      240
    );
    reportClientError(error, {
      source: 'error-boundary',
      componentStack: info?.componentStack ?? '',
    });
    console.error('MyComputing ErrorBoundary caught:', safeMessage);
  }

  private handleRecover = () => {
    this.setState({ hasError: false, message: '' });
    if (this.props.onReset) {
      this.props.onReset();
    }
  };

  public override render() {
    if (this.state.hasError) {
      let friendlyDetail =
        'Something went wrong while updating your Computing session. Your local progress remains safely saved.';
      if (isDynamicImportError(this.state.message)) {
        friendlyDetail =
          'A fresh classroom update just finished loading. Tap Reload Application to open the updated view cleanly.';
      } else if (this.state.message.includes('Missing or insufficient permissions')) {
        friendlyDetail =
          'Your teacher session needs a quick refresh. Please reload or sign in again with your verified school Google account.';
      }

      return (
        <div
          className={
            this.props.inline
              ? 'flex items-center justify-center py-10 px-4'
              : 'min-h-screen atelier-canvas flex items-center justify-center p-6'
          }
        >
          <div className="studio-card max-w-lg w-full p-8 text-center space-y-4">
            <div className="mx-auto flex items-center justify-center gap-3">
              <LogicPrismLogo size="sm" />
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-strand-data-deep border border-ink-primary/12">
                <AlertTriangle className="h-5 w-5" />
              </div>
            </div>
            <div>
              <h1 className="font-display text-xl font-extrabold text-ink-primary">
                {this.props.sectionLabel
                  ? `${this.props.sectionLabel} paused unexpectedly`
                  : `${SCHOOL_INFO.platformName} · ${SCHOOL_INFO.tagline}`}
              </h1>
              <p className="mt-1 text-xs font-medium text-ink-secondary whitespace-nowrap">
                {SCHOOL_INFO.schoolName}
              </p>
            </div>
            <p className="text-sm leading-relaxed text-ink-secondary">{friendlyDetail}</p>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {this.props.inline && (
                <button
                  type="button"
                  onClick={this.handleRecover}
                  className="studio-btn-primary"
                >
                  <RotateCcw className="h-4 w-4" />
                  Recover View
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  if (typeof window !== 'undefined' && typeof window.caches !== 'undefined') {
                    void window.caches
                      .keys()
                      .then((keys) =>
                        Promise.all(
                          keys
                            .filter((k) => k.startsWith('mycomputing-'))
                            .map((k) => window.caches.delete(k))
                        )
                      )
                      .catch(() => {})
                      .finally(() => window.location.reload());
                  } else {
                    window.location.reload();
                  }
                }}
                className={this.props.inline ? 'studio-btn-secondary' : 'studio-btn-primary mx-auto'}
              >
                <RotateCcw className="h-4 w-4" />
                Reload Application
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
