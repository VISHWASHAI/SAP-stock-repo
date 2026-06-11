import axios from 'axios';

const BASE_URL = 'http://localhost:5000/api';

// Upload a .xlsx file to the backend, reporting progress via onProgress(percent)
export async function uploadFile(file, onProgress) {
  const formData = new FormData();
  formData.append('file', file);

  const response = await axios.post(`${BASE_URL}/upload`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: (e) => {
      if (onProgress && e.total) {
        onProgress(Math.round((e.loaded * 100) / e.total));
      }
    },
  });

  return response.data;
}

// Trigger backend processing on an uploaded file (filename = server-side name from upload)
export async function processFile(filename) {
  const response = await axios.post(`${BASE_URL}/process`, { filename });
  return response.data;
}

// Build the download URL for a processed file
export function getDownloadUrl(outputFilename) {
  return `${BASE_URL}/download?filename=${encodeURIComponent(outputFilename)}`;
}
