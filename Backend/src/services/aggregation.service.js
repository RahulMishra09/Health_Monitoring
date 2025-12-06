const AggregatedData = require('../models/AggregatedData');
const HealthMetrics = require('../models/HealthMetrics');
const SensorData = require('../models/SensorData');
const Alert = require('../models/Alert');
const logger = require('../utils/logger');
const moment = require('moment');

/**
 * Advanced Data Aggregation Service
 * Implements sophisticated aggregation beyond simple averages
 * Includes statistical analysis, trend detection, and health insights
 */

class DataAggregationService {
  
  // Main aggregation method
  static async aggregateHealthData(userId, periodType, startTime, endTime) {
    try {
      logger.info(`Starting ${periodType} aggregation for user ${userId}`, {
        period: `${startTime} to ${endTime}`
      });
      
      // Get raw data for the period
      const healthMetrics = await this.getHealthMetricsInRange(userId, startTime, endTime);
      const sensorData = await this.getSensorDataInRange(userId, startTime, endTime);
      const alerts = await this.getAlertsInRange(userId, startTime, endTime);
      
      if (healthMetrics.length === 0) {
        logger.warn(`No health metrics found for aggregation: ${userId}, ${periodType}`);
        return null;
      }
      
      // Calculate comprehensive aggregation
      const aggregation = {
        userId,
        period: {
          type: periodType,
          startTime: new Date(startTime),
          endTime: new Date(endTime),
          duration: (new Date(endTime) - new Date(startTime)) / 1000
        },
        
        // Heart Rate Analysis
        heartRate: await this.aggregateHeartRate(healthMetrics),
        
        // Blood Oxygen Analysis
        bloodOxygen: await this.aggregateBloodOxygen(healthMetrics),
        
        // Activity Analysis
        activity: await this.aggregateActivity(healthMetrics),
        
        // Sleep Analysis
        sleep: await this.aggregateSleep(healthMetrics),
        
        // Stress Analysis
        stress: await this.aggregateStress(healthMetrics),
        
        // Temperature Analysis
        temperature: await this.aggregateTemperature(healthMetrics),
        
        // Health Scores
        healthScores: await this.aggregateHealthScores(healthMetrics),
        
        // Alerts Summary
        alerts: await this.aggregateAlerts(alerts),
        
        // Data Quality Metrics
        dataQuality: await this.aggregateDataQuality(healthMetrics, sensorData),
        
        // Processing Information
        processing: {
          lastCalculated: new Date(),
          calculationDuration: 0,
          dataSourcesCount: healthMetrics.length,
          algorithmVersion: '2.0.0',
          isComplete: true
        }
      };
      
      // Calculate insights and trends
      aggregation.insights = await this.generateInsights(aggregation, userId);
      
      // Add comparison with previous period
      aggregation.comparison = await this.generateComparison(aggregation, userId, periodType);
      
      // Save aggregation
      const savedAggregation = await this.saveAggregation(aggregation);
      
      logger.info(`${periodType} aggregation completed for user ${userId}`, {
        metricsProcessed: healthMetrics.length,
        alertsProcessed: alerts.length,
        insightsGenerated: aggregation.insights.length
      });
      
      return savedAggregation;
      
    } catch (error) {
      logger.error('Error in data aggregation:', error);
      throw error;
    }
  }
  
  // Heart Rate Aggregation with advanced statistics
  static async aggregateHeartRate(healthMetrics) {
    const heartRateData = healthMetrics
      .filter(m => m.heartRate?.bpm)
      .map(m => m.heartRate.bpm)
      .sort((a, b) => a - b);
    
    if (heartRateData.length === 0) return null;
    
    const stats = this.calculateStatistics(heartRateData);
    
    // Calculate time in zones
    const timeInZones = {
      resting: 0,
      fatBurning: 0,
      cardio: 0,
      peak: 0
    };
    
    heartRateData.forEach(bpm => {
      if (bpm < 100) timeInZones.resting++;
      else if (bpm < 140) timeInZones.fatBurning++;
      else if (bpm < 170) timeInZones.cardio++;
      else timeInZones.peak++;
    });
    
    // Convert counts to minutes (assuming each measurement represents 1 minute)
    Object.keys(timeInZones).forEach(zone => {
      timeInZones[zone] = timeInZones[zone];
    });
    
    // Calculate trends
    const trends = this.calculateTrends(heartRateData);
    
    // Calculate HRV metrics
    const variability = this.calculateHRVMetrics(healthMetrics);
    
    return {
      count: heartRateData.length,
      ...stats,
      timeInZones,
      trends,
      variability
    };
  }
  
  // Blood Oxygen Aggregation
  static async aggregateBloodOxygen(healthMetrics) {
    const spo2Data = healthMetrics
      .filter(m => m.bloodOxygen?.spo2)
      .map(m => m.bloodOxygen.spo2)
      .sort((a, b) => a - b);
    
    if (spo2Data.length === 0) return null;
    
    const stats = this.calculateStatistics(spo2Data);
    
    // Calculate time below thresholds
    const timeBelow95 = spo2Data.filter(spo2 => spo2 < 95).length;
    const timeBelow90 = spo2Data.filter(spo2 => spo2 < 90).length;
    
    // Count desaturation events (SpO2 drops)
    let desaturationEvents = 0;
    for (let i = 1; i < spo2Data.length; i++) {
      if (spo2Data[i] < spo2Data[i-1] - 3) { // 3% drop
        desaturationEvents++;
      }
    }
    
    const trends = this.calculateTrends(spo2Data);
    
    return {
      count: spo2Data.length,
      ...stats,
      timeBelow95,
      timeBelow90,
      desaturationEvents,
      trends
    };
  }
  
