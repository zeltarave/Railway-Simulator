require('dotenv').config();
const express = require('express');
const morgan = require('morgan');
const cors = require('cors');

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

app.use((err, req, res, next) => {
    console.error("GLOBAL ERROR HANDLER:", err.message);
    console.error(err.stack);
    res.status(err.status || 500).json({
        status: 'error',
        message: err.message || 'An unexpected error occurred.',
        ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
    });
});

module.exports = app;
