import React, { useEffect, useState } from 'react';
import apiService from '../services/api.service';
import websocketService from '../services/websocket.service';
import { Heart, Activity, Droplet, AlertCircle } from 'lucide-react';

interface HealthMetrics {
  heartRate?: { bpm: number; quality: string; confidence: number };
  bloodOxygen?: { spo2: number; confidence: number };
  activity?: { steps: number; caloriesBurned: number; type: string };
  temperature?: { body: number; status: string };
}

interface Alert {
  _id: string;
  type: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  message: string;
  timestamp: string;
}

/**
 * Example Health Dashboard Component
 * Demonstrates integration with backend API and WebSocket real-time updates
 */
const HealthDashboardExample: React.FC = () => {
  const [healthData, setHealthData] = useState<HealthMetrics | null>(null);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);

  useEffect(() => {
    // Initialize the dashboard
    initializeDashboard();

    // Cleanup on unmount
    return () => {
      websocketService.disconnect();
    };
  }, []);

  const initializeDashboard = async () => {
    try {
      setLoading(true);
      setError(null);

      // Check if user is authenticated
      if (!apiService.isAuthenticated()) {
        setError('Not authenticated. Please login first.');
        setLoading(false);
        return;
      }

      // Fetch initial health data
      await fetchHealthData();

      // Connect to WebSocket for real-time updates
      connectWebSocket();

      setLoading(false);
    } catch (err) {
      console.error('Dashboard initialization error:', err);
      setError('Failed to initialize dashboard');
      setLoading(false);
    }
  };

  const fetchHealthData = async () => {
    try {
      const response = await apiService.getLatestMetrics();

      if (response.success && response.data) {
        setHealthData(response.data);
        setLastUpdate(new Date());
      }
    } catch (err) {
      console.error('Failed to fetch health data:', err);
      // Use fallback data for demonstration
      setHealthData({
        heartRate: { bpm: 75, quality: 'good', confidence: 0.95 },
        bloodOxygen: { spo2: 98, confidence: 0.92 },
        activity: { steps: 5432, caloriesBurned: 245, type: 'walking' },
        temperature: { body: 36.6, status: 'normal' },
      });
    }
  };

  const connectWebSocket = () => {
    const token = apiService.getToken();

    if (!token) {
      console.error('No token available for WebSocket connection');
      return;
    }

    // Connect to WebSocket
    const socket = websocketService.connect(token);

    if (!socket) {
      console.error('Failed to establish WebSocket connection');
      return;
    }

    setWsConnected(true);

    // Subscribe to real-time health updates
    websocketService.subscribeToHealthUpdates((data) => {
      console.log('📊 Real-time health update received:', data);
      setHealthData(data);
      setLastUpdate(new Date());
    });

    // Subscribe to health alerts
    websocketService.subscribeToAlerts((alert) => {
      console.log('🔔 New alert received:', alert);
      setAlerts((prev) => [alert, ...prev].slice(0, 10)); // Keep last 10 alerts
    });

    // Subscribe to device status updates
    websocketService.subscribeToDeviceStatus((status) => {
      console.log('📱 Device status update:', status);
    });

    // Request current health summary
    websocketService.requestHealthSummary((summary) => {
      console.log('📋 Health summary received:', summary);
    });
  };

  const getAlertColor = (severity: string) => {
    switch (severity) {
      case 'critical':
        return 'bg-red-100 border-red-500 text-red-900';
      case 'high':
        return 'bg-orange-100 border-orange-500 text-orange-900';
      case 'medium':
        return 'bg-yellow-100 border-yellow-500 text-yellow-900';
      default:
        return 'bg-blue-100 border-blue-500 text-blue-900';
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-900">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-t-2 border-b-2 border-teal-500 mx-auto"></div>
          <p className="mt-4 text-gray-300">Loading health data...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-900">
        <div className="bg-red-900 p-6 rounded-lg">
          <p className="text-red-100">{error}</p>
          <button
            onClick={initializeDashboard}
            className="mt-4 px-4 py-2 bg-red-700 text-white rounded hover:bg-red-600"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-900 text-white p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-3xl font-bold">Health Dashboard</h1>
          <div className="flex items-center space-x-4">
            <div className={`px-3 py-1 rounded-full text-sm ${wsConnected ? 'bg-green-900 text-green-100' : 'bg-red-900 text-red-100'}`}>
              {wsConnected ? '🟢 Connected' : '🔴 Disconnected'}
            </div>
            {lastUpdate && (
              <span className="text-sm text-gray-400">
                Last update: {lastUpdate.toLocaleTimeString()}
              </span>
            )}
          </div>
        </div>

        {/* Health Metrics */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          {/* Heart Rate */}
          <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-300">Heart Rate</h3>
              <Heart className="w-6 h-6 text-red-500" />
            </div>
            <div className="text-4xl font-bold text-white mb-2">
              {healthData?.heartRate?.bpm || '--'}
              <span className="text-xl text-gray-400 ml-2">BPM</span>
            </div>
            <div className="text-sm text-gray-400">
              Quality: {healthData?.heartRate?.quality || 'N/A'}
            </div>
          </div>

          {/* Blood Oxygen */}
          <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-300">Blood Oxygen</h3>
              <Droplet className="w-6 h-6 text-blue-500" />
            </div>
            <div className="text-4xl font-bold text-white mb-2">
              {healthData?.bloodOxygen?.spo2 || '--'}
              <span className="text-xl text-gray-400 ml-2">%</span>
            </div>
            <div className="text-sm text-gray-400">
              SpO2 Level
            </div>
          </div>

          {/* Activity */}
          <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-300">Activity</h3>
              <Activity className="w-6 h-6 text-green-500" />
            </div>
            <div className="text-4xl font-bold text-white mb-2">
              {healthData?.activity?.steps || 0}
            </div>
            <div className="text-sm text-gray-400">
              Steps today • {healthData?.activity?.caloriesBurned || 0} cal
            </div>
          </div>

          {/* Temperature */}
          <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-300">Temperature</h3>
              <div className="w-6 h-6 text-yellow-500">🌡️</div>
            </div>
            <div className="text-4xl font-bold text-white mb-2">
              {healthData?.temperature?.body || '--'}
              <span className="text-xl text-gray-400 ml-2">°C</span>
            </div>
            <div className="text-sm text-gray-400">
              Status: {healthData?.temperature?.status || 'N/A'}
            </div>
          </div>
        </div>

        {/* Alerts Section */}
        <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
          <h2 className="text-2xl font-bold mb-4 flex items-center">
            <AlertCircle className="w-6 h-6 mr-2" />
            Recent Alerts
          </h2>

          {alerts.length === 0 ? (
            <p className="text-gray-400">No alerts at this time</p>
          ) : (
            <div className="space-y-3">
              {alerts.map((alert, index) => (
                <div
                  key={alert._id || index}
                  className={`p-4 rounded-lg border-l-4 ${getAlertColor(alert.severity)}`}
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <h4 className="font-semibold">{alert.type}</h4>
                      <p className="text-sm mt-1">{alert.message}</p>
                    </div>
                    <span className="text-xs opacity-75">
                      {new Date(alert.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Connection Info */}
        <div className="mt-6 text-center text-sm text-gray-500">
          <p>Backend API: {apiService.isAuthenticated() ? '✅ Authenticated' : '❌ Not Authenticated'}</p>
          <p>WebSocket: {websocketService.getConnectionState().socketId || 'Not connected'}</p>
        </div>
      </div>
    </div>
  );
};

export default HealthDashboardExample;
