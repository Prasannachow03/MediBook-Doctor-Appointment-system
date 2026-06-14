// ============================================================
// LoadingSpinner.jsx
// ============================================================
import React from "react";

export default function LoadingSpinner({ fullScreen = false, size = "md" }) {
  const sizes = { sm: "h-4 w-4", md: "h-8 w-8", lg: "h-12 w-12" };

  const spinner = (
    <div className={`${sizes[size]} border-4 border-primary-100 border-t-primary-600 rounded-full animate-spin`} />
  );

  if (fullScreen) {
    return (
      <div className="fixed inset-0 bg-white flex flex-col items-center justify-center z-50 gap-4">
        <div className="h-12 w-12 border-4 border-primary-100 border-t-primary-600 rounded-full animate-spin" />
        <p className="text-sm text-gray-400 font-medium tracking-wide">Loading MediBook…</p>
      </div>
    );
  }

  return spinner;
}
