const logger = require('../utils/logger');
const { HEALTH_RANGES } = require('../utils/constants');

/**
 * ML Service for health data processing
 * Implements various models for data validation, correction, and anomaly detection
 */

// 1. FAULTY/DEFAULT VALUE DETECTION MODEL
class FaultyDataDetector {
  static detectFaultyData(sensorData) {
    const issues = [];
    
    try {
      if (sensorData.sensorType === 'MAX30102' && sensorData.heartRate) {
        const { redLED, irLED, temperature } = sensorData.heartRate;
        
        // Check for sensor disconnection
        if (redLED === 0 && irLED === 0) {
          issues.push({
            type: 'sensor_disconnected',
            severity: 'critical',
            field: 'heartRate',
            message: 'MAX30102 sensor appears disconnected - no signal detected'
          });
        }
        
        // Check for default/stuck values
        if (redLED === 65535 || irLED === 65535) {
          issues.push({
            type: 'sensor_saturated',
            severity: 'high',
            field: 'heartRate',
            message: 'Sensor readings are saturated (max ADC value)'
          });
        }
        
        // Check for unrealistic values
        if (redLED < 100 || irLED < 100) {
          issues.push({
            type: 'weak_signal',
            severity: 'medium',
            field: 'heartRate',
            message: 'Very weak PPG signal detected'
          });
        }
        
        // Temperature sensor check
        if (temperature && (temperature < -40 || temperature > 85)) {
          issues.push({
            type: 'temperature_out_of_range',
            severity: 'medium',
            field: 'heartRate.temperature',
            message: 'Temperature reading outside sensor specification'
          });
        }
      }
      
      if (sensorData.sensorType === 'MPU6050' && sensorData.motion) {
        const { accelerometer, gyroscope, temperature } = sensorData.motion;
        
        // Check accelerometer
        if (accelerometer) {
          const { x, y, z } = accelerometer;
          
          // Check for stuck values (common when sensor is not responding)
          if (x === 0 && y === 0 && z === 0) {
            issues.push({
              type: 'sensor_stuck',
              severity: 'high',
              field: 'motion.accelerometer',
              message: 'Accelerometer readings are all zero - sensor may be stuck'
            });
          }
          
          // Check for unrealistic values (beyond sensor range ±16g)
          if (Math.abs(x) > 16 || Math.abs(y) > 16 || Math.abs(z) > 16) {
            issues.push({
              type: 'value_out_of_range',
              severity: 'high',
              field: 'motion.accelerometer',
              message: 'Accelerometer readings exceed sensor range (±16g)'
            });
          }
          
          // Check for default/initialization values
          if (x === -1 && y === -1 && z === -1) {
            issues.push({
              type: 'default_values',
              severity: 'medium',
              field: 'motion.accelerometer',
              message: 'Accelerometer showing default initialization values'
            });
          }
        }
        
        // Check gyroscope
        if (gyroscope) {
          const { x, y, z } = gyroscope;
          
          // Similar checks for gyroscope (±2000 dps range)
          if (Math.abs(x) > 2000 || Math.abs(y) > 2000 || Math.abs(z) > 2000) {
            issues.push({
              type: 'value_out_of_range',
              severity: 'high',
              field: 'motion.gyroscope',
              message: 'Gyroscope readings exceed sensor range (±2000 dps)'
            });
          }
        }
        
        // Temperature check for MPU6050
        if (temperature && (temperature < -40 || temperature > 85)) {
          issues.push({
            type: 'temperature_out_of_range',
            severity: 'medium',
            field: 'motion.temperature',
            message: 'Temperature reading outside sensor specification'
          });
        }
      }
      
      // Check timestamp issues
      const now = Date.now();
      const dataTime = new Date(sensorData.timestamp).getTime();
      const timeDiff = Math.abs(now - dataTime);
      
      if (timeDiff > 5 * 60 * 1000) { // 5 minutes
        issues.push({
          type: 'stale_data',
          severity: 'medium',
          field: 'timestamp',
          message: 'Data timestamp is more than 5 minutes old'
        });
      }
      
      if (dataTime > now + 60000) { // 1 minute in future
        issues.push({
          type: 'future_timestamp',
          severity: 'medium',
          field: 'timestamp',
          message: 'Data timestamp is in the future'
        });
      }
      
    } catch (error) {
      logger.error('Error in faulty data detection:', error);
      issues.push({
        type: 'detection_error',
        severity: 'low',
        field: 'system',
        message: 'Error occurred during faulty data detection'
      });
    }
    
    return issues;
  }
}

