import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { SealMark } from './Seal';
import { api } from '../lib/api';
import { btnPrimary, container } from './ui';

const NAV = [
  { to: '/verify', label: 'Verify' },
  { to: '/registry', label: 'Registry' },
  { to: '/method', label: 'Method' },
];

function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const el = document.getElementById(hash.slice(1));
      if (el) {
        el.scrollIntoView();
        return;
      }
    }
    window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}

export function Layout() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);

  const [keyId, setKeyId] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    api
      .publicKey()
      .then((k) => {
        if (alive) setKeyId(k.key_id);
      })
      .catch(() => {
        // The fingerprint is supplementary here; certificate pages report key problems themselves.
      });
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div className="flex min-h-dvh flex-col">
      <ScrollToTop />
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-ink focus:px-4 focus:py-2 focus:text-paper"
      >
        Skip to content
      </a>
      <header className="no-print sticky top-0 z-40 border-b border-rule bg-paper/90 backdrop-blur-md">
        <div className={`${container} flex h-16 items-center justify-between gap-4`}>
          <Link to="/" className="flex items-center gap-2.5 rounded-md" aria-label="Mergemark home">
            <SealMark size={30} />
            <span className="font-display text-[1.45rem] leading-none font-semibold tracking-tight text-ink">Mergemark</span>
          </Link>

          <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `rounded-md px-3.5 py-2 text-sm font-medium transition-colors ${
                    isActive ? 'bg-paper-deep text-ink' : 'text-ink-soft hover:bg-paper-deep hover:text-ink'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
            <Link to="/#start" className={`${btnPrimary} ml-3 min-h-10 px-4 py-2`}>
              Get your score
            </Link>
          </nav>

          <button
            type="button"
            className="inline-flex size-11 items-center justify-center rounded-md border border-rule bg-card text-ink md:hidden"
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? 'Close menu' : 'Open menu'}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X className="size-5" aria-hidden="true" /> : <Menu className="size-5" aria-hidden="true" />}
          </button>
        </div>

        {open ? (
          <nav id="mobile-nav" aria-label="Main" className="border-t border-rule bg-paper md:hidden">
            <div className={`${container} flex flex-col gap-1 py-3`}>
              {NAV.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `rounded-md px-3 py-3 text-base font-medium ${isActive ? 'bg-paper-deep text-ink' : 'text-ink-soft'}`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
              <Link to="/#start" className={`${btnPrimary} mt-2`}>
                Get your score
              </Link>
            </div>
          </nav>
        ) : null}
      </header>

      <main id="main" className="flex-1">
        <Outlet />
      </main>

      <footer className="no-print mt-24 border-t border-rule bg-paper-deep/60">
        <div className={`${container} grid gap-10 py-12 md:grid-cols-[1.4fr_1fr_1fr]`}>
          <div>
            <div className="flex items-center gap-2.5">
              <SealMark size={26} />
              <span className="font-display text-xl font-semibold tracking-tight">Mergemark</span>
            </div>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted">
              Signed certificates for pull requests merged into repositories you don&rsquo;t own. Mergemark is an
              independent project and is not affiliated with or endorsed by GitHub. It reads public GitHub data only.
            </p>
            {keyId ? (
              <p className="mt-4 font-mono text-xs leading-relaxed break-all text-muted">
                Signing key (Ed25519){' '}
                <a href="/api/public-key" className="text-ink-soft underline decoration-brass underline-offset-2 hover:text-seal">
                  {keyId}
                </a>
              </p>
            ) : null}
          </div>
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-brass-deep">Certificates</p>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li><Link className="text-ink-soft hover:text-seal" to="/#start">Compute a score</Link></li>
              <li><Link className="text-ink-soft hover:text-seal" to="/verify">Verify a certificate</Link></li>
              <li><Link className="text-ink-soft hover:text-seal" to="/registry">Public registry</Link></li>
              <li><Link className="text-ink-soft hover:text-seal" to="/c/specimen">Specimen certificate</Link></li>
            </ul>
          </div>
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-brass-deep">Reference</p>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li><Link className="text-ink-soft hover:text-seal" to="/method">Scoring method</Link></li>
              <li><Link className="text-ink-soft hover:text-seal" to="/method#signature">What the signature proves</Link></li>
              <li><Link className="text-ink-soft hover:text-seal" to="/method#limits">Known limits</Link></li>
              <li><a className="text-ink-soft hover:text-seal" href="/api/public-key">Public key (JSON)</a></li>
            </ul>
          </div>
        </div>
      </footer>
    </div>
  );
}
