import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Component, type ErrorInfo, type ReactNode } from 'react';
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
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  public componentDidUpdate(prevProps: Props) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, message: '' });
    }
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('MyComputing ErrorBoundary caught:', error, info);
  }

  private handleRecover = () => {
    this.setState({ hasError: false, message: '' });
    if (this.props.onReset) {
      this.props.onReset();
    }
  };

  public render() {
    if (this.state.hasError) {
      let friendlyDetail =
        'Something went wrong while updating your Computing session. Your local progress remains safely saved.';
      if (this.state.message.includes('Missing or insufficient permissions')) {
        friendlyDetail =
          'Cloud sync permission check paused. Sign in with your verified teacher Google account in Teacher Settings or continue using local classroom mode.';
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
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-[#D98A16] border border-[#111827]/12">
                <AlertTriangle className="h-5 w-5" />
              </div>
            </div>
            <div>
              <h1 className="font-display text-xl font-extrabold text-[#111827]">
                {this.props.sectionLabel
                  ? `${this.props.sectionLabel} paused unexpectedly`
                  : `${SCHOOL_INFO.platformName} · ${SCHOOL_INFO.tagline}`}
              </h1>
              <p className="mt-1 text-xs font-medium text-[#475467] whitespace-nowrap">
                {SCHOOL_INFO.schoolName}
              </p>
            </div>
            <p className="text-sm leading-relaxed text-[#475467]">{friendlyDetail}</p>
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
                onClick={() => window.location.reload()}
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
