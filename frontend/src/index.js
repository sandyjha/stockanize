import React from 'react';
import ReactDOM from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import './index.css';
import App from './App';

// Defer ResizeObserver callbacks to next animation frame & suppress benign loop warnings
if (typeof window !== 'undefined') {
  const isResizeObserverLoopError = (val) =>
    typeof val === 'string' && val.includes('ResizeObserver loop');

  if (typeof window.ResizeObserver !== 'undefined') {
    const NativeResizeObserver = window.ResizeObserver;
    window.ResizeObserver = class extends NativeResizeObserver {
      constructor(callback) {
        super((entries, observer) => {
          window.requestAnimationFrame(() => {
            callback(entries, observer);
          });
        });
      }
    };
  }

  const originalConsoleError = window.console.error;
  window.console.error = (...args) => {
    if (args.some((arg) => isResizeObserverLoopError(arg))) {
      return;
    }
    originalConsoleError.apply(window.console, args);
  };

  const prevOnError = window.onerror;
  window.onerror = (message, source, lineno, colno, error) => {
    if (
      isResizeObserverLoopError(message) ||
      isResizeObserverLoopError(error?.message)
    ) {
      return true;
    }
    return prevOnError ? prevOnError(message, source, lineno, colno, error) : false;
  };

  window.addEventListener(
    'error',
    (event) => {
      if (
        isResizeObserverLoopError(event?.message) ||
        isResizeObserverLoopError(event?.error?.message)
      ) {
        event.stopImmediatePropagation();
        event.preventDefault();
      }
    },
    true
  );
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60000,
      refetchOnWindowFocus: false,
    },
  },
});

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </React.StrictMode>
);