// 2. DATA CORRECTION MODEL
class DataCorrector {
  static correctSensorData(sensorData, detectedIssues, calibrationData = null) {
    const corrections = [];
    
    try {
      // Apply calibration corrections
      if (calibrationData && sensorData.sensorType === 'MPU6050' && sensorData.motion) {
        corrections.push(...this.applyCalibration(sensorData, calibrationData));
      }
      
      // Fix orientation issues
      if (sensorData.sensorType === 'MPU6050') {
        corrections.push(...this.correctOrientation(sensorData));
      }
      
      // Fix sensor-specific issues
      for (const issue of detectedIssues) {
        const correction = this.correctSpecificIssue(sensorData, issue);
        if (correction) {
          corrections.push(correction);
        }
      }
      
    } catch (error) {
      logger.error('Error in data correction:', error);
    }
    
    return corrections;
  }
  
  static applyCalibration(sensorData, calibrationData) {
    const corrections = [];
    
    if (sensorData.motion?.accelerometer && calibrationData.accelerometer) {
      const { offset, scale } = calibrationData.accelerometer;
      
      ['x', 'y', 'z'].forEach(axis => {
        if (sensorData.motion.accelerometer[axis] !== undefined) {
          const original = sensorData.motion.accelerometer[axis];
          const corrected = (original - offset[axis]) * scale[axis];
          
          sensorData.motion.accelerometer[axis] = corrected;
          
          corrections.push({
            field: `motion.accelerometer.${axis}`,
            originalValue: original,
            correctedValue: corrected,
            method: 'calibration',
            confidence: 0.95
          });
        }
      });
      
      // Recalculate magnitude
      const { x, y, z } = sensorData.motion.accelerometer;
      sensorData.motion.accelerometer.magnitude = Math.sqrt(x*x + y*y + z*z);
    }
    
    return corrections;
  }
  
  static correctOrientation(sensorData) {
    const corrections = [];
    
    if (sensorData.motion?.accelerometer) {
      const { x, y, z } = sensorData.motion.accelerometer;
      
      // Check if device is upside down (z-axis negative in normal orientation)
      if (z < -8) { // Assuming normal gravity is around 9.8 m/s²
        // Device is likely upside down, flip Z axis
        const correctedZ = -z;
        sensorData.motion.accelerometer.z = correctedZ;
        
        corrections.push({
          field: 'motion.accelerometer.z',
          originalValue: z,
          correctedValue: correctedZ,
          method: 'orientation_correction',
          confidence: 0.8
        });
      }
      
      // Check for axis swapping (common manufacturing issue)
      const magnitude = Math.sqrt(x*x + y*y + z*z);
      if (magnitude < 8 || magnitude > 12) { // Outside reasonable gravity range
        // Attempt axis correction
        const possibleCorrections = [
          { x: y, y: z, z: x }, // Rotate axes
          { x: z, y: x, z: y }, // Another rotation
          { x: -x, y: y, z: z } // Flip X
        ];
        
        for (const correction of possibleCorrections) {
          const newMagnitude = Math.sqrt(
            correction.x*correction.x + 
            correction.y*correction.y + 
            correction.z*correction.z
          );
          
          if (newMagnitude >= 8 && newMagnitude <= 12) {
            sensorData.motion.accelerometer = correction;
            corrections.push({
              field: 'motion.accelerometer',
              originalValue: { x, y, z },
              correctedValue: correction,
              method: 'axis_correction',
              confidence: 0.7
            });
            break;
          }
        }
      }
    }
    
    return corrections;
  }
  
  static correctSpecificIssue(sensorData, issue) {
    switch (issue.type) {
      case 'sensor_saturated':
        // Attempt to recover from saturation
        if (sensorData.heartRate) {
          if (sensorData.heartRate.redLED >= 65535) {
            sensorData.heartRate.redLED = 50000; // Reasonable fallback
            return {
              field: 'heartRate.redLED',
              originalValue: 65535,
              correctedValue: 50000,
              method: 'saturation_recovery',
              confidence: 0.5
            };
          }
        }
        break;
        
      case 'weak_signal':
        // Mark for potential amplification
        if (sensorData.quality) {
          sensorData.quality.signalStrength = Math.max(20, sensorData.quality.signalStrength || 0);
        }
        break;
        
      default:
        return null;
    }
    
    return null;
  }
}

