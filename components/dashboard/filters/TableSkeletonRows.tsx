"use client";

export function TableSkeletonRows({
  colSpan,
  rows = 6,
}: {
  colSpan: number;
  rows?: number;
}) {
  return (
    <>
      {Array.from({ length: rows }).map((_, index) => (
        <tr key={`skeleton-${index}`} className="border-b border-neutral-100" aria-hidden="true">
          <td colSpan={colSpan} className="px-4 py-3">
            <div className="h-3.5 animate-pulse rounded bg-neutral-100" />
          </td>
        </tr>
      ))}
    </>
  );
}