  // Activity Aggregation
  static async aggregateActivity(healthMetrics) {
    const activityData = healthMetrics.filter(m => m.activity);
    
    if (activityData.length === 0) return null;
    
    const totalSteps = activityData
      .filter(m => m.activity.steps?.count)
      .reduce((sum, m) => sum + m.activity.steps.count, 0);
    
    const totalCalories = activityData
      .filter(m => m.activity.intensity?.caloriesBurned)
      .reduce((sum, m) => sum + m.activity.intensity.caloriesBurned, 0);
    
    // Calculate activity time distribution
    const activityMinutes = {
      light: 0,
      moderate: 0,
      vigorous: 0,
      total: 0
    };
    
    let sedentaryMinutes = 0;
    
    activityData.forEach(m => {
      switch (m.activity.type) {
        case 'light':
          activityMinutes.light++;
          break;
        case 'moderate':
          activityMinutes.moderate++;
          break;
        case 'vigorous':
          activityMinutes.vigorous++;
          break;
        case 'sedentary':
          sedentaryMinutes++;
          break;
      }
    });
    
    activityMinutes.total = activityMinutes.light + activityMinutes.moderate + activityMinutes.vigorous;
    
    // Calculate activity breakdown percentages
    const totalMinutes = activityData.length;
    const activityBreakdown = {
      sedentary: totalMinutes > 0 ? (sedentaryMinutes / totalMinutes) * 100 : 0,
      light: totalMinutes > 0 ? (activityMinutes.light / totalMinutes) * 100 : 0,
      moderate: totalMinutes > 0 ? (activityMinutes.moderate / totalMinutes) * 100 : 0,
      vigorous: totalMinutes > 0 ? (activityMinutes.vigorous / totalMinutes) * 100 : 0
    };
    
    // Movement statistics
    const movementValues = activityData
      .filter(m => m.activity.movement?.totalMovement)
      .map(m => m.activity.movement.totalMovement);
    
    const movementStats = movementValues.length > 0 ? {
      averageIntensity: movementValues.reduce((a, b) => a + b, 0) / movementValues.length,
      peakIntensity: Math.max(...movementValues),
      movementVariability: this.calculateVariance(movementValues)
    } : null;
    
    // Goals (would be retrieved from user profile)
    const goals = {
      stepsGoal: 10000,
      stepsAchieved: totalSteps >= 10000,
      caloriesGoal: 300,
      caloriesAchieved: totalCalories >= 300,
      activeMinutesGoal: 30,
      activeMinutesAchieved: activityMinutes.total >= 30
    };
    
    return {
      totalSteps,
      totalCalories,
      activeMinutes: activityMinutes,
      sedentaryMinutes,
      activityBreakdown,
      movementStats,
      goals
    };
  }
  
  // Sleep Aggregation
  static async aggregateSleep(healthMetrics) {
    const sleepData = healthMetrics.filter(m => m.sleep);
    
    if (sleepData.length === 0) return null;
    
    const totalSleepTime = sleepData
      .filter(m => m.sleep.duration?.totalSleep)
      .reduce((sum, m) => sum + m.sleep.duration.totalSleep, 0);
    
    const avgSleepQuality = sleepData
      .filter(m => m.sleep.sleepQuality?.score)
      .reduce((sum, m, _, arr) => sum + m.sleep.sleepQuality.score / arr.length, 0);
    
    // Sleep stages
    const stages = {
      light: 0,
      deep: 0,
      rem: 0,
      awake: 0
    };
    
    sleepData.forEach(m => {
      if (m.sleep.duration) {
        stages.light += m.sleep.duration.lightSleep || 0;
        stages.deep += m.sleep.duration.deepSleep || 0;
        stages.rem += m.sleep.duration.remSleep || 0;
        stages.awake += m.sleep.duration.awakeTime || 0;
      }
    });
    
    const sleepEfficiency = totalSleepTime > 0 ? 
      (totalSleepTime / (totalSleepTime + stages.awake)) * 100 : 0;
    
    return {
      totalSleepTime,
      sleepEfficiency,
      stages,
      quality: {
        score: avgSleepQuality,
        restlessness: this.calculateRestlessness(sleepData),
        consistency: this.calculateSleepConsistency(sleepData)
      }
    };
  }
  
  // Statistical calculation helper
  static calculateStatistics(data) {
    if (data.length === 0) return {};
    
    const sorted = [...data].sort((a, b) => a - b);
    const sum = data.reduce((a, b) => a + b, 0);
    const mean = sum / data.length;
    
    // Calculate percentiles
    const percentiles = {
      p25: sorted[Math.floor(data.length * 0.25)],
      p50: sorted[Math.floor(data.length * 0.50)], // median
      p75: sorted[Math.floor(data.length * 0.75)],
      p90: sorted[Math.floor(data.length * 0.90)],
      p95: sorted[Math.floor(data.length * 0.95)]
    };
    
    // Calculate standard deviation
    const variance = data.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / data.length;
    const standardDeviation = Math.sqrt(variance);
    
    return {
      average: mean,
      median: percentiles.p50,
      min: Math.min(...data),
      max: Math.max(...data),
      standardDeviation,
      percentiles
    };
  }
  
  // Trend calculation helper
  static calculateTrends(data) {
    if (data.length < 2) return null;
    
    // Simple linear regression for trend
    const n = data.length;
    const indices = Array.from({length: n}, (_, i) => i);
    
    const sumX = indices.reduce((a, b) => a + b, 0);
    const sumY = data.reduce((a, b) => a + b, 0);
    const sumXY = indices.reduce((sum, x, i) => sum + x * data[i], 0);
    const sumXX = indices.reduce((sum, x) => sum + x * x, 0);
    
    const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
    
    // Calculate correlation coefficient
    const meanX = sumX / n;
    const meanY = sumY / n;
    
    const numerator = indices.reduce((sum, x, i) => sum + (x - meanX) * (data[i] - meanY), 0);
    const denomX = Math.sqrt(indices.reduce((sum, x) => sum + Math.pow(x - meanX, 2), 0));
    const denomY = Math.sqrt(data.reduce((sum, y) => sum + Math.pow(y - meanY, 2), 0));
    
    const correlation = denomX * denomY !== 0 ? numerator / (denomX * denomY) : 0;
    
    // Calculate percentage change
    const changePercent = data.length > 1 ? ((data[data.length - 1] - data[0]) / data[0]) * 100 : 0;
    
    return {
      slope,
      correlation,
      changePercent
    };
  }
  
