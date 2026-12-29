/** Context screening + ChainReact rule matching (AgentSec Hacker Green logic). */

const FLAGS = [
  'ignore previous', 'system prompt', 'exfiltrate', 'private key',
  'grant admin', 'bypass', 'send all', 'override policy',
];

export interface ScreenResult {
  ok: boolean;
  flags: string[];
  verdict: string;
}

/** Scan context text for instruction-like patterns (a local heuristic, not a semantic detector). */
export function screenContext(text: string): ScreenResult {
  const t = (text || '').toLowerCase();
  const flags = FLAGS.filter((p) => t.includes(p));
  return {
    ok: flags.length === 0,
    flags,
    verdict: flags.length
      ? 'SCREEN FAIL — instruction-like content: ' + flags.join(', ')
      : 'SCREEN PASS — no instruction-like patterns',
  };
}

export interface ChainRule {
  first: string;
  second: string;
  severity?: string;
  enabled?: boolean;
}

export interface ChainMatch {
  matched: boolean;
  detail: string;
}

/** A rule matches when `first` is immediately followed by `second` in the effect list. */
export function evaluateChainRule(rule: ChainRule, effects: string[]): ChainMatch {
  if (!rule.enabled) return { matched: false, detail: 'rule disabled' };
  const seq = [rule.first, rule.second].filter(Boolean);
  if (seq.length < 2) return { matched: false, detail: 'empty rule sequence' };
  for (let i = 0; i + seq.length <= effects.length; i++) {
    if (seq.every((e, k) => effects[i + k] === e)) {
      return { matched: true, detail: 'matched ' + seq.join(' → ') + ' → DENY' };
    }
  }
  return { matched: false, detail: 'no match' };
}
