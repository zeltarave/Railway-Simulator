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

const stationRoutes = require('./routes/station.routes');
app.use('/api/v1/stations', stationRoutes);

app.use((req, res, next) => {
    next(new ApiError(404, `The requested URL ${req.originalUrl} was not found on this server.`));
});

app.use(errorHandler);

module.exports = app;