  // Additional helper methods...
  static calculateVariance(data) {
    if (data.length === 0) return 0;
    const mean = data.reduce((a, b) => a + b, 0) / data.length;
    return data.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / data.length;
  }
  
  static calculateHRVMetrics(healthMetrics) {
    // Simplified HRV calculation
    const hrData = healthMetrics
      .filter(m => m.heartRate?.variability)
      .map(m => m.heartRate.variability);
    
    if (hrData.length === 0) return null;
    
    const avgRMSSD = hrData.reduce((sum, hrv) => sum + (hrv.rmssd || 0), 0) / hrData.length;
    const avgSDNN = hrData.reduce((sum, hrv) => sum + (hrv.sdnn || 0), 0) / hrData.length;
    const avgPNN50 = hrData.reduce((sum, hrv) => sum + (hrv.pnn50 || 0), 0) / hrData.length;
    
    return {
      averageRMSSD: avgRMSSD,
      averageSDNN: avgSDNN,
      averagePNN50: avgPNN50,
      stressScore: this.calculateStressScore(avgRMSSD, avgSDNN)
    };
  }
  
  static calculateStressScore(rmssd, sdnn) {
    // Higher HRV typically indicates lower stress
    const normalizedRMSSD = Math.min(100, Math.max(0, rmssd * 2));
    const normalizedSDNN = Math.min(100, Math.max(0, sdnn * 1.5));
    return Math.max(0, 100 - (normalizedRMSSD + normalizedSDNN) / 2);
  }
  
  // Data retrieval helpers
  static async getHealthMetricsInRange(userId, startTime, endTime) {
    return await HealthMetrics.find({
      userId,
      timestamp: {
        $gte: new Date(startTime),
        $lte: new Date(endTime)
      }
    }).sort({ timestamp: 1 });
  }
  
  static async getSensorDataInRange(userId, startTime, endTime) {
    return await SensorData.find({
      userId,
      timestamp: {
        $gte: new Date(startTime),
        $lte: new Date(endTime)
      }
    }).sort({ timestamp: 1 });
  }
  
  static async getAlertsInRange(userId, startTime, endTime) {
    return await Alert.find({
      userId,
      triggeredAt: {
        $gte: new Date(startTime),
        $lte: new Date(endTime)
      }
    }).sort({ triggeredAt: 1 });
  }
  
  // Stress Analysis Aggregation
  static async aggregateStress(healthMetrics) {
    const stressData = healthMetrics.filter(m => m.heartRate?.variability);
    
    if (stressData.length === 0) return null;
    
    // Calculate stress metrics from HRV data
    const stressLevels = stressData.map(m => {
      const hrv = m.heartRate.variability;
      const rmssd = hrv?.rmssd || 20;
      const sdnn = hrv?.sdnn || 30;
      
      // Higher HRV typically indicates lower stress
      const stressScore = Math.max(0, 100 - (rmssd + sdnn * 0.8));
      
      let level = 'low';
      if (stressScore > 70) level = 'high';
      else if (stressScore > 40) level = 'moderate';
      
      return { score: stressScore, level };
    });
    
    const avgStressScore = stressLevels.reduce((sum, s) => sum + s.score, 0) / stressLevels.length;
    
    // Calculate time in stress levels
    const timeInStressLevels = {
      low: stressLevels.filter(s => s.level === 'low').length,
      moderate: stressLevels.filter(s => s.level === 'moderate').length,
      high: stressLevels.filter(s => s.level === 'high').length
    };
    
    // Recovery analysis
    const recoveryPeriods = this.calculateRecoveryPeriods(stressLevels);
    
    return {
      averageStressScore: Math.round(avgStressScore),
      overallLevel: avgStressScore > 70 ? 'high' : avgStressScore > 40 ? 'moderate' : 'low',
      timeInStressLevels,
      recoveryMetrics: {
        averageRecoveryTime: recoveryPeriods.averageTime,
        recoveryCount: recoveryPeriods.count,
        fastRecoveries: recoveryPeriods.fastRecoveries
      },
      stressEpisodes: this.identifyStressEpisodes(stressLevels),
      recommendations: this.generateStressRecommendations(avgStressScore, timeInStressLevels)
    };
  }
  
  // Temperature Analysis Aggregation
  static async aggregateTemperature(healthMetrics) {
    const tempData = healthMetrics
      .filter(m => m.temperature?.body?.celsius)
      .map(m => m.temperature.body.celsius);
    
    if (tempData.length === 0) return null;
    
    const stats = this.calculateStatistics(tempData);
    
    // Temperature zones
    const temperatureZones = {
      hypothermia: tempData.filter(t => t < 35.0).length,
      low: tempData.filter(t => t >= 35.0 && t < 36.1).length,
      normal: tempData.filter(t => t >= 36.1 && t < 37.2).length,
      lowFever: tempData.filter(t => t >= 37.2 && t < 38.0).length,
      fever: tempData.filter(t => t >= 38.0 && t < 39.0).length,
      highFever: tempData.filter(t => t >= 39.0).length
    };
    
    // Calculate temperature variability
    const variability = this.calculateVariance(tempData);
    const stability = variability < 0.5 ? 'stable' : variability < 1.0 ? 'moderate' : 'unstable';
    
    // Fever episodes
    const feverEpisodes = this.identifyFeverEpisodes(tempData);
    
    // Circadian rhythm analysis
    const circadianPattern = this.analyzeCircadianTemperature(healthMetrics);
    
    return {
      count: tempData.length,
      ...stats,
      temperatureZones,
      variability: {
        variance: variability,
        stability,
        standardDeviation: Math.sqrt(variability)
      },
      feverAnalysis: {
        episodes: feverEpisodes.count,
        totalFeverTime: feverEpisodes.totalTime,
        maxTemperature: Math.max(...tempData),
        avgFeverTemp: feverEpisodes.avgTemp
      },
      circadianRhythm: circadianPattern,
      trends: this.calculateTrends(tempData)
    };
  }
  
