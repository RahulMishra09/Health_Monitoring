import { API_CONFIG } from '../config/api.config';

interface RequestOptions extends RequestInit {
  params?: Record<string, any>;
}

class ApiService {
  private token: string | null = null;
  private refreshToken: string | null = null;

  constructor() {
    // Load tokens from localStorage on initialization
    this.token = localStorage.getItem('auth_token');
    this.refreshToken = localStorage.getItem('refresh_token');
  }

  setToken(token: string, refreshToken?: string) {
    this.token = token;
    localStorage.setItem('auth_token', token);

    if (refreshToken) {
      this.refreshToken = refreshToken;
      localStorage.setItem('refresh_token', refreshToken);
    }
  }

  getToken(): string | null {
    if (!this.token) {
      this.token = localStorage.getItem('auth_token');
    }
    return this.token;
  }

  clearTokens() {
    this.token = null;
    this.refreshToken = null;
    localStorage.removeItem('auth_token');
    localStorage.removeItem('refresh_token');
  }

  private async request(endpoint: string, options: RequestOptions = {}) {
    const { params, ...fetchOptions } = options;

    // Build URL with query parameters
    let url = `${API_CONFIG.BASE_URL}${endpoint}`;
    if (params) {
      const queryString = new URLSearchParams(params).toString();
      url += `?${queryString}`;
    }

    // Setup headers
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      ...fetchOptions.headers,
    };

