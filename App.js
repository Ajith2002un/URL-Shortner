// App.js
import React, { useState, useEffect, createContext, useContext } from 'react';
import './App.css';

// Create auth context to share token and login/logout functions
const AuthContext = createContext();

function AuthProvider({ children }) {
  const [token, setToken] = useState(localStorage.getItem('token') || null);

  // Sync token to localStorage
  useEffect(() => {
    if (token) localStorage.setItem('token', token);
    else localStorage.removeItem('token');
  }, [token]);

  // Add token to fetch default headers
  useEffect(() => {
    if (token) window.authHeader = { Authorization: 'Bearer ' + token };
    else window.authHeader = {};
  }, [token]);

  return (
    <AuthContext.Provider value={{ token, setToken }}>
      {children}
    </AuthContext.Provider>
  );
}

// Login / Signup form
function AuthForm() {
  const { setToken } = useContext(AuthContext);
  const [mode, setMode] = useState('login'); // or 'signup'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handle = async e => {
    e.preventDefault();
    const path = mode === 'login' ? '/api/login' : '/api/signup';
    try {
      const res = await fetch(path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      if (!res.ok) throw new Error(await res.text());
      const { token } = await res.json();
      setToken(token);
    } catch (er) {
      setError(er.message);
    }
  };

  return (
    <div className="auth-container">
      <h2>{mode === 'login' ? 'Login' : 'Sign Up'}</h2>
      <form onSubmit={handle}>
        <div className="form-group">
          <label>Email:</label>
          <input type="email" value={email} required onChange={e => setEmail(e.target.value)} />
        </div>
        <div className="form-group">
          <label>Password:</label>
          <input type="password" value={password} required onChange={e => setPassword(e.target.value)} />
        </div>
        {error && <div className="error">{error}</div>}
        <button type="submit">{mode === 'login' ? 'Login' : 'Sign Up'}</button>
        <div className="switch-mode">
          {mode === 'login'
            ? <>
                No account? <button type="button" onClick={() => { setMode('signup'); setError(''); }}>
                  Sign up here
                </button>
              </>
            : <>
                Have account? <button type="button" onClick={() => { setMode('login'); setError(''); }}>
                  Login here
                </button>
              </>
          }
        </div>
      </form>
    </div>
  );
}

// Add / Edit URL form
function UrlForm({ editing, initial, onSuccess, onCancel }) {
  const [title, setTitle] = useState(initial?.title || '');
  const [longUrl, setLongUrl] = useState(initial?.longUrl || '');
  const [error, setError] = useState('');

  const handleSave = async e => {
    e.preventDefault();
    setError('');
    try {
      const method = editing ? 'PUT' : 'POST';
      const endpoint = editing ? `/api/urls/${initial.id}` : '/api/urls';
      const res = await fetch(endpoint, {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...(window.authHeader || {}),
        },
        body: JSON.stringify({ title, longUrl }),
      });
      if (!res.ok) throw new Error(await res.text());
      await res.json();
      onSuccess();
    } catch (er) {
      setError(er.message);
    }
  };

  return (
    <form className="url-form" onSubmit={handleSave}>
      <h3>{editing ? 'Edit URL' : 'Add New URL'}</h3>
      <div className="form-group">
        <label>Title:</label>
        <input value={title} required onChange={e => setTitle(e.target.value)} />
      </div>
      {!editing && (
        <div className="form-group">
          <label>Long URL:</label>
          <input value={longUrl} required onChange={e => setLongUrl(e.target.value)} />
        </div>
      )}
      {error && <div className="error">{error}</div>}
      <div className="form-actions">
        <button type="submit">{editing ? 'Save Changes' : 'Add URL'}</button>
        <button type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

// URL list with search, edit, delete
function UrlList({ onEdit }) {
  const { setToken } = useContext(AuthContext);
  const [urls, setUrls] = useState([]);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');

  const load = async query => {
    try {
      const url = '/api/urls' + (query ? '?search=' + encodeURIComponent(query) : '');
      const res = await fetch(url, {
        headers: window.authHeader,
      });
      if (res.status === 401) throw new Error('Unauthorized');
      if (!res.ok) throw new Error(await res.text());
      const list = await res.json();
      setUrls(Array.isArray(list) ? list : []);
    } catch (er) {
      setError(er.message);
    }
  };

  useEffect(() => {
    load(search);
  }, [search]);

  const handleDelete = async id => {
    if (!window.confirm('Delete this URL?')) return;
    await fetch(`/api/urls/${id}`, {
      method: 'DELETE',
      headers: window.authHeader,
    });
    load(search);
  };

  return (
    <div className="url-list">
      <div className="list-header">
        <input
          placeholder="Search by title or short URL…"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>
      {error && <div className="error">{error}</div>}
      <table>
        <thead>
          <tr>
            <th>Title</th>
            <th>Short URL</th>
            <th>Added At</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {urls.map(u => (
            <tr key={u.id}>
              <td>{u.title}</td>
              <td><a href={u.shortUrl} target="_blank" rel="noopener noreferrer">{u.shortUrl}</a></td>
              <td>{new Date(u.addedAt).toLocaleString()}</td>
              <td>
                <button onClick={() => onEdit(u)}>Edit</button>
                <button onClick={() => handleDelete(u.id)}>Delete</button>
              </td>
            </tr>
          ))}
          {urls.length === 0 && (
            <tr>
              <td colSpan="4" className="empty">No URLs found.</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

// Main app (dashboard after login)
function Dashboard() {
  const { setToken } = useContext(AuthContext);
  const [mode, setMode] = useState('list'); // 'list' or 'add' or 'edit'
  const [editing, setEditing] = useState();

  return (
    <div className="dashboard">
      <div className="header">
        <h2>Your URLs</h2>
        <div>
          <button onClick={() => { setMode('add'); setEditing(null); }}>+ Add</button>
          <button className="logout" onClick={() => setToken(null)}>Logout</button>
        </div>
      </div>
      {mode === 'list' && (
        <UrlList onEdit={u => { setEditing(u); setMode('edit'); }} />
      )}
      {(mode === 'add' || mode === 'edit') && (
        <UrlForm
          editing={mode === 'edit'}
          initial={editing}
          onSuccess={() => setMode('list')}
          onCancel={() => setMode('list')}
        />
      )}
    </div>
  );
}

// Root App
export default function App() {
  const [ctxToken] = useState(useContext(AuthContext)?.token);
  return (
    <AuthProvider>
      <div className="app">
        {ctxToken ? <Dashboard /> : <AuthForm />}
      </div>
    </AuthProvider>
  );
}
