import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';

export function ToolButton({ icon, label, onClick, active, disabled, showLabel, className = '', shortcut }: { icon?: ReactNode; label: string; onClick?: () => void; active?: boolean; disabled?: boolean; showLabel?: boolean; className?: string; shortcut?: string }) {
  return (
    <button type="button" className={`tb ${active ? 'is-active' : ''} ${showLabel ? 'with-label' : ''} ${className}`} onMouseDown={e => e.preventDefault()} onClick={onClick} disabled={disabled}
      title={shortcut ? `${label} (${shortcut})` : label} aria-label={label} aria-pressed={active}>
      {icon}{showLabel && <span>{label}</span>}
    </button>
  );
}

export function Popover({ trigger, label, children, className = '', align = 'left', icon }: { trigger?: ReactNode; label: string; children: (close: () => void) => ReactNode; className?: string; align?: 'left' | 'right'; icon?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);
  return (
    <div className={`popover-wrap ${className}`} ref={ref}>
      <button type="button" className={`tb with-label ${open ? 'is-active' : ''}`} onMouseDown={e => e.preventDefault()} onClick={() => setOpen(o => !o)} title={label} aria-label={label} aria-expanded={open} aria-haspopup="true">
        {icon}{trigger ?? <span>{label}</span>}<ChevronDown size={13} className="chev" />
      </button>
      {open && <div className={`popover popover-${align}`} role="menu">{children(() => setOpen(false))}</div>}
    </div>
  );
}

export function Switch({ checked, onChange, label, description }: { checked: boolean; onChange: (v: boolean) => void; label: string; description?: string }) {
  return (
    <label className="switch-row">
      <span><strong>{label}</strong>{description && <small>{description}</small>}</span>
      <button type="button" role="switch" aria-checked={checked} className={`switch ${checked ? 'on' : ''}`} onClick={() => onChange(!checked)}><span /></button>
    </label>
  );
}

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className={`modal ${wide ? 'modal-wide' : ''}`} role="dialog" aria-modal="true" aria-label={title} onMouseDown={e => e.stopPropagation()}>
        <header className="modal-head"><h2>{title}</h2><button className="icon-btn" onClick={onClose} aria-label="Close">×</button></header>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

export type MenuItem = 'sep' | { label: string; onClick: () => void; shortcut?: string; disabled?: boolean; checked?: boolean; icon?: ReactNode };
export interface MenuDef { label: string; items: MenuItem[]; }

/** Google Docs–style menu bar. Items keep editor selection by preventing mousedown focus. */
export function MenuBar({ menus }: { menus: MenuDef[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (open === null) return;
    const onDown = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(null); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(null); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);
  return (
    <div className="menubar" ref={ref} role="menubar">
      {menus.map((m, i) => (
        <div key={m.label} className="menubar-item">
          <button type="button" role="menuitem" aria-haspopup="true" aria-expanded={open === i} className={open === i ? 'on' : ''}
            onMouseDown={e => e.preventDefault()} onClick={() => setOpen(o => (o === i ? null : i))} onMouseEnter={() => open !== null && setOpen(i)}>{m.label}</button>
          {open === i && (
            <div className="menu-dropdown" role="menu">
              {m.items.map((item, j) => item === 'sep' ? <div key={j} className="menu-sep" /> : (
                <button key={j} type="button" role="menuitem" disabled={item.disabled} onMouseDown={e => e.preventDefault()} onClick={() => { setOpen(null); item.onClick(); }}>
                  <span className="mi-icon">{item.checked ? '✓' : item.icon}</span>
                  <span className="mi-label">{item.label}</span>
                  {item.shortcut && <kbd>{item.shortcut}</kbd>}
                </button>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
