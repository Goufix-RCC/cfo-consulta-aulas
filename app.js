import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.2.0/firebase-app.js';
import {
  collection,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  where,
} from 'https://www.gstatic.com/firebasejs/11.2.0/firebase-firestore.js';

const firebaseConfig = {
  apiKey: "AIzaSyDrc3DLn2JEPTeSKDcqHfW1W8DPv7ULljk",
  authDomain: "cfo-rcc.firebaseapp.com",
  projectId: "cfo-rcc",
  storageBucket: "cfo-rcc.firebasestorage.app",
  messagingSenderId: "24971821973",
  appId: "1:24971821973:web:4f9c82f534f05d068f2c9c",
  measurementId: "G-337KCSYFJM"
};

const ATTENDANCES_COLLECTION_NAME = 'classAttendances';
const EVALUATIONS_COLLECTION_NAME = 'evaluations';
const CLASS_NAMES = [
  'Administração e Tecnologia do Fórum',
  'Ciências Militares',
  'Carreira Militar',
  'Práticas Militares e Legislação',
];
const MAX_RESULTS = 200;

async function getUsernameFromForum() {
  try {
    const r = await fetch("/forum", { cache: "no-store" });
    const html = await r.text();
    const regex = /_userdata\["username"\]\s*=\s*"([^"]+)"/;
    const m = new RegExp(regex).exec(html);
    return (m?.[1]) ? m[1] : null;
  } catch {
    return null;
  }
}

const searchForm = document.querySelector('#search-form');
const studentInput = document.querySelector('#student-input');
const resultStatus = document.querySelector('#result-status');
const classesGrid = document.querySelector('#classes-grid');
const studentAvatar = document.querySelector('#student-avatar');
const evaluationsList = document.querySelector('#evaluations-list');
const themeToggle = document.querySelector('#theme-toggle');
const profileUsername = document.querySelector('#profile-username');
const profileAvatar = document.querySelector('#profile-avatar');
const pageLoading = document.querySelector('#page-loading');

const app = initializeApp(firebaseConfig);
const database = getFirestore(app);

function applyTheme(theme) {
  const isDarkTheme = theme === 'dark';

  document.body.classList.toggle('theme-dark', isDarkTheme);
  themeToggle.setAttribute('aria-pressed', String(isDarkTheme));
  themeToggle.setAttribute('aria-label', isDarkTheme ? 'Ativar tema claro' : 'Ativar tema escuro');
  themeToggle.title = isDarkTheme ? 'Ativar tema claro' : 'Ativar tema escuro';
  themeToggle.querySelector('span').textContent = isDarkTheme ? '☀' : '☾';
}

function getInitialTheme() {
  const storedTheme = localStorage.getItem('cfo-theme');

  if (storedTheme) return storedTheme;

  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function toggleTheme() {
  const nextTheme = document.body.classList.contains('theme-dark') ? 'light' : 'dark';

  localStorage.setItem('cfo-theme', nextTheme);
  applyTheme(nextTheme);
}

function setProfileUsername(username) {
  const displayName = username || 'Visitante';

  profileUsername.textContent = displayName;
  profileAvatar.src = `https://www.habbo.com.br/habbo-imaging/avatarimage?user=${encodeURIComponent(displayName)}&direction=3&head_direction=3&gesture=sml&size=m&headonly=1`;
}

function setUsernameLoading(isLoading) {
  searchForm.querySelectorAll('input, button').forEach((control) => {
    control.disabled = isLoading;
  });
  themeToggle.disabled = isLoading;
  pageLoading.classList.toggle('hidden', !isLoading);
}

async function loadProfileUsername() {
  setUsernameLoading(true);

  try {
    const username = await getUsernameFromForum();

    setProfileUsername(username);
  } finally {
    setUsernameLoading(false);
  }
}

function normalizeKey(value) {
  return String(value || '').trim().toLowerCase();
}

function setStatus(message, variant) {
  resultStatus.textContent = message;
  resultStatus.classList.toggle('error', variant === 'error');
}

function formatDate(value) {
  if (!value) return 'Data não informada';

  const monthNames = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

  function formatDateParts(date) {
    const day = String(date.getDate()).padStart(2, '0');
    const month = monthNames[date.getMonth()];
    const year = date.getFullYear();
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');

    return `${day} ${month} ${year} ${hours}:${minutes}`;
  }

  if (typeof value.toDate === 'function') {
    return formatDateParts(value.toDate());
  }

  const brazilianDateMatch = String(value).match(/^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2})/);

  if (brazilianDateMatch) {
    const [, day, month, year, hours, minutes] = brazilianDateMatch;

    return `${day} ${monthNames[Number(month) - 1]} ${year} ${hours}:${minutes}`;
  }

  return value;
}

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function groupByClass(records) {
  return CLASS_NAMES.reduce((accumulator, className) => {
    accumulator[className] = records.filter((record) => record.class === className);
    return accumulator;
  }, {});
}

