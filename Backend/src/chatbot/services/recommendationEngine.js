const healthDataService = require('./healthDataService');
const logger = require('../../utils/logger');

class RecommendationEngine {
  
  constructor() {
    this.recommendationCategories = {
      cardiovascular: {
        title: 'Heart Health',
        icon: '❤️',
        priority: 'high'
      },
      fitness: {
        title: 'Physical Activity',
        icon: '🏃‍♀️',
        priority: 'medium'
      },
      nutrition: {
        title: 'Nutrition',
        icon: '🥗',
        priority: 'medium'
      },
      sleep: {
        title: 'Sleep Quality',
        icon: '😴',
        priority: 'medium'
      },
      mental_health: {
        title: 'Mental Wellness',
        icon: '🧠',
        priority: 'medium'
      },
      hydration: {
        title: 'Hydration',
        icon: '💧',
        priority: 'low'
      },
      medication: {
        title: 'Medication Management',
        icon: '💊',
        priority: 'high'
      }
    };

    this.baseRecommendations = {
      cardiovascular: [
        {
          id: 'cardio_exercise',
          title: 'Regular Cardio Exercise',
          description: 'Aim for 150 minutes of moderate aerobic activity per week',
          benefits: ['Strengthens heart', 'Improves circulation', 'Lowers blood pressure'],
          actionItems: ['Take brisk 30-minute walks', 'Try swimming or cycling', 'Use stairs instead of elevators'],
          difficulty: 'moderate',
          timeCommitment: '30 minutes daily'
        },
        {
          id: 'heart_rate_monitoring',
          title: 'Monitor Heart Rate Patterns',
          description: 'Track your resting and active heart rate to identify trends',
          benefits: ['Early detection of issues', 'Better fitness tracking', 'Stress awareness'],
          actionItems: ['Check resting HR in morning', 'Note HR during activities', 'Record unusual patterns'],
          difficulty: 'easy',
          timeCommitment: '5 minutes daily'
        }
      ],
      fitness: [
        {
          id: 'step_increase',
          title: 'Increase Daily Steps',
          description: 'Gradually work toward 8,000-10,000 steps per day',
          benefits: ['Improves cardiovascular health', 'Maintains healthy weight', 'Boosts energy'],
          actionItems: ['Park farther away', 'Take phone calls while walking', 'Set hourly movement reminders'],
          difficulty: 'easy',
          timeCommitment: 'Throughout day'
        },
        {
          id: 'strength_training',
          title: 'Add Strength Training',
          description: 'Include resistance exercises 2-3 times per week',
          benefits: ['Builds muscle mass', 'Improves bone density', 'Boosts metabolism'],
          actionItems: ['Start with bodyweight exercises', 'Use resistance bands', 'Try light weights'],
          difficulty: 'moderate',
          timeCommitment: '20-30 minutes, 2-3x/week'
        }
      ],
      nutrition: [
        {
          id: 'balanced_meals',
          title: 'Eat Balanced Meals',
          description: 'Include protein, healthy fats, and complex carbohydrates',
          benefits: ['Stable energy levels', 'Better nutrient absorption', 'Weight management'],
          actionItems: ['Fill half plate with vegetables', 'Include lean protein', 'Choose whole grains'],
          difficulty: 'moderate',
          timeCommitment: 'During meals'
        },
        {
          id: 'reduce_processed',
          title: 'Limit Processed Foods',
          description: 'Reduce consumption of packaged and processed foods',
          benefits: ['Lower sodium intake', 'Better nutrition', 'Improved heart health'],
          actionItems: ['Read nutrition labels', 'Cook more meals at home', 'Choose fresh ingredients'],
          difficulty: 'moderate',
          timeCommitment: 'Meal planning'
        }
      ],
      sleep: [
        {
          id: 'sleep_schedule',
          title: 'Maintain Sleep Schedule',
          description: 'Go to bed and wake up at the same time daily',
          benefits: ['Better sleep quality', 'Improved energy', 'Enhanced recovery'],
          actionItems: ['Set consistent bedtime', 'Avoid screens 1hr before bed', 'Create bedtime routine'],
          difficulty: 'moderate',
          timeCommitment: 'Evening routine'
        },
        {
          id: 'sleep_environment',
          title: 'Optimize Sleep Environment',
          description: 'Create a cool, dark, quiet sleeping space',
          benefits: ['Deeper sleep', 'Faster sleep onset', 'Less sleep disruption'],
          actionItems: ['Use blackout curtains', 'Keep room at 65-68°F', 'Minimize noise'],
          difficulty: 'easy',
          timeCommitment: 'One-time setup'
        }
      ],
      mental_health: [
        {
          id: 'stress_management',
          title: 'Practice Stress Management',
          description: 'Use techniques to manage daily stress effectively',
          benefits: ['Reduced anxiety', 'Better heart health', 'Improved mood'],
          actionItems: ['Try deep breathing exercises', 'Practice meditation', 'Take short breaks'],
          difficulty: 'easy',
          timeCommitment: '10-15 minutes daily'
        },
        {
          id: 'social_connection',
          title: 'Maintain Social Connections',
          description: 'Regularly interact with friends and family',
          benefits: ['Emotional support', 'Reduced isolation', 'Better mental health'],
          actionItems: ['Schedule regular calls', 'Join community activities', 'Share your health journey'],
          difficulty: 'easy',
          timeCommitment: 'Weekly'
        }
      ],
      hydration: [
        {
          id: 'water_intake',
          title: 'Stay Properly Hydrated',
          description: 'Drink adequate water throughout the day',
          benefits: ['Better circulation', 'Improved energy', 'Temperature regulation'],
          actionItems: ['Drink water upon waking', 'Keep water bottle nearby', 'Monitor urine color'],
          difficulty: 'easy',
          timeCommitment: 'Throughout day'
        }
      ]
    };
  }

