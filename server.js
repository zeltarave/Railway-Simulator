require('dotenv').config();
const app = require('./src/app');
const db = require('./src/config/db.config');

const PORT = process.env.PORT || 3000;

const startServer = async () => {
    try {
        const client = await db.getClient();
        console.log('Database client connected for initial check.');
        client.release();
        console.log('Database client released.');

        const server = app.listen(PORT, () => {
            console.log(`Server is running on port ${PORT} in ${process.env.NODE_ENV} mode`);
            console.log(`Access health check at http://localhost:${PORT}/api/v1/stations`);
        });

        const gracefulShutdown = (signal) => {
            console.log(`\n${signal} signal received. Shutting down gracefully...`);
            server.close(async () => {
                console.log('HTTP server closed.');
                try {
                    await db.pool.end();
                    console.log('Database pool has been closed.');
                } catch (e) {
                    console.error('Error closing database pool', e);
                }
                process.exit(0);
            });
        };

        process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
        process.on('SIGINT', () => gracefulShutdown('SIGINT'));
    } catch (error) {
        console.error('Error connecting to the database:', error);
        console.error(error);
        process.exit(1);
    }
}

startServer();