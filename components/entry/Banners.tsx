"use client";

/** Success / error banners (entry area). */
export function SuccessBanner({ message }: { message: string }) {
  return (
    <div
      role="status"
      className="mb-5 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700"
    >
      {message}
    </div>
  );
}

export function ErrorBanner({ message, details }: { message: string; details?: string }) {
  return (
    <div role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
      <p className="font-medium">{message}</p>
      {details ? <p className="mt-1 text-xs text-red-500/80">{details}</p> : null}
    </div>
  );
}
