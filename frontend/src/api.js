import axios from "axios";

const isLocalhost = ["localhost", "127.0.0.1"].includes(window.location.hostname);

const api = axios.create({
  baseURL: import.meta.env?.VITE_API_URL || (isLocalhost
    ? "http://localhost:8000"
    : "https://smartdoc-ai-t8p8.onrender.com"),
});

export const collectionKey = 'smartdoc.collection';

export function getChatCollection() {
  let name = sessionStorage.getItem(collectionKey);
  if (!name) {
    name = crypto.randomUUID();
    sessionStorage.setItem(collectionKey, name);
  }
  return name;
}

export default api;

export const acceptedTypes = {
  'application/pdf': ['.pdf'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
  'text/plain': ['.txt'],
};

export function formatSize(bytes) {
  return bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MiB` : `${Math.max(1, Math.ceil(bytes / 1024))} KiB`;
}

export async function uploadFiles(files, collection, onProgress) {
  if (!files.length || files.length > 5 || files.some(file => file.size > 20 * 1048576)) {
    throw new Error('Choose up to five files, at most 20 MiB each.');
  }
  const body = new FormData();
  body.append('collection_id', collection);
  files.forEach(file => body.append('files', file));
  const started = performance.now();
  try {
    const { data } = await api.post('/api/v1/upload', body, { onUploadProgress: onProgress });
    return { names: files.map(file => file.name), bytes: files.reduce((total, file) => total + file.size, 0), seconds: (performance.now() - started) / 1000, chunks: data.chunks };
  } catch (error) {
    const detail = error.response?.data?.detail;
    throw new Error(typeof detail === 'string' ? detail : 'Upload failed. Please try again.');
  }
}
