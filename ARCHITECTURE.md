# Health Monitoring System - Architecture

## System Overview

```
┌─────────────────────────────────────────────────────────────────────────┐
│                           HEALTH MONITORING SYSTEM                       │
└─────────────────────────────────────────────────────────────────────────┘

┌─────────────────────┐         ┌─────────────────────┐         ┌──────────────────┐
│   IoT Sensors       │         │   Frontend          │         │   Mobile App     │
│   (Hardware)        │         │   (React + Vite)    │         │   (Future)       │
├─────────────────────┤         ├─────────────────────┤         ├──────────────────┤
│ • MAX30102         │         │ • Dashboard         │         │ • iOS            │
│ • MPU6050          │         │ • Real-time Charts  │         │ • Android        │
│ • NodeMCU ESP8266  │         │ • Alerts            │         │                  │
│ • Temperature      │         │ • User Settings     │         │                  │
└─────────┬───────────┘         └──────────┬──────────┘         └────────┬─────────┘
          │                                 │                             │
          │ HTTP POST                       │ HTTP REST API               │
          │ (Sensor Data)                   │ WebSocket                   │
          │                                 │                             │
          └─────────────────────────────────┼─────────────────────────────┘
                                            │
                                            ▼
┌────────────────────────────────────────────────────────────────────────────┐
│                          BACKEND SERVER (Node.js)                          │
│  ┌──────────────────────────────────────────────────────────────────────┐ │
│  │                        API GATEWAY (Express.js)                       │ │
│  │  ┌────────────────────────────────────────────────────────────────┐  │ │
│  │  │  Middleware Stack                                              │  │ │
│  │  │  • Authentication (JWT)  • CORS  • Rate Limiting               │  │ │
│  │  │  • Validation  • Logging  • Error Handling                     │  │ │
│  │  └────────────────────────────────────────────────────────────────┘  │ │
│  └───────────────────┬──────────────────────────────────────────────────┘ │
│                      │                                                     │
│  ┌───────────────────┴──────────────────────────────────────────────────┐ │
│  │                            ROUTES                                     │ │
│  │  /api/auth  │  /api/health  │  /api/sensors  │  /api/analytics      │ │
│  │  /api/users │  /api/admin   │  /api/realtime                        │ │
│  └───────────────────┬──────────────────────────────────────────────────┘ │
│                      │                                                     │
│  ┌───────────────────┴──────────────────────────────────────────────────┐ │
│  │                         CONTROLLERS                                   │ │
│  │  • Authentication  • Health Metrics  • Sensor Data                   │ │
│  │  • Analytics       • User Management • Admin                         │ │
│  └───────────────────┬──────────────────────────────────────────────────┘ │
│                      │                                                     │
│  ┌───────────────────┴──────────────────────────────────────────────────┐ │
│  │                          SERVICES                                     │ │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────────────────┐   │ │
│  │  │ Auth Service │  │ ML Service   │  │ Aggregation Service      │   │ │
│  │  │ • Login      │  │ • Fault Det. │  │ • Statistical Analysis   │   │ │
│  │  │ • Register   │  │ • Correction │  │ • Trend Detection        │   │ │
│  │  │ • Token Mgmt │  │ • Anomalies  │  │ • Health Scoring         │   │ │
│  │  └──────────────┘  └──────────────┘  └──────────────────────────┘   │ │
│  └───────────────────┬──────────────────────────────────────────────────┘ │
│                      │                                                     │
│  ┌───────────────────┴──────────────────────────────────────────────────┐ │
│  │                     DATABASE MODELS (Mongoose)                        │ │
│  │  • User  • Device  • SensorData  • HealthMetrics                     │ │
│  │  • Alert • AggregatedData                                            │ │
│  └───────────────────┬──────────────────────────────────────────────────┘ │
│                      │                                                     │
│  ┌───────────────────┴──────────────────────────────────────────────────┐ │
│  │                    WEBSOCKET HANDLER (Socket.io)                      │ │
│  │  • Connection Management  • Event Broadcasting                       │ │
│  │  • Real-time Updates      • Alert Notifications                      │ │
│  └──────────────────────────────────────────────────────────────────────┘ │
└────────────────────────────────┬───────────────────────────────────────────┘
                                 │
                    ┌────────────┴────────────┐
                    │                         │
          ┌─────────▼────────┐      ┌────────▼────────┐
          │    MongoDB       │      │     Redis       │
          │  (Primary DB)    │      │   (Caching)     │
          ├──────────────────┤      ├─────────────────┤
          │ • Users          │      │ • Sessions      │
          │ • Health Data    │      │ • Rate Limits   │
          │ • Sensor Data    │      │ • Temp Data     │
          │ • Alerts         │      │                 │
          └──────────────────┘      └─────────────────┘
```

