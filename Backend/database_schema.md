# Health Monitoring Database Schema

```mermaid
erDiagram
    User {
        ObjectId _id PK
        string firstName
        string lastName
        string email UK
        string phone
        string password
        date dateOfBirth
        enum gender
        number height
        number weight
        string bloodType
        array medicalConditions
        array medications
        array allergies
        array emergencyContacts
        array healthcareProviders
        object healthBaseline
        object activityProfile
        object healthThresholds
        object mlPreferences
        object healthTrends
        array healthGoals
        object notifications
        object privacy
        enum role
        boolean isActive
        boolean isVerified
        array refreshTokens
        string emailVerificationToken
        date emailVerificationExpires
        string passwordResetToken
        date passwordResetExpires
        date lastLogin
        object loginAttempts
        array connectedDevices FK
        string timezone
        object profileImage
        date createdAt
        date updatedAt
    }

    Device {
        ObjectId _id PK
        string deviceId UK
        string name
        enum type
        string manufacturer
        string model
        string firmwareVersion
        string apiKey
        ObjectId userId FK
        boolean isActive
        boolean isOnline
        date lastSeen
        array sensors
        object dataCollection
        object location
        object stats
        date createdAt
        date updatedAt
    }

    SensorData {
        ObjectId _id PK
        ObjectId deviceId FK
        ObjectId userId FK
        enum sensorType
        date timestamp
        date receivedAt
        object heartRate
        object motion
        object environment
        object quality
        object processing
        object location
        object batch
        object metadata
        date createdAt
        date updatedAt
    }

    HealthMetrics {
        ObjectId _id PK
        ObjectId userId FK
        ObjectId deviceId FK
        date timestamp
        object measurementPeriod
        object heartRate
        object bloodOxygen
        object activity
        object sleep
        object stress
        object temperature
        object healthScores
        array alerts
        object source
        object trends
        date createdAt
        date updatedAt
    }

    AggregatedData {
        ObjectId _id PK
        ObjectId userId FK
        object period
        object heartRate
        object bloodOxygen
        object activity
        object sleep
        object stress
        object temperature
        object healthScores
        object alerts
        object dataQuality
        object comparison
        array insights
        object processing
        date createdAt
        date updatedAt
    }

    Alert {
        ObjectId _id PK
        ObjectId userId FK
        ObjectId deviceId FK
        enum type
        enum severity
        number priority
        string title
        string message
        string description
        object trigger
        date triggeredAt
        date detectedAt
        enum status
        array responses
        date acknowledgedAt
        ObjectId acknowledgedBy FK
        enum acknowledgmentMethod
        date resolvedAt
        ObjectId resolvedBy FK
        enum resolutionMethod
        string resolutionNotes
        boolean escalated
        number escalationLevel
        date escalatedAt
        string escalationReason
        object notifications
        object emergency
        object context
        array relatedAlerts
        object mlInsights
        boolean snoozed
        date snoozeUntil
        string snoozeReason
        object autoResolve
        object feedback
        object metadata
        date createdAt
        date updatedAt
    }

    %% Primary Relationships
    User ||--o{ Device : owns
    User ||--o{ SensorData : generates
    User ||--o{ HealthMetrics : has
    User ||--o{ AggregatedData : aggregates
    User ||--o{ Alert : receives

    %% Device Relationships
    Device ||--o{ SensorData : produces
    Device ||--o{ HealthMetrics : sources
    Device ||--o{ Alert : triggers

    %% Data Flow Relationships
    SensorData ||--o{ HealthMetrics : processed_into
    HealthMetrics ||--o{ AggregatedData : aggregated_into
    HealthMetrics ||--o{ Alert : may_trigger
    SensorData ||--o{ Alert : may_trigger

    %% Self-referential Relationships
    Alert }o--o{ Alert : related_to
    AggregatedData }o--o{ AggregatedData : compared_with
    User ||--o{ Alert : acknowledges
    User ||--o{ Alert : resolves
```

## Collection Details

### Users Collection
- **Primary Key**: `_id` (ObjectId)
- **Unique Keys**: `email`
- **Foreign Keys**: 
  - `connectedDevices[]` → `Device._id`
  - `acknowledgedBy` → `User._id` (in alerts)
  - `resolvedBy` → `User._id` (in alerts)

### Devices Collection  
- **Primary Key**: `_id` (ObjectId)
- **Unique Keys**: `deviceId`
- **Foreign Keys**: `userId` → `User._id`

### SensorData Collection
- **Primary Key**: `_id` (ObjectId)  
- **Foreign Keys**: 
  - `deviceId` → `Device._id`
  - `userId` → `User._id`
- **TTL Index**: Expires after 2 years based on `timestamp`

### HealthMetrics Collection
- **Primary Key**: `_id` (ObjectId)
- **Foreign Keys**: 
  - `userId` → `User._id`
  - `deviceId` → `Device._id`
- **TTL Index**: Expires after 5 years based on `timestamp`

### AggregatedData Collection
- **Primary Key**: `_id` (ObjectId)
- **Foreign Keys**: 
  - `userId` → `User._id`
  - `comparison.previousPeriodId` → `AggregatedData._id`
- **TTL Index**: Expires after 10 years based on `period.startTime`

### Alerts Collection
- **Primary Key**: `_id` (ObjectId)
- **Foreign Keys**: 
  - `userId` → `User._id`
  - `deviceId` → `Device._id`
  - `acknowledgedBy` → `User._id`
  - `resolvedBy` → `User._id`
  - `relatedAlerts[].alertId` → `Alert._id`
- **TTL Index**: Resolved alerts expire after 2 years

## Key Indexes

### Performance Indexes
- `User`: `{ email: 1 }`, `{ role: 1, isActive: 1 }`
- `Device`: `{ deviceId: 1 }`, `{ userId: 1, isActive: 1 }`
- `SensorData`: `{ userId: 1, timestamp: -1 }`, `{ deviceId: 1, timestamp: -1 }`
- `HealthMetrics`: `{ userId: 1, timestamp: -1 }`, `{ userId: 1, 'alerts.type': 1 }`
- `AggregatedData`: `{ userId: 1, 'period.type': 1, 'period.startTime': -1 }`
- `Alert`: `{ userId: 1, triggeredAt: -1 }`, `{ userId: 1, status: 1, severity: 1 }`

### Data Retention Indexes
- `SensorData`: TTL index on `timestamp` (2 years)
- `HealthMetrics`: TTL index on `timestamp` (5 years)  
- `AggregatedData`: TTL index on `period.startTime` (10 years)
- `Alert`: TTL index on `resolvedAt` (2 years for resolved alerts)

## Data Flow

1. **Raw Data**: Sensors → `SensorData` collection
2. **Processing**: `SensorData` → ML processing → `HealthMetrics` collection
3. **Aggregation**: `HealthMetrics` → time-based aggregation → `AggregatedData` collection
4. **Alerting**: `SensorData`/`HealthMetrics` → threshold checking → `Alert` collection
5. **User Management**: All data linked to `User` collection for personalization and access control