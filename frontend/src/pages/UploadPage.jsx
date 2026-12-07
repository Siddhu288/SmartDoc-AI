import { useState } from 'react';
import ArrowForward from '@mui/icons-material/ArrowForward';
import UploadFileOutlined from '@mui/icons-material/UploadFileOutlined';
import Close from '@mui/icons-material/Close';
import InsertDriveFileOutlined from '@mui/icons-material/InsertDriveFileOutlined';
import { useDropzone } from 'react-dropzone';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { acceptedTypes, collectionKey, formatSize, uploadFiles } from '../api';
import Workspace from '../components/Workspace';

export default function UploadPage() {
  const navigate = useNavigate();
  const [files, setFiles] = useState([]);
  const [stage, setStage] = useState('idle');
  const [progress, setProgress] = useState(0);
  const busy = stage !== 'idle';

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: acceptedTypes,
    disabled: busy,
    onDrop(accepted, rejected) {
      if (rejected.length) toast.error('Choose PDF, DOCX or TXT files up to 20 MiB each.');
      const next = [...new Map([...files, ...accepted].map(file => [`${file.name}:${file.size}:${file.lastModified}`, file])).values()];
      if (next.length > 5) return toast.error('Choose up to five documents.');
      setFiles(next);
    },
    maxSize: 20 * 1048576,
  });

  async function upload() {
    if (busy || !files.length) return;
    setProgress(0);
    setStage('Preparing');
    try {
      const collection = crypto.randomUUID();
      setStage('Uploading');
      const receipt = await uploadFiles(files, collection, ({ loaded, total }) => {
          if (!total) return;
          setProgress(100 * loaded / total);
          if (loaded >= total) setStage('Indexing');
      });
      sessionStorage.setItem(collectionKey, collection);
      sessionStorage.setItem('smartdoc.receipt', JSON.stringify(receipt));
      navigate('/chat');
    } catch (error) {
      toast.error(error.message);
    } finally {
      setStage('idle');
    }
  }

  return (
    <Workspace section="Intake">
      <section className="mx-auto w-full max-w-3xl overflow-auto px-5 py-8 sm:px-8 sm:py-14">
        <h1 className="desk-title mb-7 text-4xl sm:text-5xl">Upload documents</h1>
        <div {...getRootProps({ role: 'button', 'aria-label': 'Choose documents' })} className={`drop-area flex min-h-40 cursor-pointer flex-col items-center justify-center gap-2 px-4 py-6 text-center ${isDragActive ? 'drop-active' : ''}`}>
          <input {...getInputProps()} /><UploadFileOutlined className="brand-mark" fontSize="large" />
          <strong>{isDragActive ? 'Drop documents here' : 'Choose or drop files'}</strong>
          <span className="desk-muted text-sm">PDF, DOCX or TXT · 20 MiB per file</span>
        </div>
        <header className="desk-line mt-8 flex items-baseline justify-between border-b pb-2"><h2 className="desk-label">Selected files</h2><span className="desk-muted text-sm">{files.length} / 5</span></header>
        <ul aria-label="Selected files">{files.map((file, index) => <li className="desk-line flex items-center gap-3 border-b py-2" key={`${file.name}:${index}`}>
          <InsertDriveFileOutlined className="desk-muted" /><span className="min-w-0 flex-1 break-all">{file.name}</span><small>{formatSize(file.size)}</small>
          <button className="desk-icon" title="Remove file" aria-label={`Remove ${file.name}`} disabled={busy} onClick={() => setFiles(files.filter((_, position) => position !== index))}><Close fontSize="small" /></button>
        </li>)}</ul>
        {!files.length && <p className="desk-muted py-4 text-sm">No files selected.</p>}
        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><span className="desk-muted text-sm empty:hidden sm:empty:block" role="status">{busy ? stage === 'Indexing' ? 'Indexing document text…' : `Uploading ${Math.round(progress)}%` : files.length ? formatSize(files.reduce((total,file) => total + file.size, 0)) : ''}</span>
          <button className="desk-action desk-primary" onClick={upload} disabled={busy || !files.length}>Open document chat <ArrowForward fontSize="small" /></button></div>
      </section>
    </Workspace>
  );
}