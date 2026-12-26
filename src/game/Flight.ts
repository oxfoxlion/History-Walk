import { MathUtils, PerspectiveCamera } from 'three'

export type FlightBounds = readonly number[]
export type FlightGroundHeight = (x: number, z: number) => number

export const FLIGHT_KEYS: ReadonlySet<string> = new Set([
  'KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight',
  'KeyQ','KeyE','KeyR','KeyF','Space','ControlLeft','ControlRight','ShiftLeft','ShiftRight',
])

const INITIAL_HEIGHT = 100
const LOWEST_HEIGHT = 4
const HIGHEST_HEIGHT = 650
const INITIAL_SPEED = 25
const MIN_SPEED = 5
const MAX_SPEED = 90
const TURN_RATE = 1.65
const MIN_PITCH = -Math.PI / 2 + 0.025
const MAX_PITCH = Math.PI / 2 - 0.025

/**
 * Independent city flight camera. The city bounds use [west,south,east,north];
 * Three's z coordinate is the negative of the city's northing.
 * Flight never modifies the walking player or physical simulation.
 */
export class FlightCamera {
  readonly camera = new PerspectiveCamera(65, 1, 0.3, 4500)
  private readonly minX: number
  private readonly maxX: number
  private readonly minZ: number
  private readonly maxZ: number
  private home: { x: number; z: number; yaw: number }
  private flightSpeed = INITIAL_SPEED
  private heading = 0
  private elevation = -Math.PI / 3

  constructor(bounds: FlightBounds, private readonly groundHeight: FlightGroundHeight = () => 0) {
    this.minX = bounds[0] + 0.5
    this.maxX = bounds[2] - 0.5
    this.minZ = -bounds[3] + 0.5
    this.maxZ = -bounds[1] - 0.5
    this.home = { x: (this.minX + this.maxX) / 2, z: (this.minZ + this.maxZ) / 2, yaw: 0 }
    this.camera.rotation.order = 'YXZ'
    this.reset()
  }

  get speed() { return this.flightSpeed }
  get yaw() { return this.heading }
  get pitch() { return this.elevation }
  get altitude() { return this.camera.position.y - this.surface(this.camera.position.x, this.camera.position.z) }

  /** Start above the current outdoor player's x/z, looking in the same compass direction. */
  enter(x: number, z: number, yaw = 0) {
    this.home = {
      x: MathUtils.clamp(x, this.minX, this.maxX),
      z: MathUtils.clamp(z, this.minZ, this.maxZ),
      yaw: Number.isFinite(yaw) ? yaw : 0,
    }
    this.reset()
  }

  /** Return to the most recent launch point, retaining no key or pointer state. */
  reset() {
    this.heading = Math.atan2(Math.sin(this.home.yaw), Math.cos(this.home.yaw))
    this.elevation = -Math.PI / 3
    this.camera.position.set(this.home.x, this.surface(this.home.x, this.home.z) + INITIAL_HEIGHT, this.home.z)
    this.orient()
  }

  resize(width: number, height: number) {
    if (!(width > 0 && height > 0)) return
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
  }

  private surface(x: number, z: number) {
    const h = this.groundHeight(x, z)
    return Number.isFinite(h) ? Math.max(0, h) : 0
  }

  private orient() {
    this.camera.rotation.set(this.elevation, this.heading, 0, 'YXZ')
    this.camera.updateMatrixWorld(true)
  }

  private turn(yaw: number, pitch: number) {
    const previousYaw = this.heading, previousPitch = this.elevation
    const target = this.heading + yaw
    this.heading = Math.atan2(Math.sin(target), Math.cos(target))
    this.elevation = MathUtils.clamp(this.elevation + pitch, MIN_PITCH, MAX_PITCH)
    const changed = previousYaw !== this.heading || previousPitch !== this.elevation
    if (changed) this.orient()
    return changed
  }

  /** Update from KeyboardEvent.code. Horizontal travel uses yaw, not pitch;
   * therefore looking straight down cannot implicitly descend into buildings. */
  step(dt: number, keys: ReadonlySet<string>): boolean {
    if (!Number.isFinite(dt) || dt <= 0) return false
    dt = Math.min(dt, 0.1)
    const any = (...codes: string[]) => codes.some(code => keys.has(code))
    const horizontal = Number(any('KeyD','ArrowRight')) - Number(any('KeyA','ArrowLeft'))
    const forward = Number(any('KeyW','ArrowUp')) - Number(any('KeyS','ArrowDown'))
    const vertical = Number(any('Space')) - Number(any('ControlLeft','ControlRight'))
    const yawDelta = Number(any('KeyQ')) - Number(any('KeyE'))
    const pitchDelta = Number(any('KeyR')) - Number(any('KeyF'))
    let changed = yawDelta || pitchDelta ? this.turn(yawDelta * TURN_RATE * dt, pitchDelta * TURN_RATE * dt) : false
    if (horizontal || forward || vertical) {
      const stride = this.flightSpeed * (any('ShiftLeft','ShiftRight') ? 2.5 : 1) * dt
      const scale = stride / Math.max(1, Math.hypot(horizontal, forward, vertical))
      const sin = Math.sin(this.heading), cos = Math.cos(this.heading)
      const p = this.camera.position
      const x = MathUtils.clamp(p.x + (horizontal * cos - forward * sin) * scale, this.minX, this.maxX)
      const z = MathUtils.clamp(p.z + (-horizontal * sin - forward * cos) * scale, this.minZ, this.maxZ)
      const surface = this.surface(x, z)
      const y = MathUtils.clamp(p.y + vertical * scale, surface + LOWEST_HEIGHT, surface + HIGHEST_HEIGHT)
      if (x !== p.x || y !== p.y || z !== p.z) {
        p.set(x, y, z)
        this.camera.updateMatrixWorld(true)
        changed = true
      }
    }
    return changed
  }

  /** Pointer drag deltas in CSS pixels. */
  look(dx: number, dy: number): boolean {
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) return false
    return this.turn(-dx * 0.003, -dy * 0.003)
  }

  /** Select cruise speed independently of altitude. Shift still boosts movement. */
  setSpeed(speed: number): boolean {
    if (!Number.isFinite(speed)) return false
    const next = MathUtils.clamp(speed, MIN_SPEED, MAX_SPEED)
    if (next === this.flightSpeed) return false
    this.flightSpeed = next
    return true
  }

  /** Wheel up raises the flight camera, down lowers it. Small steps near roofs,
   * faster steps higher up; the same clearance limits apply as on key movement. */
  changeAltitude(delta: number): boolean {
    if (!Number.isFinite(delta) || delta === 0) return false
    const p = this.camera.position
    const surface = this.surface(p.x,p.z)
    const altitude = p.y - surface
    const step = -MathUtils.clamp(delta,-240,240) * Math.max(35,altitude) * 0.001
    const next = MathUtils.clamp(p.y + step,surface + LOWEST_HEIGHT,surface + HIGHEST_HEIGHT)
    if(next === p.y) return false
    p.y = next
    this.camera.updateMatrixWorld(true)
    return true
  }
}
