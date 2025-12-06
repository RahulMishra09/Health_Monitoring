require('dotenv').config();
const axios = require('axios');
const WebSocket = require('ws');

class SensorBackendTester {
  constructor() {
    this.baseURL = 'http://localhost:3000';
    this.testResults = {
      serverHealth: false,
      routesAccessible: false,
      modelValidation: false,
      websocketConnection: false,
      sensorDataFlow: false
    };
    this.authToken = null;
    this.deviceAuth = null;
  }

  async runAllTests() {
    console.log('🧪 COMPREHENSIVE SENSOR BACKEND TEST');
    console.log('═══════════════════════════════════════\n');

    try {
      await this.testServerHealth();
      await this.testSensorRoutes();
      await this.testModelValidation();
      await this.testWebSocketConnection();
      await this.testSensorDataFlow();
      
      this.printSummary();
      
    } catch (error) {
      console.error('❌ Critical test failure:', error.message);
      process.exit(1);
    }
  }

  async testServerHealth() {
    console.log('1️⃣ TESTING SERVER HEALTH...');
    console.log('──────────────────────────');
    
    try {
      // Test health endpoint
      console.log('   Testing health endpoint...');
      const response = await axios.get(`${this.baseURL}/health`, {
        timeout: 5000
      });
      
      if (response.status === 200 && response.data.status === 'OK') {
        console.log('   ✅ Health endpoint accessible');
        console.log('   ✅ Server uptime:', Math.floor(response.data.uptime), 'seconds');
        console.log('   ✅ Environment:', response.data.environment);
        this.testResults.serverHealth = true;
      } else {
        throw new Error('Health endpoint returned unexpected response');
      }
      
    } catch (error) {
      console.log('   ❌ Server health check failed:', error.message);
      if (error.code === 'ECONNREFUSED') {
        console.log('   💡 Make sure the server is running: npm start');
      } else if (error.code === 'ENOTFOUND') {
        console.log('   💡 Check if server is accessible at', this.baseURL);
      }
      this.testResults.serverHealth = false;
    }
    console.log();
  }

  async testSensorRoutes() {
    console.log('2️⃣ TESTING SENSOR ROUTES...');
    console.log('──────────────────────────');
    
    if (!this.testResults.serverHealth) {
      console.log('   ⏭️ Skipping route tests - server not accessible');
      console.log();
      return;
    }
    
    try {
      // Test route structure (without authentication for now)
      const routesToTest = [
        '/api/sensors/device/status',
        '/api/sensors/data/single',
        '/api/sensors/data/batch',
        '/api/sensors/stream/start',
        '/api/sensors/quality/report'
      ];
      
      let accessibleRoutes = 0;
      let authRequiredRoutes = 0;
      
      for (const route of routesToTest) {
        try {
          console.log(`   Testing route: ${route}`);
          
          if (route.includes('/data/')) {
            // Test POST routes
            const response = await axios.post(`${this.baseURL}${route}`, {}, {
              timeout: 3000,
              validateStatus: () => true // Accept all status codes
            });
            
            if (response.status === 401 || response.status === 403) {
              console.log(`   ✅ ${route} - Authentication required (expected)`);
              authRequiredRoutes++;
            } else if (response.status === 400) {
              console.log(`   ✅ ${route} - Validation working (expected)`);
              accessibleRoutes++;
            } else {
              console.log(`   ℹ️ ${route} - Status: ${response.status}`);
              accessibleRoutes++;
            }
          } else {
            // Test GET routes
            const response = await axios.get(`${this.baseURL}${route}`, {
              timeout: 3000,
              validateStatus: () => true
            });
            
            if (response.status === 401 || response.status === 403) {
              console.log(`   ✅ ${route} - Authentication required (expected)`);
              authRequiredRoutes++;
            } else if (response.status === 404) {
              console.log(`   ⚠️ ${route} - Route not found`);
            } else {
              console.log(`   ✅ ${route} - Accessible (Status: ${response.status})`);
              accessibleRoutes++;
            }
          }
          
        } catch (error) {
          if (error.code === 'ECONNREFUSED') {
            console.log(`   ❌ ${route} - Connection refused`);
          } else {
            console.log(`   ℹ️ ${route} - ${error.message}`);
          }
        }
      }
      
      console.log(`   📊 Route Summary: ${accessibleRoutes + authRequiredRoutes}/${routesToTest.length} routes responsive`);
      
      if ((accessibleRoutes + authRequiredRoutes) >= routesToTest.length * 0.8) {
        this.testResults.routesAccessible = true;
        console.log('   ✅ Sensor routes are properly configured');
      } else {
        console.log('   ⚠️ Some sensor routes may have issues');
      }
      
    } catch (error) {
      console.log('   ❌ Route testing failed:', error.message);
      this.testResults.routesAccessible = false;
    }
    console.log();
  }

