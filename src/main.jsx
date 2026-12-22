
import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createClient } from '@supabase/supabase-js';
import bank from './questions.json';
import './style.css';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
const sb = url && key ? createClient(url, key) : null;

const shuffle = (a) => {
  const arr = [...a];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
};

const fmt = (s) =>
  `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

function App() {
  const [session, S] = useState(null);
  const [profile, P] = useState({
    name: '',
    group_name: '',
    email: '',
    password: ''
  });

  const [admin, A] = useState(false);
  const [view, V] = useState('home');
  const [exam, E] = useState(null);
  const [answers, Ans] = useState(['', '', '']);
  const [seconds, T] = useState(5400);
  const [rows, R] = useState([]);
  const [busy, B] = useState(false);
  const [msg, M] = useState('');

  useEffect(() => {
    if (!sb) return;

    sb.auth.getSession().then(({ data }) => S(data.session));

    const { data: { subscription } } =
      sb.auth.onAuthStateChange((_event, s) => S(s));

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session || !sb) return;

    sb.from('profiles')
      .select('*')
      .eq('id', session.user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
          P(p => ({
            ...p,
            ...data,
            email: session.user.email
          }));

          A(data.role === 'admin');
        }
      });
  }, [session]);

  async function auth(signup) {
    if (!sb) {
      M('Supabase қосылмаған.');
      return;
    }

    B(true);
    M('');

    try {
      if (signup) {
        const { data, error } = await sb.auth.signUp({
          email: profile.email,
          password: profile.password,
          options: {
            data: {
              full_name: profile.name,
              group_name: profile.group_name
            }
          }
        });

        if (error) throw error;

        if (data.user) {
          M('Тіркелу аяқталды. Email растауын тексер.');
        }
      } else {
        const { error } = await sb.auth.signInWithPassword({
          email: profile.email,
          password: profile.password
        });

        if (error) throw error;
      }
    } catch (e) {
      M(e.message);
    } finally {
      B(false);
    }
  }

  function start() {
    if (!bank.level1?.length ||
        !bank.level2?.length ||
        !bank.level3?.length) {
      M('Сұрақтар базасы бос немесе дұрыс жүктелмеген.');
      return;
    }

    const ticket = [
      { ...shuffle(bank.level1)[0], level: 1, points: 20 },
      { ...shuffle(bank.level2)[0], level: 2, points: 30 },
      { ...shuffle(bank.level3)[0], level: 3, points: 50 }
    ];

    E({
      ticket,
      started: new Date().toISOString()
    });

    Ans(['', '', '']);
    T(5400);
    M('');
    V('exam');
  }

  async function submit(auto = false) {
    if (!exam || busy || !sb) return;

    B(true);
    M('Жауаптар сақталуда...');

    try {
      const { error } = await sb.from('submissions').insert({
        student_id: session.user.id,
        student_name: profile.full_name || profile.name,
        group_name: profile.group_name,
        ticket: exam.ticket,
        answers: answers,
        auto_submitted: auto,
        started_at: exam.started,
        submitted_at: new Date().toISOString()
      });

      if (error) throw error;

      M('Емтихан тапсырылды. Жауаптарың сақталды!');
      V('result');
      E({ ...exam, submitted: true });
    } catch (e) {
      M('Сақтау қатесі: ' + e.message);
    } finally {
      B(false);
    }
  }

  useEffect(() => {
    if (view !== 'exam' || !exam) return;

    const id = setInterval(() => {
      T(t => {
        if (t <= 1) {
          clearInterval(id);
          submit(true);
          return 0;
        }
        return t - 1;
      });
    }, 1000);

    return () => clearInterval(id);
  }, [view, exam, answers]);

  async function loadAdmin() {
    if (!sb) return;

    const { data, error } = await sb
      .from('submissions')
      .select('*')
      .order('submitted_at', { ascending: false });

    if (error) {
      M(error.message);
    } else {
      R(data || []);
      V('admin');
    }
  }

  async function logout() {
    await sb.auth.signOut();
    V('home');
    A(false);
  }

  return (
    <div className="shell">
      <header>
        <div className="brand">⚖️ <span>EXAM SYSTEM</span></div>

        <div className="right">
          {session ? (
            <>
              <span>{profile.full_name || session.user.email}</span>
              <button className="ghost" onClick={logout}>Шығу</button>
            </>
          ) : (
            <span>Студенттерге арналған емтихан</span>
          )}
        </div>
      </header>

      <main>
        {!sb && (
          <div className="notice">
            Supabase қосылмаған. .env файлын тексер.
          </div>
        )}

        {!session ? (
          <section className="panel auth">
            <div className="eyebrow">ҚҰҚЫҚТАНУ • ЕМТИХАН</div>
            <h1>Біліміңді тексер.</h1>
            <p>150 сұрақ. Кездейсоқ билет. 90 минут.</p>

            <div className="fields">
              <input
                placeholder="Аты-жөнің"
                value={profile.name}
                onChange={e => P({ ...profile, name: e.target.value })}
              />

              <input
                placeholder="Тобың"
                value={profile.group_name}
                onChange={e => P({ ...profile, group_name: e.target.value })}
              />

              <input
                placeholder="Email"
                value={profile.email}
                onChange={e => P({ ...profile, email: e.target.value })}
              />

              <input
                placeholder="Құпиясөз"
                type="password"
                value={profile.password}
                onChange={e => P({ ...profile, password: e.target.value })}
              />
            </div>

            <div className="actions">
              <button disabled={busy} onClick={() => auth(true)}>
                Тіркелу
              </button>

              <button
                className="secondary"
                disabled={busy}
                onClick={() => auth(false)}
              >
                Кіру
              </button>
            </div>

            {msg && <p className="message">{msg}</p>}
          </section>
        ) : (
          <>
            {view === 'home' && (
              <section className="panel">
                <div className="eyebrow">СТУДЕНТ КАБИНЕТІ</div>

                <h1>Сәлем, {profile.full_name || 'студент'}!</h1>

                <p>Әр билетте үш деңгейден бір-бір сұрақ беріледі.</p>

                <div className="stats">
                  <div><b>20</b><span>1-деңгей</span></div>
                  <div><b>30</b><span>2-деңгей</span></div>
                  <div><b>50</b><span>3-деңгей</span></div>
                </div>

                <div className="timerline">
                  ⏱ Емтихан уақыты: <b>90 минут</b>
                </div>

                <button onClick={start}>
                  Емтиханды бастау →
                </button>

                {admin && (
                  <button className="secondary" onClick={loadAdmin}>
                    Администратор панелі
                  </button>
                )}

                {msg && <p className="message">{msg}</p>}
              </section>
            )}

            {view === 'exam' && exam && (
              <>
                <div className="examtop">
                  <div>
                    <div className="eyebrow">ЕМТИХАН БИЛЕТІ</div>
                    <h2>3 сұрақ • 100 балл</h2>
                  </div>

                  <div className="clock">{fmt(seconds)}</div>
                </div>

                {exam.ticket.map((q, i) => (
                  <section className="panel question" key={q.level}>
                    <div className="qhead">
                      <span>{i + 1}-сұрақ · {q.level}-деңгей</span>
                      <b>{q.points} балл</b>
                    </div>

                    <p>{q.text}</p>

                    <textarea
                      placeholder="Жауабыңды толық жаз…"
                      value={answers[i]}
                      onChange={e =>
                        Ans(a => a.map((v, j) =>
                          j === i ? e.target.value : v
                        ))
                      }
                    />
                  </section>
                ))}

                <button disabled={busy} onClick={() => submit(false)}>
                  {busy ? 'Сақталуда…' : 'Емтиханды аяқтау'}
                </button>

                <p className="muted">
                  Уақыт біткенде жауаптар автоматты түрде сақталады.
                </p>

                {msg && <p className="message">{msg}</p>}
              </>
            )}

            {view === 'result' && (
              <section className="panel">
                <div className="eyebrow">ЕМТИХАН АЯҚТАЛДЫ</div>
                <h1>Жауаптарың сақталды!</h1>
                <p>Емтихан жұмысы әкімшіге жіберілді.</p>

                <button onClick={() => {
                  V('home');
                  E(null);
                  M('');
                }}>
                  Басты бетке
                </button>
              </section>
            )}

            {view === 'admin' && (
              <section className="panel">
                <div className="eyebrow">ADMIN PANEL</div>
                <h1>Тапсырылған емтихандар</h1>

                <p>
                  Студенттердің жауаптары емтихан аяқталғаннан кейін көрсетіледі.
                </p>

                {rows.map(r => (
                  <details className="submission" key={r.id}>
                    <summary>
                      <b>{r.student_name || 'Студент'}</b>
                      {' · '}
                      {r.group_name || 'Тобы жоқ'}
                    </summary>

                    {r.ticket?.map((q, i) => (
                      <div className="resultitem" key={i}>
                        <b>{i + 1}-сұрақ · {q.points} балл</b>
                        <p>{q.text}</p>
                        <blockquote>
                          {r.answers?.[i] || 'Жауап жазылмаған'}
                        </blockquote>
                      </div>
                    ))}

                    <small>
                      Тапсырған уақыты:{' '}
                      {new Date(r.submitted_at).toLocaleString('kk-KZ')}
                    </small>
                  </details>
                ))}

                <button className="secondary" onClick={loadAdmin}>
                  Жаңарту
                </button>

                <button onClick={() => V('home')}>
                  Басты бетке
                </button>
              </section>
            )}
          </>
        )}
      </main>

      <footer>EXAM SYSTEM · 90 MIN · 100 POINTS</footer>
    </div>
  );
}

createRoot(document.getElementById('root')).render(<App />);
