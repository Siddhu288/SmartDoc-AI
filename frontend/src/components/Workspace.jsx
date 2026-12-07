import { Link } from 'react-router-dom';
import ArticleOutlined from '@mui/icons-material/ArticleOutlined';

export default function Workspace({ section, action, children }) {
  return <main className="workspace flex flex-col">
    <header className="desk-header flex shrink-0 items-center gap-2 px-4 sm:gap-3 sm:px-8">
      <Link to="/" className="flex items-center gap-2 font-semibold" aria-label="SmartDoc AI home"><ArticleOutlined className="brand-mark" />SmartDoc AI</Link>
      <span className="desk-divider" aria-hidden="true">/</span><span className="desk-muted text-sm">{section}</span>
      <div className="ml-auto">{action}</div>
    </header>
    {children}
  </main>;
}