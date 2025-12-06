import { io, Socket } from 'socket.io-client';
import { API_CONFIG } from '../config/api.config';

type HealthUpdateCallback = (data: any) => void;
type AlertCallback = (alert: any) => void;
type DeviceStatusCallback = (status: any) => void;
type GenericCallback = (data: any) => void;

class WebSocketService {
  private socket: Socket | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 1000;
  private isManuallyDisconnected = false;

  /**
   * Connect to WebSocket server
   * @param token - JWT authentication token
   * @returns Socket instance or null
   */
  connect(token: string): Socket | null {
    if (this.socket?.connected) {
      console.log('WebSocket already connected:', this.socket.id);
      return this.socket;
    }

    this.isManuallyDisconnected = false;

    try {
      this.socket = io(API_CONFIG.WS_URL, {
        auth: { token },
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionDelay: this.reconnectDelay,
        reconnectionDelayMax: 5000,
        reconnectionAttempts: this.maxReconnectAttempts,
        timeout: 20000,
      });

      this.setupEventListeners();
      return this.socket;
    } catch (error) {
      console.error('Failed to connect to WebSocket:', error);
      return null;
    }
  }

  /**
   * Setup WebSocket event listeners
   */
  private setupEventListeners() {
    if (!this.socket) return;

    this.socket.on('connect', () => {
      console.log('✅ WebSocket connected:', this.socket?.id);
      this.reconnectAttempts = 0;
    });

    this.socket.on('disconnect', (reason) => {
      console.log('❌ WebSocket disconnected:', reason);

      if (reason === 'io server disconnect' && !this.isManuallyDisconnected) {
        // Server disconnected, attempt to reconnect
        console.log('Server disconnected, attempting to reconnect...');
        this.socket?.connect();
      }
    });

    this.socket.on('connect_error', (error) => {
      console.error('🔴 WebSocket connection error:', error.message);
      this.reconnectAttempts++;

      if (this.reconnectAttempts >= this.maxReconnectAttempts) {
        console.error('❌ Max reconnection attempts reached');
        this.disconnect();
      }
    });

    this.socket.on('error', (error) => {
      console.error('🔴 WebSocket error:', error);
    });

    this.socket.on('reconnect', (attemptNumber) => {
      console.log(`✅ WebSocket reconnected after ${attemptNumber} attempts`);
    });

    this.socket.on('reconnect_attempt', (attemptNumber) => {
      console.log(`🔄 Reconnection attempt ${attemptNumber}...`);
    });

    this.socket.on('reconnect_failed', () => {
      console.error('❌ All reconnection attempts failed');
    });
  }

  /**
   * Subscribe to real-time health updates
   */
  subscribeToHealthUpdates(callback: HealthUpdateCallback) {
    if (!this.socket?.connected) {
      console.error('Socket not connected. Cannot subscribe to health updates.');
      return;
    }

    this.socket.emit('subscribe_health_updates');
    this.socket.on('health_update', callback);
    console.log('📊 Subscribed to health updates');
  }

  /**
   * Subscribe to health alerts
   */
  subscribeToAlerts(callback: AlertCallback) {
    if (!this.socket?.connected) {
      console.error('Socket not connected. Cannot subscribe to alerts.');
      return;
    }

    this.socket.emit('subscribe_alerts');
    this.socket.on('alert', callback);
    console.log('🔔 Subscribed to alerts');
  }

  /**
   * Subscribe to device status updates
   */
  subscribeToDeviceStatus(callback: DeviceStatusCallback) {
    if (!this.socket?.connected) {
      console.error('Socket not connected. Cannot subscribe to device status.');
      return;
    }

    this.socket.emit('subscribe_device_status');
    this.socket.on('device_status', callback);
    console.log('📱 Subscribed to device status');
  }

  /**
   * Subscribe to live metrics with custom configuration
   */
  subscribeToLiveMetrics(config: {
    metrics?: string[];
    interval?: number;
    callback: GenericCallback;
  }) {
    if (!this.socket?.connected) {
      console.error('Socket not connected. Cannot subscribe to live metrics.');
      return;
    }

    const { metrics, interval, callback } = config;

    this.socket.emit('subscribe_live_metrics', {
      metrics: metrics || ['heartRate', 'bloodOxygen', 'activity'],
      interval: interval || 5000, // 5 seconds default
    });

    this.socket.on('live_metrics_update', callback);
    console.log('📈 Subscribed to live metrics:', metrics);
  }

  /**
   * Request current health summary
   */
  requestHealthSummary(callback: GenericCallback) {
    if (!this.socket?.connected) {
      console.error('Socket not connected. Cannot request health summary.');
      return;
    }

    this.socket.emit('get_health_summary');
    this.socket.once('current_health_status', callback);
  }

  /**
   * Trigger health analysis
   */
  triggerHealthAnalysis(callback?: GenericCallback) {
    if (!this.socket?.connected) {
      console.error('Socket not connected. Cannot trigger analysis.');
      return;
    }

    this.socket.emit('trigger_health_analysis');

    if (callback) {
      this.socket.once('analysis_complete', callback);
    }
  }

  /**
   * Mark alert as seen
   */
  markAlertAsSeen(alertId: string, callback?: GenericCallback) {
    if (!this.socket?.connected) {
      console.error('Socket not connected. Cannot mark alert as seen.');
      return;
    }

    this.socket.emit('mark_alert_seen', { alertId });

    if (callback) {
      this.socket.once('alert_marked', callback);
    }
  }

  /**
   * Unsubscribe from specific event
   */
  unsubscribe(event: string) {
    if (this.socket) {
      this.socket.off(event);
      console.log(`🔕 Unsubscribed from ${event}`);
    }
  }

  /**
   * Unsubscribe from all events
   */
  unsubscribeAll() {
    if (this.socket) {
      this.socket.removeAllListeners();
      console.log('🔕 Unsubscribed from all events');
    }
  }

  /**
   * Disconnect from WebSocket server
   */
  disconnect() {
    if (this.socket) {
      this.isManuallyDisconnected = true;
      this.socket.removeAllListeners();
      this.socket.disconnect();
      this.socket = null;
      console.log('❌ WebSocket disconnected manually');
    }
  }

  /**
   * Check if WebSocket is connected
   */
  isConnected(): boolean {
    return this.socket?.connected || false;
  }

  /**
   * Get socket ID
   */
  getSocketId(): string | undefined {
    return this.socket?.id;
  }

  /**
   * Get connection state
   */
  getConnectionState(): {
    connected: boolean;
    socketId?: string;
    reconnectAttempts: number;
  } {
    return {
      connected: this.isConnected(),
      socketId: this.getSocketId(),
      reconnectAttempts: this.reconnectAttempts,
    };
  }

  /**
   * Emit custom event
   */
  emit(event: string, data?: any) {
    if (!this.socket?.connected) {
      console.error('Socket not connected. Cannot emit event:', event);
      return;
    }

    this.socket.emit(event, data);
  }

  /**
   * Listen to custom event
   */
  on(event: string, callback: GenericCallback) {
    if (!this.socket) {
      console.error('Socket not initialized. Cannot listen to event:', event);
      return;
    }

    this.socket.on(event, callback);
  }

  /**
   * Listen to custom event once
   */
  once(event: string, callback: GenericCallback) {
    if (!this.socket) {
      console.error('Socket not initialized. Cannot listen to event:', event);
      return;
    }

    this.socket.once(event, callback);
  }
}

// Export singleton instance
export default new WebSocketService();
