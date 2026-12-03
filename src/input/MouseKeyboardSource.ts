import type { ActionDispatcher } from './actions'

const EXPAND_KEYS = new Set(['w', 'arrowup'])
const CONTRACT_KEYS = new Set(['s', 'arrowdown'])

export class MouseKeyboardSource {
  private readonly pressedKeys = new Set<string>()
  private element: HTMLCanvasElement | null = null
  private pointerId: number | null = null
  private previousPointer = { x: 0, y: 0 }
  private readonly dispatch: ActionDispatcher

  constructor(dispatch: ActionDispatcher) {
    this.dispatch = dispatch
  }

  attach(element: HTMLCanvasElement) {
    this.element = element
    element.addEventListener('pointerdown', this.handlePointerDown)
    element.addEventListener('pointermove', this.handlePointerMove)
    element.addEventListener('pointerup', this.handlePointerEnd)
    element.addEventListener('pointercancel', this.handlePointerEnd)
    element.addEventListener('wheel', this.handleWheel, { passive: false })
    window.addEventListener('keydown', this.handleKeyDown)
    window.addEventListener('keyup', this.handleKeyUp)
    window.addEventListener('blur', this.handleBlur)
  }

  detach() {
    const canvas = this.element
    canvas?.removeEventListener('pointerdown', this.handlePointerDown)
    canvas?.removeEventListener('pointermove', this.handlePointerMove)
    canvas?.removeEventListener('pointerup', this.handlePointerEnd)
    canvas?.removeEventListener('pointercancel', this.handlePointerEnd)
    canvas?.removeEventListener('wheel', this.handleWheel)
    window.removeEventListener('keydown', this.handleKeyDown)
    window.removeEventListener('keyup', this.handleKeyUp)
    window.removeEventListener('blur', this.handleBlur)
    this.element = null
    this.pointerId = null
    this.pressedKeys.clear()
  }

  private readonly handlePointerDown = (event: PointerEvent) => {
    if (event.button !== 0) return
    this.pointerId = event.pointerId
    this.previousPointer = { x: event.clientX, y: event.clientY }
    if (event.currentTarget instanceof HTMLCanvasElement) {
      event.currentTarget.setPointerCapture(event.pointerId)
    }
  }

  private readonly handlePointerMove = (event: PointerEvent) => {
    if (event.pointerId !== this.pointerId) return

    const deltaX = (event.clientX - this.previousPointer.x) * 0.006
    const deltaY = (event.clientY - this.previousPointer.y) * 0.006
    this.previousPointer = { x: event.clientX, y: event.clientY }
    this.dispatch({ type: 'rotate', deltaX, deltaY })
  }

  private readonly handlePointerEnd = (event: PointerEvent) => {
    if (event.pointerId === this.pointerId) this.pointerId = null
  }

  private readonly handleWheel = (event: WheelEvent) => {
    event.preventDefault()
    this.dispatch({ type: 'scale', delta: -event.deltaY * 0.001 })
  }

  private readonly handleKeyDown = (event: KeyboardEvent) => {
    if (this.isTextInput(event.target)) return

    const key = event.key.toLowerCase()
    if (key === 'r') {
      if (!event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey) {
        event.preventDefault()
        this.dispatch({ type: 'reset' })
      }
      return
    }

    if (!EXPAND_KEYS.has(key) && !CONTRACT_KEYS.has(key)) return
    event.preventDefault()
    this.pressedKeys.add(key)
    this.updateExpansion()
  }

  private readonly handleKeyUp = (event: KeyboardEvent) => {
    const key = event.key.toLowerCase()
    if (!this.pressedKeys.delete(key)) return
    this.updateExpansion()
  }

  private readonly handleBlur = () => {
    if (this.pressedKeys.size === 0) return
    this.pressedKeys.clear()
    this.dispatch({ type: 'setExpansion', direction: 0 })
  }

  private isTextInput(target: EventTarget | null) {
    return (
      target instanceof HTMLElement &&
      (target.isContentEditable ||
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement)
    )
  }

  private updateExpansion() {
    const expanding = [...this.pressedKeys].some((key) => EXPAND_KEYS.has(key))
    const contracting = [...this.pressedKeys].some((key) => CONTRACT_KEYS.has(key))
    const direction = expanding === contracting ? 0 : expanding ? 1 : -1
    this.dispatch({ type: 'setExpansion', direction })
  }
}
