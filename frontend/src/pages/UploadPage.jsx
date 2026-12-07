import { useEffect, useRef, useState } from 'react';
import { Box, Button, IconButton, LinearProgress, Typography } from '@mui/material';
import { ArrowBack, ArrowForward, CloudUploadOutlined, Close, InsertDriveFileOutlined } from '@mui/icons-material';
import { useDropzone } from 'react-dropzone';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import api from '../api';

const acceptedTypes = {
  'application/pdf': ['.pdf'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
  'text/plain': ['.txt'],
};

export default function UploadPage() {
  const navigate = useNavigate();
  const [files, setFiles] = useState([]);
  const [stage, setStage] = useState('idle');
  const [progress, setProgress] = useState(0);
  const reset = useRef(null);
  const busy = stage !== 'idle';

  useEffect(() => {
    reset.current ??= api.delete('/api/v1/delete_collection').then(() => true, () => false);
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: acceptedTypes,
    disabled: busy,
    onDrop(accepted, rejected) {
      setFiles(previous => [...previous, ...accepted]);
      if (rejected.length) toast.error('Choose PDF, DOCX or TXT files.');
    },
  });

  async function upload() {
    if (busy || !files.length) return;
    setProgress(0);
    setStage('Preparing');
    try {
      if (!(await reset.current)) {
        reset.current = null;
        await api.delete('/api/v1/delete_collection');
        reset.current = Promise.resolve(true);
      }
      const body = new FormData();
      files.forEach(file => body.append('files', file));
      setStage('Uploading');
      await api.post('/api/v1/upload', body, {
        onUploadProgress({ loaded, total }) {
          if (!total) return;
          setProgress(100 * loaded / total);
          if (loaded >= total) setStage('Indexing');
        },
      });
      navigate('/chat');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Upload failed. Please try again.');
    } finally {
      setStage('idle');
    }
  }

  return (
    <Box component="main" sx={{ height: '100dvh', display: 'flex', flexDirection: 'column', bgcolor: 'background.default', color: 'text.primary' }}>
      <Box component="header" sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: { xs: 2, sm: 4 }, height: { xs: 48, sm: 56 }, flexShrink: 0, borderBottom: 1, borderColor: 'divider' }}>
        <IconButton title="Back to home" aria-label="Back to home" onClick={() => navigate('/')}><ArrowBack /></IconButton>
        <Typography fontWeight={700}>SmartDoc AI</Typography>
      </Box>
      <Box sx={{ width: '100%', maxWidth: 720, mx: 'auto', p: { xs: 2, sm: 3 }, boxSizing: 'border-box', flex: 1, minHeight: 0, display: 'grid', gridTemplateRows: 'auto auto auto minmax(0, 1fr) auto', gap: { xs: 1, sm: 2 }, '@media (max-height: 480px)': { py: 1, gap: 0.5 } }}>
        <Typography component="h1" variant="h4" fontWeight={700} sx={{ fontSize: { xs: 24, sm: 32 } }}>Upload documents</Typography>
        <Box {...getRootProps({ role: 'button', 'aria-label': 'Choose documents' })} sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 1.5, p: 1, height: 'clamp(54px, 17dvh, 132px)', boxSizing: 'border-box', border: '2px dashed', borderColor: isDragActive ? 'primary.main' : 'divider', borderRadius: 2, bgcolor: isDragActive ? 'action.selected' : 'action.hover', cursor: busy ? 'default' : 'pointer', '&:focus-visible': { outline: '2px solid currentColor' } }}>
          <input {...getInputProps()} />
          <CloudUploadOutlined color="primary" fontSize="large" />
          <Box><Typography fontWeight={600}>{isDragActive ? 'Drop documents here' : 'Choose or drop files'}</Typography><Typography variant="caption" color="text.secondary">PDF, DOCX, TXT</Typography></Box>
        </Box>
        <Typography component="h2" variant="subtitle2">Selected files ({files.length})</Typography>
        <Box component="ul" aria-label="Selected files" sx={{ m: 0, p: 0, overflowY: 'auto', minHeight: 0 }}>
          {files.map((file, index) => (
            <Box component="li" key={`${file.name}-${index}`} sx={{ display: 'flex', alignItems: 'center', gap: 1, py: 0.5, borderBottom: 1, borderColor: 'divider' }}>
              <InsertDriveFileOutlined color="action" /><Typography noWrap title={file.name} sx={{ flex: 1 }}>{file.name}</Typography>
              <Typography variant="caption" color="text.secondary">{Math.ceil(file.size / 1024)} KB</Typography>
              <IconButton aria-label={`Remove ${file.name}`} disabled={busy} onClick={() => setFiles(previous => previous.filter((_, position) => position !== index))}><Close fontSize="small" /></IconButton>
            </Box>
          ))}
        </Box>
        <Box sx={{ borderTop: 1, borderColor: 'divider', pt: 1 }}>
          {busy && <LinearProgress aria-label={stage} variant={stage === 'Uploading' ? 'determinate' : 'indeterminate'} value={progress} sx={{ mb: 1 }} />}
          <Button fullWidth variant="contained" disabled={busy || !files.length} endIcon={!busy && <ArrowForward />} onClick={upload}>
            <span role="status">{busy ? `${stage} documents...` : 'Upload & continue'}</span>
          </Button>
        </Box>
      </Box>
    </Box>
  );
}
