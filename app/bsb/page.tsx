import LeagueHub, { hubMetadata } from '../components/gp/LeagueHub';

export const metadata = hubMetadata('bsb');

export default function BSBHub() {
  return <LeagueHub code="bsb" />;
}
