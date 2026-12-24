import { TradeAnalyzer } from '../components/gp/TradeAnalyzer';
import { SALARY_CAP, YEARS_CAP } from '../../lib/kdl';

// Articles X and XI: taxi counts toward neither cap; IR counts for salary, not years.
export default function KDLTradePage() {
  return <TradeAnalyzer code="kdl" caps={{ salary: SALARY_CAP, years: YEARS_CAP, irShare: 1, note: "Taxi players don't count toward either cap, and IR players count for salary only." }} />;
}
