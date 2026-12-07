import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Markdown from 'react-markdown';
import AttachFile from '@mui/icons-material/AttachFile';
import North from '@mui/icons-material/North';
import SummarizeOutlined from '@mui/icons-material/SummarizeOutlined';
import FolderOpenOutlined from '@mui/icons-material/FolderOpenOutlined';
import LogoutOutlined from '@mui/icons-material/LogoutOutlined';
import toast from 'react-hot-toast';
import Workspace from '../components/Workspace';
import api, { acceptedTypes, collectionKey, formatSize, getChatCollection, uploadFiles } from '../api';

export default function DocumentChat() {
  const navigate = useNavigate();
  const [collection] = useState(getChatCollection);
  const [receipt, setReceipt] = useState(() => JSON.parse(sessionStorage.getItem('smartdoc.receipt') || 'null'));
  const [messages, setMessages] = useState([]);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState('');
  const bottom = useRef(null);
  const picker = useRef(null);
  useEffect(() => { bottom.current?.scrollIntoView({ block: 'nearest' }); }, [messages]);

  async function reply(action) {
    const question = query.trim();
    if (busy || (action === 'qa' && !question)) return;
    const history = messages.filter(message => !message.failed).slice(-4).map(({role, text}) => ({role, content: text.slice(0, 4000)}));
    const payload = { collection_id: collection };
    if (action === 'qa') {
      Object.assign(payload, { query: question, history });
      setMessages(previous => [...previous, {role: 'user', text: question}]);
      setQuery('');
    }
    setBusy(action);
    const heading = action === 'qa' ? 'Answer' : 'Summary';
    setMessages(previous => [...previous, {role: 'assistant', heading, text: action === 'qa' ? 'Reading passages…' : 'Summarizing documents…'}]);
    const show = (text, sources = [], failed = false) => setMessages(previous => [...previous.slice(0, -1), {role: 'assistant', heading, text, sources, failed}]);
    let text = '';
    try {
      const response = await fetch(`${api.defaults.baseURL}/api/v1/${action}`, {
        method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(payload),
      });
      if (!response.ok) {
        const detail = (await response.json().catch(() => ({}))).detail;
        throw new Error(typeof detail === 'string' ? detail : `Request failed (${response.status}).`);
      }
      const sources = JSON.parse(response.headers.get('X-Sources') || '[]');
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        text += value;
        show(text, sources);
      }
      if (!text.trim()) throw new Error('No answer text was returned. Please try again.');
    } catch (error) {
      show(text ? `${text}\n\nResponse interrupted. Please try again.` : error.message, [], true);
    } finally { setBusy(''); }
  }

  async function attach(event) {
    const files = Array.from(event.target.files);
    event.target.value = '';
    if (!files.length || busy) return;
    setBusy('upload');
    try {
      const latest = await uploadFiles(files, collection);
      latest.names = [...new Set([...(receipt?.names || []), ...latest.names])];
      sessionStorage.setItem('smartdoc.receipt', JSON.stringify(latest));
      setReceipt(latest);
    } catch (error) { toast.error(error.message); }
    finally { setBusy(''); }
  }

  async function endChat() {
    if (busy || !window.confirm('End this chat and delete its indexed documents?')) return;
    setBusy('close');
    try {
      await api.delete(`/api/v1/collections/${collection}`);
      sessionStorage.removeItem(collectionKey);
      sessionStorage.removeItem('smartdoc.receipt');
      navigate('/upload', {replace: true});
    } catch { toast.error('Could not end the chat. Please try again.'); setBusy(''); }
  }

  return <Workspace section="Document chat" action={<button className="desk-icon" aria-label="End chat" title="End chat and delete documents" onClick={endChat} disabled={!!busy}><LogoutOutlined /></button>}>
    <div className="mx-auto flex min-h-0 w-full max-w-4xl flex-1 flex-col px-4 sm:px-8">
      <div className="chat-scroll flex min-h-0 flex-1 flex-col">
      <header className="desk-line flex shrink-0 flex-wrap items-center justify-between gap-3 border-b py-4 sm:py-6">
        <div className="min-w-0"><h1 className="desk-title text-3xl sm:text-4xl">Document chat</h1>
          {receipt && <p className="desk-muted mt-1 text-xs">Latest upload: {formatSize(receipt.bytes)} · ready in {receipt.seconds.toFixed(1)} s</p>}</div>
        <button className="desk-action desk-primary" onClick={() => reply('summarize')} disabled={!!busy || !receipt}><SummarizeOutlined fontSize="small" />Summarize</button>
      </header>
      {receipt && <details className="desk-line desk-muted shrink-0 border-b py-2 text-sm"><summary className="cursor-pointer">Documents ({receipt.names.length})</summary><ul className="max-h-24 overflow-auto pl-4">{receipt.names.map(name => <li className="break-all" key={name}>{name}</li>)}</ul></details>}
      <section aria-label="Conversation" className="min-h-0 flex-1 overflow-y-auto py-4">
        {!messages.length && <div className="mx-auto my-6 max-w-sm px-2 text-center sm:my-16"><FolderOpenOutlined className="brand-mark" fontSize="large" /><h2 className="desk-title mt-3 text-2xl">{receipt ? 'Your documents are ready' : 'No documents yet'}</h2>
          {!receipt && <Link className="desk-action mt-2 underline" to="/upload">Upload documents</Link>}</div>}
        {messages.map((message, index) => <article key={index} className="desk-line border-b py-4">
          <h2 className="desk-label mb-2">{message.role === 'user' ? 'You' : message.heading}</h2>
          {message.role === 'user' ? <p className="whitespace-pre-wrap break-words">{message.text}</p> : <div className="chat-copy"><Markdown skipHtml components={{img: () => null}}>{message.text}</Markdown></div>}
          {message.sources?.some((_, position) => message.text.includes(`[${position + 1}]`)) && <ul aria-label="Cited sources" className="desk-muted mt-3 text-xs">{message.sources.map((source, position) => message.text.includes(`[${position + 1}]`) && <li className="break-all" key={position}>[{position + 1}] {source.source}{source.page ? `, p. ${source.page}` : ''}</li>)}</ul>}
        </article>)}<div ref={bottom} />
      </section>
      </div>
      <form className="desk-line desk-paper mb-3 mt-2 flex shrink-0 items-center gap-1 rounded-md border p-1.5 sm:mb-5" onSubmit={event => {event.preventDefault(); reply('qa');}}>
        <input ref={picker} className="hidden" type="file" multiple accept={Object.values(acceptedTypes).flat().join(',')} onChange={attach} aria-label="Attach documents" />
        <button type="button" className="desk-icon" title="Add documents" aria-label="Add documents" disabled={!!busy} onClick={() => picker.current.click()}><AttachFile /></button>
        <input className="min-w-0 flex-1 bg-transparent px-1 py-2" maxLength={2000} aria-label="Question" placeholder={busy === 'upload' ? 'Indexing documents…' : 'Ask about your documents…'} value={query} onChange={event => setQuery(event.target.value)} disabled={!receipt || !!busy} />
        <button type="submit" className="desk-icon desk-primary" title="Send question" aria-label="Send question" disabled={!!busy || !query.trim() || !receipt}><North /></button>
      </form>
    </div>
  </Workspace>;
}