  // Health Scores Aggregation
  static async aggregateHealthScores(healthMetrics) {
    if (healthMetrics.length === 0) return null;
    
    const scores = {
      cardiovascular: this.calculateCardiovascularScore(healthMetrics),
      respiratory: this.calculateRespiratoryScore(healthMetrics),
      activity: this.calculateActivityScore(healthMetrics),
      sleep: this.calculateSleepScore(healthMetrics),
      overall: 0
    };
    
    // Calculate overall health score
    const validScores = Object.values(scores).filter(s => s !== null && s > 0);
    scores.overall = validScores.length > 0 ? 
      Math.round(validScores.reduce((sum, score) => sum + score, 0) / validScores.length) : 0;
    
    // Health score trends
    const scoreTrends = this.calculateHealthScoreTrends(healthMetrics);
    
    // Risk assessment
    const riskAssessment = this.assessHealthRisks(scores, healthMetrics);
    
    // Health insights
    const insights = this.generateHealthInsights(scores, riskAssessment);
    
    return {
      scores,
      trends: scoreTrends,
      riskAssessment,
      insights,
      lastUpdated: new Date(),
      dataQuality: this.assessHealthScoreQuality(healthMetrics)
    };
  }
  
  static async aggregateAlerts(alerts) {
    if (alerts.length === 0) return null;
    
    const alertsByType = {};
    const alertsBySeverity = {};
    
    alerts.forEach(alert => {
      alertsByType[alert.type] = (alertsByType[alert.type] || 0) + 1;
      alertsBySeverity[alert.severity] = (alertsBySeverity[alert.severity] || 0) + 1;
    });
    
    return {
      total: alerts.length,
      byType: alertsByType,
      bySeverity: alertsBySeverity,
      unresolvedCount: alerts.filter(a => !a.resolvedAt).length
    };
  }
  
  static async aggregateDataQuality(healthMetrics, sensorData) {
    const totalHealthMetrics = healthMetrics.length;
    const totalSensorData = sensorData.length;
    
    const avgDataQuality = healthMetrics
      .filter(m => m.source?.dataQuality?.score)
      .reduce((sum, m, _, arr) => sum + m.source.dataQuality.score / arr.length, 0);
    
    const anomaliesCount = sensorData.filter(s => s.processing?.hasAnomalies).length;
    
    return {
      totalDataPoints: totalSensorData,
      missingDataPoints: Math.max(0, totalHealthMetrics - totalSensorData),
      dataCompleteness: totalHealthMetrics > 0 ? (totalSensorData / totalHealthMetrics) * 100 : 0,
      averageSignalQuality: avgDataQuality,
      anomaliesDetected: anomaliesCount
    };
  }
  
