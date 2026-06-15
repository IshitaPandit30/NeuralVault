const API = 'http://localhost:8000/api';
export async function health() { return (await fetch(`${API}/health`)).json(); }
export async function listDocuments() { return (await fetch(`${API}/documents`)).json(); }
export async function uploadDocument(file) { const form = new FormData(); form.append('file', file); const r = await fetch(`${API}/documents/upload`, { method: 'POST', body: form }); if (!r.ok) throw new Error(await r.text()); return r.json(); }
export async function deleteDocument(id) { return (await fetch(`${API}/documents/${id}`, { method: 'DELETE' })).json(); }
export async function ask(question) { const r = await fetch(`${API}/query`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question }) }); if (!r.ok) throw new Error(await r.text()); return r.json(); }
