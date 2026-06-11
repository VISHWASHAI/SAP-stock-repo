const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const uploadRoute = require('./routes/upload');
const processRoute = require('./routes/process');
const downloadRoute = require('./routes/download');

const app = express();
const PORT = process.env.PORT || 5000;

// Ensure upload and output folders exist
const uploadsDir = path.join(__dirname, 'uploads');
const outputsDir = path.join(__dirname, 'outputs');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
if (!fs.existsSync(outputsDir)) fs.mkdirSync(outputsDir, { recursive: true });

app.use(cors());
app.use(express.json());

app.use('/api/upload', uploadRoute);
app.use('/api/process', processRoute);
app.use('/api/download', downloadRoute);

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

app.listen(PORT, () => {
  console.log(`Backend server running on http://localhost:${PORT}`);
});
