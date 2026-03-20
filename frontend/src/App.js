// src/App.js — Connected to real MySQL backend via API
import React, { useState, useEffect, createContext, useContext } from 'react';
import axios from 'axios';

// ══════════════════════════════════════════════════════════════
//  API INSTANCE
// ══════════════════════════════════════════════════════════════
const API = axios.create({ baseURL: '/api' });

API.interceptors.request.use(cfg => {
  const token = localStorage.getItem('lms_token');
  if (token) cfg.headers.Authorization = `Bearer ${token}`;
  return cfg;
});

API.interceptors.response.use(
  res => res,
  err => {
    if (err.response?.status === 401) {
      localStorage.removeItem('lms_token');
      window.location.reload();
    }
    return Promise.reject(err);
  }
);

// ══════════════════════════════════════════════════════════════
//  AUTH CONTEXT
// ══════════════════════════════════════════════════════════════
const AuthCtx = createContext(null);
const useAuth = () => useContext(AuthCtx);

// ══════════════════════════════════════════════════════════════
//  NEPAL PHONE VALIDATION
// ══════════════════════════════════════════════════════════════
const NEPAL_PREFIXES = ['980','981','982','984','985','986','974','975','961','962','972','963','988'];
function validateNepalPhone(phone) {
  const clean = phone.replace(/\s/g,'');
  if (!/^\d{10}$/.test(clean)) return 'Phone must be exactly 10 digits';
  if (!NEPAL_PREFIXES.includes(clean.substring(0,3)))
    return 'Invalid Nepal number. Must start with 980, 981, 984, 985, 986 etc.';
  return null;
}

