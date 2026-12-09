require('dotenv').config();
const express = require('express');
const connectDB = require('./config/db');

// Loading the models here makes any typo show up right away
require('./models/user');
require('./models/doctor');
require('./models/appointment');

const app = express();
app.use(express.json());
app.use(express.static('public'));

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/doctors', require('./routes/doctors'));   
app.use('/api/appointments', require('./routes/appointments'));

connectDB().then(() => {
  const port = process.env.PORT || 5001;
  app.listen(port, () => console.log(`Server running at http://localhost:${port}`));
});