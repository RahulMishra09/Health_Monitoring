const mongoose = require('mongoose');
const logger = require('../../utils/logger');

class HealthDataService {
  
  constructor() {
    // We'll need to import actual sensor models when available
    this.models = {
      SensorData: null, // Will be set when model is available
      UserHealth: null
    };
  }

  // Get the most recent health metrics for a user
  async getRecentMetrics(userId, timeframe = '24h') {
    try {
      const hoursBack = this.parseTimeframe(timeframe);
      const cutoffTime = new Date(Date.now() - (hoursBack * 60 * 60 * 1000));

      // Mock data structure until real sensor models are available
      const mockData = {
        userId: userId,
        timestamp: new Date(),
        heartRate: {
          bpm: Math.floor(Math.random() * 40) + 60, // 60-100 BPM
          timestamp: new Date(),
          quality: 'good'
        },
        bloodOxygen: {
          spo2: Math.floor(Math.random() * 5) + 95, // 95-100%
          timestamp: new Date(),
          quality: 'good'
        },
        temperature: {
          body: (Math.random() * 2 + 36.0).toFixed(1), // 36.0-38.0°C
          ambient: (Math.random() * 5 + 20.0).toFixed(1),
          timestamp: new Date()
        },
        activity: {
          steps: {
            count: Math.floor(Math.random() * 8000) + 2000, // 2000-10000 steps
            timestamp: new Date()
          },
          calories: Math.floor(Math.random() * 800) + 200,
          distance: (Math.random() * 5 + 1).toFixed(2) // km
        },
        location: {
          latitude: 37.7749,
          longitude: -122.4194,
          accuracy: 10
        }
      };

      return mockData;

      // Real implementation would be:
      // const sensorData = await this.models.SensorData.findOne({
      //   userId: mongoose.Types.ObjectId(userId),
      //   timestamp: { $gte: cutoffTime }
      // }).sort({ timestamp: -1 });
      // 
      // return sensorData;

    } catch (error) {
      logger.error('Error fetching recent metrics:', error);
      return null;
    }
  }

  // Get health analytics over a timeframe
  async getHealthAnalytics(userId, timeframe = '7d') {
    try {
      const daysBack = this.parseTimeframeToDays(timeframe);
      const cutoffTime = new Date(Date.now() - (daysBack * 24 * 60 * 60 * 1000));

      // Mock analytics data
      const analytics = {
        timeframe: timeframe,
        dataPoints: Math.floor(Math.random() * 50) + 20,
        heartRate: {
          average: Math.floor(Math.random() * 20) + 70,
          min: Math.floor(Math.random() * 10) + 55,
          max: Math.floor(Math.random() * 20) + 90,
          trend: this.generateTrend()
        },
        steps: {
          total: Math.floor(Math.random() * 50000) + 30000,
          average: Math.floor(Math.random() * 3000) + 6000,
          trend: this.generateTrend()
        },
        sleep: {
          averageDuration: (Math.random() * 2 + 6.5).toFixed(1),
          quality: Math.floor(Math.random() * 30) + 70,
          trend: this.generateTrend()
        },
        temperature: {
          average: (Math.random() * 1 + 36.5).toFixed(1),
          min: (Math.random() * 0.5 + 36.0).toFixed(1),
          max: (Math.random() * 1 + 37.0).toFixed(1)
        },
        bloodOxygen: {
          average: Math.floor(Math.random() * 3) + 97,
          min: Math.floor(Math.random() * 2) + 95,
          max: 100
        },
        dataQuality: Math.floor(Math.random() * 20) + 80 // Percentage
      };

      return analytics;

      // Real implementation would aggregate sensor data:
      // const analytics = await this.models.SensorData.aggregate([
      //   { $match: { userId: mongoose.Types.ObjectId(userId), timestamp: { $gte: cutoffTime } } },
      //   { $group: { /* aggregation pipeline */ } }
      // ]);

    } catch (error) {
      logger.error('Error fetching health analytics:', error);
      return null;
    }
  }