// ══════════════════════════════════════════════════════════════
//  STYLES
// ══════════════════════════════════════════════════════════════
const css = `
  @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;600;700&family=DM+Sans:wght@300;400;500;600&display=swap');
  *,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
  :root{
    --ink:#1a1a2e;--ink2:#16213e;--gold:#e8b84b;--gold2:#f5d07a;
    --bg:#f4f0e8;--card:#ffffff;--muted:#7a7a8c;
    --success:#2ecc71;--danger:#e74c3c;--warning:#f39c12;--border:#e5e0d5;
    --shadow:0 4px 24px rgba(26,26,46,.10);--shadow-lg:0 12px 48px rgba(26,26,46,.15);
    --radius:12px;
  }
  body{font-family:'DM Sans',sans-serif;background:var(--bg);color:var(--ink);min-height:100vh}
  .app{display:flex;min-height:100vh}
  .sidebar{width:260px;min-height:100vh;background:var(--ink2);display:flex;flex-direction:column;
    position:fixed;top:0;left:0;z-index:100;box-shadow:4px 0 20px rgba(0,0,0,.2)}
  .sidebar-logo{padding:26px 22px 18px;border-bottom:1px solid rgba(255,255,255,.08)}
  .sidebar-logo h1{font-family:'Playfair Display',serif;font-size:1.35rem;color:#fff}
  .sidebar-logo h1 span{color:var(--gold)}
  .sidebar-logo p{color:rgba(255,255,255,.35);font-size:.7rem;margin-top:2px}
  .sidebar-nav{flex:1;padding:14px 10px}
  .nav-section{font-size:.62rem;color:rgba(255,255,255,.28);text-transform:uppercase;letter-spacing:.12em;padding:14px 12px 5px}
  .nav-item{display:flex;align-items:center;gap:10px;padding:10px 13px;border-radius:8px;
    color:rgba(255,255,255,.58);font-size:.86rem;cursor:pointer;transition:all .2s;
    margin-bottom:2px;border:none;background:none;width:100%;text-align:left}
  .nav-item:hover{background:rgba(255,255,255,.07);color:#fff}
  .nav-item.active{background:var(--gold);color:var(--ink);font-weight:600}
  .sidebar-footer{padding:18px 22px;border-top:1px solid rgba(255,255,255,.08)}
  .user-chip{display:flex;align-items:center;gap:10px;cursor:pointer;padding:8px;border-radius:8px;transition:background .2s}
  .user-chip:hover{background:rgba(255,255,255,.07)}
  .avatar{width:34px;height:34px;border-radius:50%;background:var(--gold);display:flex;align-items:center;
    justify-content:center;font-weight:700;color:var(--ink);font-size:.85rem;flex-shrink:0}
  .user-chip-name{color:#fff;font-size:.83rem;font-weight:500}
  .user-chip-role{color:rgba(255,255,255,.38);font-size:.68rem}
  .main{margin-left:260px;flex:1}
  .topbar{background:var(--card);border-bottom:1px solid var(--border);padding:14px 28px;
    display:flex;align-items:center;justify-content:space-between;
    position:sticky;top:0;z-index:50;box-shadow:0 2px 8px rgba(0,0,0,.05)}
  .topbar h2{font-family:'Playfair Display',serif;font-size:1.4rem;color:var(--ink)}
  .page-content{padding:28px}
  /* AUTH */
  .auth-page{min-height:100vh;display:flex;align-items:center;justify-content:center;
    background:linear-gradient(135deg,var(--ink) 0%,var(--ink2) 60%,#0f3460 100%)}
  .auth-card{background:rgba(255,255,255,.97);border-radius:20px;padding:44px;
    width:100%;max-width:460px;box-shadow:0 40px 80px rgba(0,0,0,.3)}
  .auth-logo{text-align:center;margin-bottom:24px}
  .auth-logo .ico{font-size:2.6rem}
  .auth-logo h1{font-family:'Playfair Display',serif;font-size:1.9rem;color:var(--ink)}
  .auth-logo h1 span{color:var(--gold)}
  .auth-logo p{color:var(--muted);font-size:.85rem;margin-top:3px}
  .nepal-badge{display:inline-flex;align-items:center;gap:5px;background:rgba(220,36,31,.08);
    border:1px solid rgba(220,36,31,.2);border-radius:20px;padding:4px 12px;
    font-size:.75rem;color:#c0392b;font-weight:600;margin-top:6px}
  .auth-tabs{display:flex;background:var(--bg);border-radius:10px;padding:4px;margin-bottom:20px;margin-top:16px}
  .auth-tab{flex:1;padding:9px;border-radius:8px;border:none;background:none;
    font-family:'DM Sans',sans-serif;font-size:.88rem;cursor:pointer;color:var(--muted);transition:all .2s}
  .auth-tab.active{background:var(--card);color:var(--ink);font-weight:600;box-shadow:var(--shadow)}
  /* FORM */
  .form-group{margin-bottom:14px}
  .form-label{display:block;font-size:.77rem;font-weight:600;color:var(--ink);margin-bottom:5px}
  .form-label .req{color:var(--danger)}
  .form-input{width:100%;padding:10px 14px;border:1.5px solid var(--border);border-radius:8px;
    font-family:'DM Sans',sans-serif;font-size:.88rem;color:var(--ink);outline:none;transition:border .2s}
  .form-input:focus{border-color:var(--gold);box-shadow:0 0 0 3px rgba(232,184,75,.15)}
  .form-row{display:grid;grid-template-columns:1fr 1fr;gap:12px}
  .phone-wrap{display:flex}
  .phone-prefix{padding:10px 12px;background:var(--bg);border:1.5px solid var(--border);
    border-right:none;border-radius:8px 0 0 8px;font-size:.85rem;color:var(--muted);
    display:flex;align-items:center;white-space:nowrap;font-weight:600}
  .phone-wrap .form-input{border-radius:0 8px 8px 0}
  .field-msg{font-size:.73rem;margin-top:4px;display:flex;align-items:center;gap:4px}
  .field-err{color:var(--danger)}
  .field-ok{color:var(--success)}
  /* BUTTONS */
  .btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;
    padding:10px 20px;border-radius:8px;border:none;cursor:pointer;
    font-family:'DM Sans',sans-serif;font-size:.87rem;font-weight:600;transition:all .2s;white-space:nowrap}
  .btn-primary{background:var(--ink);color:#fff}
  .btn-primary:hover:not(:disabled){background:#0f3460;transform:translateY(-1px)}
  .btn-primary:disabled{background:#aaa;cursor:not-allowed}
  .btn-gold{background:var(--gold);color:var(--ink)}
  .btn-gold:hover{background:var(--gold2)}
  .btn-outline{background:none;border:1.5px solid var(--border);color:var(--ink)}
  .btn-outline:hover{border-color:var(--gold);background:rgba(232,184,75,.08)}
  .btn-danger{background:var(--danger);color:#fff}
  .btn-success{background:var(--success);color:#fff}
  .btn-sm{padding:6px 13px;font-size:.77rem}
  .btn-full{width:100%}
  .btn-lg{padding:13px 26px;font-size:.95rem}
  /* CARDS */
  .card{background:var(--card);border-radius:var(--radius);box-shadow:var(--shadow);border:1px solid var(--border);overflow:hidden}
  .card-header{padding:16px 20px;border-bottom:1px solid var(--border);display:flex;align-items:center;justify-content:space-between}
  .card-header h3{font-family:'Playfair Display',serif;font-size:1rem}
  .card-body{padding:20px}
  /* STATS */
  .stats-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:16px;margin-bottom:22px}
  .stat-card{background:var(--card);border-radius:var(--radius);padding:20px;box-shadow:var(--shadow);
    border:1px solid var(--border);position:relative;overflow:hidden}
  .stat-icon{position:absolute;right:14px;top:50%;transform:translateY(-50%);font-size:2.4rem;opacity:.07}
  .stat-label{font-size:.7rem;color:var(--muted);text-transform:uppercase;letter-spacing:.06em;font-weight:600}
  .stat-value{font-family:'Playfair Display',serif;font-size:1.9rem;font-weight:700;color:var(--ink);margin-top:3px}
  .stat-sub{font-size:.7rem;color:var(--success);margin-top:2px}
  /* BOOKS */
  .book-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:18px}
  .book-card{background:var(--card);border-radius:var(--radius);overflow:hidden;box-shadow:var(--shadow);
    border:1px solid var(--border);transition:all .25s;display:flex;flex-direction:column}
  .book-card:hover{transform:translateY(-4px);box-shadow:var(--shadow-lg)}
  .book-cover{height:150px;background:linear-gradient(135deg,#e8e0d5,#d4c9b8);
    display:flex;align-items:center;justify-content:center;position:relative;overflow:hidden}
  .book-cover img{width:100%;height:100%;object-fit:cover}
  .avail-badge{position:absolute;top:7px;right:7px;background:rgba(0,0,0,.7);color:#fff;
    font-size:.66rem;padding:2px 7px;border-radius:20px;font-weight:600}
  .avail-badge.out{background:rgba(231,76,60,.85)}
  .book-info{padding:13px;flex:1;display:flex;flex-direction:column}
  .book-title{font-weight:600;font-size:.88rem;color:var(--ink);line-height:1.3;margin-bottom:3px}
  .book-author{font-size:.74rem;color:var(--muted);margin-bottom:6px}
  .book-cat{display:inline-block;background:rgba(232,184,75,.15);color:var(--ink);
    font-size:.66rem;padding:2px 7px;border-radius:20px;font-weight:600;margin-bottom:8px}
  .book-desc{font-size:.72rem;color:var(--muted);line-height:1.4;flex:1;margin-bottom:8px}
  .book-actions{display:flex;gap:6px;margin-top:auto}
  /* FILTERS */
  .filters{display:flex;gap:10px;margin-bottom:18px;flex-wrap:wrap;align-items:center}
  .search-wrap{position:relative;flex:1;min-width:180px}
  .search-wrap input{padding-left:36px}
  .search-ico{position:absolute;left:11px;top:50%;transform:translateY(-50%);color:var(--muted)}
  .filter-select{padding:9px 12px;border:1.5px solid var(--border);border-radius:8px;
    background:var(--card);font-family:'DM Sans',sans-serif;font-size:.83rem;color:var(--ink);outline:none;cursor:pointer}
  /* TABLE */
  .table-wrap{overflow-x:auto}
  table{width:100%;border-collapse:collapse;font-size:.82rem}
  th{background:var(--bg);padding:10px 13px;text-align:left;font-size:.7rem;text-transform:uppercase;
    letter-spacing:.06em;color:var(--muted);font-weight:600;border-bottom:2px solid var(--border);white-space:nowrap}
  td{padding:10px 13px;border-bottom:1px solid var(--border);color:var(--ink)}
  tr:last-child td{border-bottom:none}
  tr:hover td{background:rgba(232,184,75,.04)}
  /* BADGES */
  .badge{display:inline-block;padding:3px 9px;border-radius:20px;font-size:.68rem;font-weight:700;text-transform:uppercase;letter-spacing:.04em}
  .badge-success{background:rgba(46,204,113,.15);color:#1a8a4a}
  .badge-danger{background:rgba(231,76,60,.15);color:#c0392b}
  .badge-warning{background:rgba(243,156,18,.15);color:#d35400}
  .badge-info{background:rgba(52,152,219,.15);color:#1a6fa3}
  .badge-admin{background:rgba(155,89,182,.15);color:#7d3c98}
  /* MODAL */
  .modal-backdrop{position:fixed;inset:0;background:rgba(26,26,46,.55);z-index:200;
    display:flex;align-items:center;justify-content:center;padding:20px;backdrop-filter:blur(4px)}
  .modal{background:var(--card);border-radius:16px;width:100%;max-width:500px;
    box-shadow:0 40px 80px rgba(0,0,0,.25);max-height:90vh;overflow-y:auto}
  .modal-header{padding:18px 24px;border-bottom:1px solid var(--border);display:flex;align-items:center;justify-content:space-between}
  .modal-header h3{font-family:'Playfair Display',serif;font-size:1.1rem}
  .modal-body{padding:24px}
  .modal-footer{padding:16px 24px;border-top:1px solid var(--border);display:flex;gap:10px;justify-content:flex-end}
  /* ALERTS & TOAST */
  .alert{padding:11px 15px;border-radius:8px;font-size:.82rem;margin-bottom:14px;display:flex;align-items:center;gap:8px}
  .alert-error{background:rgba(231,76,60,.1);color:#c0392b;border:1px solid rgba(231,76,60,.2)}
  .alert-success{background:rgba(46,204,113,.1);color:#1a8a4a;border:1px solid rgba(46,204,113,.2)}
  .alert-info{background:rgba(232,184,75,.1);color:#7a5c00;border:1px solid rgba(232,184,75,.3)}
  .toast{position:fixed;top:20px;right:20px;padding:12px 18px;border-radius:10px;font-size:.83rem;
    z-index:500;display:flex;align-items:center;gap:8px;box-shadow:var(--shadow-lg);
    animation:slideIn .3s ease;max-width:320px;color:#fff}
  .toast-success{background:#1a8a4a}
  .toast-error{background:var(--danger)}
  .toast-info{background:var(--ink)}
  @keyframes slideIn{from{transform:translateX(20px);opacity:0}to{transform:none;opacity:1}}
  @keyframes fadeUp{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
  .fade-up{animation:fadeUp .3s ease forwards}
  /* LOADING */
  .spinner{display:inline-block;width:18px;height:18px;border:2px solid rgba(255,255,255,.3);
    border-top-color:#fff;border-radius:50%;animation:spin .7s linear infinite}
  @keyframes spin{to{transform:rotate(360deg)}}
  .loading-page{display:flex;align-items:center;justify-content:center;min-height:200px;
    flex-direction:column;gap:12px;color:var(--muted)}
  /* MISC */
  .empty{text-align:center;padding:48px 24px;color:var(--muted)}
  .empty-icon{font-size:3rem;margin-bottom:10px}
  .two-col{display:grid;grid-template-columns:2fr 1fr;gap:18px}
  .bar-chart{display:flex;flex-direction:column;gap:10px}
  .bar-row{display:flex;align-items:center;gap:10px;font-size:.78rem}
  .bar-label{width:90px;text-align:right;color:var(--muted);font-size:.73rem;white-space:nowrap}
  .bar-track{flex:1;height:7px;background:var(--bg);border-radius:4px;overflow:hidden}
  .bar-fill{height:100%;background:var(--gold);border-radius:4px;transition:width .8s}
  .bar-count{width:24px;font-weight:600}
  ::-webkit-scrollbar{width:5px}
  ::-webkit-scrollbar-thumb{background:var(--border);border-radius:4px}
  @media(max-width:768px){.sidebar{display:none}.main{margin-left:0}.two-col{grid-template-columns:1fr}.form-row{grid-template-columns:1fr}}
`;

