const { app, initialize } = require("./backend/server");

// Vercel imports this module for each warm function instance. Local development
// continues to use `npm start` from the backend folder and its normal server.
initialize();

module.exports = app;