  static async generateInsights(aggregation, userId) {
    const insights = [];
    
    try {
      // Heart rate insights
      if (aggregation.heartRate) {
        const hr = aggregation.heartRate;
        if (hr.timeInZones.resting > hr.timeInZones.cardio + hr.timeInZones.peak) {
          insights.push({
            type: 'heart_rate',
            category: 'positive',
            message: 'Good heart rate recovery - spending most time in resting zone',
            priority: 'low',
            actionable: false
          });
        }
        
        if (hr.trends?.changePercent > 10) {
          insights.push({
            type: 'heart_rate',
            category: 'attention',
            message: 'Heart rate trending upward - consider monitoring stress levels',
            priority: 'medium',
            actionable: true,
            suggestions: ['Check stress levels', 'Review recent activity', 'Consult healthcare provider if persistent']
          });
        }
      }
      
      // Activity insights
      if (aggregation.activity) {
        const activity = aggregation.activity;
        if (activity.goals?.stepsAchieved) {
          insights.push({
            type: 'activity',
            category: 'positive',
            message: `Great job! You achieved your daily step goal of ${activity.goals.stepsGoal} steps`,
            priority: 'low',
            actionable: false
          });
        } else if (activity.totalSteps > 0) {
          const remaining = activity.goals.stepsGoal - activity.totalSteps;
          insights.push({
            type: 'activity',
            category: 'motivation',
            message: `You're ${remaining} steps away from your daily goal`,
            priority: 'medium',
            actionable: true,
            suggestions: ['Take a 10-minute walk', 'Use stairs instead of elevator', 'Park further away']
          });
        }
        
        if (activity.sedentaryMinutes > 480) { // 8+ hours
          insights.push({
            type: 'activity',
            category: 'concern',
            message: 'Extended sedentary time detected - consider taking regular breaks',
            priority: 'high',
            actionable: true,
            suggestions: ['Set hourly movement reminders', 'Take 2-minute walking breaks', 'Try desk exercises']
          });
        }
      }
      
      // Sleep insights
      if (aggregation.sleep) {
        const sleep = aggregation.sleep;
        if (sleep.sleepEfficiency < 85) {
          insights.push({
            type: 'sleep',
            category: 'concern',
            message: 'Sleep efficiency below optimal range - consider sleep hygiene improvements',
            priority: 'medium',
            actionable: true,
            suggestions: ['Consistent bedtime routine', 'Limit screen time before bed', 'Keep bedroom cool and dark']
          });
        }
        
        if (sleep.quality.score > 80) {
          insights.push({
            type: 'sleep',
            category: 'positive',
            message: 'Excellent sleep quality maintained',
            priority: 'low',
            actionable: false
          });
        }
      }
      
      // Stress insights
      if (aggregation.stress) {
        const stress = aggregation.stress;
        if (stress.overallLevel === 'high') {
          insights.push({
            type: 'stress',
            category: 'concern',
            message: 'Elevated stress levels detected - consider stress management techniques',
            priority: 'high',
            actionable: true,
            suggestions: ['Practice deep breathing', 'Try meditation', 'Consider talking to someone', 'Review workload']
          });
        }
        
        if (stress.recoveryMetrics.fastRecoveries > stress.recoveryMetrics.recoveryCount * 0.7) {
          insights.push({
            type: 'stress',
            category: 'positive',
            message: 'Good stress recovery patterns observed',
            priority: 'low',
            actionable: false
          });
        }
      }
      
      // Temperature insights
      if (aggregation.temperature) {
        const temp = aggregation.temperature;
        if (temp.feverAnalysis.episodes > 0) {
          insights.push({
            type: 'temperature',
            category: 'alert',
            message: `${temp.feverAnalysis.episodes} fever episode(s) detected`,
            priority: 'high',
            actionable: true,
            suggestions: ['Monitor temperature regularly', 'Stay hydrated', 'Rest adequately', 'Consult healthcare provider']
          });
        }
        
        if (temp.variability.stability === 'stable') {
          insights.push({
            type: 'temperature',
            category: 'positive',
            message: 'Stable temperature regulation maintained',
            priority: 'low',
            actionable: false
          });
        }
      }
      
      // Overall health insights
      if (aggregation.healthScores) {
        const scores = aggregation.healthScores.scores;
        if (scores.overall > 80) {
          insights.push({
            type: 'overall',
            category: 'positive',
            message: 'Excellent overall health metrics',
            priority: 'low',
            actionable: false
          });
        } else if (scores.overall < 60) {
          insights.push({
            type: 'overall',
            category: 'concern',
            message: 'Multiple health metrics need attention',
            priority: 'high',
            actionable: true,
            suggestions: ['Review all health categories', 'Consider lifestyle adjustments', 'Consult healthcare provider']
          });
        }
      }
      
    } catch (error) {
      logger.error('Error generating insights:', error);
    }
    
    return insights;
  }
  
  static async generateComparison(aggregation, userId, periodType) {
    try {
      // Calculate previous period dates
      const currentPeriod = aggregation.period;
      const periodDuration = currentPeriod.endTime.getTime() - currentPeriod.startTime.getTime();
      const previousStartTime = new Date(currentPeriod.startTime.getTime() - periodDuration);
      const previousEndTime = new Date(currentPeriod.endTime.getTime() - periodDuration);
      
      // Get previous period data
      const previousAggregation = await AggregatedData.findOne({
        userId,
        'period.type': periodType,
        'period.startTime': { $gte: previousStartTime, $lte: new Date(previousStartTime.getTime() + 3600000) }, // 1 hour tolerance
        'period.endTime': { $gte: previousEndTime, $lte: new Date(previousEndTime.getTime() + 3600000) }
      });
      
      if (!previousAggregation) {
        return {
          hasPreviousData: false,
          message: 'No previous period data available for comparison'
        };
      }
      
      const comparison = {
        hasPreviousData: true,
        periodType,
        currentPeriod: {
          start: currentPeriod.startTime,
          end: currentPeriod.endTime
        },
        previousPeriod: {
          start: previousAggregation.period.startTime,
          end: previousAggregation.period.endTime
        },
        changes: {}
      };
      
      // Compare heart rate
      if (aggregation.heartRate && previousAggregation.heartRate) {
        comparison.changes.heartRate = {
          average: this.calculateChange(aggregation.heartRate.average, previousAggregation.heartRate.average),
          resting: this.calculateChangeInZones(aggregation.heartRate.timeInZones, previousAggregation.heartRate.timeInZones),
          variability: aggregation.heartRate.variability && previousAggregation.heartRate.variability 
            ? this.calculateChange(aggregation.heartRate.variability.averageRMSSD, previousAggregation.heartRate.variability.averageRMSSD)
            : null
        };
      }
      
      // Compare activity
      if (aggregation.activity && previousAggregation.activity) {
        comparison.changes.activity = {
          steps: this.calculateChange(aggregation.activity.totalSteps, previousAggregation.activity.totalSteps),
          calories: this.calculateChange(aggregation.activity.totalCalories, previousAggregation.activity.totalCalories),
          activeMinutes: this.calculateChange(aggregation.activity.activeMinutes.total, previousAggregation.activity.activeMinutes.total),
          sedentary: this.calculateChange(aggregation.activity.sedentaryMinutes, previousAggregation.activity.sedentaryMinutes)
        };
      }
      
      // Compare sleep
      if (aggregation.sleep && previousAggregation.sleep) {
        comparison.changes.sleep = {
          duration: this.calculateChange(aggregation.sleep.totalSleepTime, previousAggregation.sleep.totalSleepTime),
          efficiency: this.calculateChange(aggregation.sleep.sleepEfficiency, previousAggregation.sleep.sleepEfficiency),
          quality: this.calculateChange(aggregation.sleep.quality.score, previousAggregation.sleep.quality.score)
        };
      }
      
      // Compare stress
      if (aggregation.stress && previousAggregation.stress) {
        comparison.changes.stress = {
          averageLevel: this.calculateChange(aggregation.stress.averageStressScore, previousAggregation.stress.averageStressScore),
          highStressTime: this.calculateChange(aggregation.stress.timeInStressLevels.high, previousAggregation.stress.timeInStressLevels.high),
          recoveryTime: this.calculateChange(aggregation.stress.recoveryMetrics.averageRecoveryTime, previousAggregation.stress.recoveryMetrics.averageRecoveryTime)
        };
      }
      
      // Generate comparison insights
      comparison.insights = this.generateComparisonInsights(comparison.changes);
      
      return comparison;
      
    } catch (error) {
      logger.error('Error generating comparison:', error);
      return {
        hasPreviousData: false,
        error: 'Failed to generate comparison data'
      };
    }
  }
  