  // Get health trends over time
  async getTrends(userId, timeframe = '30d') {
    try {
      const daysBack = this.parseTimeframeToDays(timeframe);
      
      // Mock trend data
      const trends = {
        heartRate: {
          direction: ['increasing', 'decreasing', 'stable'][Math.floor(Math.random() * 3)],
          change: Math.floor(Math.random() * 10) + 1,
          current: Math.floor(Math.random() * 20) + 70,
          previous: Math.floor(Math.random() * 20) + 70,
          significance: 'moderate'
        },
        activity: {
          direction: ['increasing', 'decreasing', 'stable'][Math.floor(Math.random() * 3)],
          change: Math.floor(Math.random() * 15) + 5,
          current: Math.floor(Math.random() * 3000) + 6000,
          previous: Math.floor(Math.random() * 3000) + 6000,
          significance: 'significant'
        },
        sleep: {
          direction: ['increasing', 'decreasing', 'stable'][Math.floor(Math.random() * 3)],
          change: Math.floor(Math.random() * 8) + 2,
          current: (Math.random() * 2 + 6.5).toFixed(1),
          previous: (Math.random() * 2 + 6.5).toFixed(1),
          significance: 'minor'
        }
      };

      return trends;

    } catch (error) {
      logger.error('Error fetching health trends:', error);
      return null;
    }
  }

  // Get device status for user
  async getDeviceStatus(userId) {
    try {
      // Mock device status
      const deviceStatus = {
        userId: userId,
        devices: [
          {
            id: 'health-glove-001',
            name: 'Health Monitoring Glove',
            type: 'wearable_sensor',
            isOnline: Math.random() > 0.3, // 70% chance online
            lastSeen: new Date(Date.now() - (Math.random() * 3600000)), // Within last hour
            batteryLevel: Math.floor(Math.random() * 100),
            firmware: '1.2.3',
            sensors: ['heart_rate', 'temperature', 'motion'],
            calibrationStatus: 'calibrated',
            dataTransmission: 'active'
          }
        ],
        totalDevices: 1,
        onlineDevices: 1,
        lastSync: new Date()
      };

      return deviceStatus;

    } catch (error) {
      logger.error('Error fetching device status:', error);
      return null;
    }
  }

  // Get historical data for specific metrics
  async getHistoricalData(userId, metric, timeframe = '7d') {
    try {
      const daysBack = this.parseTimeframeToDays(timeframe);
      
      // Mock historical data points
      const dataPoints = [];
      const pointCount = Math.min(daysBack * 4, 100); // Max 100 points
      
      for (let i = 0; i < pointCount; i++) {
        const timestamp = new Date(Date.now() - (i * (daysBack * 24 * 60 * 60 * 1000) / pointCount));
        let value;
        
        switch (metric) {
          case 'heartRate':
            value = Math.floor(Math.random() * 40) + 60;
            break;
          case 'steps':
            value = Math.floor(Math.random() * 8000) + 2000;
            break;
          case 'temperature':
            value = (Math.random() * 2 + 36.0).toFixed(1);
            break;
          case 'bloodOxygen':
            value = Math.floor(Math.random() * 5) + 95;
            break;
          default:
            value = Math.random() * 100;
        }
        
        dataPoints.push({ timestamp, value });
      }

      return {
        metric,
        timeframe,
        dataPoints: dataPoints.reverse(), // Chronological order
        summary: {
          min: Math.min(...dataPoints.map(p => p.value)),
          max: Math.max(...dataPoints.map(p => p.value)),
          average: dataPoints.reduce((sum, p) => sum + p.value, 0) / dataPoints.length
        }
      };

    } catch (error) {
      logger.error('Error fetching historical data:', error);
      return null;
    }
  }

