"use client";

import { Bookmark, Search, Sparkles } from 'lucide-react';

/** An indeterminate state: the service does not report progress. */
export function ProcessingState({ kind, count }: { kind: 'organize' | 'search'; count: number }) {
  const organizing = kind === 'organize';
  return <div className={`processing-state ${organizing ? 'processing-large' : 'processing-inline'}`} role="status" aria-live="polite">
    <div className="processing-art" aria-hidden="true">
      <span className="processing-sheet sheet-back"><Bookmark size={15}/></span>
      <span className="processing-sheet sheet-middle"><Bookmark size={15}/></span>
      <span className="processing-sheet sheet-front">{organizing ? <Sparkles size={18}/> : <Search size={18}/>}</span>
    </div>
    <div className="processing-copy">
      <strong>{organizing ? 'Finding a place for your links' : 'Searching your library'}</strong>
      <p>{organizing ? `Organizing ${count.toLocaleString()} bookmark${count === 1 ? '' : 's'} into collections. Larger libraries can take a little longer.` : `Looking through ${count.toLocaleString()} bookmark${count === 1 ? '' : 's'} for relevant matches.`}</p>
      <span className="processing-indicator" aria-hidden="true"><i/><i/><i/></span>
    </div>
  </div>;
}
