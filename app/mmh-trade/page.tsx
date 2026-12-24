import { TradeAnalyzer } from '../components/gp/TradeAnalyzer';
import { IR_SHARE, SALARY_CAP } from '../../lib/mmh';

export default function MMHTradePage() {
  return <TradeAnalyzer code="mmh" caps={{ salary: SALARY_CAP, irShare: IR_SHARE, note: "IR players count at half salary, and taxi players don't count." }} />;
}
