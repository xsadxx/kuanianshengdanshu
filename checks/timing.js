// Count complete animation intervals, retaining slow frames in both totals and tails.
export function report(deltas) {
  if(!deltas.length || deltas.some(n=>!Number.isFinite(n) || n<0)) throw Error('Invalid frame sample')
  const elapsed=deltas.reduce((sum,n)=>sum+n,0)
  if(!elapsed) throw Error('No time elapsed')
  const sorted=[...deltas].sort((a,b)=>a-b)
  return {
    frames:sorted.length,
    fps:1000*sorted.length/elapsed,
    p95:sorted[Math.ceil(sorted.length*.95)-1],
    worst:sorted.at(-1),
    stalls:sorted.filter(n=>n>50).length
  }
}
