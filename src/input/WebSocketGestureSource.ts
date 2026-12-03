import type { ActionDispatcher } from './actions'
import { isGestureMessage, type GestureMessage } from './gestureProtocol'
import {
  createGestureMapper,
  dispatchMappedActions,
} from './gestureMappings'
import type { ImplementedEnvironmentId } from '../universe/catalog'

export type ConnectionState = 'connecting' | 'connected' | 'disconnected'

type GestureSourceOptions = {
  url?: string
  reconnectDelayMs?: number
  maxReconnectDelayMs?: number
  getActiveEnvironmentId: () => ImplementedEnvironmentId
  onConnectionChange: (state: ConnectionState) => void
  onMessage: (message: GestureMessage) => void
}

export class WebSocketGestureSource {
  private readonly url: string
  private readonly reconnectDelayMs: number
  private readonly maxReconnectDelayMs: number
  private socket: WebSocket | null = null
  private reconnectTimer: number | null = null
  private reconnectAttempt = 0
  private disposed = false
  private mapper: ReturnType<typeof createGestureMapper> | null = null
  private mapperEnvironmentId: ImplementedEnvironmentId | null = null
  private readonly dispatch: ActionDispatcher
  private readonly options: GestureSourceOptions

  constructor(
    dispatch: ActionDispatcher,
    options: GestureSourceOptions,
  ) {
    this.dispatch = dispatch
    this.options = options
    this.url = options.url ?? 'ws://127.0.0.1:8765'
    this.reconnectDelayMs = options.reconnectDelayMs ?? 500
    this.maxReconnectDelayMs = options.maxReconnectDelayMs ?? 5000
  }

  connect() {
    if (this.disposed || this.socket) return
    this.options.onConnectionChange('connecting')
    const socket = new WebSocket(this.url)
    this.socket = socket

    socket.addEventListener('open', () => {
      if (this.socket !== socket) return
      this.options.onConnectionChange('connected')
    })
    socket.addEventListener('message', (event: MessageEvent<string>) => {
      if (typeof event.data !== 'string') return
      try {
        const parsed: unknown = JSON.parse(event.data)
        if (!isGestureMessage(parsed)) {
          console.warn('Ignored malformed COSMOS gesture message')
          return
        }
        this.reconnectAttempt = 0
        this.options.onMessage(parsed)
        this.applyGestures(parsed)
      } catch (error) {
        console.warn('Could not decode COSMOS gesture message', error)
      }
    })
    socket.addEventListener('error', () => {
      socket.close()
    })
    socket.addEventListener('close', () => {
      if (this.socket !== socket) return
      this.socket = null
      this.resetMapper()
      this.options.onConnectionChange('disconnected')
      this.scheduleReconnect()
    })
  }

  disconnect() {
    this.disposed = true
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }
    const socket = this.socket
    this.socket = null
    if (socket) {
      socket.close()
    }
    this.resetMapper()
    this.options.onConnectionChange('disconnected')
  }

  private scheduleReconnect() {
    if (this.disposed || this.reconnectTimer !== null) return
    const delay = Math.min(
      this.reconnectDelayMs * 2 ** this.reconnectAttempt,
      this.maxReconnectDelayMs,
    )
    this.reconnectAttempt += 1
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null
      this.connect()
    }, delay)
  }

  private applyGestures(message: GestureMessage) {
    const environmentId = this.options.getActiveEnvironmentId()
    if (this.mapperEnvironmentId !== environmentId) {
      this.resetMapper()
      this.mapper = createGestureMapper(environmentId)
      this.mapperEnvironmentId = environmentId
    }
    if (this.mapper) {
      dispatchMappedActions(this.mapper.apply(message), this.dispatch)
    }
  }

  private resetMapper() {
    if (this.mapper) {
      dispatchMappedActions(this.mapper.reset(), this.dispatch)
    }
    this.mapper = null
    this.mapperEnvironmentId = null
  }
}