// 3. ABNORMALITY DETECTION MODEL
class AbnormalityDetector {
  static async detectAbnormalities(healthMetrics, userProfile, historicalData = []) {
    const abnormalities = [];
    
    try {
      // Heart rate abnormalities
      if (healthMetrics.heartRate?.bpm) {
        abnormalities.push(...this.detectHeartRateAbnormalities(
          healthMetrics.heartRate.bpm, 
          userProfile, 
          historicalData
        ));
      }
      
      // Blood oxygen abnormalities
      if (healthMetrics.bloodOxygen?.spo2) {
        abnormalities.push(...this.detectSpO2Abnormalities(healthMetrics.bloodOxygen.spo2));
      }
      
      // Activity abnormalities
      if (healthMetrics.activity) {
        abnormalities.push(...this.detectActivityAbnormalities(
          healthMetrics.activity, 
          historicalData
        ));
      }
      
      // Temperature abnormalities
      if (healthMetrics.temperature?.body?.celsius) {
        abnormalities.push(...this.detectTemperatureAbnormalities(
          healthMetrics.temperature.body.celsius
        ));
      }
      
    } catch (error) {
      logger.error('Error in abnormality detection:', error);
    }
    
    return abnormalities;
  }
  
  static detectHeartRateAbnormalities(bpm, userProfile, historicalData) {
    const abnormalities = [];
    const age = userProfile?.age || 30;
    
    // Calculate personalized ranges
    const maxHeartRate = 220 - age;
    const restingHR = this.calculateRestingHeartRate(historicalData);
    const reserveHR = maxHeartRate - restingHR;
    
    // Detect various abnormalities
    if (bpm > maxHeartRate * 0.9) {
      abnormalities.push({
        type: 'tachycardia_extreme',
        severity: 'critical',
        metric: 'heart_rate',
        value: bpm,
        threshold: maxHeartRate * 0.9,
        message: `Extremely high heart rate detected: ${bpm} BPM`,
        riskLevel: 'high'
      });
    } else if (bpm > maxHeartRate * 0.8) {
      abnormalities.push({
        type: 'tachycardia_moderate',
        severity: 'warning',
        metric: 'heart_rate',
        value: bpm,
        threshold: maxHeartRate * 0.8,
        message: `High heart rate detected: ${bpm} BPM`,
        riskLevel: 'medium'
      });
    }
    
    if (bpm < 50 && !userProfile?.isAthlete) {
      abnormalities.push({
        type: 'bradycardia',
        severity: 'warning',
        metric: 'heart_rate',
        value: bpm,
        threshold: 50,
        message: `Low heart rate detected: ${bpm} BPM`,
        riskLevel: 'medium'
      });
    }
    
    if (bpm < 35) {
      abnormalities.push({
        type: 'bradycardia_severe',
        severity: 'critical',
        metric: 'heart_rate',
        value: bpm,
        threshold: 35,
        message: `Severely low heart rate: ${bpm} BPM`,
        riskLevel: 'high'
      });
    }
    
    // Detect sudden changes
    if (historicalData.length > 0) {
      const recentAverage = this.calculateRecentAverage(historicalData, 'heartRate.bpm', 10);
      if (recentAverage && Math.abs(bpm - recentAverage) > 30) {
        abnormalities.push({
          type: 'heart_rate_spike',
          severity: 'warning',
          metric: 'heart_rate',
          value: bpm,
          previousAverage: recentAverage,
          message: `Sudden heart rate change: ${bpm} BPM (was ${recentAverage.toFixed(1)})`,
          riskLevel: 'medium'
        });
      }
    }
    
    return abnormalities;
  }
  