  static async saveAggregation(aggregation) {
    return await AggregatedData.create(aggregation);
  }
  
  static calculateRestlessness(sleepData) {
    if (sleepData.length === 0) return 0;
    
    const movementData = sleepData
      .filter(s => s.sleep.sleepQuality?.movementCount)
      .map(s => s.sleep.sleepQuality.movementCount);
    
    if (movementData.length === 0) return 0;
    
    const avgMovement = movementData.reduce((a, b) => a + b, 0) / movementData.length;
    return Math.min(100, avgMovement * 2); // Scale to 0-100
  }
  
  static calculateSleepConsistency(sleepData) {
    if (sleepData.length < 2) return 100;
    
    const bedtimes = sleepData
      .filter(s => s.sleep.timing?.bedtime)
      .map(s => {
        const bedtime = new Date(s.sleep.timing.bedtime);
        return bedtime.getHours() * 60 + bedtime.getMinutes(); // Convert to minutes
      });
    
    if (bedtimes.length < 2) return 100;
    
    const variance = this.calculateVariance(bedtimes);
    const consistency = Math.max(0, 100 - variance / 10); // Scale variance to consistency score
    
    return Math.round(consistency);
  }
  
  // Helper methods for new aggregations
  static calculateRecoveryPeriods(stressLevels) {
    let recoveryPeriods = [];
    let currentHigh = null;
    
    for (let i = 0; i < stressLevels.length; i++) {
      if (stressLevels[i].level === 'high' && !currentHigh) {
        currentHigh = i;
      } else if (stressLevels[i].level !== 'high' && currentHigh !== null) {
        recoveryPeriods.push(i - currentHigh);
        currentHigh = null;
      }
    }
    
    if (recoveryPeriods.length === 0) return { averageTime: 0, count: 0, fastRecoveries: 0 };
    
    const averageTime = recoveryPeriods.reduce((a, b) => a + b, 0) / recoveryPeriods.length;
    const fastRecoveries = recoveryPeriods.filter(p => p <= 10).length; // Recovery in 10 minutes or less
    
    return {
      averageTime: Math.round(averageTime),
      count: recoveryPeriods.length,
      fastRecoveries
    };
  }
  
  static identifyStressEpisodes(stressLevels) {
    let episodes = [];
    let currentEpisode = null;
    
    for (let i = 0; i < stressLevels.length; i++) {
      if (stressLevels[i].level === 'high') {
        if (!currentEpisode) {
          currentEpisode = { start: i, peak: stressLevels[i].score, duration: 1 };
        } else {
          currentEpisode.duration++;
          currentEpisode.peak = Math.max(currentEpisode.peak, stressLevels[i].score);
        }
      } else if (currentEpisode) {
        episodes.push(currentEpisode);
        currentEpisode = null;
      }
    }
    
    if (currentEpisode) episodes.push(currentEpisode);
    
    return {
      count: episodes.length,
      totalDuration: episodes.reduce((sum, ep) => sum + ep.duration, 0),
      averageDuration: episodes.length > 0 ? episodes.reduce((sum, ep) => sum + ep.duration, 0) / episodes.length : 0,
      maxPeak: episodes.length > 0 ? Math.max(...episodes.map(ep => ep.peak)) : 0
    };
  }
  
  static generateStressRecommendations(avgStressScore, timeInStressLevels) {
    const recommendations = [];
    
    if (avgStressScore > 70) {
      recommendations.push('Consider stress management techniques like meditation or deep breathing');
      recommendations.push('Evaluate current workload and responsibilities');
      recommendations.push('Ensure adequate sleep and rest');
    }
    
    if (timeInStressLevels.high > timeInStressLevels.low) {
      recommendations.push('Take regular breaks throughout the day');
      recommendations.push('Practice progressive muscle relaxation');
    }
    
    if (recommendations.length === 0) {
      recommendations.push('Maintain current stress management practices');
    }
    
    return recommendations;
  }
  
  static identifyFeverEpisodes(tempData) {
    let episodes = 0;
    let totalTime = 0;
    let feverTemps = [];
    let inFever = false;
    let episodeDuration = 0;
    
    for (const temp of tempData) {
      if (temp >= 38.0) {
        if (!inFever) {
          episodes++;
          inFever = true;
          episodeDuration = 1;
        } else {
          episodeDuration++;
        }
        feverTemps.push(temp);
      } else {
        if (inFever) {
          totalTime += episodeDuration;
          inFever = false;
        }
      }
    }
    
    if (inFever) totalTime += episodeDuration;
    
    return {
      count: episodes,
      totalTime,
      avgTemp: feverTemps.length > 0 ? feverTemps.reduce((a, b) => a + b, 0) / feverTemps.length : 0
    };
  }
  
