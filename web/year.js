import { MathUtils } from 'three'
import { tau } from './flight.js'

const {smoothstep,lerp}=MathUtils
const first=1.5, interval=1.45
export const midnight=24, duration=31.6
export const months=['一月','二月','三月','四月','五月','六月','七月','八月','九月','十月','十一月','十二月']

// A self-contained 2026 keepsake. Playback has its own clock, never the wall clock.
export function yearFrame(time,aspect,still=false) {
  const t=still ? midnight+2.4 : time
  const mix=smoothstep(t,0,1.5)*(1-smoothstep(t,duration-1.6,duration))
  const bloom=still ? 0 : smoothstep(t,midnight-.1,midnight+1.28)*(1-smoothstep(t,29.45,30.75))
  const step=(t-first)/interval
  const tile=Math.floor(step)
  const month=tile>=0 && tile<12 ? tile : -1
  const radius=Math.min(.321,.398*aspect)
  const y=.43
  // The star pauses at each hour, then closes the last three ticks at midnight.
  const sweep=Math.min(11.4,Math.max(0,tile)+smoothstep(step-tile,0,.34))
  const angle=(step<0 ? 0 : sweep+.6*smoothstep(t,midnight-3,midnight))*tau/12
  const digit=t<midnight-3 ? '2026' : t<midnight ? String(Math.ceil(midnight-t)) : '2027'
  const reveal=still ? 1 : smoothstep(t,19,19.65)*(1-smoothstep(t,29.52,30.35))
  return {t,mix,month,step,radius,aspect,y,bloom,angle,digit,reveal,still}
}

export function monthPose(frame,tile) {
  const {step,aspect,radius,y,bloom,mix,still}=frame
  const local=step-tile
  const lift=smoothstep(local,0,.26)*(1-smoothstep(local,.73,1))
  const a=tau*(tile+1)/12+.22*bloom
  const r=radius*(1+.48*bloom)*(1-lift)
  const curve=.125*radius*Math.sin(lift*Math.PI)
  const active=local>=0 && local<1
  const light=still ? 1 : lerp(.53,1,smoothstep(local,-.25,.13))
  return {
    x:.5+(r*Math.sin(a)+curve*Math.cos(a))/aspect,
    y:y-r*Math.cos(a)+curve*Math.sin(a),
    size:radius*lerp(.307,1.015+.05*local,lift)*(1-.51*bloom),
    roll:lift*(tile%2 ? -.062 : .062)+.24*Math.sin(lift*Math.PI),
    lift,light:light*(1-smoothstep(bloom,.06,.78)),
    shine:active ? mix*(1-lift)*.73 : 0
  }
}