  static detectSpO2Abnormalities(spo2) {
    const abnormalities = [];
    
    if (spo2 < 85) {
      abnormalities.push({
        type: 'hypoxemia_severe',
        severity: 'critical',
        metric: 'blood_oxygen',
        value: spo2,
        threshold: 85,
        message: `Critically low blood oxygen: ${spo2}%`,
        riskLevel: 'high'
      });
    } else if (spo2 < 90) {
      abnormalities.push({
        type: 'hypoxemia_moderate',
        severity: 'warning',
        metric: 'blood_oxygen',
        value: spo2,
        threshold: 90,
        message: `Low blood oxygen detected: ${spo2}%`,
        riskLevel: 'medium'
      });
    } else if (spo2 < 95) {
      abnormalities.push({
        type: 'hypoxemia_mild',
        severity: 'info',
        metric: 'blood_oxygen',
        value: spo2,
        threshold: 95,
        message: `Below normal blood oxygen: ${spo2}%`,
        riskLevel: 'low'
      });
    }
    
    return abnormalities;
  }
  
  static detectActivityAbnormalities(activity, historicalData) {
    const abnormalities = [];
    
    // Detect prolonged inactivity
    if (activity.type === 'sedentary') {
      // This would need historical context to determine duration
      const recentActivity = this.getRecentActivityType(historicalData, 120); // 2 hours
      const sedentaryMinutes = recentActivity.filter(a => a === 'sedentary').length;
      
      if (sedentaryMinutes > 240) { // 4+ hours of inactivity
        abnormalities.push({
          type: 'prolonged_inactivity',
          severity: 'warning',
          metric: 'activity',
          value: sedentaryMinutes,
          threshold: 240,
          message: `Prolonged inactivity detected: ${sedentaryMinutes} minutes`,
          riskLevel: 'low'
        });
      }
    }
    
    // Detect unusual activity levels
    if (activity.intensity?.level > 8) {
      abnormalities.push({
        type: 'extreme_activity',
        severity: 'warning',
        metric: 'activity',
        value: activity.intensity.level,
        threshold: 8,
        message: `Unusually intense activity detected`,
        riskLevel: 'medium'
      });
    }
    
    return abnormalities;
  }
  
  static detectTemperatureAbnormalities(temperature) {
    const abnormalities = [];
    
    if (temperature >= 39.0) {
      abnormalities.push({
        type: 'high_fever',
        severity: 'critical',
        metric: 'temperature',
        value: temperature,
        threshold: 39.0,
        message: `High fever detected: ${temperature}°C`,
        riskLevel: 'high'
      });
    } else if (temperature >= 38.0) {
      abnormalities.push({
        type: 'fever',
        severity: 'warning',
        metric: 'temperature',
        value: temperature,
        threshold: 38.0,
        message: `Fever detected: ${temperature}°C`,
        riskLevel: 'medium'
      });
    } else if (temperature < 35.0) {
      abnormalities.push({
        type: 'hypothermia',
        severity: 'critical',
        metric: 'temperature',
        value: temperature,
        threshold: 35.0,
        message: `Dangerously low body temperature: ${temperature}°C`,
        riskLevel: 'high'
      });
    }
    
    return abnormalities;
  }
  
  // Helper methods
  static calculateRestingHeartRate(historicalData) {
    if (historicalData.length === 0) return 70; // Default
    
    const restingHRValues = historicalData
      .filter(data => data.activity?.type === 'sedentary' && data.heartRate?.bpm)
      .map(data => data.heartRate.bpm)
      .sort((a, b) => a - b);
    
    if (restingHRValues.length === 0) return 70;
    
    // Return 20th percentile as resting HR
    const index = Math.floor(restingHRValues.length * 0.2);
    return restingHRValues[index] || 70;
  }
  
  static calculateRecentAverage(historicalData, field, count) {
    const values = historicalData
      .slice(-count)
      .map(data => this.getNestedValue(data, field))
      .filter(val => val != null);
    
    if (values.length === 0) return null;
    
    return values.reduce((sum, val) => sum + val, 0) / values.length;
  }
  
  static getNestedValue(obj, path) {
    return path.split('.').reduce((current, key) => current?.[key], obj);
  }
  
  static getRecentActivityType(historicalData, minutes) {
    return historicalData
      .slice(-minutes)
      .map(data => data.activity?.type || 'unknown');
  }
}

