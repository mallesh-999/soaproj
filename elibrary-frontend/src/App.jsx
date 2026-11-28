import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';

const roleNames = { 1: 'Student', 2: 'Faculty', 3: 'Librarian / Admin' };
const roleLimits = { 1: 'Max 3 Books', 2: 'Max 5 Books', 3: 'Unlimited Access' };

const when = (s) => (s ? new Date(s).toLocaleDateString() + ' ' + new Date(s).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '–');
const daysRemaining = (dueDateStr) => {
  if (!dueDateStr) return null;
  const diff = new Date(dueDateStr).getTime() - new Date().getTime();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
};

/* -------------------------------------------------------------
 * 1. Authentication Component (JWT Sign In & Sign Up)
 * ------------------------------------------------------------- */
function Auth({ onLogin }) {
  const [mode, setMode] = useState('signin');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [department, setDepartment] = useState('Computer Science & Engineering');
  const [role, setRole] = useState(1);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  function quickFill(user, pass, roleId, dept) {
    setUsername(user);
    setPassword(pass);
    setRole(roleId);
    setDepartment(dept);
  }

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      if (mode === 'signup') {
        const r = await api.signup({
          username,
          password,
          fullName: fullName || username,
          role: Number(role),
          department,
          email: `${username}@klu.ac.in`,
        });
        if (r.code === 200) {
          setMode('signin');
          setMsg({ ok: true, text: 'Academic account created! Sign in to enter the library.' });
        } else {
          setMsg({ ok: false, text: r.message || 'Registration failed.' });
        }
      } else {
        const r = await api.signin(username, password);
        if (r.code === 200 && r.jwt) {
          onLogin({
            username: r.username,
            jwt: r.jwt,
            role: r.role || 1,
            fullName: r.fullName || r.username,
            department: r.department || 'General Academic',
            id: r.id || 1,
          });
        } else {
          setMsg({ ok: false, text: r.message || 'Invalid credentials.' });
        }
      }
    } catch (err) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth">
      <section className="auth-card">
        <div className="brand-header">
          <div className="badge-univ">SOA Academic Project</div>
          <h1>Enterprise Academic E-Library</h1>
          <p className="subtitle">Digital Resource Circulation & Academic Catalog System</p>
        </div>

        <div className="tabs" role="tablist">
          <button role="tab" aria-selected={mode === 'signin'} onClick={() => { setMode('signin'); setMsg(null); }}>
            Sign In
          </button>
          <button role="tab" aria-selected={mode === 'signup'} onClick={() => { setMode('signup'); setMsg(null); }}>
            Register User
          </button>
        </div>

        <form onSubmit={submit}>
          <label>
            Username / Academic ID
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g., 220003043 / faculty_klu"
              required
              autoComplete="username"
            />
          </label>

          <label>
            Password
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              required
              autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
            />
          </label>

          {mode === 'signup' && (
            <>
              <label>
                Full Name
                <input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g., Venkat Raman"
                  required
                />
              </label>

              <label>
                Academic Role
                <select value={role} onChange={(e) => setRole(Number(e.target.value))}>
                  <option value={1}>Student (Max 3 Active Loans)</option>
                  <option value={2}>Faculty (Max 5 Active Loans)</option>
                  <option value={3}>Librarian / Administrator</option>
                </select>
              </label>

              <label>
                Department / School
                <select value={department} onChange={(e) => setDepartment(e.target.value)}>
                  <option value="Computer Science & Engineering">Computer Science & Engineering</option>
                  <option value="Electronics & Communication">Electronics & Communication</option>
                  <option value="Electrical & Electronics">Electrical & Electronics</option>
                  <option value="Mechanical Engineering">Mechanical Engineering</option>
                  <option value="Biotechnology">Biotechnology</option>
                  <option value="School of Management">School of Management</option>
                </select>
              </label>
            </>
          )}

          {msg && <p className={msg.ok ? 'note ok' : 'note err'} role="status">{msg.text}</p>}

          <button className="primary" disabled={busy}>
            {busy ? 'Connecting...' : mode === 'signin' ? 'Sign In to Library' : 'Create Academic Account'}
          </button>
        </form>

        <div className="quick-fill-box">
          <span className="quick-title">Quick Demo Logins:</span>
          <div className="quick-buttons">
            <button
              type="button"
              className="chip"
              onClick={() => quickFill('student43', 'password123', 1, 'Computer Science & Engineering')}
            >
              Student
            </button>
            <button
              type="button"
              className="chip"
              onClick={() => quickFill('faculty_klu', 'password123', 2, 'Computer Science & Engineering')}
            >
              Faculty
            </button>
            <button
              type="button"
              className="chip"
              onClick={() => quickFill('librarian43', 'password123', 3, 'Central Library')}
            >
              Librarian
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}