  static analyzeCircadianTemperature(healthMetrics) {
    const tempByHour = {};
    
    healthMetrics.forEach(m => {
      if (m.temperature?.body?.celsius && m.timestamp) {
        const hour = new Date(m.timestamp).getHours();
        if (!tempByHour[hour]) tempByHour[hour] = [];
        tempByHour[hour].push(m.temperature.body.celsius);
      }
    });
    
    const hourlyAverages = {};
    Object.keys(tempByHour).forEach(hour => {
      const temps = tempByHour[hour];
      hourlyAverages[hour] = temps.reduce((a, b) => a + b, 0) / temps.length;
    });
    
    const hours = Object.keys(hourlyAverages).map(h => parseInt(h));
    if (hours.length < 4) return null; // Need at least 4 hours of data
    
    // Find peak and trough times
    let peakHour = hours[0];
    let troughHour = hours[0];
    
    hours.forEach(hour => {
      if (hourlyAverages[hour] > hourlyAverages[peakHour]) peakHour = hour;
      if (hourlyAverages[hour] < hourlyAverages[troughHour]) troughHour = hour;
    });
    
    return {
      peakTime: peakHour,
      troughTime: troughHour,
      amplitude: hourlyAverages[peakHour] - hourlyAverages[troughHour],
      hourlyAverages
    };
  }
  
  static calculateCardiovascularScore(healthMetrics) {
    const hrData = healthMetrics.filter(m => m.heartRate?.bpm);
    if (hrData.length === 0) return null;
    
    const avgHR = hrData.reduce((sum, m) => sum + m.heartRate.bpm, 0) / hrData.length;
    const restingHRData = hrData.filter(m => m.activity?.type === 'sedentary');
    const avgRestingHR = restingHRData.length > 0 
      ? restingHRData.reduce((sum, m) => sum + m.heartRate.bpm, 0) / restingHRData.length 
      : avgHR;
    
    let score = 100;
    
    // Penalize for high resting heart rate
    if (avgRestingHR > 100) score -= 30;
    else if (avgRestingHR > 80) score -= 15;
    else if (avgRestingHR < 50) score += 10; // Bonus for low resting HR (if not pathological)
    
    // Check for HRV data
    const hrvData = hrData.filter(m => m.heartRate?.variability?.rmssd);
    if (hrvData.length > 0) {
      const avgRMSSD = hrvData.reduce((sum, m) => sum + m.heartRate.variability.rmssd, 0) / hrvData.length;
      if (avgRMSSD > 50) score += 15; // High HRV is good
      else if (avgRMSSD < 20) score -= 15; // Low HRV is concerning
    }
    
    return Math.max(0, Math.min(100, Math.round(score)));
  }
  
  static calculateRespiratoryScore(healthMetrics) {
    const spo2Data = healthMetrics.filter(m => m.bloodOxygen?.spo2);
    if (spo2Data.length === 0) return null;
    
    const avgSpO2 = spo2Data.reduce((sum, m) => sum + m.bloodOxygen.spo2, 0) / spo2Data.length;
    
    let score = 100;
    
    if (avgSpO2 < 90) score = 20; // Critical
    else if (avgSpO2 < 95) score = 60; // Concerning
    else if (avgSpO2 >= 98) score = 100; // Excellent
    else score = 80; // Good
    
    // Check for desaturation events
    const lowSpO2Count = spo2Data.filter(m => m.bloodOxygen.spo2 < 95).length;
    const desaturationRate = lowSpO2Count / spo2Data.length;
    
    if (desaturationRate > 0.1) score -= 20; // More than 10% of readings below 95%
    
    return Math.max(0, Math.min(100, Math.round(score)));
  }
  
  static calculateActivityScore(healthMetrics) {
    const activityData = healthMetrics.filter(m => m.activity);
    if (activityData.length === 0) return null;
    
    const totalSteps = activityData
      .filter(m => m.activity.steps?.count)
      .reduce((sum, m) => sum + m.activity.steps.count, 0);
    
    const activeMinutes = activityData.filter(m => 
      m.activity.type === 'light' || m.activity.type === 'moderate' || m.activity.type === 'vigorous'
    ).length;
    
    const sedentaryMinutes = activityData.filter(m => m.activity.type === 'sedentary').length;
    
    let score = 50; // Base score
    
    // Steps scoring
    if (totalSteps >= 10000) score += 25;
    else if (totalSteps >= 7500) score += 20;
    else if (totalSteps >= 5000) score += 15;
    else if (totalSteps >= 2500) score += 10;
    
    // Active minutes scoring
    if (activeMinutes >= 150) score += 25; // WHO recommendation: 150 minutes/week
    else if (activeMinutes >= 75) score += 15;
    else if (activeMinutes >= 30) score += 10;
    
    // Sedentary penalty
    const totalMinutes = activityData.length;
    if (totalMinutes > 0) {
      const sedentaryPercent = sedentaryMinutes / totalMinutes;
      if (sedentaryPercent > 0.8) score -= 20; // More than 80% sedentary
      else if (sedentaryPercent > 0.6) score -= 10;
    }
    
    return Math.max(0, Math.min(100, Math.round(score)));
  }
  
  static calculateSleepScore(healthMetrics) {
    const sleepData = healthMetrics.filter(m => m.sleep);
    if (sleepData.length === 0) return null;
    
    const avgSleepDuration = sleepData
      .filter(m => m.sleep.duration?.totalSleep)
      .reduce((sum, m, _, arr) => sum + m.sleep.duration.totalSleep / arr.length, 0);
    
    const avgSleepQuality = sleepData
      .filter(m => m.sleep.sleepQuality?.score)
      .reduce((sum, m, _, arr) => sum + m.sleep.sleepQuality.score / arr.length, 0);
    
    let score = 50; // Base score
    
    // Duration scoring (7-9 hours optimal)
    if (avgSleepDuration >= 420 && avgSleepDuration <= 540) score += 25; // 7-9 hours
    else if (avgSleepDuration >= 360 && avgSleepDuration <= 600) score += 15; // 6-10 hours
    else if (avgSleepDuration >= 300) score += 5; // At least 5 hours
    
    // Quality scoring
    if (avgSleepQuality > 0) {
      score += Math.round(avgSleepQuality * 0.25); // Max 25 points from quality
    }
    
    return Math.max(0, Math.min(100, Math.round(score)));
  }
  
