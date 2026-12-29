/**
 * Bounded arithmetic evaluator — no eval, no Function.
 * Grammar: expr := term (('+'|'-') term)* · term := power (('*'|'/'|'%') power)* ·
 *          power := atom ('^' power)? · atom := '-' atom | '(' expr ')' | number
 * Limits: length ≤ 512, depth ≤ 40, |result| ≤ 1e100.
 */
export function safeMath(source: string): number {
  const s = String(source);
  if (s.length > 512) throw new Error('Expression too long');
  let i = 0;
  let depth = 0;

  const ws = (): void => {
    while (i < s.length && /\s/.test(s[i])) i++;
  };
  const p = (): string | undefined => {
    ws();
    return s[i];
  };
  const finite = (x: number): number => {
    if (!Number.isFinite(x) || Math.abs(x) > 1e100) throw new Error('Non-finite or out-of-range result');
    return x;
  };

  function expr(): number {
    let v = term();
    while (p() === '+' || p() === '-') {
      const op = s[i++];
      const r = term();
      v = finite(op === '+' ? v + r : v - r);
    }
    return v;
  }
  function term(): number {
    let v = power();
    while (p() === '*' || p() === '/' || p() === '%') {
      const op = s[i++];
      const r = power();
      v = finite(op === '*' ? v * r : op === '/' ? v / r : v % r);
    }
    return v;
  }
  function power(): number {
    let v = atom();
    if (p() === '^') {
      i++;
      if (++depth > 40) throw new Error('Expression depth');
      v = finite(v ** power());
      depth--;
    }
    return v;
  }
  function atom(): number {
    if (++depth > 40) throw new Error('Expression depth');
    let v: number;
    if (p() === '-') {
      i++;
      v = -atom();
    } else if (p() === '(') {
      i++;
      v = expr();
      if (p() !== ')') throw new Error('Missing parenthesis');
      i++;
    } else {
      const m = /^\d+(?:\.\d+)?/.exec(s.slice(i));
      if (!m) throw new Error('Expected number');
      i += m[0].length;
      v = Number(m[0]);
    }
    depth--;
    return finite(v);
  }

  const v = expr();
  if (p() !== undefined) throw new Error('Unexpected trailing input');
  return v;
}
