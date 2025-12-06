# Health Monitoring Backend System

A comprehensive backend system for health monitoring with real-time sensor data processing and analytics.

## 🚀 Features

- **JWT Authentication** - Secure user authentication with refresh tokens
- **Sensor Data Ingestion** - Support for MAX30102 and MPU6050 sensors  
- **Health Metrics** - Real-time calculation of heart rate, SpO2, and activity
- **Real-time Communication** - WebSocket support for live data streaming
- **Alert System** - Health anomaly detection and notifications
- **User Management** - Complete profile and device management
- **Analytics** - Health trends and statistical analysis

## 🏗️ Technology Stack

- **Runtime**: Node.js (v18+)
- **Framework**: Express.js
- **Database**: MongoDB with Mongoose
- **Caching**: Redis
- **Real-time**: Socket.io
- **Authentication**: JWT with bcrypt

## 📁 Project Structure

```
src/
├── app.js                 # Main application setup
├── config/               # Configuration files
├── controllers/          # Request handlers
├── middleware/           # Express middleware
├── models/              # Database schemas
├── routes/              # API routes
├── services/            # Business logic
├── utils/               # Utility functions
├── validations/         # Input validation
└── websocket/           # WebSocket handlers
```

## 🚦 Getting Started

### Prerequisites
- Node.js (v18+)
- MongoDB (v5.0+)
- Redis (v6.0+)

### Installation

1. **Clone and install**
```bash
git clone <repository-url>
cd health-monitoring-backend
npm install
```

2. **Environment Setup**
```bash
cp .env.example .env
# Edit .env with your configuration
```

3. **Required Environment Variables**
```env
# Database
MONGODB_URI=mongodb://localhost:27017/health_monitoring
REDIS_HOST=localhost

# JWT
JWT_SECRET=your-jwt-secret
JWT_REFRESH_SECRET=your-refresh-secret

# Email (optional)
SMTP_HOST=smtp.gmail.com
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-password
```

4. **Start the application**
```bash
npm run dev
```

## 📡 API Endpoints

### Authentication
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `POST /api/auth/refresh-token` - Refresh token

### Sensor Data
- `POST /api/sensors/data/single` - Ingest single data point
- `POST /api/sensors/data/batch` - Ingest batch data
- `GET /api/sensors/data/history` - Get historical data

### Health Metrics
- `GET /api/health/status` - Current health status
- `GET /api/health/metrics/latest` - Latest metrics
- `GET /api/health/heart-rate` - Heart rate data

### User Management
- `GET /api/users/profile` - Get user profile
- `GET /api/users/devices` - Get user devices
- `GET /api/users/alerts` - Get user alerts

### Analytics
- `GET /api/analytics/summary` - Analytics summary
- `GET /api/analytics/trends` - Data trends

## 🔌 WebSocket Events

### Client Events
- `subscribe_health_updates` - Subscribe to real-time health data
- `subscribe_alerts` - Subscribe to health alerts

### Server Events
- `real_time_data` - Real-time sensor data
- `health_update` - Health metrics update
- `alert` - New health alert

## 📊 Data Models

- **User** - User profiles with health information
- **Device** - IoT device management
- **SensorData** - Raw sensor readings
- **HealthMetrics** - Calculated health metrics
- **Alert** - Health alerts and notifications
- **AggregatedData** - Statistical summaries

## 🚀 Deployment

The system is ready for deployment with:
- Environment-based configuration
- Docker support (add Dockerfile as needed)
- Production logging and monitoring
- Scalable architecture

## 📄 License

MIT License - see LICENSE file for details.