  // Generate personalized recommendations
  async generateRecommendations(userId, options = {}) {
    try {
      const {
        category = null,
        priority = 'all',
        limit = 6,
        sentiment = 'neutral',
        context = null
      } = options;

      // Get user's health data and profile
      const [healthData, healthProfile, healthAlerts] = await Promise.all([
        healthDataService.getRecentMetrics(userId),
        healthDataService.getUserHealthProfile(userId),
        healthDataService.checkHealthAlerts(userId)
      ]);

      // Generate personalized recommendations
      let recommendations = [];

      // Add alert-based recommendations first
      if (healthAlerts.length > 0) {
        recommendations.push(...this.generateAlertBasedRecommendations(healthAlerts));
      }

      // Add data-driven recommendations
      if (healthData) {
        recommendations.push(...this.generateDataDrivenRecommendations(healthData, healthProfile));
      }

      // Add category-specific recommendations
      if (category) {
        recommendations.push(...this.getCategoryRecommendations(category, healthProfile));
      } else {
        // Add general recommendations from all categories
        Object.keys(this.baseRecommendations).forEach(cat => {
          recommendations.push(...this.getCategoryRecommendations(cat, healthProfile, 1));
        });
      }

      // Add context-based recommendations
      if (context) {
        recommendations.push(...this.generateContextBasedRecommendations(context, sentiment));
      }

      // Personalize based on user profile
      recommendations = this.personalizeRecommendations(recommendations, healthProfile);

      // Filter by priority if specified
      if (priority !== 'all') {
        recommendations = recommendations.filter(rec => rec.priority === priority);
      }

      // Remove duplicates and sort by relevance
      recommendations = this.deduplicateAndSort(recommendations);

      // Limit results
      return recommendations.slice(0, limit);

    } catch (error) {
      logger.error('Error generating recommendations:', error);
      return this.getDefaultRecommendations();
    }
  }

