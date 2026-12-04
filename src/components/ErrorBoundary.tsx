import { Component, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message };
  }

  componentDidCatch(error: Error) {
    console.error('ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        this.props.fallback ?? (
          <div className="flex min-h-[200px] items-center justify-center bg-ink-900 p-6 text-center">
            <div>
              <p className="text-sm text-terracotta-400">Bu bölüm yüklenemedi.</p>
              <p className="mt-1 text-xs text-ink-400">{this.state.message}</p>
            </div>
          </div>
        )
      );
    }
    return this.props.children;
  }
}