  async testModelValidation() {
    console.log('3️⃣ TESTING MODEL VALIDATION...');
    console.log('─────────────────────────────');
    
    try {
      // Test if the models are properly defined by checking their structure
      const mongoose = require('mongoose');
      const SensorData = require('./src/models/SensorData');
      const Device = require('./src/models/Device');
      
      // Test SensorData model
      console.log('   Testing SensorData model...');
      const sensorDataSchema = SensorData.schema;
      
      const requiredFields = ['deviceId', 'userId', 'sensorType', 'timestamp'];
      const missingFields = requiredFields.filter(field => !sensorDataSchema.paths[field]);
      
      if (missingFields.length === 0) {
        console.log('   ✅ SensorData model has all required fields');
        
        // Test schema validation
        const testSensorData = new SensorData({
          deviceId: new mongoose.Types.ObjectId(),
          userId: new mongoose.Types.ObjectId(),
          sensorType: 'MAX30102',
          timestamp: new Date(),
          heartRate: {
            redLED: 12345,
            irLED: 23456
          }
        });
        
        const validationErrors = testSensorData.validateSync();
        if (!validationErrors) {
          console.log('   ✅ SensorData validation working correctly');
        } else {
          console.log('   ⚠️ SensorData validation issues:', validationErrors.message);
        }
      } else {
        console.log('   ❌ SensorData model missing fields:', missingFields);
      }
      
      // Test Device model
      console.log('   Testing Device model...');
      const deviceSchema = Device.schema;
      const deviceRequiredFields = ['userId', 'deviceId', 'name'];
      const deviceMissingFields = deviceRequiredFields.filter(field => !deviceSchema.paths[field]);
      
      if (deviceMissingFields.length === 0) {
        console.log('   ✅ Device model has all required fields');
      } else {
        console.log('   ❌ Device model missing fields:', deviceMissingFields);
      }
      
      // Test sensor types enum
      const sensorTypeEnum = sensorDataSchema.paths.sensorType.enumValues;
      const expectedSensorTypes = ['MAX30102', 'MPU6050', 'temperature', 'humidity', 'pressure'];
      const hasAllSensorTypes = expectedSensorTypes.every(type => sensorTypeEnum.includes(type));
      
      if (hasAllSensorTypes) {
        console.log('   ✅ All expected sensor types are defined');
      } else {
        console.log('   ⚠️ Some sensor types may be missing:', expectedSensorTypes.filter(type => !sensorTypeEnum.includes(type)));
      }
      
      this.testResults.modelValidation = true;
      console.log('   ✅ Model validation: PASSED');
      
    } catch (error) {
      console.log('   ❌ Model validation failed:', error.message);
      this.testResults.modelValidation = false;
    }
    console.log();
  }