// 4. HEALTH ATTRIBUTES CALCULATOR
class HealthAttributesCalculator {
  static calculateFromMAX30102(rawData) {
    const attributes = {};
    
    try {
      const { redLED, irLED, temperature } = rawData;
      
      // Calculate heart rate using PPG analysis
      const heartRate = this.calculateHeartRate(redLED, irLED);
      if (heartRate > 0) {
        attributes.heartRate = {
          bpm: heartRate,
          confidence: this.calculateHRConfidence(redLED, irLED),
          quality: this.assessSignalQuality(redLED, irLED)
        };
      }
      
      // Calculate SpO2
      const spo2 = this.calculateSpO2(redLED, irLED);
      if (spo2 > 0) {
        attributes.bloodOxygen = {
          spo2: spo2,
          confidence: this.calculateSpO2Confidence(redLED, irLED),
          perfusionIndex: this.calculatePerfusionIndex(redLED, irLED)
        };
      }
      
      // Process temperature if available
      if (temperature) {
        attributes.temperature = {
          body: {
            celsius: temperature,
            fahrenheit: (temperature * 9/5) + 32,
            status: this.getTemperatureStatus(temperature)
          }
        };
      }
      
    } catch (error) {
      logger.error('Error calculating MAX30102 attributes:', error);
    }
    
    return attributes;
  }
  
  static calculateFromMPU6050(rawData) {
    const attributes = {};
    
    try {
      const { accelerometer, gyroscope, temperature } = rawData;
      
      if (accelerometer) {
        const { x, y, z } = accelerometer;
        const magnitude = Math.sqrt(x*x + y*y + z*z);
        
        // Activity classification
        const activityType = this.classifyActivity(magnitude, gyroscope);
        const intensity = this.calculateActivityIntensity(magnitude);
        
        attributes.activity = {
          type: activityType,
          intensity: {
            level: intensity,
            metabolicEquivalent: this.calculateMET(intensity),
            caloriesPerMinute: this.estimateCaloriesPerMinute(intensity, 70) // Default weight
          },
          movement: {
            totalMovement: magnitude,
            averageAcceleration: magnitude,
            stability: this.calculateStability(x, y, z)
          }
        };
        
        // Posture analysis
        attributes.posture = this.analyzePosture(x, y, z);
        
        // Step detection
        const steps = this.detectSteps(magnitude, activityType);
        if (steps > 0) {
          attributes.activity.steps = {
            count: steps,
            confidence: 0.7
          };
        }
        
        // Fall detection
        const fallRisk = this.detectFallRisk(accelerometer, gyroscope);
        if (fallRisk.detected) {
          attributes.fallDetection = fallRisk;
        }
      }
      
      // Process temperature
      if (temperature) {
        attributes.ambientTemperature = temperature;
      }
      
    } catch (error) {
      logger.error('Error calculating MPU6050 attributes:', error);
    }
    
    return attributes;
  }
  
  // MAX30102 calculation methods
  static calculateHeartRate(redLED, irLED) {
    // Simplified PPG-based heart rate calculation
    // In real implementation, this would involve FFT analysis of the signal
    
    if (redLED < 1000 || irLED < 1000) return 0; // Signal too weak
    if (redLED > 60000 || irLED > 60000) return 0; // Signal saturated
    
    // Simplified ratio-based calculation
    const ratio = redLED / irLED;
    if (ratio < 0.5 || ratio > 2.0) return 0; // Invalid ratio
    
    // Mock calculation - real implementation needs signal processing
    const baseHR = 60;
    const variationHR = (ratio - 1) * 40;
    const heartRate = Math.max(40, Math.min(180, baseHR + variationHR));
    
    return Math.round(heartRate);
  }
  
  static calculateSpO2(redLED, irLED) {
    // Simplified SpO2 calculation
    if (redLED < 1000 || irLED < 1000) return 0;
    if (redLED > 60000 || irLED > 60000) return 0;
    
    // Calculate R ratio (simplified)
    const ratio = (redLED / irLED);
    
    // Simplified calibration curve
    let spo2 = 104 - 17 * ratio;
    spo2 = Math.max(70, Math.min(100, spo2));
    
    return Math.round(spo2);
  }
  
  static calculateHRConfidence(redLED, irLED) {
    const signalStrength = Math.min(redLED, irLED);
    const signalBalance = 1 - Math.abs(redLED - irLED) / (redLED + irLED);
    
    let confidence = 0.5;
    if (signalStrength > 5000) confidence += 0.3;
    if (signalBalance > 0.7) confidence += 0.2;
    
    return Math.min(1.0, confidence);
  }
  