## Data Flow Diagrams

### 1. User Authentication Flow

```
User (Frontend) → Login Request → Backend API
                                      ↓
                            Validate Credentials
                                      ↓
                            Generate JWT Tokens
                                      ↓
                  Return Access Token + Refresh Token
                                      ↓
Frontend Stores Tokens → Use Token for API Requests
```

### 2. Real-time Health Data Flow

```
IoT Sensor → Collect Data (MAX30102, MPU6050)
                    ↓
         Send to Backend (HTTP POST)
                    ↓
         Backend Receives Sensor Data
                    ↓
    ┌───────────────┴───────────────┐
    │                               │
ML Processing                 Store in MongoDB
• Fault Detection                   │
• Data Correction                   │
• Anomaly Detection                 │
    │                               │
    └───────────────┬───────────────┘
                    ↓
         Generate Health Metrics
                    ↓
    ┌───────────────┴───────────────┐
    │                               │
WebSocket Broadcast          Store Processed Data
    │                               │
    └───────────────┬───────────────┘
                    ▼
         Frontend Receives Update
                    ▼
         UI Updates in Real-time
```

### 3. WebSocket Communication Flow

```
Frontend                          Backend
   │                                 │
   │──── connect(token) ────────────▶│
   │                                 │
   │◀────── connected ──────────────│
   │                                 │
   │── subscribe_health_updates ────▶│
   │                                 │
   │                            [Data Changed]
   │                                 │
   │◀─── health_update (data) ──────│
   │                                 │
   │── subscribe_alerts ────────────▶│
   │                                 │
   │                            [Alert Generated]
   │                                 │
   │◀─── alert (data) ──────────────│
   │                                 │
```

## Component Architecture

### Frontend Components

```
App.tsx
  │
  ├─── Layout
  │     ├─── Sidebar (Navigation)
  │     └─── Header (User Info)
  │
  ├─── Routes
  │     ├─── Dashboard (Main)
  │     │     ├─── HealthMetrics
  │     │     ├─── Charts
  │     │     └─── Alerts
  │     │
  │     ├─── Vitals
  │     │     ├─── HeartRate
  │     │     ├─── BloodOxygen
  │     │     └─── Temperature
  │     │
  │     ├─── Records (History)
  │     ├─── Appointments
  │     ├─── Settings
  │     └─── Support
  │
  ├─── Services
  │     ├─── api.service.ts
  │     └─── websocket.service.ts
  │
  └─── Config
        └─── api.config.ts
```

### Backend Architecture

```
server.js (Entry Point)
  │
  ├─── src/app.js (Express Setup)
  │
  ├─── src/config/
  │     ├─── database.js
  │     ├─── jwt.js
  │     └─── redis.js
  │
  ├─── src/routes/
  │     ├─── auth.routes.js
  │     ├─── health.routes.js
  │     ├─── sensors.routes.js
  │     ├─── analytics.routes.js
  │     └─── users.routes.js
  │
  ├─── src/controllers/
  │     ├─── auth.controller.js
  │     ├─── health.controller.js
  │     ├─── sensor.controller.js
  │     └─── analytics.controller.js
  │
  ├─── src/services/
  │     ├─── auth.service.js
  │     ├─── ml.service.js
  │     └─── aggregation.service.js
  │
  ├─── src/models/
  │     ├─── User.js
  │     ├─── Device.js
  │     ├─── SensorData.js
  │     ├─── HealthMetrics.js
  │     └─── Alert.js
  │
  ├─── src/middleware/
  │     ├─── auth.middleware.js
  │     ├─── cors.middleware.js
  │     ├─── error.middleware.js
  │     └─── rateLimiter.middleware.js
  │
  ├─── src/websocket/
  │     └─── socketHandler.js
  │
  └─── src/utils/
        ├─── logger.js
        └─── constants.js
```