    // Add authorization token if available
    const token = this.getToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    try {
      const response = await fetch(url, {
        ...fetchOptions,
        headers,
      });

      // Handle different response types
      const contentType = response.headers.get('content-type');
      let data;

      if (contentType?.includes('application/json')) {
        data = await response.json();
      } else {
        data = await response.text();
      }

      if (!response.ok) {
        // Handle token expiration
        if (response.status === 401 && this.refreshToken) {
          const refreshed = await this.refreshAccessToken();
          if (refreshed) {
            // Retry the original request with new token
            return this.request(endpoint, options);
          }
        }

        throw new Error(data.message || `API request failed: ${response.status}`);
      }

      return data;
    } catch (error) {
      console.error('API Error:', error);
      throw error;
    }
  }

  // ==================== Authentication ====================

  async register(userData: {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
    dateOfBirth: string;
    phone?: string;
    gender?: string;
  }) {
    return this.request(API_CONFIG.ENDPOINTS.REGISTER, {
      method: 'POST',
      body: JSON.stringify(userData),
    });
  }

  async login(email: string, password: string) {
    const response = await this.request(API_CONFIG.ENDPOINTS.LOGIN, {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });

    if (response.success && response.data?.tokens) {
      this.setToken(
        response.data.tokens.accessToken,
        response.data.tokens.refreshToken
      );
    }

    return response;
  }

  async logout() {
    try {
      await this.request(API_CONFIG.ENDPOINTS.LOGOUT, { method: 'POST' });
    } finally {
      this.clearTokens();
    }
  }

  async refreshAccessToken() {
    try {
      if (!this.refreshToken) return false;

      const response = await fetch(`${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.REFRESH_TOKEN}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: this.refreshToken }),
      });

      if (!response.ok) {
        this.clearTokens();
        return false;
      }

      const data = await response.json();
      if (data.success && data.data?.accessToken) {
        this.setToken(data.data.accessToken);
        return true;
      }

      return false;
    } catch (error) {
      console.error('Token refresh failed:', error);
      this.clearTokens();
      return false;
    }
  }

  // ==================== Health Data ====================

  async getHealthStatus() {
    return this.request(API_CONFIG.ENDPOINTS.HEALTH_STATUS);
  }

  async getLatestMetrics() {
    return this.request(API_CONFIG.ENDPOINTS.LATEST_METRICS);
  }

  async getHeartRateData(params?: { startDate?: string; endDate?: string; limit?: number }) {
    return this.request(API_CONFIG.ENDPOINTS.HEART_RATE, { params });
  }

  async getBloodOxygenData(params?: { startDate?: string; endDate?: string; limit?: number }) {
    return this.request(API_CONFIG.ENDPOINTS.BLOOD_OXYGEN, { params });
  }

  async getActivityData(params?: { startDate?: string; endDate?: string }) {
    return this.request(API_CONFIG.ENDPOINTS.ACTIVITY, { params });
  }

  async getSleepData(params?: { startDate?: string; endDate?: string }) {
    return this.request(API_CONFIG.ENDPOINTS.SLEEP, { params });
  }

  async getHealthTrends(params?: { metric?: string; period?: string }) {
    return this.request(API_CONFIG.ENDPOINTS.TRENDS, { params });
  }

  // ==================== Sensor Data ====================

  async getSensorHistory(params?: {
    deviceId?: string;
    sensorType?: string;
    startDate?: string;
    endDate?: string;
    limit?: number;
  }) {
    return this.request(API_CONFIG.ENDPOINTS.SENSOR_HISTORY, { params });
  }

  async getRecentSensorData(params?: { deviceId?: string; limit?: number }) {
    return this.request(API_CONFIG.ENDPOINTS.SENSOR_RECENT, { params });
  }

  async getSensorStatus(deviceId?: string) {
    const endpoint = deviceId
      ? `${API_CONFIG.ENDPOINTS.SENSOR_STATUS}/${deviceId}`
      : API_CONFIG.ENDPOINTS.SENSOR_STATUS;
    return this.request(endpoint);
  }

  // ==================== Analytics ====================

  async getAnalyticsSummary(period?: 'day' | 'week' | 'month' | 'year') {
    return this.request(API_CONFIG.ENDPOINTS.ANALYTICS_SUMMARY, {
      params: period ? { period } : undefined
    });
  }

  async getAnalyticsTrends(params?: { metric?: string; period?: string }) {
    return this.request(API_CONFIG.ENDPOINTS.ANALYTICS_TRENDS, { params });
  }

  async getAggregatedData(params?: { period?: string; startDate?: string; endDate?: string }) {
    return this.request(API_CONFIG.ENDPOINTS.ANALYTICS_AGGREGATED, { params });
  }

  async getHealthInsights() {
    return this.request(API_CONFIG.ENDPOINTS.ANALYTICS_INSIGHTS);
  }

  async getComparison(params?: { currentPeriod?: string; previousPeriod?: string }) {
    return this.request(API_CONFIG.ENDPOINTS.ANALYTICS_COMPARISON, { params });
  }

  // ==================== User Management ====================

  async getUserProfile() {
    return this.request(API_CONFIG.ENDPOINTS.USER_PROFILE);
  }

  async updateUserProfile(profileData: any) {
    return this.request(API_CONFIG.ENDPOINTS.USER_PROFILE, {
      method: 'PUT',
      body: JSON.stringify(profileData),
    });
  }

  async getUserDevices() {
    return this.request(API_CONFIG.ENDPOINTS.USER_DEVICES);
  }

  async addUserDevice(deviceData: any) {
    return this.request(API_CONFIG.ENDPOINTS.USER_DEVICES, {
      method: 'POST',
      body: JSON.stringify(deviceData),
    });
  }

  async getUserAlerts(params?: { unreadOnly?: boolean; limit?: number }) {
    return this.request(API_CONFIG.ENDPOINTS.USER_ALERTS, { params });
  }

  async updateUserSettings(settings: any) {
    return this.request(API_CONFIG.ENDPOINTS.USER_SETTINGS, {
      method: 'PUT',
      body: JSON.stringify(settings),
    });
  }

  // ==================== Real-time ====================

  async getRealtimeDashboard() {
    return this.request(API_CONFIG.ENDPOINTS.REALTIME_DASHBOARD);
  }

  async getStreamStatus() {
    return this.request(API_CONFIG.ENDPOINTS.REALTIME_STREAM_STATUS);
  }

  // ==================== Utility ====================

  isAuthenticated(): boolean {
    return this.getToken() !== null;
  }
}

// Export singleton instance
export default new ApiService();
