const express = require('express');
const path = require('path');
const { processExcel } = require('../services/excelService');

const router = express.Router();

router.post('/', async (req, res) => {
  const { filename } = req.body;
  if (!filename) {
    return res.status(400).json({ error: 'filename is required in request body.' });
  }

  const inputPath = path.join(__dirname, '../uploads', filename);

  try {
    const outputFilename = await processExcel(inputPath);
    res.json({ message: 'Processing complete', outputFilename });
  } catch (err) {
    console.error('Processing error:', err);
    res.status(500).json({ error: err.message || 'Failed to process file.' });
  }
});

module.exports = router;
