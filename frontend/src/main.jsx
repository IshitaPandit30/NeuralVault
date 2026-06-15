import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
    Bot,
    CheckCircle2,
    ChevronDown,
    Copy,
    FileText,
    Loader2,
    Moon,
    Search,
    Send,
    Server,
    Sparkles,
    Sun,
    Trash2,
    UploadCloud,
    XCircle,
} from 'lucide-react';
import { ask, deleteDocument, health, listDocuments, uploadDocument } from './services/api';
import './style.css';

const suggestions = [
    'List main features',
    'Summarize this document',
    'Explain the architecture',
    'What technologies are used?',
    'Generate viva questions',
];

function shortName(name = '') {
    return name.length > 34 ? `${name.slice(0, 22)}...${name.slice(-8)}` : name;
}

function SourceCard({ source, index }) {
    return (
        <details className="source-card">
            <summary>
                <span className="source-title">
                    <FileText size={16} /> Source {index + 1}: {shortName(source.filename)}
                </span>
                <span className="score">score {Number(source.score || 0).toFixed(4)}</span>
            </summary>
            <div className="source-meta">Chunk {source.chunk_index}</div>
            <pre>{source.text}</pre>
        </details>
    );
}

function Message({ message }) {
    const [copied, setCopied] = useState(false);

    async function copyAnswer() {
        await navigator.clipboard.writeText(message.text || '');
        setCopied(true);
        setTimeout(() => setCopied(false), 1200);
    }

    return (
        <div className={`message-row ${message.role}`}>
            <div className="avatar">{message.role === 'assistant' ? <Bot size={18} /> : 'You'}</div>
            <div className="message-card">
                <div className="message-top">
                    <span>{message.role === 'assistant' ? 'NeuralVault' : 'You'}</span>
                    {message.role === 'assistant' && (
                        <button className="icon-btn" onClick={copyAnswer} title="Copy answer">
                            {copied ? <CheckCircle2 size={16} /> : <Copy size={16} />}
                        </button>
                    )}
                </div>
                <p>{message.text}</p>
                {!!message.sources?.length && (
                    <details className="sources-wrap">
                        <summary>
                            <span>View citations</span>
                            <b>{message.sources.length}</b>
                            <ChevronDown size={16} />
                        </summary>
                        <div className="sources-list">
                            {message.sources.map((source, index) => (
                                <SourceCard key={`${source.document_id}-${source.chunk_index}-${index}`} source={source} index={index} />
                            ))}
                        </div>
                    </details>
                )}
            </div>
        </div>
    );
}