// ══════════════════════════════════════════════════════════════
//  TOAST
// ══════════════════════════════════════════════════════════════
let toastTimeout;
function showToast(msg, type = 'success') {
  const existing = document.getElementById('app-toast');
  if (existing) existing.remove();
  const t = document.createElement('div');
  t.id = 'app-toast';
  t.className = `toast toast-${type}`;
  t.textContent = msg;
  document.body.appendChild(t);
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => t.remove(), 3500);
}

// ══════════════════════════════════════════════════════════════
//  BADGE COMPONENT
// ══════════════════════════════════════════════════════════════
const Badge = ({ status }) => {
  const map = { borrowed:'badge-info', returned:'badge-success', overdue:'badge-danger', member:'badge-info', admin:'badge-admin' };
  return <span className={`badge ${map[status] || 'badge-info'}`}>{status}</span>;
};

// ══════════════════════════════════════════════════════════════
//  AUTH PAGE — connected to real API
// ══════════════════════════════════════════════════════════════
const AuthPage = ({ onAuth }) => {
  const [tab, setTab]       = useState('login');
  const [loading, setLoading] = useState(false);

  // Login state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPass,  setLoginPass]  = useState('');
  const [loginErr,   setLoginErr]   = useState('');

  // Register state
  const [reg, setReg] = useState({ full_name:'', username:'', email:'', phone:'', password:'', confirm:'' });
  const [regErrs, setRegErrs] = useState({});
  const [regErr,  setRegErr]  = useState('');

  const setR = (k, v) => setReg(p => ({ ...p, [k]: v }));

  // ── Login ──
  const doLogin = async () => {
    setLoginErr('');
    if (!loginEmail || !loginPass) { setLoginErr('Please fill all fields'); return; }
    setLoading(true);
    try {
      const { data } = await API.post('/auth/login', { email: loginEmail, password: loginPass });
      localStorage.setItem('lms_token', data.token);
      onAuth(data.user);
      showToast('🙏 Namaste, ' + data.user.full_name + '!', 'success');
    } catch (err) {
      setLoginErr(err.response?.data?.message || 'Login failed. Check your credentials.');
    } finally { setLoading(false); }
  };

  // ── Register ──
  const validateReg = () => {
    const errs = {};
    if (!reg.full_name.trim())  errs.full_name = 'Full name is required';
    if (!reg.username.trim())   errs.username  = 'Username is required';
    else if (!/^[a-z0-9_]{3,50}$/.test(reg.username)) errs.username = 'Only lowercase, numbers, underscore (min 3)';
    if (!reg.email.trim())      errs.email    = 'Email is required';
    const phoneErr = validateNepalPhone(reg.phone);
    if (phoneErr)               errs.phone    = phoneErr;
    if (!reg.password)          errs.password = 'Password required (min 6 chars)';
    else if (reg.password.length < 6) errs.password = 'Minimum 6 characters';
    if (reg.password !== reg.confirm) errs.confirm = 'Passwords do not match';
    setRegErrs(errs);
    return Object.keys(errs).length === 0;
  };

  const doRegister = async () => {
    setRegErr('');
    if (!validateReg()) return;
    setLoading(true);
    try {
      const { data } = await API.post('/auth/register', {
        full_name: reg.full_name, username: reg.username,
        email: reg.email, phone: reg.phone, password: reg.password
      });
      localStorage.setItem('lms_token', data.token);
      onAuth(data.user);
      showToast('🎉 Account created! Welcome, ' + data.user.full_name, 'success');
    } catch (err) {
      setRegErr(err.response?.data?.message || 'Registration failed.');
    } finally { setLoading(false); }
  };

  return (
    <div className="auth-page">
      <div className="auth-card fade-up">
        <div className="auth-logo">
          <div className="ico">📚</div>
          <h1>Library<span>MS</span></h1>
          <p>Online Library Management System</p>
          <div className="nepal-badge">🇳🇵 Nepal Edition</div>
        </div>

        <div className="auth-tabs">
          <button className={`auth-tab${tab==='login'?' active':''}`} onClick={()=>setTab('login')}>Sign In</button>
          <button className={`auth-tab${tab==='register'?' active':''}`} onClick={()=>setTab('register')}>Register</button>
        </div>

        {tab === 'login' ? (
          <>
            {loginErr && <div className="alert alert-error">⚠️ {loginErr}</div>}
            <div className="form-group">
              <label className="form-label">Email Address</label>
              <input className="form-input" type="email" placeholder="tapai@example.com"
                value={loginEmail} onChange={e=>setLoginEmail(e.target.value)}
                onKeyDown={e=>e.key==='Enter'&&doLogin()} />
            </div>
            <div className="form-group">
              <label className="form-label">Password</label>
              <input className="form-input" type="password" placeholder="••••••••"
                value={loginPass} onChange={e=>setLoginPass(e.target.value)}
                onKeyDown={e=>e.key==='Enter'&&doLogin()} />
            </div>
            <button className="btn btn-primary btn-full btn-lg" onClick={doLogin} disabled={loading}>
              {loading ? <><span className="spinner"/>&nbsp;Signing in…</> : '→ Sign In'}
            </button>
          </>
        ) : (
          <>
            {regErr && <div className="alert alert-error">⚠️ {regErr}</div>}
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Full Name <span className="req" style={{color:'var(--danger)'}}>*</span></label>
                <input className="form-input" placeholder="Ram Bahadur Thapa"
                  value={reg.full_name} onChange={e=>setR('full_name',e.target.value)} />
                {regErrs.full_name && <div className="field-msg field-err">⚠️ {regErrs.full_name}</div>}
              </div>
              <div className="form-group">
                <label className="form-label">Username <span className="req" style={{color:'var(--danger)'}}>*</span></label>
                <input className="form-input" placeholder="ram_thapa"
                  value={reg.username} onChange={e=>setR('username',e.target.value.toLowerCase())} />
                {regErrs.username && <div className="field-msg field-err">⚠️ {regErrs.username}</div>}
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Email <span className="req" style={{color:'var(--danger)'}}>*</span></label>
              <input className="form-input" type="email" placeholder="ram@example.com"
                value={reg.email} onChange={e=>setR('email',e.target.value)} />
              {regErrs.email && <div className="field-msg field-err">⚠️ {regErrs.email}</div>}
            </div>
            <div className="form-group">
              <label className="form-label">Phone <span className="req" style={{color:'var(--danger)'}}>*</span>
                <span style={{color:'var(--muted)',fontWeight:400}}> (Nepal only)</span>
              </label>
              <div className="phone-wrap">
                <div className="phone-prefix">🇳🇵 +977</div>
                <input className="form-input" placeholder="98XXXXXXXX" maxLength="10"
                  value={reg.phone} onChange={e=>setR('phone',e.target.value.replace(/\D/g,''))} />
              </div>
              {regErrs.phone && <div className="field-msg field-err">⚠️ {regErrs.phone}</div>}
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Password <span className="req" style={{color:'var(--danger)'}}>*</span></label>
                <input className="form-input" type="password" placeholder="Min 6 chars"
                  value={reg.password} onChange={e=>setR('password',e.target.value)} />
                {regErrs.password && <div className="field-msg field-err">⚠️ {regErrs.password}</div>}
              </div>
              <div className="form-group">
                <label className="form-label">Confirm Password <span className="req" style={{color:'var(--danger)'}}>*</span></label>
                <input className="form-input" type="password" placeholder="Re-enter"
                  value={reg.confirm} onChange={e=>setR('confirm',e.target.value)} />
                {regErrs.confirm && <div className="field-msg field-err">⚠️ {regErrs.confirm}</div>}
              </div>
            </div>
            <button className="btn btn-primary btn-full btn-lg" onClick={doRegister} disabled={loading}>
              {loading ? <><span className="spinner"/>&nbsp;Creating…</> : '→ Create Account'}
            </button>
          </>
        )}
      </div>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
//  DASHBOARD PAGE — real API data
// ══════════════════════════════════════════════════════════════
const DashboardPage = ({ user }) => {
  const [stats,   setStats]   = useState(null);
  const [recent,  setRecent]  = useState([]);
  const [catData, setCatData] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const [statsRes, catRes] = await Promise.all([
          user.role === 'admin' ? API.get('/borrow/stats') : Promise.resolve(null),
          API.get('/books/stats/categories'),
        ]);
        if (statsRes) {
          setStats(statsRes.data.stats);
          setRecent(statsRes.data.topBooks || []);
        }
        setCatData(catRes.data.data || []);
      } catch (e) { console.error(e); }
      finally { setLoading(false); }
    };
    load();
  }, [user.role]);

  if (loading) return <div className="loading-page"><div className="spinner" style={{borderTopColor:'var(--gold)'}}/><span>Loading dashboard…</span></div>;

  const maxCat = Math.max(...catData.map(c => c.book_count || 0), 1);

  return (
    <div className="fade-up">
      <div className="stats-grid">
        {[
          { label:'Total Books',    value: catData.reduce((s,c)=>s+(c.book_count||0),0), icon:'📚' },
          { label:'Active Borrows', value: stats?.active_borrows ?? '—',                  icon:'📖' },
          { label:'Overdue',        value: stats?.overdue_borrows ?? '—',                 icon:'⚠️' },
          { label:'Members',        value: stats?.total_members ?? '—',                   icon:'👥' },
        ].map((s,i) => (
          <div key={i} className="stat-card">
            <div className="stat-icon">{s.icon}</div>
            <div className="stat-label">{s.label}</div>
            <div className="stat-value">{s.value}</div>
          </div>
        ))}
      </div>

      <div className="two-col">
        <div className="card">
          <div className="card-header"><h3>Most Borrowed Books</h3></div>
          {recent.length === 0 ? (
            <div className="empty"><div className="empty-icon">📚</div><p>No borrow data yet</p></div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Book</th><th>Times Borrowed</th></tr></thead>
                <tbody>
                  {recent.map((b,i) => (
                    <tr key={i}>
                      <td style={{fontWeight:500}}>{b.title}</td>
                      <td><span className="badge badge-info">{b.borrow_count}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header"><h3>Books by Category</h3></div>
          <div className="card-body">
            <div className="bar-chart">
              {catData.map((c,i) => (
                <div key={i} className="bar-row">
                  <div className="bar-label">{c.category}</div>
                  <div className="bar-track">
                    <div className="bar-fill" style={{width:`${((c.book_count||0)/maxCat*100).toFixed(0)}%`}}/>
                  </div>
                  <div className="bar-count">{c.book_count}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
//  BOOKS PAGE — real API data
// ══════════════════════════════════════════════════════════════
const BooksPage = ({ user }) => {
  const [books,   setBooks]   = useState([]);
  const [loading, setLoading] = useState(true);
  const [search,  setSearch]  = useState('');
  const [catFilter, setCat]   = useState('');
  const [availOnly, setAvail] = useState(false);
  const [modal,   setModal]   = useState(null);
  const [cats,    setCats]    = useState([]);

  const loadBooks = async () => {
    setLoading(true);
    try {
      const params = {};
      if (search)    params.search      = search;
      if (catFilter) params.category_id = catFilter;
      if (availOnly) params.available   = 'true';
      const res = await API.get('/books', { params });
      setBooks(res.data.data || []);
    } catch (e) { showToast('Failed to load books', 'error'); }
    finally { setLoading(false); }
  };

  useEffect(() => {
    API.get('/users/categories').then(r => setCats(r.data.data || []));
  }, []);

  useEffect(() => { loadBooks(); }, [search, catFilter, availOnly]);

  const handleBorrow = async (book_id, days) => {
    try {
      await API.post('/borrow', { book_id, days });
      showToast('📖 Book borrowed successfully!', 'success');
      loadBooks();
    } catch (e) { showToast(e.response?.data?.message || 'Borrow failed', 'error'); }
  };

  const handleDelete = async (book_id) => {
    if (!window.confirm('Delete this book?')) return;
    try {
      await API.delete(`/books/${book_id}`);
      showToast('Book deleted', 'info');
      loadBooks();
    } catch (e) { showToast(e.response?.data?.message || 'Delete failed', 'error'); }
  };

  const handleSaveBook = async (form) => {
    try {
      if (modal?.book) {
        await API.put(`/books/${modal.book.book_id}`, form);
        showToast('✅ Book updated!', 'success');
      } else {
        await API.post('/books', form);
        showToast('✅ Book added!', 'success');
      }
      loadBooks();
    } catch (e) { showToast(e.response?.data?.message || 'Save failed', 'error'); }
  };

  return (
    <div className="fade-up">
      <div className="filters">
        <div className="search-wrap">
          <span className="search-ico">🔍</span>
          <input className="form-input" placeholder="Search title, author, ISBN…"
            value={search} onChange={e=>setSearch(e.target.value)} />
        </div>
        <select className="filter-select" value={catFilter} onChange={e=>setCat(e.target.value)}>
          <option value="">All Categories</option>
          {cats.map(c => <option key={c.category_id} value={c.category_id}>{c.name}</option>)}
        </select>
        <label style={{display:'flex',alignItems:'center',gap:'6px',cursor:'pointer',fontSize:'.83rem',fontWeight:500}}>
          <input type="checkbox" checked={availOnly} onChange={e=>setAvail(e.target.checked)}
            style={{width:'15px',height:'15px',accentColor:'var(--gold)'}} />
          Available Only
        </label>
        {user?.role === 'admin' && (
          <button className="btn btn-gold" onClick={()=>setModal({type:'add'})}>+ Add Book</button>
        )}
      </div>

      {loading ? (
        <div className="loading-page"><div className="spinner" style={{borderTopColor:'var(--gold)'}}/><span>Loading books…</span></div>
      ) : books.length === 0 ? (
        <div className="empty"><div className="empty-icon">📭</div><h3>No books found</h3></div>
      ) : (
        <div className="book-grid">
          {books.map(b => (
            <div key={b.book_id} className="book-card">
              <div className="book-cover">
                {b.cover_url
                  ? <img src={b.cover_url} alt={b.title} onError={e=>e.target.style.display='none'} />
                  : <span style={{fontSize:'2.5rem'}}>📖</span>
                }
                <span className={`avail-badge${b.available_copies===0?' out':''}`}>
                  {b.available_copies > 0 ? `${b.available_copies} left` : 'Out'}
                </span>
              </div>
              <div className="book-info">
                <div className="book-title">{b.title}</div>
                <div className="book-author">{b.author_name}</div>
                <span className="book-cat">{b.category}</span>
                <div className="book-desc">{b.description?.slice(0,80)}{b.description?.length>80?'…':''}</div>
                <div className="book-actions">
                  {b.available_copies > 0
                    ? <button className="btn btn-gold btn-sm" style={{flex:1}} onClick={()=>setModal({type:'borrow',book:b})}>Borrow</button>
                    : <button className="btn btn-outline btn-sm" style={{flex:1}} disabled>Unavailable</button>
                  }
                  {user?.role === 'admin' && <>
                    <button className="btn btn-outline btn-sm" onClick={()=>setModal({type:'edit',book:b})}>✏️</button>
                    <button className="btn btn-danger btn-sm" onClick={()=>handleDelete(b.book_id)}>🗑</button>
                  </>}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {modal?.type === 'borrow' && (
        <BorrowModal book={modal.book} onClose={()=>setModal(null)} onBorrow={handleBorrow} />
      )}
      {(modal?.type === 'add' || modal?.type === 'edit') && (
        <BookModal book={modal.book||null} categories={cats} onClose={()=>setModal(null)} onSave={handleSaveBook} />
      )}
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
//  MY BORROWS PAGE — real API data
// ══════════════════════════════════════════════════════════════
const MyBorrowsPage = () => {
  const [borrows, setBorrows] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await API.get('/borrow/my');
      setBorrows(res.data.data || []);
    } catch (e) { showToast('Failed to load borrows', 'error'); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const handleReturn = async (borrow_id) => {
    try {
      const res = await API.post(`/borrow/return/${borrow_id}`);
      const fine = res.data.fine_amount;
      showToast(fine > 0 ? `✅ Returned! Fine: Rs. ${fine}` : '✅ Book returned!', 'success');
      load();
    } catch (e) { showToast(e.response?.data?.message || 'Return failed', 'error'); }
  };

  if (loading) return <div className="loading-page"><div className="spinner" style={{borderTopColor:'var(--gold)'}}/></div>;

  return (
    <div className="fade-up">
      <div className="card">
        <div className="card-header">
          <h3>My Borrowed Books</h3>
          <span style={{fontSize:'.78rem',color:'var(--muted)'}}>{borrows.length} records</span>
        </div>
        {borrows.length === 0 ? (
          <div className="empty"><div className="empty-icon">📚</div><h3>No borrows yet</h3><p>Browse books to get started</p></div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Book</th><th>Borrowed</th><th>Due Date</th><th>Returned</th><th>Fine (Rs.)</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                {borrows.map(b => (
                  <tr key={b.borrow_id}>
                    <td><div style={{fontWeight:500}}>{b.title}</div><div style={{fontSize:'.72rem',color:'var(--muted)'}}>{b.author_name}</div></td>
                    <td style={{fontFamily:'monospace',fontSize:'.78rem'}}>{b.borrowed_at?.slice(0,10)}</td>
                    <td style={{fontFamily:'monospace',fontSize:'.78rem'}}>{b.due_date}</td>
                    <td style={{fontFamily:'monospace',fontSize:'.78rem'}}>{b.returned_at?.slice(0,10) || '—'}</td>
                    <td style={{color:b.fine_amount>0?'var(--danger)':'inherit',fontWeight:b.fine_amount>0?600:400}}>
                      {b.fine_amount > 0 ? `Rs. ${b.fine_amount}` : '—'}
                    </td>
                    <td><Badge status={b.status}/></td>
                    <td>
                      {b.status !== 'returned' && (
                        <button className="btn btn-outline btn-sm" onClick={()=>handleReturn(b.borrow_id)}>Return</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
//  ADMIN PAGE — real API data
// ══════════════════════════════════════════════════════════════
const AdminPage = () => {
  const [users,   setUsers]   = useState([]);
  const [borrows, setBorrows] = useState([]);
  const [stats,   setStats]   = useState(null);
  const [loading, setLoading] = useState(true);
  const [tab,     setTab]     = useState('users');
  const [search,  setSearch]  = useState('');

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const [uRes, bRes, sRes] = await Promise.all([
          API.get('/users'),
          API.get('/borrow/all'),
          API.get('/borrow/stats'),
        ]);
        setUsers(uRes.data.data   || []);
        setBorrows(bRes.data.data || []);
        setStats(sRes.data.stats  || null);
      } catch (e) { showToast('Failed to load admin data', 'error'); }
      finally { setLoading(false); }
    };
    load();
  }, []);

  const toggleUser = async (user_id) => {
    try {
      await API.put(`/users/${user_id}/status`);
      setUsers(us => us.map(u => u.user_id === user_id ? {...u, is_active: !u.is_active} : u));
      showToast('User status updated', 'success');
    } catch (e) { showToast('Failed to update user', 'error'); }
  };

  const filtered = users.filter(u => {
    const kw = search.toLowerCase();
    return !kw || u.full_name?.toLowerCase().includes(kw) || u.username?.includes(kw) || u.email?.includes(kw);
  });

  if (loading) return <div className="loading-page"><div className="spinner" style={{borderTopColor:'var(--gold)'}}/><span>Loading admin data…</span></div>;

  return (
    <div className="fade-up">
      <div className="stats-grid" style={{marginBottom:'20px'}}>
        {[
          ['Total Members', stats?.total_members  ?? users.length, '👥'],
          ['Active Borrows',stats?.active_borrows ?? '—',           '📖'],
          ['Overdue',       stats?.overdue_borrows?? '—',           '⚠️'],
          ['Total Books',   stats?.total_books    ?? '—',           '📚'],
        ].map(([l,v,ic]) => (
          <div key={l} className="stat-card">
            <div className="stat-icon">{ic}</div>
            <div className="stat-label">{l}</div>
            <div className="stat-value">{v}</div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div style={{display:'flex',gap:'4px',marginBottom:'18px',background:'var(--bg)',padding:'4px',borderRadius:'10px',width:'fit-content'}}>
        {[['users','👥 Members'],['borrows','📖 Active Borrows']].map(([k,lbl]) => (
          <button key={k} onClick={()=>setTab(k)}
            style={{padding:'8px 18px',borderRadius:'8px',border:'none',cursor:'pointer',
              fontFamily:'inherit',fontSize:'.84rem',fontWeight:tab===k?600:400,
              background:tab===k?'white':'none',color:tab===k?'var(--ink)':'var(--muted)',
              boxShadow:tab===k?'var(--shadow)':'none',transition:'all .2s'}}>
            {lbl}
          </button>
        ))}
      </div>

      {tab === 'users' && (
        <div className="card">
          <div className="card-header">
            <h3>Member Management</h3>
            <input className="form-input" placeholder="Search members…" style={{width:'200px'}}
              value={search} onChange={e=>setSearch(e.target.value)} />
          </div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Member</th><th>Username</th><th>Email</th><th>Phone</th><th>Borrows</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                {filtered.map(u => (
                  <tr key={u.user_id}>
                    <td style={{fontWeight:500}}>{u.full_name}</td>
                    <td style={{fontFamily:'monospace',fontSize:'.79rem'}}>@{u.username}</td>
                    <td style={{fontSize:'.79rem'}}>{u.email}</td>
                    <td style={{fontFamily:'monospace',fontSize:'.78rem'}}>{u.phone ? `+977 ${u.phone}` : '—'}</td>
                    <td style={{textAlign:'center'}}>{u.total_borrows || 0}</td>
                    <td>{u.is_active
                      ? <span className="badge badge-success">Active</span>
                      : <span className="badge badge-danger">Suspended</span>}
                    </td>
                    <td>
                      <button className={`btn btn-sm ${u.is_active?'btn-danger':'btn-success'}`}
                        onClick={()=>toggleUser(u.user_id)}>
                        {u.is_active ? 'Suspend' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'borrows' && (
        <div className="card">
          <div className="card-header"><h3>Active Borrows</h3></div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Book</th><th>Member</th><th>Phone</th><th>Due Date</th><th>Days Overdue</th><th>Status</th></tr></thead>
              <tbody>
                {borrows.length === 0
                  ? <tr><td colSpan="6" style={{textAlign:'center',padding:'32px',color:'var(--muted)'}}>No active borrows</td></tr>
                  : borrows.map(b => (
                    <tr key={b.borrow_id}>
                      <td style={{fontWeight:500,fontSize:'.82rem'}}>{b.book_title || b.title}</td>
                      <td style={{fontSize:'.8rem'}}>{b.borrower}</td>
                      <td style={{fontFamily:'monospace',fontSize:'.77rem'}}>{b.email}</td>
                      <td style={{fontFamily:'monospace',fontSize:'.78rem'}}>{b.due_date}</td>
                      <td style={{textAlign:'center',color:b.days_overdue>0?'var(--danger)':'inherit',fontWeight:b.days_overdue>0?600:400}}>
                        {b.days_overdue > 0 ? `${b.days_overdue} days` : '—'}
                      </td>
                      <td><Badge status={b.status}/></td>
                    </tr>
                  ))
                }
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
//  BORROW MODAL
// ══════════════════════════════════════════════════════════════
const BorrowModal = ({ book, onClose, onBorrow }) => {
  const [days, setDays] = useState(14);
  const due = new Date(Date.now()+days*86400000).toLocaleDateString('en-US',{weekday:'long',year:'numeric',month:'long',day:'numeric'});
  return (
    <div className="modal-backdrop" onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div className="modal fade-up">
        <div className="modal-header"><h3>Borrow Book</h3><button className="btn btn-sm btn-outline" onClick={onClose}>✕</button></div>
        <div className="modal-body">
          <div style={{background:'var(--bg)',borderRadius:'10px',padding:'14px',marginBottom:'16px',display:'flex',gap:'12px'}}>
            <span style={{fontSize:'2rem'}}>📖</span>
            <div>
              <div style={{fontWeight:600}}>{book.title}</div>
              <div style={{color:'var(--muted)',fontSize:'.82rem'}}>{book.author_name}</div>
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Loan Duration</label>
            <select className="form-input" value={days} onChange={e=>setDays(+e.target.value)}>
              <option value={7}>7 days</option>
              <option value={14}>14 days (recommended)</option>
              <option value={21}>21 days</option>
              <option value={30}>30 days</option>
            </select>
          </div>
          <div className="alert alert-info">
            <strong>📅 Due date:</strong> {due}<br/>
            <span style={{color:'var(--muted)'}}>Late fee: Rs. 10 per overdue day</span>
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn btn-gold" onClick={()=>{onBorrow(book.book_id,days);onClose();}}>Confirm Borrow</button>
        </div>
      </div>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
//  BOOK MODAL (Add/Edit)
// ══════════════════════════════════════════════════════════════
const BookModal = ({ book, categories, onClose, onSave }) => {
  const [form, setForm] = useState(book ? {
    title: book.title, isbn: book.isbn||'', author_id: book.author_id,
    category_id: book.category_id, publisher: book.publisher||'',
    publish_year: book.publish_year||'', total_copies: book.total_copies,
    available_copies: book.available_copies, description: book.description||''
  } : { title:'', isbn:'', author_id:'', category_id:'', publisher:'', publish_year:'', total_copies:1, available_copies:1, description:'' });

  const set = (k,v) => setForm(p=>({...p,[k]:v}));
  const [authors, setAuthors] = useState([]);
  useEffect(() => { API.get('/users/authors').then(r=>setAuthors(r.data.data||[])); }, []);

  return (
    <div className="modal-backdrop" onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div className="modal fade-up">
        <div className="modal-header">
          <h3>{book ? 'Edit Book' : 'Add New Book'}</h3>
          <button className="btn btn-sm btn-outline" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">
          <div className="form-group">
            <label className="form-label">Title *</label>
            <input className="form-input" placeholder="Book title" value={form.title} onChange={e=>set('title',e.target.value)} />
          </div>
          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Author *</label>
              <select className="form-input" value={form.author_id} onChange={e=>set('author_id',e.target.value)}>
                <option value="">Select author</option>
                {authors.map(a=><option key={a.author_id} value={a.author_id}>{a.first_name} {a.last_name}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Category *</label>
              <select className="form-input" value={form.category_id} onChange={e=>set('category_id',e.target.value)}>
                <option value="">Select category</option>
                {categories.map(c=><option key={c.category_id} value={c.category_id}>{c.name}</option>)}
              </select>
            </div>
          </div>
          <div className="form-row">
            <div className="form-group">
              <label className="form-label">ISBN</label>
              <input className="form-input" placeholder="978-..." value={form.isbn} onChange={e=>set('isbn',e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">Publish Year</label>
              <input className="form-input" type="number" placeholder="2024" value={form.publish_year} onChange={e=>set('publish_year',e.target.value)} />
            </div>
          </div>
          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Publisher</label>
              <input className="form-input" placeholder="Publisher" value={form.publisher} onChange={e=>set('publisher',e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">Total Copies</label>
              <input className="form-input" type="number" min="1" value={form.total_copies} onChange={e=>set('total_copies',+e.target.value)} />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea className="form-input" rows="3" value={form.description} onChange={e=>set('description',e.target.value)} style={{resize:'vertical'}}/>
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={()=>{onSave(form);onClose();}}>{book?'Save Changes':'Add Book'}</button>
        </div>
      </div>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
//  APP SHELL
// ══════════════════════════════════════════════════════════════
const Shell = ({ user, onLogout }) => {
  const [page, setPage] = useState('dashboard');

  const navItems = [
    { key:'dashboard', icon:'🏠', label:'Dashboard' },
    { key:'books',     icon:'📚', label:'Browse Books' },
    { key:'borrows',   icon:'📖', label:'My Borrows' },
    ...(user?.role==='admin' ? [{ key:'admin', icon:'⚙️', label:'Admin Panel' }] : []),
  ];

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="sidebar-logo">
          <h1>📚 Library<span>MS</span></h1>
          <p>🇳🇵 Nepal Edition</p>
        </div>
        <nav className="sidebar-nav">
          <div className="nav-section">Navigation</div>
          {navItems.map(n => (
            <button key={n.key} className={`nav-item${page===n.key?' active':''}`} onClick={()=>setPage(n.key)}>
              <span>{n.icon}</span>{n.label}
            </button>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="user-chip" onClick={onLogout} title="Click to logout">
            <div className="avatar">{user?.full_name?.[0]?.toUpperCase()||'U'}</div>
            <div>
              <div className="user-chip-name">{user?.full_name}</div>
              <div className="user-chip-role">{user?.role} · logout →</div>
            </div>
          </div>
        </div>
      </aside>

      <main className="main">
        <div className="topbar">
          <h2>{{dashboard:'Dashboard',books:'Books Catalog',borrows:'My Borrows',admin:'Admin Panel'}[page]}</h2>
          <div style={{display:'flex',alignItems:'center',gap:'10px'}}>
            <span style={{fontSize:'.78rem',color:'var(--muted)'}}>
              {new Date().toLocaleDateString('en-US',{weekday:'short',year:'numeric',month:'long',day:'numeric'})}
            </span>
            {user?.role==='admin' && <span className="badge badge-admin">ADMIN</span>}
          </div>
        </div>
        <div className="page-content">
          {page==='dashboard' && <DashboardPage user={user}/>}
          {page==='books'     && <BooksPage user={user}/>}
          {page==='borrows'   && <MyBorrowsPage/>}
          {page==='admin'     && user?.role==='admin' && <AdminPage/>}
        </div>
      </main>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
//  ROOT APP
// ══════════════════════════════════════════════════════════════
export default function App() {
  const [user,    setUser]    = useState(null);
  const [loading, setLoading] = useState(true);

  // Auto-login if token exists
  useEffect(() => {
    const token = localStorage.getItem('lms_token');
    if (token) {
      API.get('/auth/me')
        .then(r => setUser(r.data.user))
        .catch(() => localStorage.removeItem('lms_token'))
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  if (loading) return (
    <div style={{minHeight:'100vh',display:'flex',alignItems:'center',justifyContent:'center',
      background:'var(--ink)',flexDirection:'column',gap:'12px'}}>
      <style>{css}</style>
      <div style={{fontSize:'2.5rem'}}>📚</div>
      <div className="spinner" style={{borderTopColor:'var(--gold)',width:'28px',height:'28px',borderWidth:'3px'}}/>
    </div>
  );

  return (
    <>
      <style>{css}</style>
      {user
        ? <Shell user={user} onLogout={()=>{ localStorage.removeItem('lms_token'); setUser(null); }} />
        : <AuthPage onAuth={setUser} />
      }
    </>
  );
}