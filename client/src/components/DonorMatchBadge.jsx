// export default function DonorMatchBadge({ availabilityProbability, combinedScore }) {
//   if (typeof availabilityProbability !== 'number') return null;

//   const pct = Math.round(availabilityProbability * 100);

//   return (
//     <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-medium text-sky-700 ring-1 ring-inset ring-sky-200">
//       <span>Match {pct}%</span>
//       {typeof combinedScore === 'number' && (
//         <span className="text-sky-500">• Score {combinedScore.toFixed(2)}</span>
//       )}
//     </span>
//   );
// }

import React from 'react';
import { Sparkles } from 'lucide-react';

export default function DonorMatchBadge({
  availabilityProbability,
  combinedScore,
  fallback = false,
}) {
  if (typeof availabilityProbability !== 'number') return null;

  const pct = Math.max(0, Math.min(100, Math.round(availabilityProbability * 100)));
  const toneClass =
    pct >= 75
      ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
      : pct >= 45
        ? 'bg-sky-50 text-sky-700 ring-sky-200'
        : 'bg-amber-50 text-amber-700 ring-amber-200';

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${toneClass}`}
      title={
        fallback
          ? 'Estimated donor availability score (ML fallback)'
          : 'Predicted donor availability & match score via ML'
      }
    >
      <Sparkles className="w-3 h-3 shrink-0" />
      <span>Match {pct}%</span>
      {typeof combinedScore === 'number' && (
        <span className="opacity-75">• {combinedScore.toFixed(2)}</span>
      )}
    </span>
  );
}