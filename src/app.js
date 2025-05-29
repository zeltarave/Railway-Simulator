const express = require('express');
const morgan = require('morgan');
const cors = require('cors');
const ApiError = require('./utils/ApiError');
const errorHandler = require('./middleware/errorHandler.middleware');

const app = express();

if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get('/api/v1/health', (req, res) => {
    res.status(200).json({
        status: 'success',
        message: 'Railway Station Simulator API is healthy and running!',
        timestamp: new Date().toISOString()
    });
});

// Station routes
const stationRoutes = require('./routes/station.routes');
app.use('/api/v1/stations', stationRoutes);

// Train routes
const trainRoutes = require('./routes/train.routes');
app.use('/api/v1/trains', trainRoutes);

// Train Route Stop routes
const { stopSpecificRouter } = require('./routes/trainRoute.routes');
app.use('/api/v1/route-stops', stopSpecificRouter);

// Platform routes
const platformRoutes = require('./routes/platform.routes');
app.use('/api/v1/platforms', platformRoutes); 

// Announcement routes
const announcementRoutes = require('./routes/announcement.routes');
app.use('/api/v1/announcements', announcementRoutes); 

// Level Crossing routes
const levelCrossingRoutes = require('./routes/levelCrossing.routes');
app.use('/api/v1/level-crossings', levelCrossingRoutes);

// Gestione route non trovate (404)
app.use((req, res, next) => {
    next(new ApiError(404, `The requested URL ${req.originalUrl} was not found on this server.`));
});

// Middleware per la gestione degli errori GLOBALI
app.use(errorHandler);

module.exports = app;
