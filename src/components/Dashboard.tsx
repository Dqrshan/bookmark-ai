"use client";

import { useMemo, useState } from 'react';
import { Bookmark, Download, ExternalLink, Folder, LayoutGrid, Search, Sparkles, X, Plus, ArrowUpRight, Library, RotateCcw } from 'lucide-react';
import { AIAnalysisResult, CategorizedBookmark } from '@/lib/aiService';
import { bookmarksToHtml } from '@/lib/bookmarkExport';
import { ProcessingState } from '@/components/ProcessingState';

interface Props { data: AIAnalysisResult; onChange: (data: AIAnalysisResult) => void; onReset: () => void; storageError: string }

function bookmarkHostname(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.hostname : '';
  } catch {
    return '';
  }
}

function BookmarkIcon({ bookmark, colorIndex }: { bookmark: CategorizedBookmark; colorIndex: number }) {
  const [status, setStatus] = useState<'pending' | 'loaded' | 'failed'>('pending');
  const hostname = bookmarkHostname(bookmark.url);
  const initial = (bookmark.title.trim() || hostname || 'L').slice(0, 1).toUpperCase();

  return (
    <span className={`site-icon icon-${colorIndex}`} aria-hidden="true">
      {status !== 'loaded' && initial}
      {hostname && status !== 'failed' && (
        // eslint-disable-next-line @next/next/no-img-element -- Favicons are already sized by the provider.
        <img
          src={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(hostname)}&sz=32`}
          alt=""
          width={20}
          height={20}
          loading="lazy"
          referrerPolicy="no-referrer"
          className={status === 'loaded' ? undefined : 'site-icon-pending'}
          onLoad={() => setStatus('loaded')}
          onError={() => setStatus('failed')}
        />
      )}
    </span>
  );
}

export function Dashboard({ data, onChange, onReset, storageError }: Props) {
  const [page, setPage] = useState(1);
  const [category, setCategory] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [aiQuery, setAiQuery] = useState('');
  const [resultsQuery, setResultsQuery] = useState('');
  const [aiResults, setAiResults] = useState<CategorizedBookmark[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState('');
  const [newCollection, setNewCollection] = useState('');
  const [creating, setCreating] = useState(false);
  const categories = useMemo(() => Array.from(new Set([...(data.categories || []), ...data.bookmarks.map(b => b.category)])).filter(Boolean).sort((a,b) => a.localeCompare(b)), [data]);
  const shown = useMemo(() => (aiResults ?? data.bookmarks).filter(b => (!category || b.category === category) && `${b.title} ${b.url}`.toLowerCase().includes(query.toLowerCase())), [aiResults, category, data.bookmarks, query]);
  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil(shown.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pageBookmarks = shown.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const counts = useMemo(() => data.bookmarks.reduce<Record<string, number>>((acc, b) => { acc[b.category] = (acc[b.category] || 0) + 1; return acc; }, {}), [data.bookmarks]);
  const exportFile = () => {
    const url = URL.createObjectURL(new Blob([bookmarksToHtml(data.bookmarks)], { type: 'text/html;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = 'organized-bookmarks.html'; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const move = (bookmark: CategorizedBookmark, destination: string) => {
    const index = data.bookmarks.indexOf(bookmark);
    if (index < 0) return;
    const bookmarks = data.bookmarks.map((b, i) => i === index ? { ...b, category: destination } : b);
    onChange({ categories, bookmarks });
    setAiResults(null); setPage(1);
  };
  const searchAI = async (e: React.FormEvent) => {
    e.preventDefault(); if (!aiQuery.trim()) return;
    setSearching(true); setError('');
    try {
      const res = await fetch('/api/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query: aiQuery, bookmarks: data.bookmarks }) });
      const json = await res.json(); if (!res.ok) throw new Error(json.error || 'Search failed.');
      // Resolve returned entries to library objects so collection editing remains available.
      const remaining = [...data.bookmarks];
      setAiResults(json.relevantBookmarks.map((match: CategorizedBookmark) => { const i = remaining.findIndex(b => b.url === match.url && b.title === match.title && b.category === match.category && b.addDate === match.addDate); return i < 0 ? match : remaining.splice(i, 1)[0]; }));
      setResultsQuery(aiQuery.trim()); setCategory(null); setQuery(''); setPage(1);
    } catch (err) { setError(err instanceof Error ? err.message : 'Search failed.'); }
    finally { setSearching(false); }
  };
  const createCollection = (e: React.FormEvent) => {
    e.preventDefault(); const name = newCollection.trim(); if (!name) return;
    const existing = categories.find(c => c.toLowerCase() === name.toLowerCase());
    if (!existing) onChange({ ...data, categories: [...categories, name] });
    setPage(1); setCategory(existing || name); setNewCollection(''); setCreating(false); setAiResults(null);
  };
  return <div className="app-shell">
    <aside className="sidebar"><div className="brand"><span className="brand-mark"><Bookmark size={18} fill="currentColor" /></span><span>bookmark<span className="brand-muted">/</span>ai</span></div><div className="sidebar-label">WORKSPACE <span>01</span></div><button className={`nav-item ${!category && !aiResults ? 'active' : ''}`} onClick={() => { setPage(1); setCategory(null); setAiResults(null); }}><LayoutGrid size={17}/> All bookmarks <span>{data.bookmarks.length}</span></button><div className="sidebar-label collections-label">COLLECTIONS <button aria-label="Create collection" onClick={() => setCreating(!creating)}><Plus size={16}/></button></div>
      {creating && <form onSubmit={createCollection} className="new-collection"><input autoFocus aria-label="Collection name" placeholder="Collection name" value={newCollection} onChange={e => setNewCollection(e.target.value)}/><button type="submit">Add</button></form>}
      <nav className="collection-nav" aria-label="Collections">{categories.map((c, i) => <button key={c} className={`nav-item ${category === c && !aiResults ? 'active' : ''}`} onClick={() => { setPage(1); setCategory(c); setAiResults(null); }}><span className={`folder-dot dot-${i % 5}`}/><span className="nav-name">{c}</span><span>{counts[c] || 0}</span></button>)}</nav>
      <div className="sidebar-bottom"><div className="sidebar-callout"><div className="callout-icon"><Download size={17}/></div><strong>Your links, your way.</strong><p>Take your organized collections back to your browser.</p><button onClick={exportFile}>Export bookmarks <ArrowUpRight size={14}/></button></div><button className="reset-button" onClick={() => { if (window.confirm('Start over? Export your bookmarks first if you want to keep this library.')) onReset(); }}><RotateCcw size={14}/> Import a different file</button></div>
    </aside>
    <main className="workspace"><header className="workspace-header"><div className="breadcrumb">Workspace <span>/</span> <strong>{category || 'All bookmarks'}</strong></div><button className="export-button" onClick={exportFile}><Download size={16}/> <span>Export bookmarks</span></button></header>
      <div className="workspace-content"><div className="mobile-brand brand"><span className="brand-mark"><Bookmark size={16} fill="currentColor"/></span> bookmark<span className="brand-muted">/</span>ai</div><div className="page-intro"><div><div className="eyebrow"><span className="status-dot"/> YOUR LIBRARY</div><h1>Good to have you back<span>.</span></h1><p>A little more order for everything you want to remember.</p></div><div className="library-stamp"><Library size={19}/><span>YOUR SPACE<br/><strong>TO THINK CLEARLY</strong></span></div></div>
      <div className="stats"><div><span>ALL BOOKMARKS</span><strong>{data.bookmarks.length.toLocaleString()}</strong><small>Links in your library</small></div><div><span>COLLECTIONS</span><strong>{categories.length.toString().padStart(2,'0')}</strong><small>Spaces for your ideas</small></div><div className="stat-note"><span>YOUR LIBRARY, ORGANIZED</span><p>Less time searching.<br/><em>More time doing.</em></p><ArrowUpRight size={20}/></div></div>
      <form className="ai-search" onSubmit={searchAI}><div className="ai-icon"><Sparkles size={19}/></div><div className="ai-search-copy"><strong>Find something specific</strong><span>Describe what you’re looking for in your own words.</span></div><input aria-label="Ask AI to find bookmarks" placeholder="e.g. tools for building a website" disabled={searching} value={aiQuery} onChange={e => setAiQuery(e.target.value)}/><button disabled={searching || !aiQuery.trim()}>{searching ? 'Searching…' : 'Ask AI'} <ArrowUpRight size={15}/></button></form>
      {searching && <ProcessingState kind="search" count={data.bookmarks.length}/>}
      {(error || storageError) && <p className="error-message" role="alert">{error || storageError}</p>}
      <section className="library-section"><div className="section-heading"><div><div className="eyebrow">THE COLLECTION</div><h2>{aiResults ? 'Search results' : category || 'All bookmarks'} <span>{shown.length}</span></h2></div><div className="filter-wrap"><Search size={16}/><input aria-label="Filter bookmarks" placeholder="Filter by title or URL" value={query} onChange={e => { setQuery(e.target.value); setPage(1); }}/></div></div>
      <div className="mobile-actions"><button onClick={() => setCreating(!creating)}><Plus size={14}/> New collection</button><button onClick={() => { if (window.confirm('Start over? Export your bookmarks first if you want to keep this library.')) onReset(); }}><RotateCcw size={14}/> Import another file</button></div>{creating && <form onSubmit={createCollection} className="new-collection mobile-create"><input aria-label="New collection name" placeholder="Collection name" value={newCollection} onChange={e => setNewCollection(e.target.value)}/><button type="submit">Add</button></form>}<div className="mobile-collections"><button className={!category ? 'selected' : ''} onClick={() => {setPage(1); setCategory(null); setAiResults(null);}}>All</button>{categories.map(c => <button key={c} className={category === c ? 'selected' : ''} onClick={() => {setPage(1); setCategory(c); setAiResults(null);}}>{c}</button>)}</div>
      {aiResults && <div className="results-note">AI results for “{resultsQuery}” <button onClick={() => { setAiResults(null); setPage(1); }}><X size={14}/> Clear</button></div>}
      <div className="list-header"><span>BOOKMARK</span><span>COLLECTION</span><span>OPEN</span></div>{shown.length === 0 ? <div className="empty-state"><Folder size={24}/><strong>Nothing here yet.</strong><p>{category && !query ? 'Move a bookmark into this collection to get started.' : 'Try another search or choose a different collection.'}</p></div> : <div className="bookmark-list">{pageBookmarks.map((b, i) => <div className="bookmark-row" key={`${b.url}-${i}`}><div className="bookmark-main"><BookmarkIcon bookmark={b} colorIndex={i % 5}/><div><a href={b.url} target="_blank" rel="noopener noreferrer">{b.title || 'Untitled'}</a><span>{b.url}</span></div></div><label className="category-select"><span className="sr-only">Move {b.title} to collection</span><select value={b.category} onChange={e => move(b, e.target.value)}>{categories.map(c => <option key={c} value={c}>{c}</option>)}</select></label><a className="open-link" href={b.url} target="_blank" rel="noopener noreferrer" aria-label={`Open ${b.title}`}><ExternalLink size={16}/></a></div>)}</div>}
      {shown.length > 0 && <nav className="pagination" aria-label="Bookmark pages"><span>Showing {(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, shown.length)} of {shown.length}</span><div><button type="button" onClick={() => setPage(currentPage - 1)} disabled={currentPage === 1}>Previous</button><span aria-live="polite">Page {currentPage} of {totalPages}</span><button type="button" onClick={() => setPage(currentPage + 1)} disabled={currentPage === totalPages}>Next</button></div></nav>}
      </section><div className="workspace-footer"><span>YOUR IDEAS DESERVE A PLACE.</span><span>BOOKMARK / AI</span></div></div>
    </main></div>;
}