  // Check for health alerts/anomalies
  async checkHealthAlerts(userId) {
    try {
      const recentMetrics = await this.getRecentMetrics(userId);
      if (!recentMetrics) return [];

      const alerts = [];

      // Check heart rate
      if (recentMetrics.heartRate) {
        const hr = recentMetrics.heartRate.bpm;
        if (hr > 100) {
          alerts.push({
            type: 'high_heart_rate',
            severity: 'medium',
            message: `Heart rate elevated at ${hr} BPM`,
            timestamp: new Date(),
            recommendations: ['Take deep breaths', 'Rest for a few minutes', 'Stay hydrated']
          });
        } else if (hr < 60) {
          alerts.push({
            type: 'low_heart_rate',
            severity: 'medium',
            message: `Heart rate low at ${hr} BPM`,
            timestamp: new Date(),
            recommendations: ['Light activity may help', 'Consult doctor if symptomatic']
          });
        }
      }

      // Check blood oxygen
      if (recentMetrics.bloodOxygen && recentMetrics.bloodOxygen.spo2 < 95) {
        alerts.push({
          type: 'low_oxygen',
          severity: 'high',
          message: `Blood oxygen low at ${recentMetrics.bloodOxygen.spo2}%`,
          timestamp: new Date(),
          recommendations: ['Ensure proper breathing', 'Seek medical attention if persistent']
        });
      }

      // Check temperature
      if (recentMetrics.temperature) {
        const temp = parseFloat(recentMetrics.temperature.body);
        if (temp > 37.5) {
          alerts.push({
            type: 'fever',
            severity: 'medium',
            message: `Elevated temperature at ${temp}°C`,
            timestamp: new Date(),
            recommendations: ['Stay hydrated', 'Rest', 'Monitor temperature', 'Consult doctor if persistent']
          });
        }
      }

      return alerts;

    } catch (error) {
      logger.error('Error checking health alerts:', error);
      return [];
    }
  }

  // Get user's health profile and preferences
  async getUserHealthProfile(userId) {
    try {
      // Mock health profile
      const profile = {
        userId: userId,
        age: Math.floor(Math.random() * 40) + 25,
        gender: ['male', 'female', 'other'][Math.floor(Math.random() * 3)],
        height: Math.floor(Math.random() * 30) + 160, // cm
        weight: Math.floor(Math.random() * 40) + 60, // kg
        activityLevel: ['sedentary', 'lightly_active', 'moderately_active', 'very_active'][Math.floor(Math.random() * 4)],
        healthGoals: ['weight_loss', 'fitness', 'heart_health', 'sleep_improvement'],
        medicalConditions: [],
        medications: [],
        preferences: {
          units: 'metric',
          notifications: true,
          dataSharing: false,
          emergencyContacts: []
        },
        targets: {
          dailySteps: 8000,
          sleepHours: 8,
          heartRateResting: 70,
          weight: 70
        }
      };

      return profile;

    } catch (error) {
      logger.error('Error fetching user health profile:', error);
      return null;
    }
  }

  // Helper methods
  parseTimeframe(timeframe) {
    const mapping = {
      '1h': 1,
      '6h': 6,
      '12h': 12,
      '24h': 24,
      '1d': 24,
      '3d': 72,
      '7d': 168,
      '14d': 336,
      '30d': 720
    };
    return mapping[timeframe] || 24;
  }

  parseTimeframeToDays(timeframe) {
    const mapping = {
      '1d': 1,
      '3d': 3,
      '7d': 7,
      '14d': 14,
      '30d': 30,
      '90d': 90
    };
    return mapping[timeframe] || 7;
  }

  generateTrend() {
    const directions = ['increasing', 'decreasing', 'stable'];
    return {
      direction: directions[Math.floor(Math.random() * directions.length)],
      magnitude: Math.random() * 0.2 + 0.1, // 0.1 to 0.3
      significance: Math.random() > 0.5 ? 'significant' : 'minor'
    };
  }
}

module.exports = new HealthDataService();