## Security Architecture

```
┌────────────────────────────────────────────────┐
│              Security Layers                   │
├────────────────────────────────────────────────┤
│                                                │
│  1. Network Layer                              │
│     • HTTPS/WSS in Production                  │
│     • CORS Configuration                       │
│                                                │
│  2. Application Layer                          │
│     • Rate Limiting (900s window)              │
│     • Input Validation (express-validator)     │
│     • Helmet Security Headers                  │
│                                                │
│  3. Authentication Layer                       │
│     • JWT Access Tokens (15 min)               │
│     • JWT Refresh Tokens (7 days)              │
│     • bcrypt Password Hashing                  │
│                                                │
│  4. Authorization Layer                        │
│     • Role-Based Access Control                │
│     • Resource-level Permissions               │
│                                                │
│  5. Data Layer                                 │
│     • MongoDB Injection Prevention             │
│     • Data Encryption at Rest                  │
│     • Secure Data Transmission                 │
│                                                │
└────────────────────────────────────────────────┘
```

## Deployment Architecture

### Development Environment

```
Developer Machine
  ├─── Frontend (localhost:5173)
  ├─── Backend (localhost:3000)
  └─── MongoDB (localhost:27017)
```

### Production Environment

```
┌─────────────────────────────────────────────┐
│              Load Balancer                  │
└─────────────────┬───────────────────────────┘
                  │
        ┌─────────┴─────────┐
        │                   │
┌───────▼────────┐  ┌───────▼────────┐
│  Frontend      │  │  Backend       │
│  (Nginx/CDN)   │  │  (PM2/Docker)  │
└────────────────┘  └───────┬────────┘
                            │
              ┌─────────────┴─────────────┐
              │                           │
    ┌─────────▼────────┐      ┌──────────▼────────┐
    │  MongoDB Atlas   │      │  Redis Cloud      │
    │  (Replica Set)   │      │  (Cache)          │
    └──────────────────┘      └───────────────────┘
```

## Scalability Considerations

### Horizontal Scaling

```
Load Balancer
     │
     ├─── Backend Instance 1
     ├─── Backend Instance 2
     ├─── Backend Instance 3
     └─── Backend Instance N
           │
           └─── Shared MongoDB Cluster
           └─── Shared Redis Cache
```

### Database Sharding (Future)

```
MongoDB Router (mongos)
     │
     ├─── Shard 1 (Users A-M)
     ├─── Shard 2 (Users N-Z)
     └─── Config Servers
```

## Technology Stack Summary

| Layer | Technology | Purpose |
|-------|-----------|---------|
| Frontend | React + TypeScript | UI Framework |
| Frontend Build | Vite | Fast development & build |
| Frontend Styling | Tailwind CSS | Utility-first CSS |
| Backend Runtime | Node.js v18+ | JavaScript runtime |
| Backend Framework | Express.js | Web framework |
| Database | MongoDB | Document storage |
| Cache | Redis | Session & data cache |
| Real-time | Socket.io | WebSocket |
| Authentication | JWT | Token-based auth |
| Password | bcryptjs | Hashing |
| Validation | express-validator | Input validation |
| Logging | Winston | Structured logging |
| Email | Nodemailer | Email service |
| Charts | Recharts | Data visualization |

---

**Last Updated:** December 2025
**Version:** 1.0.0
