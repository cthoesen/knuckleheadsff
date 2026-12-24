import LeagueHub, { hubMetadata } from '../components/gp/LeagueHub';

export const metadata = hubMetadata('mmh');

export default function MMHHub() {
  return <LeagueHub code="mmh" />;
}