  // Generate recommendations based on health alerts
  generateAlertBasedRecommendations(alerts) {
    const recommendations = [];

    alerts.forEach(alert => {
      switch (alert.type) {
        case 'high_heart_rate':
          recommendations.push({
            id: `alert_${alert.type}`,
            title: 'Manage Elevated Heart Rate',
            description: 'Your heart rate is elevated. Take steps to bring it down safely.',
            category: 'cardiovascular',
            priority: 'high',
            urgency: 'immediate',
            actionItems: [
              'Sit down and rest immediately',
              'Take slow, deep breaths',
              'Avoid caffeine and stimulants',
              'Stay hydrated with water'
            ],
            benefits: ['Lower heart rate', 'Reduce cardiovascular stress', 'Prevent complications'],
            timeCommitment: 'Immediate - 15 minutes',
            difficulty: 'easy',
            source: 'health_alert'
          });
          break;

        case 'low_oxygen':
          recommendations.push({
            id: `alert_${alert.type}`,
            title: 'Improve Oxygen Levels',
            description: 'Your blood oxygen is low. Focus on breathing and seek medical attention if severe.',
            category: 'respiratory',
            priority: 'high',
            urgency: 'immediate',
            actionItems: [
              'Sit upright to improve breathing',
              'Take slow, deep breaths',
              'Use inhaler if prescribed',
              'Seek medical attention if persistent'
            ],
            benefits: ['Better oxygen delivery', 'Improved energy', 'Reduced fatigue'],
            timeCommitment: 'Immediate',
            difficulty: 'easy',
            source: 'health_alert'
          });
          break;

        case 'fever':
          recommendations.push({
            id: `alert_${alert.type}`,
            title: 'Manage Elevated Temperature',
            description: 'Your body temperature is elevated. Take steps to cool down and monitor.',
            category: 'general_health',
            priority: 'medium',
            urgency: 'soon',
            actionItems: [
              'Drink plenty of fluids',
              'Rest in a cool environment',
              'Use cool compresses',
              'Monitor temperature regularly'
            ],
            benefits: ['Temperature regulation', 'Improved comfort', 'Faster recovery'],
            timeCommitment: 'Ongoing monitoring',
            difficulty: 'easy',
            source: 'health_alert'
          });
          break;
      }
    });

    return recommendations;
  }

  // Generate recommendations based on health metrics
  generateDataDrivenRecommendations(healthData, healthProfile) {
    const recommendations = [];

    // Heart rate recommendations
    if (healthData.heartRate) {
      const hr = healthData.heartRate.bpm;
      const profile = healthProfile || {};
      
      if (hr < 60 && profile.activityLevel !== 'very_active') {
        recommendations.push({
          id: 'low_hr_activity',
          title: 'Increase Physical Activity',
          description: 'Your resting heart rate suggests you could benefit from more cardio exercise.',
          category: 'fitness',
          priority: 'medium',
          actionItems: [
            'Start with 10-minute walks',
            'Gradually increase activity duration',
            'Try activities you enjoy'
          ],
          benefits: ['Improved cardiovascular fitness', 'Better energy levels'],
          timeCommitment: '10-30 minutes daily',
          difficulty: 'easy',
          source: 'heart_rate_data'
        });
      }
    }

    // Activity recommendations
    if (healthData.activity && healthData.activity.steps) {
      const steps = healthData.activity.steps.count;
      
      if (steps < 5000) {
        recommendations.push({
          id: 'increase_steps',
          title: 'Boost Daily Movement',
          description: `You had ${steps.toLocaleString()} steps today. Let's work toward 8,000+ steps.`,
          category: 'fitness',
          priority: 'medium',
          actionItems: [
            'Take short walks every 2 hours',
            'Use stairs instead of elevators',
            'Walk while talking on phone'
          ],
          benefits: ['Better cardiovascular health', 'Increased calorie burn', 'Improved mood'],
          timeCommitment: 'Throughout the day',
          difficulty: 'easy',
          source: 'activity_data'
        });
      } else if (steps > 12000) {
        recommendations.push({
          id: 'recovery_focus',
          title: 'Focus on Recovery',
          description: `Great job on ${steps.toLocaleString()} steps! Consider recovery activities.`,
          category: 'recovery',
          priority: 'low',
          actionItems: [
            'Schedule rest days',
            'Try gentle stretching',
            'Ensure adequate sleep'
          ],
          benefits: ['Prevent overuse injuries', 'Better performance', 'Sustained motivation'],
          timeCommitment: '15-30 minutes',
          difficulty: 'easy',
          source: 'activity_data'
        });
      }
    }

    return recommendations;
  }

  // Get recommendations for specific category
  getCategoryRecommendations(category, healthProfile, limit = 2) {
    const categoryRecs = this.baseRecommendations[category] || [];
    return categoryRecs.slice(0, limit).map(rec => ({
      ...rec,
      category,
      priority: this.recommendationCategories[category]?.priority || 'medium',
      source: 'category_base'
    }));
  }