  static calculateSpO2Confidence(redLED, irLED) {
    return this.calculateHRConfidence(redLED, irLED) * 0.8; // SpO2 generally less confident
  }
  
  static calculatePerfusionIndex(redLED, irLED) {
    const dc = (redLED + irLED) / 2;
    const ac = Math.abs(redLED - irLED);
    return (ac / dc) * 100;
  }
  
  static assessSignalQuality(redLED, irLED) {
    const strength = Math.min(redLED, irLED);
    if (strength > 10000) return 'good';
    if (strength > 5000) return 'fair';
    return 'poor';
  }
  
  static getTemperatureStatus(celsius) {
    if (celsius >= 39.0) return 'high_fever';
    if (celsius >= 38.0) return 'fever';
    if (celsius >= 37.3) return 'low_grade_fever';
    if (celsius >= 36.1) return 'normal';
    if (celsius >= 35.0) return 'low';
    return 'hypothermia';
  }
  
  // MPU6050 calculation methods
  static classifyActivity(magnitude, gyroscope) {
    const gyroMag = gyroscope ? 
      Math.sqrt(gyroscope.x*gyroscope.x + gyroscope.y*gyroscope.y + gyroscope.z*gyroscope.z) : 0;
    
    if (magnitude < 1.5) return 'sedentary';
    if (magnitude < 3.0 && gyroMag < 50) return 'light';
    if (magnitude < 6.0 && gyroMag < 200) return 'moderate';
    return 'vigorous';
  }
  
  static calculateActivityIntensity(magnitude) {
    // Convert to 0-10 scale
    return Math.min(10, Math.max(0, Math.floor(magnitude * 1.2)));
  }
  
  static calculateMET(intensity) {
    // Metabolic Equivalent of Task
    return 1 + (intensity * 0.8); // 1-9 MET range
  }
  
  static estimateCaloriesPerMinute(intensity, weightKg = 70) {
    const met = this.calculateMET(intensity);
    return (met * 3.5 * weightKg) / 200; // Calories per minute
  }
  
  static calculateStability(x, y, z) {
    const magnitude = Math.sqrt(x*x + y*y + z*z);
    const gravity = 9.81;
    return Math.max(0, 1 - Math.abs(magnitude - gravity) / gravity);
  }
  
  static analyzePosture(x, y, z) {
    // Determine device orientation
    const absX = Math.abs(x);
    const absY = Math.abs(y);
    const absZ = Math.abs(z);
    
    let position = 'unknown';
    if (absZ > absX && absZ > absY) {
      position = z > 0 ? 'face_up' : 'face_down';
    } else if (absY > absX) {
      position = 'upright';
    } else {
      position = 'tilted';
    }
    
    return {
      position,
      stability: this.calculateStability(x, y, z)
    };
  }
  
  static detectSteps(magnitude, activityType) {
    // Simplified step detection
    if (activityType === 'sedentary') return 0;
    if (activityType === 'light') return magnitude > 2 ? 1 : 0;
    if (activityType === 'moderate') return magnitude > 3 ? Math.floor(magnitude / 2) : 0;
    if (activityType === 'vigorous') return Math.floor(magnitude);
    return 0;
  }
  
  static detectFallRisk(accelerometer, gyroscope) {
    const accelMag = Math.sqrt(
      accelerometer.x*accelerometer.x + 
      accelerometer.y*accelerometer.y + 
      accelerometer.z*accelerometer.z
    );
    
    const gyroMag = gyroscope ? Math.sqrt(
      gyroscope.x*gyroscope.x + 
      gyroscope.y*gyroscope.y + 
      gyroscope.z*gyroscope.z
    ) : 0;
    
    // Fall detection thresholds
    const fallDetected = accelMag > 15 || gyroMag > 300;
    
    return {
      detected: fallDetected,
      confidence: fallDetected ? 0.8 : 0.1,
      impactMagnitude: accelMag,
      rotationRate: gyroMag
    };
  }
}

module.exports = {
  FaultyDataDetector,
  DataCorrector,
  AbnormalityDetector,
  HealthAttributesCalculator
};