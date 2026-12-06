"use client";

import { useEffect, useState } from 'react';
import { Bookmark, ArrowRight, FileUp, FolderOpen, Search, Sparkles } from 'lucide-react';
import { Dashboard } from '@/components/Dashboard';
import { ProcessingState } from '@/components/ProcessingState';
import { AIAnalysisResult } from '@/lib/aiService';
import { parseBookmarksHtml } from '@/lib/bookmarkParser';

const STORAGE_KEY = 'bookmark-ai-library-v1';

export default function Home() {
  const [library, setLibrary] = useState<AIAnalysisResult | null>(null);
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [bookmarkCount, setBookmarkCount] = useState(0);
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed.bookmarks) && parsed.bookmarks.every((b: unknown) => b && typeof b === 'object' && typeof (b as {url?: unknown}).url === 'string' && typeof (b as {category?: unknown}).category === 'string')) setLibrary(parsed);
      }
    } catch { /* Ignore an unreadable saved library. */ }
    setReady(true);
  }, []);

  const updateLibrary = (value: AIAnalysisResult | null) => {
    setLibrary(value);
    try { if (value) localStorage.setItem(STORAGE_KEY, JSON.stringify(value)); else localStorage.removeItem(STORAGE_KEY); }
    catch { setError('Your browser could not save this library locally. Download your bookmarks before leaving.'); }
  };

  const upload = async (file?: File) => {
    if (!file) return;
    if (!/\.html?$/i.test(file.name)) { setError('Choose a browser bookmarks file ending in .html or .htm.'); return; }
    setLoading(true); setBookmarkCount(0); setError('');
    try {
      const bookmarks = parseBookmarksHtml(await file.text());
      if (!bookmarks.length) throw new Error('No web bookmarks were found in this file.');
      setBookmarkCount(bookmarks.length);
      const response = await fetch('/api/analyze', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ bookmarks }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not organize your bookmarks.');
      updateLibrary(data);
    } catch (err) { setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.'); }
    finally { setLoading(false); }
  };

  if (!ready) return <main className="loading-screen">Opening your library…</main>;
  if (library) return <Dashboard data={library} onChange={updateLibrary} onReset={() => updateLibrary(null)} storageError={error} />;

  return <main className="welcome">
    <header className="welcome-header"><div className="brand"><span className="brand-mark"><Bookmark size={18} fill="currentColor" /></span><span>bookmark<span className="brand-muted">/</span>ai</span></div><span className="header-note">A calmer place for your links</span></header>
    <div className="welcome-grid">
      <section className="welcome-copy"><div className="eyebrow"><span className="status-dot" /> YOUR PERSONAL LINK LIBRARY</div><h1>Make space for<br /><em>what matters.</em></h1><p>Your bookmarks have potential. Bring them together, find what you need, and take an organized library back to your browser.</p><div className="steps"><div><span>01</span><p><strong>Bring your links</strong><small>Import a browser bookmarks file</small></p></div><div><span>02</span><p><strong>Find your order</strong><small>Organize into useful collections</small></p></div><div><span>03</span><p><strong>Take them with you</strong><small>Export a browser-ready file</small></p></div></div></section>
      <section className="import-panel"><div className="panel-top"><span>YOUR LIBRARY</span><span>01 / 03</span></div><div className="import-heading"><div className="import-icon"><FolderOpen size={23}/></div><h2>Start with your bookmarks</h2><p>Export your bookmarks from your browser, then add the HTML file here.</p></div>
        {loading && bookmarkCount > 0 ? <ProcessingState kind="organize" count={bookmarkCount}/> : <label className={`dropzone ${dragging ? 'dragging' : ''} ${loading ? 'disabled' : ''}`} onDragOver={e => { e.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={e => { e.preventDefault(); setDragging(false); void upload(e.dataTransfer.files[0]); }}><FileUp size={24}/><strong>{loading ? 'Organizing your library…' : 'Drop your bookmarks file here'}</strong><span>{loading ? 'This may take a moment for larger libraries.' : 'or click to browse your files'}</span><small>HTML FILE · CHROME, FIREFOX, SAFARI & MORE</small><input type="file" accept=".html,.htm,text/html" disabled={loading} onChange={e => { void upload(e.target.files?.[0]); e.target.value = ''; }}/></label>}
        {error && <p className="error-message" role="alert">{error}</p>}
        <details className="export-help"><summary>How do I export my bookmarks? <ArrowRight size={15}/></summary><p>In Chrome or Brave, open Bookmark Manager and choose Export bookmarks from the menu. In Firefox, open Manage Bookmarks → Import and Backup → Export Bookmarks to HTML. In Safari, choose File → Export → Bookmarks.</p></details><div className="privacy-note"><Sparkles size={15}/><span>Bookmark titles and URLs are sent to an external AI service for organization.</span></div>
      </section>
    </div><footer className="welcome-footer"><span>COLLECT LESS NOISE. KEEP MORE GOOD.</span><span><Search size={13}/> MADE FOR FINDING THINGS AGAIN</span></footer>
  </main>;
}
