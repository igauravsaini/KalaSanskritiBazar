import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, errorMessage: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, errorMessage: error.message || 'Unexpected application error' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('UI ErrorBoundary caught:', error, info.componentStack);
  }

  handleReload = () => {
    this.setState({ hasError: false, errorMessage: '' });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F6F1E7] flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#FAF7F1] border border-[#DDD2C0] rounded-sm p-6 text-center">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-sm bg-[#FAF0EE] text-[#9E2F26] mb-4">
              <AlertTriangle className="w-6 h-6" aria-hidden="true" />
            </div>
            <h1 className="font-display text-2xl font-semibold text-[#1F1B18] mb-2">
              Something went wrong
            </h1>
            <p className="text-[15px] text-[#635A50] mb-6 break-words">
              {this.state.errorMessage}
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-2.5 rounded-sm bg-[#1E2852] hover:bg-[#161E3E] text-[#FAF7F1] font-medium transition-colors cursor-pointer"
            >
              <RotateCcw className="w-5 h-5" aria-hidden="true" />
              <span>Reload page</span>
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