/* -------------------------------------------------------------
 * 2. Catalog Explorer Component (Search, Filter, Borrow, Digital)
 * ------------------------------------------------------------- */
function CatalogView({ user, onActionSuccess }) {
  const [books, setBooks] = useState([]);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedType, setSelectedType] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  const [previewBook, setPreviewBook] = useState(null);

  const categories = [
    'All',
    'Computer Science',
    'Distributed Systems',
    'Software Engineering',
    'Artificial Intelligence',
    'Electrical Engineering',
    'Software Architecture',
  ];

  const types = ['All', 'BOOK', 'EBOOK', 'JOURNAL'];

  const loadBooks = useCallback(async () => {
    setBusy(true);
    setNotice(null);
    try {
      let data = [];
      if (search.trim()) {
        data = await api.searchCatalog(search.trim());
      } else {
        const cat = selectedCategory === 'All' ? '' : selectedCategory;
        const typ = selectedType === 'All' ? '' : selectedType;
        data = await api.getCatalog(cat, typ);
      }
      setBooks(data);
    } catch (err) {
      setNotice({ ok: false, text: err.message });
      setBooks([]);
    } finally {
      setBusy(false);
    }
  }, [search, selectedCategory, selectedType]);

  useEffect(() => {
    loadBooks();
  }, [loadBooks]);

  async function handleSeed() {
    setBusy(true);
    try {
      await api.seedCatalog();
      setNotice({ ok: true, text: 'Academic catalog populated with engineering textbooks & journals!' });
      loadBooks();
    } catch (err) {
      setNotice({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function handleBorrow(book) {
    if (book.availableCopies <= 0) {
      setNotice({ ok: false, text: `No physical copies left for "${book.title}". You can place a hold or read digitally.` });
      return;
    }
    setBusy(true);
    try {
      const res = await api.issueBook(book.id, user.id, user.username, user.role);
      setNotice({
        ok: true,
        text: `Successfully borrowed "${book.title}"! Due date: ${new Date(res.dueDate).toLocaleDateString()}`,
      });
      loadBooks();
      if (onActionSuccess) onActionSuccess();
    } catch (err) {
      setNotice({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function handleDigitalAccess(book, accessType = 'ONLINE_READ') {
    setBusy(true);
    try {
      const res = await api.requestDigitalAccess(book.id, user.id, user.username, accessType);
      setNotice({
        ok: true,
        text: `Digital Access Pass granted! Token: ${res.downloadToken} (Active for ${res.sessionDurationMinutes} minutes)`,
      });
      setPreviewBook(book);
      if (onActionSuccess) onActionSuccess();
    } catch (err) {
      setNotice({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function handlePlaceHold(book) {
    setBusy(true);
    try {
      const res = await api.placeHoldReservation(book.id, user.id, user.username);
      setNotice({
        ok: true,
        text: `Hold Reservation placed for "${book.title}"! Token: ${res.downloadToken}. You will be prioritized upon return.`,
      });
      if (onActionSuccess) onActionSuccess();
    } catch (err) {
      setNotice({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="catalog-container">
      <div className="catalog-toolbar">
        <div className="search-box">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, author, or keyword..."
          />
          {search && (
            <button className="clear-btn" onClick={() => setSearch('')}>
              ×
            </button>
          )}
        </div>

        <div className="filter-group">
          <div className="pill-list">
            <span className="filter-label">Discipline:</span>
            {categories.map((c) => (
              <button
                key={c}
                className={`filter-pill ${selectedCategory === c || (c === 'All' && !selectedCategory) ? 'active' : ''}`}
                onClick={() => setSelectedCategory(c === 'All' ? '' : c)}
              >
                {c}
              </button>
            ))}
          </div>

          <div className="pill-list">
            <span className="filter-label">Format:</span>
            {types.map((t) => (
              <button
                key={t}
                className={`filter-pill ${selectedType === t || (t === 'All' && !selectedType) ? 'active' : ''}`}
                onClick={() => setSelectedType(t === 'All' ? '' : t)}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
      </div>

      {notice && <p className={notice.ok ? 'note ok' : 'note err'}>{notice.text}</p>}

      {books.length === 0 && !busy && (
        <div className="empty-state">
          <h3>No academic resources found.</h3>
          <p>The academic library catalog is currently empty or no matches fit your filter.</p>
          <button className="primary" onClick={handleSeed}>
            Seed Academic Library Catalog
          </button>
        </div>
      )}

      <div className="book-grid">
        {books.map((b) => (
          <article key={b.id} className="book-card">
            <div className="card-top">
              <span className={`type-badge type-${(b.resourceType || 'book').toLowerCase()}`}>
                {b.resourceType || 'BOOK'}
              </span>
              <span className={`stock-badge ${b.availableCopies > 0 ? 'in-stock' : 'out-of-stock'}`}>
                {b.availableCopies > 0 ? `${b.availableCopies} / ${b.totalCopies} Available` : 'All Issued (Hold Open)'}
              </span>
            </div>

            <h3 className="book-title">{b.title}</h3>
            <p className="book-author">By {b.author}</p>

            <div className="book-meta">
              <div>
                <dt>Discipline</dt>
                <dd>{b.category}</dd>
              </div>
              <div>
                <dt>ISBN</dt>
                <dd className="mono">{b.isbn}</dd>
              </div>
              <div>
                <dt>Publisher</dt>
                <dd>{b.publisher || 'Academic Press'}</dd>
              </div>
              <div>
                <dt>Location</dt>
                <dd>{b.shelfLocation || 'Main Stack'}</dd>
              </div>
            </div>

            {b.description && <p className="book-desc">{b.description}</p>}

            <div className="card-actions">
              {b.availableCopies > 0 ? (
                <button
                  className="primary-btn"
                  disabled={busy}
                  onClick={() => handleBorrow(b)}
                  title="Issue physical copy (Uses FeignClient inter-service sync)"
                >
                  Borrow Physical Copy
                </button>
              ) : (
                <button
                  className="warn-btn"
                  disabled={busy}
                  onClick={() => handlePlaceHold(b)}
                  title="Reserve when copy returned (Uses LoadBalanced RestClient)"
                >
                  Place Hold Reservation
                </button>
              )}

              <button
                className="secondary-btn"
                disabled={busy}
                onClick={() => handleDigitalAccess(b, 'ONLINE_READ')}
                title="Instant online access pass (Spring Cloud LoadBalancer)"
              >
                Read Digital E-Book
              </button>
            </div>
          </article>
        ))}
      </div>

      {previewBook && (
        <div className="modal-backdrop" onClick={() => setPreviewBook(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h2>Digital Academic Reader</h2>
              <button className="close-btn" onClick={() => setPreviewBook(null)}>
                ×
              </button>
            </div>
            <div className="reader-body">
              <h3>{previewBook.title}</h3>
              <p className="reader-meta">
                Author: <strong>{previewBook.author}</strong> | Edition: <strong>{previewBook.edition || '1st'}</strong> | Format: <strong>{previewBook.resourceType}</strong>
              </p>
              <div className="reader-box">
                <p>
                  <strong>Digital Licensing Authenticated via Spring Cloud Gateway.</strong>
                </p>
                <p>
                  Resource URI:{' '}
                  <code>{previewBook.digitalAccessUrl || 'https://library.edu/academic-reader'}</code>
                </p>
                <hr />
                <p className="reader-sample-text">
                  [Simulated Digital Reader Engine]
                  <br />
                  Chapter 1: Foundations of Enterprise Cloud Architectures & Distributed Systems.
                  <br />
                  Academic circulation pass is valid for active session. Dynamic load balancing across catalog instances ensured zero-latency chapter streaming.
                </p>
              </div>
            </div>
            <div className="modal-foot">
              <button className="primary" onClick={() => setPreviewBook(null)}>
                Done Reading
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------
 * 3. Circulation Desk & My Loans (Return, Renew, Overdue Fines)
 * ------------------------------------------------------------- */
function CirculationView({ user, onActionSuccess }) {
  const [loans, setLoans] = useState([]);
  const [viewAll, setViewAll] = useState(user.role === 3);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);

  const loadLoans = useCallback(async () => {
    setBusy(true);
    setNotice(null);
    try {
      const data = viewAll ? await api.getAllCirculation() : await api.getUserLoans(user.username);
      setLoans(data);
    } catch (err) {
      setNotice({ ok: false, text: err.message });
      setLoans([]);
    } finally {
      setBusy(false);
    }
  }, [user.username, viewAll]);

  useEffect(() => {
    loadLoans();
  }, [loadLoans]);

  async function handleReturn(recordId) {
    setBusy(true);
    try {
      const res = await api.returnBook(recordId);
      setNotice({
        ok: true,
        text: `Resource returned successfully! ${res.remarks}`,
      });
      loadLoans();
      if (onActionSuccess) onActionSuccess();
    } catch (err) {
      setNotice({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function handleRenew(recordId) {
    setBusy(true);
    try {
      const res = await api.renewBook(recordId);
      setNotice({
        ok: true,
        text: `Loan renewed successfully! New Due Date: ${new Date(res.dueDate).toLocaleDateString()}`,
      });
      loadLoans();
    } catch (err) {
      setNotice({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  }

  const activeLoans = loans.filter((l) => l.status === 'ACTIVE');
  const overdueLoans = loans.filter((l) => l.status === 'ACTIVE' && daysRemaining(l.dueDate) < 0);

  return (
    <div className="circulation-container">
      <div className="circulation-header">
        <div>
          <h2>Academic Circulation Desk</h2>
          <p className="subtitle">
            Tracking active checkouts, return reconciliation, loan extensions, and overdue fines.
          </p>
        </div>

        {user.role === 3 && (
          <label className="toggle-switch">
            <input
              type="checkbox"
              checked={viewAll}
              onChange={(e) => setViewAll(e.target.checked)}
            />
            <span>Show All Institutional Loans (Librarian Mode)</span>
          </label>
        )}
      </div>

      {overdueLoans.length > 0 && (
        <div className="alert-banner">
          <strong>Notice:</strong> You have {overdueLoans.length} overdue item(s). Fines accrue at $1.00/day. Please return or renew promptly.
        </div>
      )}

      {notice && <p className={notice.ok ? 'note ok' : 'note err'}>{notice.text}</p>}

      <div className="stats-strip">
        <div className="stat-card">
          <span className="stat-val">{activeLoans.length}</span>
          <span className="stat-label">Active Loans</span>
        </div>
        <div className="stat-card">
          <span className="stat-val">{overdueLoans.length}</span>
          <span className="stat-label">Overdue</span>
        </div>
        <div className="stat-card">
          <span className="stat-val">
            ${loans.reduce((acc, l) => acc + (l.fineAmount || 0), 0).toFixed(2)}
          </span>
          <span className="stat-label">Total Fines Assessed</span>
        </div>
        <div className="stat-card">
          <span className="stat-val">{roleLimits[user.role] || 'Standard'}</span>
          <span className="stat-label">Circulation Policy</span>
        </div>
      </div>

      <section className="panel">
        <div className="panel-head">
          <h3>{viewAll ? 'All Circulation Transactions' : `Loans for ${user.fullName} (${user.username})`}</h3>
          <button className="link" onClick={loadLoans} disabled={busy}>
            Refresh
          </button>
        </div>

        {loans.length === 0 ? (
          <p className="empty">No circulation records found. Browse the catalog to borrow resources.</p>
        ) : (
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Title</th>
                  <th>ISBN</th>
                  {viewAll && <th>User</th>}
                  <th>Issued</th>
                  <th>Due Date</th>
                  <th>Status</th>
                  <th>Renewals</th>
                  <th>Fine</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {loans.map((l) => {
                  const rem = daysRemaining(l.dueDate);
                  const isOverdue = l.status === 'ACTIVE' && rem < 0;

                  return (
                    <tr key={l.id} className={isOverdue ? 'row-overdue' : ''}>
                      <td>
                        <strong>{l.bookTitle}</strong>
                        <div className="small muted">Ref #{l.id}</div>
                      </td>
                      <td className="mono small">{l.isbn}</td>
                      {viewAll && <td>{l.username} ({roleNames[l.userRole] || 'User'})</td>}
                      <td>{when(l.issueDate)}</td>
                      <td>
                        {when(l.dueDate)}
                        {l.status === 'ACTIVE' && (
                          <div className={`countdown ${isOverdue ? 'badge-bad' : 'badge-ok'}`}>
                            {isOverdue ? `${Math.abs(rem)} days overdue` : `${rem} days left`}
                          </div>
                        )}
                      </td>
                      <td>
                        <span className={`status-pill status-${l.status.toLowerCase()}`}>
                          {l.status}
                        </span>
                      </td>
                      <td>{l.renewalCount || 0} / 2</td>
                      <td>${(l.fineAmount || 0).toFixed(2)}</td>
                      <td>
                        {l.status === 'ACTIVE' ? (
                          <div className="table-actions">
                            <button
                              className="btn-return"
                              disabled={busy}
                              onClick={() => handleReturn(l.id)}
                            >
                              Return Book
                            </button>
                            <button
                              className="btn-renew"
                              disabled={busy || (l.renewalCount || 0) >= 2}
                              onClick={() => handleRenew(l.id)}
                              title={
                                (l.renewalCount || 0) >= 2
                                  ? 'Max renewals reached'
                                  : 'Extend loan by 14 days'
                              }
                            >
                              Renew (+14d)
                            </button>
                          </div>
                        ) : (
                          <span className="muted small">Reconciled</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

/* -------------------------------------------------------------
 * 4. Digital Vault & Reservations Component (Load Balancing)
 * ------------------------------------------------------------- */
function DigitalVaultView({ user }) {
  const [records, setRecords] = useState([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);

  const loadDigital = useCallback(async () => {
    setBusy(true);
    setNotice(null);
    try {
      const data = await api.getUserDigitalAccess(user.username);
      setRecords(data);
    } catch (err) {
      setNotice({ ok: false, text: err.message });
      setRecords([]);
    } finally {
      setBusy(false);
    }
  }, [user.username]);

  useEffect(() => {
    loadDigital();
  }, [loadDigital]);

  async function handleCancel(id) {
    setBusy(true);
    try {
      await api.cancelReservation(id);
      setNotice({ ok: true, text: 'Digital reservation cancelled.' });
      loadDigital();
    } catch (err) {
      setNotice({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="digital-container">
      <div className="digital-header">
        <div>
          <h2>Digital Resource Vault & Reservations</h2>
          <p className="subtitle">
            E-Book access sessions, download authorization tokens, and physical book reservation queues.
          </p>
        </div>
        <div className="lb-badge" title="Demonstrating @LoadBalanced RestClient across Eureka catalog service">
          Load Balanced via Eureka: <strong>catalog-service</strong>
        </div>
      </div>

      {notice && <p className={notice.ok ? 'note ok' : 'note err'}>{notice.text}</p>}

      <section className="panel">
        <div className="panel-head">
          <h3>Your Digital Passes & Reservations</h3>
          <button className="link" onClick={loadDigital} disabled={busy}>
            Refresh
          </button>
        </div>

        {records.length === 0 ? (
          <p className="empty">No digital access records yet. Click "Read Digital E-Book" in the catalog to generate a pass.</p>
        ) : (
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Resource</th>
                  <th>Type</th>
                  <th>Auth Token</th>
                  <th>Issued</th>
                  <th>Valid Until</th>
                  <th>Status</th>
                  <th>Service Host Handled</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {records.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <strong>{r.resourceTitle}</strong>
                    </td>
                    <td>
                      <span className="type-badge">{r.accessType}</span>
                    </td>
                    <td className="mono small">{r.downloadToken}</td>
                    <td>{when(r.grantedAt)}</td>
                    <td>{when(r.expiresAt)}</td>
                    <td>
                      <span className={`status-pill status-${r.status.toLowerCase()}`}>
                        {r.status}
                      </span>
                    </td>
                    <td className="small muted">{r.catalogServiceHostHandled || 'http://catalog-service'}</td>
                    <td>
                      {r.status === 'ACTIVE' && r.accessType === 'HOLD_RESERVATION' ? (
                        <button className="link err" onClick={() => handleCancel(r.id)} disabled={busy}>
                          Cancel Hold
                        </button>
                      ) : (
                        <span className="small muted">Active Session</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

/* -------------------------------------------------------------
 * 5. Librarian Admin View (Catalog CRUD Operations)
 * ------------------------------------------------------------- */
const blankBook = {
  isbn: '',
  title: '',
  author: '',
  publisher: '',
  edition: '1st Edition',
  category: 'Computer Science',
  resourceType: 'BOOK',
  totalCopies: 5,
  shelfLocation: 'Floor 2 - Shelf CS-01',
  digitalAccessUrl: 'https://library.edu/digital/resource',
  description: '',
};

function CatalogAdminView({ onCatalogChanged }) {
  const [books, setBooks] = useState([]);
  const [form, setForm] = useState(blankBook);
  const [editingId, setEditingId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);

  const loadAll = useCallback(async () => {
    setBusy(true);
    try {
      const data = await api.getCatalog();
      setBooks(data);
    } catch (err) {
      setNotice({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function saveBook(e) {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      if (editingId) {
        await api.updateBook(editingId, { ...form, availableCopies: form.totalCopies });
        setNotice({ ok: true, text: `Resource "${form.title}" updated successfully.` });
        setEditingId(null);
      } else {
        await api.addBook({ ...form, availableCopies: form.totalCopies });
        setNotice({ ok: true, text: `Resource "${form.title}" added to academic catalog!` });
      }
      setForm(blankBook);
      loadAll();
      if (onCatalogChanged) onCatalogChanged();
    } catch (err) {
      setNotice({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  }

  function startEdit(b) {
    setEditingId(b.id);
    setForm({
      isbn: b.isbn || '',
      title: b.title || '',
      author: b.author || '',
      publisher: b.publisher || '',
      edition: b.edition || '1st Edition',
      category: b.category || 'Computer Science',
      resourceType: b.resourceType || 'BOOK',
      totalCopies: b.totalCopies || 5,
      shelfLocation: b.shelfLocation || '',
      digitalAccessUrl: b.digitalAccessUrl || '',
      description: b.description || '',
    });
  }

  async function handleDelete(id) {
    if (!window.confirm('Are you sure you want to retire and remove this resource from the catalog?')) return;
    setBusy(true);
    try {
      await api.deleteBook(id);
      setNotice({ ok: true, text: 'Resource deleted from catalog.' });
      loadAll();
      if (onCatalogChanged) onCatalogChanged();
    } catch (err) {
      setNotice({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin-container">
      <h2>Catalog Management & Inventory Administration</h2>
      <p className="subtitle">Librarian role CRUD operations on institutional academic resources.</p>

      {notice && <p className={notice.ok ? 'note ok' : 'note err'}>{notice.text}</p>}

      <section className="panel">
        <h3>{editingId ? `Edit Academic Resource (#${editingId})` : 'Add New Academic Resource'}</h3>
        <form className="admin-form" onSubmit={saveBook}>
          <label>
            ISBN
            <input
              value={form.isbn}
              onChange={(e) => setForm({ ...form, isbn: e.target.value })}
              placeholder="e.g., 978-0134685991"
              required
            />
          </label>

          <label>
            Resource Title
            <input
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g., Cloud Computing & Microservices"
              required
            />
          </label>

          <label>
            Author(s)
            <input
              value={form.author}
              onChange={(e) => setForm({ ...form, author: e.target.value })}
              placeholder="e.g., Thomas Erl"
              required
            />
          </label>

          <label>
            Publisher
            <input
              value={form.publisher}
              onChange={(e) => setForm({ ...form, publisher: e.target.value })}
              placeholder="e.g., Pearson / MIT Press"
            />
          </label>

          <label>
            Edition
            <input
              value={form.edition}
              onChange={(e) => setForm({ ...form, edition: e.target.value })}
              placeholder="e.g., 2nd Edition"
            />
          </label>

          <label>
            Academic Discipline
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
            >
              <option value="Computer Science">Computer Science</option>
              <option value="Distributed Systems">Distributed Systems</option>
              <option value="Software Engineering">Software Engineering</option>
              <option value="Artificial Intelligence">Artificial Intelligence</option>
              <option value="Electrical Engineering">Electrical Engineering</option>
              <option value="Software Architecture">Software Architecture</option>
              <option value="Biotechnology">Biotechnology</option>
              <option value="Mathematics">Mathematics</option>
            </select>
          </label>

          <label>
            Resource Format
            <select
              value={form.resourceType}
              onChange={(e) => setForm({ ...form, resourceType: e.target.value })}
            >
              <option value="BOOK">Physical Book</option>
              <option value="EBOOK">E-Book</option>
              <option value="JOURNAL">Academic Journal</option>
              <option value="CONFERENCE_PAPER">Conference Proceedings</option>
            </select>
          </label>

          <label>
            Total Copies
            <input
              type="number"
              min="1"
              value={form.totalCopies}
              onChange={(e) => setForm({ ...form, totalCopies: Number(e.target.value) })}
              required
            />
          </label>

          <label>
            Shelf Location
            <input
              value={form.shelfLocation}
              onChange={(e) => setForm({ ...form, shelfLocation: e.target.value })}
              placeholder="e.g., Floor 3 - Shelf DS-04"
            />
          </label>

          <label className="wide-field">
            Digital Access URL
            <input
              value={form.digitalAccessUrl}
              onChange={(e) => setForm({ ...form, digitalAccessUrl: e.target.value })}
              placeholder="e.g., https://library.edu/digital/resource"
            />
          </label>

          <label className="wide-field">
            Abstract / Description
            <textarea
              rows="2"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Brief course description and academic subject coverage..."
            />
          </label>

          <div className="form-buttons wide-field">
            <button className="primary" disabled={busy}>
              {editingId ? 'Save Changes' : 'Add to Catalog'}
            </button>
            {editingId && (
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  setEditingId(null);
                  setForm(blankBook);
                }}
              >
                Cancel Edit
              </button>
            )}
          </div>
        </form>
      </section>

      <section className="panel">
        <div className="panel-head">
          <h3>Catalog Registry ({books.length} items)</h3>
          <button className="link" onClick={loadAll} disabled={busy}>
            Refresh Table
          </button>
        </div>

        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>ISBN</th>
                <th>Title & Author</th>
                <th>Category</th>
                <th>Format</th>
                <th>Copies (Avail / Tot)</th>
                <th>Shelf</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {books.map((b) => (
                <tr key={b.id}>
                  <td className="mono small">{b.isbn}</td>
                  <td>
                    <strong>{b.title}</strong>
                    <div className="small muted">{b.author}</div>
                  </td>
                  <td>{b.category}</td>
                  <td>
                    <span className="type-badge small">{b.resourceType}</span>
                  </td>
                  <td>
                    {b.availableCopies} / {b.totalCopies}
                  </td>
                  <td>{b.shelfLocation}</td>
                  <td>
                    <div className="table-actions">
                      <button className="btn-edit" onClick={() => startEdit(b)}>
                        Edit
                      </button>
                      <button className="btn-delete" onClick={() => handleDelete(b.id)}>
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

/* -------------------------------------------------------------
 * 6. Main Application Shell
 * ------------------------------------------------------------- */
export default function App() {
  const [user, setUser] = useState(() => {
    const raw = localStorage.getItem('user_profile');
    try {
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  const [tab, setTab] = useState('catalog');

  function handleLogin(profile) {
    localStorage.setItem('user_profile', JSON.stringify(profile));
    localStorage.setItem('user', profile.username);
    localStorage.setItem('jwt', profile.jwt);
    setUser(profile);
  }

  function handleLogout() {
    localStorage.removeItem('user_profile');
    localStorage.removeItem('user');
    localStorage.removeItem('jwt');
    setUser(null);
  }

  if (!user) {
    return <Auth onLogin={handleLogin} />;
  }

  const tabs = [
    ['catalog', 'Academic Catalog'],
    ['loans', 'Circulation & My Loans'],
    ['digital', 'Digital Vault & Reservations'],
  ];

  // Librarians have exclusive access to Catalog Inventory Admin
  if (user.role === 3) {
    tabs.push(['admin', 'Inventory Admin (CRUD)']);
  }

  return (
    <div className="shell">
      <header className="top-nav">
        <div className="brand">
          <div className="brand-logo">📚</div>
          <div>
            <h1>Academic E-Library & Circulation System</h1>
            <span className="brand-sub">Enterprise Microservices Architecture (Eureka + Gateway + Feign + LoadBalancer)</span>
          </div>
        </div>

        <div className="user-profile">
          <div className="user-details">
            <span className="user-name">{user.fullName || user.username}</span>
            <div className="user-meta">
              <span className={`role-pill role-${user.role}`}>
                {roleNames[user.role] || 'Student'}
              </span>
              <span className="dept-tag">{user.department}</span>
            </div>
          </div>
          <button className="logout-btn" onClick={handleLogout}>
            Sign Out
          </button>
        </div>
      </header>

      <nav className="main-tabs" role="tablist">
        {tabs.map(([k, label]) => (
          <button
            key={k}
            role="tab"
            aria-selected={tab === k}
            className={`tab-btn ${tab === k ? 'active' : ''}`}
            onClick={() => setTab(k)}
          >
            {label}
          </button>
        ))}
      </nav>

      <main className="main-content">
        {tab === 'catalog' && <CatalogView user={user} onActionSuccess={() => {}} />}
        {tab === 'loans' && <CirculationView user={user} onActionSuccess={() => {}} />}
        {tab === 'digital' && <DigitalVaultView user={user} />}
        {tab === 'admin' && <CatalogAdminView onCatalogChanged={() => {}} />}
      </main>

      <footer className="footer">
        <p>Enterprise Academic E-Library & Digital Resource Circulation System • Service-Oriented Architecture</p>
        <p className="footer-micro">
          Microservices: <code>user-service (2029)</code> | <code>catalog-service (8081)</code> | <code>circulation-service (8082)</code> | <code>digital-resource-service (8083)</code> | <code>api-gateway (8080)</code> | <code>eureka-server (8777)</code>
        </p>
      </footer>
    </div>
  );
}
