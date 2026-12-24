import { championCards, playerCards } from '@/lib/cards';
import { PageShell } from '../components/gp/LeaguePage';
import { WallOfFame } from '../components/gp/WallOfFame';

export default function GalleryPage() {
  return (
    <PageShell section="history">
      <h1 className="heading-1">Wall of Fame</h1>
      <p className="mt-2 max-w-[56ch] text-pretty text-text-secondary">Every league champion we have a picture for, and the players who earned a card.</p>
      <WallOfFame champions={championCards()} players={playerCards()} />
    </PageShell>
  );
}
