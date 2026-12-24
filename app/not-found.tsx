import { LEAGUES } from '@/lib/leagues';
import { GameProgram } from './components/gp/GameProgram';
import { PixelSmash } from './components/gp/PixelSmash';
import { SiteFooter } from './components/gp/SiteFooter';
import { SiteHeader, SiteTabBar } from './components/gp/SiteNav';
import { Button } from './components/ui/button';

export const metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <GameProgram theme="light">
      <SiteHeader />
      <main id="main" className="mx-auto grid max-w-page items-center gap-8 px-4 pb-14 pt-6 md:grid-cols-[1fr_minmax(0,22rem)] md:gap-12 md:px-8 md:py-20">
        <div className="md:order-2">
          <PixelSmash
            src="/images/brand/parallax/lineman-bust.webp"
            alt="A skull-faced lineman in a red leather helmet, staring you down"
            width={800}
            height={888}
            hint="Go ahead, hit him. He can take it."
            className="aspect-[5/4] border-[5px] border-ink-line bg-wheat md:aspect-[9/10]"
          />
        </div>
        <div>
          <h1 className="heading-1 text-vermilion">Flag on the play.</h1>
          <p className="mt-4 max-w-[44ch] text-pretty text-lg text-text-secondary">
            There&apos;s no page at this address. The link may be old, or somebody fumbled the typing.
          </p>
          <Button asChild className="mt-6 h-12 border-ink-line px-7 text-base hover:border-ink-line"><a href="/">Go to the homepage</a></Button>
          <h2 className="heading-5 mt-10">Or head to your league</h2>
          <ul className="mt-2">
            {LEAGUES.map((l) => (
              <li key={l.code}>
                <a href={`/${l.code}`} className="inline-flex min-h-11 items-center gap-3 font-semibold text-link underline-offset-4 hover:text-link-hover hover:underline">
                  <img src={`/images/brand/crests/${l.code}-logo.svg`} alt="" width={32} height={32} className="size-8 shrink-0" />
                  {l.name}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </main>
      <SiteFooter />
      <SiteTabBar />
    </GameProgram>
  );
}
