import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  {children: React.ReactNode},
  ErrorBoundaryState
> {
  constructor(props: {children: React.ReactNode}) {
    super(props);
    this.state = {hasError: false, message: ''};
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {hasError: true, message: error.message};
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#09090D] p-6 text-white">
          <div className="w-full max-w-lg rounded-2xl border border-[#BE185D]/40 bg-[#12121A] p-6 shadow-2xl">
            <h1 className="font-display text-xl font-bold text-[#FBCFE8]">
              Terjadi Gangguan Sistem
            </h1>
            <p className="mt-2 text-sm text-slate-300">
              Aplikasi mengalami kesalahan saat memproses data. Silakan muat
              ulang halaman atau periksa hak akses akun Anda.
            </p>
            <pre className="mt-4 max-h-40 overflow-auto rounded-xl bg-black/50 p-3 font-mono text-xs text-pink-200">
              {this.state.message}
            </pre>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 rounded-xl bg-gradient-to-r from-[#BE185D] to-[#7E22CE] px-4 py-2.5 text-sm font-semibold text-white hover:opacity-95"
            >
              Muat Ulang Aplikasi
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
