import React, { ErrorInfo, ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null
    };
  }

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo);
  }

  public render() {
    const { children } = this.props;
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-black flex items-center justify-center p-6 text-center">
          <div className="max-w-md space-y-4">
            <div className="bg-rose-500/10 p-4 rounded-2xl inline-block">
              <span className="text-rose-500 text-4xl">⚠️</span>
            </div>
            <h1 className="text-xl font-bold text-white">Something went wrong</h1>
            <p className="text-zinc-400 text-sm">
              {this.state.error?.message.startsWith('{') 
                ? "A database permission error occurred. Please check your subscription status."
                : "An unexpected error occurred in the trading engine."}
            </p>
            <button 
              onClick={() => window.location.reload()}
              className="bg-white text-black font-bold px-6 py-2 rounded-lg hover:bg-zinc-200 transition-colors"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }

    return children;
  }
}

export default ErrorBoundary;
