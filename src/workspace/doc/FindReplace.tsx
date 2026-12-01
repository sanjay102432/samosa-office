import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, X } from 'lucide-react';
import { findRanges, highlightRanges } from './editorDom';

export default function FindReplace({ root, onClose, onChange, replaceMode, version }: { root: HTMLElement | null; onClose: () => void; onChange: () => void; replaceMode: boolean; version: number }) {
  const [query, setQuery] = useState('');
  const [replacement, setReplacement] = useState('');
  const [matchCase, setMatchCase] = useState(false);
  const [wholeWord, setWholeWord] = useState(false);
  const [index, setIndex] = useState(0);
  const [showReplace, setShowReplace] = useState(replaceMode);
  const [tick, setTick] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => { inputRef.current?.focus(); inputRef.current?.select(); }, []);
  useEffect(() => { setShowReplace(r => r || replaceMode); }, [replaceMode]);
  const ranges = useMemo(() => (root ? findRanges(root, query, matchCase, wholeWord) : []), [root, query, matchCase, wholeWord, tick, version]);
  useEffect(() => { highlightRanges('find-all', ranges); return () => highlightRanges('find-all', []); }, [ranges]);
  useEffect(() => { if (index >= ranges.length) setIndex(0); }, [ranges, index]);
  useEffect(() => {
    const current = ranges[index];
    highlightRanges('find-current', current ? [current] : []);
    current?.startContainer.parentElement?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    return () => highlightRanges('find-current', []);
  }, [ranges, index]);

  const go = (delta: number) => { if (ranges.length) setIndex(i => (i + delta + ranges.length) % ranges.length); };
  const replaceOne = () => {
    const r = ranges[index];
    if (!r) return;
    r.deleteContents();
    r.insertNode(document.createTextNode(replacement));
    root?.normalize();
    onChange(); setTick(t => t + 1);
  };
  const replaceAll = () => {
    [...ranges].reverse().forEach(r => { r.deleteContents(); r.insertNode(document.createTextNode(replacement)); });
    root?.normalize();
    onChange(); setTick(t => t + 1);
  };

  return (
    <div className="find-bar" role="search">
      <div className="find-row">
        <input ref={inputRef} value={query} onChange={e => setQuery(e.target.value)} placeholder="Find in document" aria-label="Find"
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); go(e.shiftKey ? -1 : 1); } if (e.key === 'Escape') onClose(); }} />
        <span className="find-count">{query ? (ranges.length ? `${index + 1} of ${ranges.length}` : 'No results') : ''}</span>
        <button className="tb" onClick={() => go(-1)} aria-label="Previous match"><ChevronUp size={15} /></button>
        <button className="tb" onClick={() => go(1)} aria-label="Next match"><ChevronDown size={15} /></button>
        <button className={`tb chip ${matchCase ? 'is-active' : ''}`} onClick={() => setMatchCase(v => !v)} title="Match case">Aa</button>
        <button className={`tb chip ${wholeWord ? 'is-active' : ''}`} onClick={() => setWholeWord(v => !v)} title="Whole word">ab|</button>
        <button className="tb chip" onClick={() => setShowReplace(v => !v)}>{showReplace ? 'Hide replace' : 'Replace'}</button>
        <button className="tb" onClick={onClose} aria-label="Close find"><X size={15} /></button>
      </div>
      {showReplace && (
        <div className="find-row">
          <input value={replacement} onChange={e => setReplacement(e.target.value)} placeholder="Replace with" aria-label="Replace with" onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); replaceOne(); } }} />
          <button className="btn btn-ghost btn-sm" onClick={replaceOne} disabled={!ranges.length}>Replace</button>
          <button className="btn btn-ghost btn-sm" onClick={replaceAll} disabled={!ranges.length}>Replace all</button>
        </div>
      )}
    </div>
  );
}
