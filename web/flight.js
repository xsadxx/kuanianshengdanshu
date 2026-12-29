import { MathUtils, Vector3, CatmullRomCurve3 } from 'three'

export const tau = 2 * Math.PI
export const crown = 6.55
export const launch = 1.52
export const landing = 6.46
export const finale = 10.6
const { smoothstep, clamp } = MathUtils

// Keep the comet, the luminous thread and its beads on exactly the same curve.
export function spiral(u) {
  const r = 2.79 * (1-u) ** .87
  const angle = -tau * (5.38*u - .12*Math.sin(Math.PI*u))
  return new Vector3(Math.sin(angle)*r, .45 + (crown-.45)*u, Math.cos(angle)*r)
}

export function flight(t) {
  const u = clamp((t-launch)/(landing-launch),0,1)
  const star = spiral(u)
  const descent = smoothstep(t,.68,launch)
  if (t < launch) {
    star.y += (1-descent)*(1.62+.13*Math.sin(3.4*t))
    star.z += (1-descent)*.8
  }
  const hit = t - landing
  const flare = Math.exp(-((hit-.085)**2)*15)
  return {
    u,star,flare,
    roll: (1-smoothstep(t,0,landing))*(Math.PI*.31-t*1.41),
    size: 1.42 - .51*descent - .29*u + .39*smoothstep(hit,0,.48) + .24*flare,
    warmth: smoothstep(t,landing+.33,9.28),
    lettering: smoothstep(t,9,finale),
    rise: smoothstep(t,launch-.4,landing+1.1)
  }
}

export function heart(a) {
  return new Vector3(
    2.88*Math.sin(a)**3,
    3.65 + .179*(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a)),
    0
  )
}

export const heartOutline=new CatmullRomCurve3(Array.from({length:160},(_,i)=>heart(tau*i/160)),true)

export function framing(aspect, rise, space=1) {
  const height = 8.65 + 1.55*rise
  const widthScale = Math.min(1,aspect*space*height/6.4)
  const heightScale = .51 + .49*widthScale
  return { height, widthScale, heightScale, space, focus: 2.04 + .74*rise - (1-heightScale)*2.8 }
}