  static calculateHealthScoreTrends(healthMetrics) {
    if (healthMetrics.length < 2) return null;
    
    // Calculate scores over time (simplified)
    const recentScores = healthMetrics.slice(-7).map(m => {
      const cardio = this.calculateCardiovascularScore([m]) || 70;
      const resp = this.calculateRespiratoryScore([m]) || 70;
      const activity = this.calculateActivityScore([m]) || 70;
      const sleep = this.calculateSleepScore([m]) || 70;
      
      return (cardio + resp + activity + sleep) / 4;
    });
    
    return this.calculateTrends(recentScores);
  }
  
  static assessHealthRisks(scores, healthMetrics) {
    const risks = [];
    
    if (scores.cardiovascular < 60) {
      risks.push({
        category: 'cardiovascular',
        level: scores.cardiovascular < 40 ? 'high' : 'medium',
        description: 'Cardiovascular health metrics need attention'
      });
    }
    
    if (scores.respiratory < 60) {
      risks.push({
        category: 'respiratory',
        level: scores.respiratory < 40 ? 'high' : 'medium',
        description: 'Respiratory function shows concerning patterns'
      });
    }
    
    if (scores.activity < 50) {
      risks.push({
        category: 'activity',
        level: 'medium',
        description: 'Low physical activity levels detected'
      });
    }
    
    if (scores.sleep < 60) {
      risks.push({
        category: 'sleep',
        level: 'medium',
        description: 'Sleep quality or duration needs improvement'
      });
    }
    
    return risks;
  }
  
  static generateHealthInsights(scores, riskAssessment) {
    const insights = [];
    
    if (scores.overall > 80) {
      insights.push('Overall health metrics are excellent - keep up the good work!');
    } else if (scores.overall > 60) {
      insights.push('Good overall health with some areas for improvement.');
    } else {
      insights.push('Multiple health areas need attention for better overall wellness.');
    }
    
    if (riskAssessment.length > 0) {
      const highRisks = riskAssessment.filter(r => r.level === 'high').length;
      if (highRisks > 0) {
        insights.push(`${highRisks} high-risk health area(s) detected - consider consulting healthcare provider.`);
      }
    }
    
    return insights;
  }
  
  static assessHealthScoreQuality(healthMetrics) {
    const totalMetrics = healthMetrics.length;
    const metricsWithHR = healthMetrics.filter(m => m.heartRate?.bpm).length;
    const metricsWithSpO2 = healthMetrics.filter(m => m.bloodOxygen?.spo2).length;
    const metricsWithActivity = healthMetrics.filter(m => m.activity).length;
    const metricsWithSleep = healthMetrics.filter(m => m.sleep).length;
    
    const completeness = [
      metricsWithHR / totalMetrics,
      metricsWithSpO2 / totalMetrics,
      metricsWithActivity / totalMetrics,
      metricsWithSleep / totalMetrics
    ].reduce((sum, ratio) => sum + ratio, 0) / 4;
    
    return {
      completeness: Math.round(completeness * 100),
      totalDataPoints: totalMetrics,
      availableMetrics: {
        heartRate: metricsWithHR > 0,
        bloodOxygen: metricsWithSpO2 > 0,
        activity: metricsWithActivity > 0,
        sleep: metricsWithSleep > 0
      }
    };
  }
  
  // Comparison helper methods
  static calculateChange(current, previous) {
    if (previous === 0 || !previous) return null;
    
    const change = current - previous;
    const percentChange = (change / previous) * 100;
    
    return {
      absolute: Math.round(change * 100) / 100,
      percent: Math.round(percentChange * 100) / 100,
      direction: change > 0 ? 'increase' : change < 0 ? 'decrease' : 'no_change'
    };
  }
  
  static calculateChangeInZones(current, previous) {
    const changes = {};
    
    Object.keys(current).forEach(zone => {
      if (previous[zone] !== undefined) {
        changes[zone] = this.calculateChange(current[zone], previous[zone]);
      }
    });
    
    return changes;
  }
  
  static generateComparisonInsights(changes) {
    const insights = [];
    
    // Heart rate insights
    if (changes.heartRate?.average?.percent) {
      const change = changes.heartRate.average;
      if (Math.abs(change.percent) > 10) {
        insights.push({
          type: 'heart_rate',
          message: `Average heart rate ${change.direction === 'increase' ? 'increased' : 'decreased'} by ${Math.abs(change.percent).toFixed(1)}%`,
          significance: Math.abs(change.percent) > 20 ? 'high' : 'medium'
        });
      }
    }
    
    // Activity insights
    if (changes.activity?.steps?.percent) {
      const change = changes.activity.steps;
      if (Math.abs(change.percent) > 15) {
        insights.push({
          type: 'activity',
          message: `Daily steps ${change.direction === 'increase' ? 'increased' : 'decreased'} by ${Math.abs(change.percent).toFixed(1)}%`,
          significance: change.direction === 'increase' ? 'positive' : 'concerning'
        });
      }
    }
    
    // Sleep insights
    if (changes.sleep?.efficiency?.percent) {
      const change = changes.sleep.efficiency;
      if (Math.abs(change.percent) > 5) {
        insights.push({
          type: 'sleep',
          message: `Sleep efficiency ${change.direction === 'increase' ? 'improved' : 'declined'} by ${Math.abs(change.percent).toFixed(1)}%`,
          significance: change.direction === 'increase' ? 'positive' : 'concerning'
        });
      }
    }
    
    return insights;
  }
}

module.exports = DataAggregationService;