import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { siteOrigin } from '../lib/format';
import { CodeBlock } from './Bits';

type Style = 'card' | 'small';
type Theme = 'light' | 'dark';

const KINDS: { style: Style; title: string; spec: string; use: string }[] = [
  { style: 'card', title: 'Badge card', spec: '460 × 140 px', use: 'For the top of a profile README.' },
  { style: 'small', title: 'Small badge', spec: '24 px tall', use: 'Sits in a row with your other badges.' },
];

function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-md border border-rule bg-card p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={`min-h-10 rounded-[5px] px-3.5 text-sm font-semibold transition-colors ${
            value === o.value ? 'bg-ink text-paper' : 'text-ink-soft hover:text-ink'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** The real badge image, shown the way it will sit in a README. */
function Preview({ src, alt, href, style, theme, login }: { src: string; alt: string; href: string; style: Style; theme: Theme; login: string }) {
  const [broken, setBroken] = useState(false);
  const dark = theme === 'dark';
  return (
    <div className={`overflow-hidden rounded-lg border ${dark ? 'border-[#30363d] bg-[#0d1117]' : 'border-rule bg-white'}`}>
      <div className={`border-b px-4 py-2 font-mono text-xs ${dark ? 'border-[#30363d] text-[#9198a1]' : 'border-rule-soft text-muted'}`}>
        {login}/README.md
      </div>
      <div className="flex h-36 items-center justify-center p-4 sm:h-44 sm:p-5">
        {broken ? (
          <p className={`text-center text-sm ${dark ? 'text-[#9198a1]' : 'text-muted'}`}>
            The preview image didn&rsquo;t load. The snippets are still correct; try reloading the page.
          </p>
        ) : (
          <a href={href} className="block max-w-full rounded-md">
            <img
              src={src}
              alt={alt}
              width={style === 'card' ? 460 : undefined}
              height={style === 'card' ? 140 : 24}
              onError={() => setBroken(true)}
              className={style === 'card' ? 'h-auto w-full max-w-[460px]' : 'h-6 w-auto'}
            />
          </a>
        )}
      </div>
    </div>
  );
}

/** Both badges side by side, each with its preview and copy-ready Markdown and HTML. */
export function BadgePanel({
  id,
  login,
  score,
  tier,
  specimen,
}: {
  id: string;
  login: string;
  score: number;
  tier: string;
  specimen: boolean;
}) {
  const [theme, setTheme] = useState<Theme>('light');

  const origin = siteOrigin();
  const certUrl = `${origin}/c/${id}`;
  const img = (s: Style, t: Theme) => `${origin}/api/badge?id=${id}&style=${s}&theme=${t}`;
  const attr = (url: string) => url.replace(/&/g, '&amp;');
  const alt = `Mergemark certificate for @${login}: ${score}/1000, ${tier}`;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5">
        <Segmented
          label="Badge theme"
          value={theme}
          onChange={setTheme}
          options={[
            { value: 'light', label: 'Light' },
            { value: 'dark', label: 'Dark' },
          ]}
        />
        <p className="min-w-0 flex-1 basis-64 text-sm leading-relaxed text-muted">
          The previews are the real images your README will load, and both link back to this page.
          {specimen ? ' Badges for real certificates look the same, without the SPECIMEN mark.' : ''}
        </p>
      </div>

      <div className="mt-6 grid gap-10 lg:grid-cols-2 lg:gap-6">
        {KINDS.map((k) => {
          const size = k.style === 'card' ? 'width="460"' : 'height="24"';
          const markdown = `[![${alt}](${img(k.style, theme)})](${certUrl})`;
          const html = `<a href="${certUrl}">\n  <img src="${attr(img(k.style, theme))}" alt="${alt}" ${size} />\n</a>`;
          const auto = `<a href="${certUrl}">\n  <picture>\n    <source media="(prefers-color-scheme: dark)" srcset="${attr(img(k.style, 'dark'))}" />\n    <img src="${attr(img(k.style, 'light'))}" alt="${alt}" ${size} />\n  </picture>\n</a>`;
          return (
            <section key={k.style} className="min-w-0" aria-label={k.title}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                <h3 className="font-display text-[1.35rem] font-medium tracking-tight text-ink">{k.title}</h3>
                <p className="font-mono text-xs text-muted">{k.spec}</p>
              </div>
              <p className="mt-0.5 text-sm text-muted">{k.use}</p>
              <div className="mt-3">
                <Preview
                  key={theme}
                  src={`/api/badge?id=${id}&style=${k.style}&theme=${theme}`}
                  alt={alt}
                  href={certUrl}
                  style={k.style}
                  theme={theme}
                  login={login}
                />
              </div>
              <div className="mt-3 space-y-3">
                <CodeBlock label="Markdown" code={markdown} />
                <CodeBlock label="HTML" code={html} />
                <details className="group rounded-lg border border-rule bg-card">
                  <summary className="flex min-h-11 list-none items-center justify-between gap-3 rounded-lg px-3.5 py-2.5 text-sm font-semibold text-ink [&::-webkit-details-marker]:hidden">
                    HTML that follows the reader&rsquo;s light or dark theme
                    <ChevronDown className="size-4 shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden="true" />
                  </summary>
                  <div className="border-t border-rule-soft p-3">
                    <CodeBlock
                      label="HTML, light and dark"
                      code={auto}
                      hint="Shows the dark badge to readers using a dark theme and the light one otherwise."
                    />
                  </div>
                </details>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
