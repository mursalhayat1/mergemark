import { Link } from 'react-router-dom';
import { btnGhost, btnPrimary, container, eyebrow } from '../components/ui';
import { usePageTitle } from '../lib/format';

export default function NotFound() {
  usePageTitle('Page not found');
  return (
    <div className={`${container} max-w-2xl py-20`}>
      <p className={eyebrow}>404</p>
      <h1 className="mt-3 font-display text-4xl font-medium tracking-tight text-ink sm:text-5xl">There&rsquo;s nothing at this address</h1>
      <p className="mt-4 text-lg text-ink-soft">
        If you followed a certificate link, check the number: certificates live at /c/ followed by MM-XXXX-XXXX-XXXX.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link to="/" className={btnPrimary}>
          Back to start
        </Link>
        <Link to="/verify" className={btnGhost}>
          Look up a certificate
        </Link>
      </div>
    </div>
  );
}
