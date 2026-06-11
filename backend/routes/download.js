const express = require('express');
const path = require('path');
const fs = require('fs');

const router = express.Router();

router.get('/', (req, res) => {
  const { filename } = req.query;
  if (!filename) {
    return res.status(400).json({ error: 'filename query parameter is required.' });
  }

  const filePath = path.join(__dirname, '../outputs', filename);

  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'Output file not found.' });
  }

  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );

  const fileStream = fs.createReadStream(filePath);
  fileStream.pipe(res);

  fileStream.on('error', (err) => {
    console.error('Stream error:', err);
    res.status(500).json({ error: 'Failed to stream file.' });
  });
});

module.exports = router;
