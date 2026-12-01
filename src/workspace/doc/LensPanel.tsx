import { useDeferredValue, useMemo, useState } from 'react';
import { Sparkles, ListTree, Wand2, Copy, ArrowUpToLine, X } from 'lucide-react';
import { analyzeText, formatMinutes, summarize } from '../../lib/lens';

function Ring({ value, label }: { value: number; label: string }) {
  const r = 34; const c = 2 * Math.PI * r;
  const color = value >= 70 ? 'var(--good)' : value >= 45 ? 'var(--accent)' : 'var(--bad)';
  return (
    <div className="ring">
      <svg width="84" height="84" viewBox="0 0 84 84" aria-hidden="true">
        <circle cx="42" cy="42" r={r} fill="none" stroke="var(--line)" strokeWidth="7" />
        <circle cx="42" cy="42" r={r} fill="none" stroke={color} strokeWidth="7" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - value / 100)} transform="rotate(-90 42 42)" style={{ transition: 'stroke-dashoffset .5s ease' }} />
      </svg>
      <div><strong>{value}</strong><span>{label}</span></div>
    </div>
  );
}

export default function LensPanel({ text, headings, onFind, onInsertSummary, onTOC, onCleanSpacing, onClose }: {
  text: string; headings: { level: number; text: string; el: HTMLElement }[];
  onFind: (q: string) => void; onInsertSummary: (s: string[]) => void; onTOC: () => void; onCleanSpacing: () => void; onClose: () => void;
}) {
  const deferred = useDeferredValue(text);
  const stats = useMemo(() => analyzeText(deferred), [deferred]);
  const [summary, setSummary] = useState<string[] | null>(null);
  const [tab, setTab] = useState<'insights' | 'outline'>('insights');
  const toneClass = stats.tone.label === 'Positive' ? 'good' : stats.tone.label === 'Critical' ? 'bad' : '';
  return (
    <aside className="lens" aria-label="Samosa Lens">
      <header className="lens-head">
        <span className="lens-title"><Sparkles size={16} /> Samosa Lens</span>
        <span className="lens-badge">On-device</span>
        <button className="icon-btn" onClick={onClose} aria-label="Close Lens"><X size={16} /></button>
      </header>
      <div className="seg">
        <button className={tab === 'insights' ? 'on' : ''} onClick={() => setTab('insights')}>Insights</button>
        <button className={tab === 'outline' ? 'on' : ''} onClick={() => setTab('outline')}>Outline ({headings.length})</button>
      </div>
      {tab === 'outline' ? (
        <div className="lens-section">
          {headings.length ? <ul className="outline">{headings.map((h, i) => <li key={i} style={{ paddingLeft: (h.level - 1) * 14 }}><button onClick={() => h.el.scrollIntoView({ behavior: 'smooth', block: 'center' })}>{h.text || 'Untitled heading'}</button></li>)}</ul>
            : <p className="muted-sm">Add headings (Home → Styles) to build a navigable outline.</p>}
          <button className="btn btn-ghost btn-sm full" onClick={onTOC}><ListTree size={15} /> Insert table of contents</button>
        </div>
      ) : (
        <>
          <div className="lens-hero">
            <Ring value={stats.clarity} label="Clarity" />
            <div className="lens-hero-meta">
              <div><span>Readability</span><strong>{stats.gradeLabel}</strong></div>
              <div><span>Tone</span><strong className={toneClass}>{stats.words ? stats.tone.label : '—'}</strong></div>
              <div><span>Reading</span><strong>{formatMinutes(stats.readingMinutes)}</strong></div>
            </div>
          </div>
          <div className="lens-grid">
            <div><strong>{stats.words.toLocaleString()}</strong><span>Words</span></div>
            <div><strong>{stats.characters.toLocaleString()}</strong><span>Characters</span></div>
            <div><strong>{stats.sentences}</strong><span>Sentences</span></div>
            <div><strong>{stats.paragraphs}</strong><span>Paragraphs</span></div>
            <div><strong>{stats.avgSentence.toFixed(1)}</strong><span>Words / sentence</span></div>
            <div><strong>{formatMinutes(stats.speakingMinutes)}</strong><span>Speaking time</span></div>
            <div><strong>{stats.uniqueWords}</strong><span>Unique words</span></div>
            <div><strong>{stats.readingEase}</strong><span>Flesch score</span></div>
          </div>
          <div className="lens-section">
            <h4>Style signals</h4>
            <ul className="signals">
              <li className={stats.longSentences.length ? 'warn' : 'ok'}>{stats.longSentences.length} long sentence{stats.longSentences.length === 1 ? '' : 's'} <small>over 28 words</small></li>
              <li className={stats.passive > 3 ? 'warn' : 'ok'}>{stats.passive} passive-voice phrase{stats.passive === 1 ? '' : 's'}</li>
              <li className={stats.adverbs > stats.words / 40 ? 'warn' : 'ok'}>{stats.adverbs} adverb{stats.adverbs === 1 ? '' : 's'} ending in “-ly”</li>
            </ul>
            {stats.longSentences.slice(0, 3).map((s, i) => <button key={i} className="long-sentence" onClick={() => onFind(s.slice(0, 40))}>“{s.slice(0, 90)}{s.length > 90 ? '…' : ''}”</button>)}
          </div>
          {stats.keywords.length > 0 && (
            <div className="lens-section">
              <h4>Key topics</h4>
              <div className="chips">{stats.keywords.map(k => <button key={k.word} className="chip-btn" onClick={() => onFind(k.word)}>{k.word}<small>{k.count}</small></button>)}</div>
            </div>
          )}
          <div className="lens-section">
            <h4>Instant summary</h4>
            {summary ? (
              <>
                <ol className="summary">{summary.map((s, i) => <li key={i}>{s}</li>)}</ol>
                <div className="row-gap">
                  <button className="btn btn-ghost btn-sm" onClick={() => onInsertSummary(summary)}><ArrowUpToLine size={14} /> Insert at top</button>
                  <button className="btn btn-ghost btn-sm" onClick={() => void navigator.clipboard?.writeText(summary.join(' '))}><Copy size={14} /> Copy</button>
                </div>
              </>
            ) : <p className="muted-sm">Extracts the most representative sentences, computed entirely in your browser.</p>}
            <button className="btn btn-accent btn-sm full" disabled={stats.sentences < 2} onClick={() => setSummary(summarize(deferred, Math.min(4, Math.max(2, Math.round(stats.sentences / 6)))))}><Sparkles size={14} /> {summary ? 'Regenerate summary' : 'Summarize document'}</button>
          </div>
          <div className="lens-section">
            <h4>Smart actions</h4>
            <button className="btn btn-ghost btn-sm full" onClick={onTOC}><ListTree size={15} /> Generate table of contents</button>
            <button className="btn btn-ghost btn-sm full" onClick={onCleanSpacing}><Wand2 size={15} /> Clean up spacing &amp; empty lines</button>
          </div>
        </>
      )}
    </aside>
  );
}