  // Generate context-based recommendations
  generateContextBasedRecommendations(context, sentiment) {
    const recommendations = [];

    // Sentiment-based recommendations
    if (sentiment === 'negative' || sentiment === 'very_negative') {
      recommendations.push({
        id: 'mood_support',
        title: 'Emotional Wellness Support',
        description: 'It sounds like you might be going through a tough time. Here are some supportive strategies.',
        category: 'mental_health',
        priority: 'high',
        actionItems: [
          'Practice deep breathing for 5 minutes',
          'Reach out to a trusted friend or family member',
          'Consider speaking with a healthcare provider',
          'Try a short walk or gentle movement'
        ],
        benefits: ['Improved mood', 'Stress relief', 'Emotional support'],
        timeCommitment: '10-20 minutes',
        difficulty: 'easy',
        source: 'sentiment_analysis'
      });
    }

    // Time-based recommendations
    const currentHour = new Date().getHours();
    if (currentHour >= 22 || currentHour <= 6) {
      recommendations.push({
        id: 'sleep_hygiene',
        title: 'Optimize Evening Routine',
        description: 'Since it\'s late, focus on preparing for quality sleep.',
        category: 'sleep',
        priority: 'medium',
        actionItems: [
          'Dim lights and avoid screens',
          'Try relaxation techniques',
          'Prepare for tomorrow to reduce anxiety',
          'Ensure room is cool and comfortable'
        ],
        benefits: ['Better sleep quality', 'Improved recovery', 'Better next-day energy'],
        timeCommitment: '30 minutes',
        difficulty: 'easy',
        source: 'time_context'
      });
    }

    return recommendations;
  }

  // Personalize recommendations based on user profile
  personalizeRecommendations(recommendations, healthProfile) {
    if (!healthProfile) return recommendations;

    return recommendations.map(rec => {
      const personalized = { ...rec };

      // Adjust based on activity level
      if (healthProfile.activityLevel === 'sedentary' && rec.category === 'fitness') {
        personalized.difficulty = 'easy';
        personalized.actionItems = personalized.actionItems.map(item => 
          item.replace(/30 minutes/g, '10-15 minutes')
        );
      } else if (healthProfile.activityLevel === 'very_active' && rec.category === 'fitness') {
        personalized.difficulty = 'moderate';
        personalized.description += ' Since you\'re already active, focus on consistency and recovery.';
      }

      // Adjust based on health goals
      if (healthProfile.healthGoals?.includes('weight_loss') && rec.category === 'nutrition') {
        personalized.priority = 'high';
        personalized.actionItems.push('Track portion sizes', 'Focus on calorie-dense nutrients');
      }

      if (healthProfile.healthGoals?.includes('heart_health') && rec.category === 'cardiovascular') {
        personalized.priority = 'high';
        personalized.description += ' This is especially important for your heart health goals.';
      }

      // Adjust based on age
      if (healthProfile.age > 60) {
        if (rec.category === 'fitness') {
          personalized.actionItems.push('Consider low-impact exercises', 'Focus on balance and flexibility');
        }
        if (rec.category === 'cardiovascular') {
          personalized.actionItems.push('Monitor blood pressure regularly', 'Consult doctor before major changes');
        }
      }

      return personalized;
    });
  }

  // Remove duplicates and sort by relevance
  deduplicateAndSort(recommendations) {
    // Remove duplicates based on ID
    const seen = new Set();
    const unique = recommendations.filter(rec => {
      if (seen.has(rec.id)) return false;
      seen.add(rec.id);
      return true;
    });

    // Sort by priority and source
    const priorityOrder = { 'high': 3, 'medium': 2, 'low': 1 };
    const sourceOrder = { 'health_alert': 4, 'heart_rate_data': 3, 'activity_data': 2, 'category_base': 1 };

    return unique.sort((a, b) => {
      const aPriority = priorityOrder[a.priority] || 0;
      const bPriority = priorityOrder[b.priority] || 0;
      const aSource = sourceOrder[a.source] || 0;
      const bSource = sourceOrder[b.source] || 0;

      if (aPriority !== bPriority) return bPriority - aPriority;
      return bSource - aSource;
    });
  }

