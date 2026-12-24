import { ExternalLink } from 'lucide-react';
import { LEAGUES } from '../lib/leagues';
import { GameProgram } from './components/gp/GameProgram';
import { SiteFooter } from './components/gp/SiteFooter';
import { SiteHeader, SiteTabBar } from './components/gp/SiteNav';
import { StitchedPatch } from './components/gp/StitchedPatch';
import { Button } from './components/ui/button';

export default function Home() {
  return (
    <GameProgram theme="light">
      <SiteHeader active="home" />
      <main id="main">
        {/* On phones the skull comes first and is short, so the headline and the
            first button still fit on one screen. */}
        <section className="mx-auto grid max-w-page items-center gap-6 px-4 pb-12 pt-5 md:px-8 lg:grid-cols-[1fr_minmax(0,26rem)] lg:gap-10 lg:py-20">
          <div className="pb-3 pr-3 lg:order-2">
            <div
              className="shadow-plate flex h-52 items-center justify-center border-[5px] border-ink-line bg-practice-olive bg-cover bg-center sm:h-72 lg:h-auto lg:aspect-[9/10]"
              style={{ backgroundImage: 'url(/images/brand/halftone.png)' }}
            >
              <img
                src="/images/brand/logos/kff-logo-detailed.svg"
                alt="The Knuckleheads logo: a smirking skull in a red leather football helmet"
                width={83}
                height={99}
                className="h-[90%] w-auto lg:h-[86%]"
              />
            </div>
          </div>
          <div>
            <h1 className="heading-hero lg:text-[clamp(3.25rem,5.2vw,4.125rem)]">
              <span className="block">Dynasties are Built.</span>
              <span className="block text-vermilion">Keepers are Crowned.</span>
            </h1>
            <p className="mt-4 max-w-[34rem] text-lg text-text-secondary lg:mt-6 lg:text-xl">
              Built by the commissioner. Feared by the leagues.
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row lg:mt-8">
              <Button asChild className="h-12 border-ink-line px-7 text-base hover:border-ink-line"><a href="#leagues">Open your league</a></Button>
              <Button asChild variant="outline" className="h-12 border-ink-line px-7 text-base"><a href="#tools">Go to the tools</a></Button>
            </div>
          </div>
        </section>

        <section id="leagues" aria-labelledby="leagues-title" className="mx-auto max-w-page scroll-mt-4 px-4 pb-16 md:px-8">
          <h2 id="leagues-title" className="heading-2">Four leagues. One hub. Zero excuses.</h2>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {LEAGUES.map((l) => (
              <li key={l.code} className="flex flex-col">
                <a href={`/${l.code}`} className="group block flex-1">
                  <StitchedPatch className="flex items-center gap-4 p-4 transition-colors duration-150 group-hover:border-solid">
                    <img src={`/images/brand/crests/${l.code}-logo.svg`} alt="" width={80} height={80} className="size-20 shrink-0" />
                    <span>
                      <span className="heading-6 block font-bold">{l.name}</span>
                      <span className="mt-1 block text-[0.9375rem]">{l.teams} teams<span className="block">{l.blurb}</span></span>
                    </span>
                  </StitchedPatch>
                </a>
                <a href={l.mflLinks[0].href} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center gap-1.5 self-start text-[0.9375rem] font-semibold text-link underline-offset-4 hover:text-link-hover hover:underline">
                  {l.code.toUpperCase()} on MFL <ExternalLink size={15} aria-hidden /><span className="sr-only">(opens in a new tab)</span>
                </a>
              </li>
            ))}
          </ul>
        </section>

        <section id="tools" aria-labelledby="tools-title" className="scroll-mt-0 border-t-4 border-ink-line bg-card py-14">
          <div className="mx-auto max-w-page px-4 md:px-8">
            <h2 id="tools-title" className="heading-2">Every tool, by league</h2>
            <div className="mt-6 grid grid-cols-2 gap-x-5 gap-y-10 md:gap-x-8 lg:grid-cols-4">
              {LEAGUES.map((l) => (
                <div key={l.code}>
                  <h3 className="heading-4 border-b-[3px] border-divider pb-1.5">
                    <abbr title={l.name} className="no-underline">{l.code.toUpperCase()}</abbr>
                  </h3>
                  <ul>
                    {l.tools.filter((t) => t.href).map((t) => (
                      <li key={t.name} className="border-b border-border">
                        <a
                          href={t.href}
                          {...(t.href!.endsWith('.pdf') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                          className="flex min-h-11 items-center py-2 text-[0.9375rem] font-semibold leading-tight underline-offset-4 hover:text-link hover:underline md:text-base"
                        >
                          {t.name}
                          <span className="sr-only">, {l.code.toUpperCase()}{t.href!.endsWith('.pdf') ? ' (PDF, opens in a new tab)' : ''}</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
      <SiteTabBar active="home" />
    </GameProgram>
  );
}