function App() {
    const [docs, setDocs] = useState([]);
    const [status, setStatus] = useState('checking');
    const [question, setQuestion] = useState('');
    const [messages, setMessages] = useState([
        {
            role: 'assistant',
            text: 'Welcome to NeuralVault. Upload PDF, DOCX, TXT or MD files, then ask questions. I will answer only from your uploaded documents with citations.',
        },
    ]);
    const [busy, setBusy] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [dragging, setDragging] = useState(false);
    const [filter, setFilter] = useState('');
    const [theme, setTheme] = useState(localStorage.getItem('nv-theme') || 'dark');
    const chatRef = useRef(null);

    const filteredDocs = useMemo(
        () => docs.filter((doc) => doc.filename.toLowerCase().includes(filter.toLowerCase())),
        [docs, filter]
    );

    const totalChunks = docs.reduce((sum, doc) => sum + Number(doc.chunk_count || 0), 0);

    async function refresh() {
        const data = await listDocuments();
        setDocs(data);
    }

    async function refreshHealth() {
        try {
            const h = await health();
            setStatus(h.ollama || 'unknown');
        } catch {
            setStatus('offline');
        }
    }

    useEffect(() => {
        refresh();
        refreshHealth();
        const timer = setInterval(refreshHealth, 15000);
        return () => clearInterval(timer);
    }, []);

    useEffect(() => {
        document.body.dataset.theme = theme;
        localStorage.setItem('nv-theme', theme);
    }, [theme]);

    useEffect(() => {
        chatRef.current?.scrollTo({ top: chatRef.current.scrollHeight, behavior: 'smooth' });
    }, [messages, busy]);

    async function uploadFiles(files) {
        const validFiles = Array.from(files || []).filter((file) =>
            /\.(pdf|docx|txt|md)$/i.test(file.name)
        );

        if (!validFiles.length) return;

        setUploading(true);

        try {
            for (const file of validFiles) {
                console.log("Uploading:", file.name);
                await uploadDocument(file);
            }

            await refresh();
        } finally {
            setUploading(false);
            setDragging(false);
        }
    }

    async function submit(customQuestion) {
        const q = (customQuestion || question).trim();
        if (!q || busy) return;

        setQuestion('');
        setMessages((old) => [...old, { role: 'user', text: q }]);
        setBusy(true);

        try {
            const res = await ask(q);
            setMessages((old) => [...old, { role: 'assistant', text: res.answer, sources: res.sources || [] }]);
        } catch (err) {
            setMessages((old) => [...old, { role: 'assistant', text: err.message || 'Something went wrong.' }]);
        } finally {
            setBusy(false);
        }
    }

    async function removeDoc(doc) {
        const ok = window.confirm(`Delete ${doc.filename}?`);
        if (!ok) return;
        await deleteDocument(doc.document_id);
        refresh();
    }

    const isOnline = status === true || status === 'connected' || status === 'ok' || status === 'healthy';

    return (
        <div className="shell">
            <aside className="sidebar">
                <div className="brand">
                    <div className="logo"><Sparkles size={22} /></div>
                    <div>
                        <h1>NeuralVault</h1>
                        <p>Private local RAG assistant</p>
                    </div>
                </div>

                <div className="status-card">
                    <div className={`pulse ${isOnline ? 'on' : 'off'}`} />
                    <div>
                        <span>Ollama status</span>
                        <b>{String(status)}</b>
                    </div>
                    <Server size={18} />
                </div>

                <div className="stats-grid">
                    <div><b>{docs.length}</b><span>Documents</span></div>
                    <div><b>{totalChunks}</b><span>Chunks</span></div>
                </div>

                <label
                    className={`dropzone ${dragging ? 'dragging' : ''}`}
                    onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={(e) => { e.preventDefault(); uploadFiles(e.dataTransfer.files); }}
                >
                    {uploading ? <Loader2 className="spin" size={30} /> : <UploadCloud size={32} />}
                    <strong>{uploading ? 'Uploading...' : 'Drop files here'}</strong>
                    <span>PDF, DOCX, TXT, MD supported</span>
                    <input type="file" multiple accept=".pdf,.docx,.txt,.md" onChange={(e) => uploadFiles(e.target.files)} />
                </label>

                <div className="section-title">
                    <span>Documents</span>
                    <button className="mini-btn" onClick={refresh}>Refresh</button>
                </div>

                <div className="search-box">
                    <Search size={16} />
                    <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Search documents" />
                </div>

                <div className="doc-list">
                    {!filteredDocs.length && <div className="empty">No documents found.</div>}
                    {filteredDocs.map((doc) => (
                        <div className="doc-card" key={doc.document_id}>
                            <div className="doc-icon"><FileText size={18} /></div>
                            <div className="doc-info">
                                <b title={doc.filename}>{shortName(doc.filename)}</b>
                                <span>{doc.chunk_count} chunks</span>
                            </div>
                            <button className="delete-btn" onClick={() => removeDoc(doc)} title="Delete document">
                                <Trash2 size={16} />
                            </button>
                        </div>
                    ))}
                </div>
            </aside>

            <main className="main-panel">
                <header className="topbar">
                    <div>
                        <h2>Ask your knowledge base</h2>
                        {/* <p>Hybrid retrieval + local Ollama answers + source citations</p> */}
                    </div>
                    <button className="theme-btn" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
                        {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
                        {theme === 'dark' ? 'Light' : 'Dark'}
                    </button>
                </header>

                <section className="hero-card">
                    <div>
                        <span className="eyebrow">Local-first AI</span>
                        <h3>Chat with your uploaded documents privately.</h3>
                        <p>No external APIs. Answers are grounded in retrieved chunks and displayed with citations.</p>
                    </div>
                    <div className="health-pill">
                        {isOnline ? <CheckCircle2 size={18} /> : <XCircle size={18} />}
                        {isOnline ? 'Ready' : 'Check Ollama'}
                    </div>
                </section>

                <div className="chat-panel" ref={chatRef}>
                    {messages.map((message, index) => <Message key={index} message={message} />)}
                    {busy && (
                        <div className="message-row assistant">
                            <div className="avatar"><Bot size={18} /></div>
                            <div className="message-card thinking">
                                <Loader2 className="spin" size={18} /> Searching documents and generating answer...
                            </div>
                        </div>
                    )}
                </div>

                <div className="suggestions">
                    {suggestions.map((item) => (
                        <button key={item} onClick={() => submit(item)} disabled={busy}>{item}</button>
                    ))}
                </div>

                <div className="composer">
                    <textarea
                        value={question}
                        onChange={(e) => setQuestion(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                                e.preventDefault();
                                submit();
                            }
                        }}
                        placeholder="Ask anything from uploaded documents..."
                    />
                    <button onClick={() => submit()} disabled={busy || !question.trim()}>
                        {busy ? <Loader2 className="spin" size={20} /> : <Send size={20} />}
                    </button>
                </div>
            </main>
        </div>
    );
}

createRoot(document.getElementById('root')).render(<App />);