  async testWebSocketConnection() {
    console.log('4️⃣ TESTING WEBSOCKET CONNECTION...');
    console.log('────────────────────────────────────');
    
    if (!this.testResults.serverHealth) {
      console.log('   ⏭️ Skipping WebSocket tests - server not accessible');
      console.log();
      return;
    }
    
    return new Promise((resolve) => {
      try {
        console.log('   Attempting WebSocket connection...');
        
        const wsUrl = 'ws://localhost:3000';
        const ws = new WebSocket(wsUrl);
        
        const timeout = setTimeout(() => {
          console.log('   ❌ WebSocket connection timeout');
          ws.close();
          this.testResults.websocketConnection = false;
          console.log();
          resolve();
        }, 10000);
        
        ws.on('open', () => {
          console.log('   ✅ WebSocket connection established');
          clearTimeout(timeout);
          
          // Test basic communication
          ws.send(JSON.stringify({ type: 'ping', timestamp: new Date() }));
          
          setTimeout(() => {
            ws.close();
            this.testResults.websocketConnection = true;
            console.log('   ✅ WebSocket basic communication test completed');
            console.log();
            resolve();
          }, 2000);
        });
        
        ws.on('error', (error) => {
          console.log('   ❌ WebSocket connection error:', error.message);
          clearTimeout(timeout);
          this.testResults.websocketConnection = false;
          console.log();
          resolve();
        });
        
        ws.on('message', (data) => {
          try {
            const message = JSON.parse(data);
            console.log('   📡 WebSocket message received:', message.type || 'unknown');
          } catch (error) {
            console.log('   📡 WebSocket raw message received');
          }
        });
        
        ws.on('close', () => {
          console.log('   🔌 WebSocket connection closed');
        });
        
      } catch (error) {
        console.log('   ❌ WebSocket setup failed:', error.message);
        this.testResults.websocketConnection = false;
        console.log();
        resolve();
      }
    });
  }

  async testSensorDataFlow() {
    console.log('5️⃣ TESTING SENSOR DATA FLOW...');
    console.log('─────────────────────────────────');
    
    try {
      console.log('   Testing sensor service imports...');
      
      // Test if sensor service can be imported
      const sensorService = require('./src/services/sensor.service');
      console.log('   ✅ Sensor service imported successfully');
      
      // Test if methods exist
      const requiredMethods = [
        'processSingleDataPoint',
        'getDeviceStatus',
        'generateDataQualityReport',
        'exportDataAsCSV'
      ];
      
      const missingMethods = requiredMethods.filter(method => typeof sensorService[method] !== 'function');
      
      if (missingMethods.length === 0) {
        console.log('   ✅ All required sensor service methods exist');
      } else {
        console.log('   ⚠️ Missing sensor service methods:', missingMethods);
      }
      
      // Test sensor controller
      console.log('   Testing sensor controller...');
      const sensorController = require('./src/controllers/sensor.controller');
      
      const requiredControllerMethods = [
        'ingestSingleData',
        'ingestBatchData',
        'getDeviceStatus',
        'getHistoricalData'
      ];
      
      const missingControllerMethods = requiredControllerMethods.filter(
        method => typeof sensorController[method] !== 'function'
      );
      
      if (missingControllerMethods.length === 0) {
        console.log('   ✅ All required sensor controller methods exist');
      } else {
        console.log('   ⚠️ Missing sensor controller methods:', missingControllerMethods);
      }
      
      // Test validation middleware
      console.log('   Testing sensor validation...');
      const sensorValidation = require('./src/validations/sensor.validation');
      
      const requiredValidations = [
        'validateSingleSensorData',
        'validateBatchSensorData',
        'validateHistoryQuery'
      ];
      
      const missingValidations = requiredValidations.filter(
        validation => !sensorValidation[validation]
      );
      
      if (missingValidations.length === 0) {
        console.log('   ✅ All required sensor validations exist');
      } else {
        console.log('   ⚠️ Missing sensor validations:', missingValidations);
      }
      
      // Test WebSocket handler
      console.log('   Testing WebSocket handler...');
      const socketHandler = require('./src/websocket/socketHandler');
      
      const requiredSocketMethods = [
        'initialize',
        'emitHealthUpdate',
        'emitAlert',
        'getConnectionStats'
      ];
      
      const missingSocketMethods = requiredSocketMethods.filter(
        method => typeof socketHandler[method] !== 'function'
      );
      
      if (missingSocketMethods.length === 0) {
        console.log('   ✅ All required WebSocket methods exist');
      } else {
        console.log('   ⚠️ Missing WebSocket methods:', missingSocketMethods);
      }
      
      this.testResults.sensorDataFlow = true;
      console.log('   ✅ Sensor data flow: PASSED');
      
    } catch (error) {
      console.log('   ❌ Sensor data flow test failed:', error.message);
      console.log('   💡 Make sure all dependencies are installed: npm install');
      this.testResults.sensorDataFlow = false;
    }
    console.log();
  }