  // Get default recommendations for fallback
  getDefaultRecommendations() {
    return [
      {
        id: 'default_hydration',
        title: 'Stay Hydrated',
        description: 'Drink plenty of water throughout the day',
        category: 'hydration',
        priority: 'medium',
        actionItems: ['Drink water when you wake up', 'Keep a water bottle nearby'],
        benefits: ['Better energy', 'Improved circulation'],
        timeCommitment: 'Throughout day',
        difficulty: 'easy',
        source: 'default'
      },
      {
        id: 'default_movement',
        title: 'Move More',
        description: 'Add more movement to your daily routine',
        category: 'fitness',
        priority: 'medium',
        actionItems: ['Take short walks', 'Use stairs when possible'],
        benefits: ['Better heart health', 'Increased energy'],
        timeCommitment: '10-15 minutes',
        difficulty: 'easy',
        source: 'default'
      }
    ];
  }

  // Get recommendations for specific health metrics
  async getMetricSpecificRecommendations(userId, metric, value) {
    try {
      const recommendations = [];

      switch (metric) {
        case 'heart_rate':
          if (value > 100) {
            recommendations.push(...this.getHeartRateRecommendations('high', value));
          } else if (value < 60) {
            recommendations.push(...this.getHeartRateRecommendations('low', value));
          }
          break;

        case 'steps':
          if (value < 5000) {
            recommendations.push(...this.getActivityRecommendations('low', value));
          } else if (value > 12000) {
            recommendations.push(...this.getActivityRecommendations('high', value));
          }
          break;

        case 'sleep':
          if (value < 6) {
            recommendations.push(...this.getSleepRecommendations('insufficient', value));
          } else if (value > 9) {
            recommendations.push(...this.getSleepRecommendations('excessive', value));
          }
          break;
      }

      return recommendations;

    } catch (error) {
      logger.error('Error getting metric-specific recommendations:', error);
      return [];
    }
  }

  // Helper methods for specific recommendation types
  getHeartRateRecommendations(type, value) {
    if (type === 'high') {
      return [{
        id: 'high_hr_management',
        title: 'Manage Elevated Heart Rate',
        description: `Your heart rate of ${value} BPM is elevated. Here's how to help bring it down.`,
        category: 'cardiovascular',
        priority: 'high',
        actionItems: [
          'Sit or lie down in a comfortable position',
          'Practice slow, deep breathing',
          'Avoid caffeine and stimulants',
          'Stay hydrated'
        ],
        benefits: ['Reduced cardiovascular stress', 'Better comfort', 'Lower heart rate'],
        timeCommitment: '15-30 minutes',
        difficulty: 'easy'
      }];
    }
    return [];
  }

  getActivityRecommendations(type, value) {
    if (type === 'low') {
      return [{
        id: 'increase_activity',
        title: 'Increase Daily Activity',
        description: `With ${value.toLocaleString()} steps today, let's work on adding more movement.`,
        category: 'fitness',
        priority: 'medium',
        actionItems: [
          'Set a goal to add 1,000 more steps',
          'Take the stairs when possible',
          'Park farther away',
          'Walk during phone calls'
        ],
        benefits: ['Better cardiovascular health', 'Increased energy', 'Weight management'],
        timeCommitment: 'Throughout the day',
        difficulty: 'easy'
      }];
    }
    return [];
  }

  getSleepRecommendations(type, value) {
    if (type === 'insufficient') {
      return [{
        id: 'improve_sleep',
        title: 'Improve Sleep Duration',
        description: `${value} hours of sleep is below the recommended 7-9 hours. Let's work on better sleep.`,
        category: 'sleep',
        priority: 'high',
        actionItems: [
          'Set a consistent bedtime',
          'Create a relaxing bedtime routine',
          'Avoid screens 1 hour before bed',
          'Keep bedroom cool and dark'
        ],
        benefits: ['Better recovery', 'Improved energy', 'Better health'],
        timeCommitment: 'Evening routine',
        difficulty: 'moderate'
      }];
    }
    return [];
  }
}

module.exports = new RecommendationEngine();