function renderClassCard(className, records) {
  const listItems = records
    .map((record) => {
      const date = escapeHtml(formatDate(record.classDate || record.date));
      const professor = escapeHtml(record.professor);
      const type = String(record.type || '').trim();
      const typeKey = normalizeKey(type);
      const status = String(record.status || '').trim();
      const statusKey = normalizeKey(status);
      const comments = String(record.comments || '').trim();
      const statusClass = status
        ? statusKey.includes('aprovado')
          ? 'approved'
          : 'failed'
        : '';
      const typeBadge = type
        ? `<strong class="lesson-type ${typeKey === 'atividade' ? 'activity' : 'class'}">${escapeHtml(type)}</strong>`
        : '';
      const statusBadge = status
        ? `<strong class="lesson-status ${statusClass}">${escapeHtml(status)}</strong>`
        : '';
      const commentsContent = comments ? `<p class="lesson-comments">${escapeHtml(comments)}</p>` : '';

      return `
        <li class="${statusClass}"${comments ? ' tabindex="0"' : ''}>
          <div class="lesson-meta">
            <time>${date}</time>
            <span class="lesson-badges">${typeBadge}${statusBadge}</span>
          </div>
          <span>Professor: <strong>${professor}</strong></span>
          ${commentsContent}
        </li>
      `;
    })
    .join('');

  return `
    <article class="class-card">
      <header>
        <h3>${className}</h3>
        <span class="class-count">${records.length}</span>
      </header>
      ${records.length > 0 ? `<ul class="class-list">${listItems}</ul>` : '<div class="empty-state">Não encontrado.</div>'}
    </article>
  `;
}

function renderResults(records) {
  const recordsByClass = groupByClass(records);

  classesGrid.innerHTML = CLASS_NAMES.map((className) => renderClassCard(className, recordsByClass[className])).join('');
}

function getResultClass(resultKey) {
  if (resultKey === 'aprovado') return 'approved';
  if (resultKey === 'reprovado') return 'failed';

  return 'unknown';
}

function renderEvaluations(records) {
  const hasRecords = records.length > 0;
  const content = records.length === 0
    ? '<div class="empty-state">Nenhuma avaliação localizada para este aluno.</div>'
    : records
      .map((record) => {
        const date = escapeHtml(formatDate(record.evaluationDate || record.date));
        const evaluator = escapeHtml(record.evaluator);
        const result = escapeHtml(record.result);
        const resultClass = getResultClass(record.resultKey);

        return `
          <article class="evaluation-item ${resultClass}">
            <div>
              <time>${date}</time>
              <span>Avaliador: <strong>${evaluator}</strong></span>
            </div>
            <strong class="evaluation-result">${result}</strong>
          </article>
        `;
      })
      .join('');

  evaluationsList.innerHTML = `
    <article class="evaluation-card">
      <header>
        <h3>Avaliação Final</h3>
        <span class="evaluation-count">${records.length}</span>
      </header>
      ${hasRecords ? `<div class="evaluation-card-list">${content}</div>` : content}
    </article>
  `;
}

async function searchStudent(rawStudent) {
  const studentKey = normalizeKey(rawStudent);

  if (!studentKey) {
    setStatus('Informe um aluno', 'error');
    return;
  }

  const button = searchForm.querySelector('button');
  button.disabled = true;
  setStatus('Pesquisando');
  studentAvatar.src = `https://www.habbo.com.br/habbo-imaging/avatarimage?user=${encodeURIComponent(studentKey)}&direction=2&head_direction=2&size=m`;

  try {
    const attendanceQuery = query(
      collection(database, ATTENDANCES_COLLECTION_NAME),
      where('studentKey', '==', studentKey),
      orderBy('classDate', 'desc'),
      limit(MAX_RESULTS),
    );
    const evaluationQuery = query(
      collection(database, EVALUATIONS_COLLECTION_NAME),
      where('evaluatedKey', '==', studentKey),
      orderBy('evaluationDate', 'desc'),
      limit(MAX_RESULTS),
    );
    const [attendanceSnapshot, evaluationSnapshot] = await Promise.all([getDocs(attendanceQuery), getDocs(evaluationQuery)]);
    const records = attendanceSnapshot.docs.map((documentSnapshot) => documentSnapshot.data());
    const evaluations = evaluationSnapshot.docs.map((documentSnapshot) => documentSnapshot.data());

    renderResults(records);
    renderEvaluations(evaluations);
    setStatus(`${records.length} aulas / ${evaluations.length} avaliações`);
  } catch (error) {
    console.error(error);
    setStatus('Erro na consulta', 'error');
  } finally {
    button.disabled = false;
  }
}

searchForm.addEventListener('submit', (event) => {
  event.preventDefault();
  searchStudent(studentInput.value);
});

themeToggle.addEventListener('click', toggleTheme);

applyTheme(getInitialTheme());
renderResults([]);
renderEvaluations([]);
loadProfileUsername();