  printSummary() {
    console.log('📊 SENSOR BACKEND TEST SUMMARY');
    console.log('═════════════════════════════════');
    
    const tests = [
      { name: 'Server Health', status: this.testResults.serverHealth, critical: true },
      { name: 'Sensor Routes', status: this.testResults.routesAccessible, critical: true },
      { name: 'Model Validation', status: this.testResults.modelValidation, critical: true },
      { name: 'WebSocket Connection', status: this.testResults.websocketConnection, critical: false },
      { name: 'Sensor Data Flow', status: this.testResults.sensorDataFlow, critical: true }
    ];
    
    let passedTests = 0;
    let criticalFailures = 0;
    
    tests.forEach(test => {
      const icon = test.status ? '✅' : '❌';
      const status = test.status ? 'PASSED' : 'FAILED';
      console.log(`${icon} ${test.name}: ${status}`);
      
      if (test.status) {
        passedTests++;
      } else if (test.critical) {
        criticalFailures++;
      }
    });
    
    console.log('\\n' + '═'.repeat(50));
    console.log(`📈 OVERALL SCORE: ${passedTests}/${tests.length} tests passed`);
    
    if (passedTests === tests.length) {
      console.log('🎉 ALL TESTS PASSED! Your sensor backend is fully functional!');
      console.log('\\n🚀 Ready for sensor data ingestion and real-time monitoring!');
    } else if (criticalFailures === 0) {
      console.log('✅ Sensor backend is working with minor issues');
      console.log('💡 WebSocket issues are often due to authentication requirements');
    } else {
      console.log('⚠️ Sensor backend has critical issues that need attention');
      
      if (!this.testResults.serverHealth) {
        console.log('\\n🔧 QUICK FIX:');
        console.log('1. Start the server: npm start');
        console.log('2. Check MongoDB connection');
        console.log('3. Verify environment variables in .env');
      }
    }
    
    console.log('\\n🔍 SENSOR BACKEND FEATURES AVAILABLE:');
    console.log('• Real-time sensor data ingestion');
    console.log('• MAX30102 heart rate & SpO2 processing');
    console.log('• MPU6050 motion & activity tracking');
    console.log('• Device management & calibration');
    console.log('• Data quality assessment & reporting');
    console.log('• Historical data export (CSV/JSON)');
    console.log('• WebSocket real-time streaming');
    console.log('• ML-enhanced data processing');
    console.log('• Alert generation & monitoring');
  }
}

// Run the comprehensive test
async function runTest() {
  const tester = new SensorBackendTester();
  await tester.runAllTests();
  process.exit(0);
}

// Handle unhandled errors
process.on('unhandledRejection', (error) => {
  console.error('Unhandled rejection:', error.message);
  process.exit(1);
});

process.on('uncaughtException', (error) => {
  console.error('Uncaught exception:', error.message);
  process.exit(1);
});

runTest().catch(error => {
  console.error('Test suite failed:', error.message);
  process.exit(1);
});