const screens = {
  overview: ['Обзор', 'Новая операция'],
  operations: ['Операции', 'Новая операция'],
  budget: ['Бюджет', 'Установить лимит'],
  goals: ['Цели', 'Новая цель'],
  analytics: ['Аналитика', 'Смотреть расходы'],
  profile: ['Профиль', '']
};
const expenseCategories = ['Продукты', 'Транспорт', 'Досуг', 'Дом'];
const incomeCategories = ['Работа', 'Другие доходы'];
const defaultMonth = '2026-12';
const defaultLimits = {Продукты: 1800000, Транспорт: 500000, Досуг: 800000, Дом: 4000000};
const examples = [
  ['Продукты на неделю', 'Продукты', 'expense', 437000, '2026-12-09'],
  ['Проездной', 'Транспорт', 'expense', 220000, '2026-12-07'],
  ['Кино и кафе', 'Досуг', 'expense', 310000, '2026-12-06'],
  ['Аренда', 'Дом', 'expense', 3500000, '2026-12-03'],
  ['Зарплата', 'Работа', 'income', 10500000, '2026-12-01'],
  ['Продукты на неделю', 'Продукты', 'expense', 680000, '2026-11-15'],
  ['Проездной', 'Транспорт', 'expense', 220000, '2026-11-07'],
  ['Аренда', 'Дом', 'expense', 3500000, '2026-11-03'],
  ['Зарплата', 'Работа', 'income', 10500000, '2026-11-01']
].map(([name, category, type, amount, date], index) => ({id: 'demo-' + index, name, category, type, amount, date}));
const money = new Intl.NumberFormat('ru-RU', {style: 'currency', currency: 'RUB'});
const monthFormat = new Intl.DateTimeFormat('ru-RU', {month: 'long', year: 'numeric'});
const shortDate = new Intl.DateTimeFormat('ru-RU', {day: 'numeric', month: 'short'});
const fmt = value => money.format(value / 100);
const showDate = value => shortDate.format(new Date(value + 'T12:00:00'));
const showMonth = value => monthFormat.format(new Date(value + '-01T12:00:00'));
const key = 'personal-budget.cabinet.v2';
const legacyKey = 'personal-budget-design-preview.v1';
const content = document.querySelector('#content');
const dialog = document.querySelector('#editor');
const form = document.querySelector('#operation-form');
const fields = document.querySelector('#form-fields');
const formError = document.querySelector('#form-error');
const status = document.querySelector('#status');
const add = document.querySelector('#new');
const period = document.querySelector('#period');
const previousMonthButton = document.querySelector('#previous-month');
const nextMonthButton = document.querySelector('#next-month');
const remove = form.querySelector('[data-action=delete]');
const saveButton = document.querySelector('#save');
const serverMode = location.protocol !== 'file:';
let accountProfile = null;
let page = 'overview';
const savedMonth = readStorage(key + '.month');
let month = typeof savedMonth === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(savedMonth) &&
  savedMonth >= period.min && savedMonth <= period.max ? savedMonth : defaultMonth;
let filters = {category: '', type: '', search: ''};
let editing = null;
let draftBeforeDelete = null;
let saving = false;
let returnTarget = null;
let statusTimeout;
let data = serverMode ? null : readData();

function readStorage(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}

function readData() {
  const saved = readStorage(key);
  if (saved?.operations && saved?.limits && saved?.goals && saved?.profile) return saved;
  const legacy = readStorage(legacyKey);
  const operations = Array.isArray(legacy)
    ? legacy.map((row, i) => {
        const original = examples.find(item => item.name === row.name && item.category === row.category &&
          item.type === row.type && item.amount === row.amount);
        return {...row, id: 'legacy-' + i, date: original?.date || defaultMonth + '-09'};
      }).concat(examples.filter(row => row.date.startsWith('2026-11')))
    : examples.slice();
  return {operations, limits: {[defaultMonth]: {...defaultLimits}}, profile: {name: 'Пользователь'},
    goals: [{id: 'reserve', name: 'Резерв', target: 10000000, saved: 3000000},
      {id: 'trip', name: 'Поездка', target: 6000000, saved: 2250000}]};
}

function announce(message) {
  status.textContent = message;
  clearTimeout(statusTimeout);
  statusTimeout = setTimeout(() => { status.textContent = ''; }, 4500);
}

async function commit(message, before, afterSave, mode, values) {
  let persisted = true;
  if (serverMode) {
    saving = saveButton.disabled = true;
    try {
      if (mode === 'profile') await updateAccountName(data.profile.name);
      else if (mode === 'email') await updateAccountEmail(values);
      else if (mode === 'password') await updateAccountPassword(values);
      else await storeAccountBudget();
    } catch (error) {
      data = before;
      if (error.status === 401) {
        lockAccount('Войдите снова, чтобы продолжить.');
      } else if (error.status === 409) {
        try {
          await loadAccountBudget();
          dialog.close();
          render();
          announce('Бюджет обновлён из другой вкладки. Откройте запись снова.');
        } catch (reloadError) {
          if (reloadError.status === 401) lockAccount('Войдите снова, чтобы продолжить.');
          else formError.textContent = reloadError.message;
        }
      } else {
        formError.textContent = error.message;
      }
      return;
    } finally {
      saving = saveButton.disabled = false;
    }
  } else {
    try { localStorage.setItem(key, JSON.stringify(data)); } catch { persisted = false; }
  }
  afterSave?.();
  dialog.close();
  render();
  announce(persisted ? message : 'Изменение сохранено до закрытия страницы.');
}

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, char =>
    ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[char]);
}

function uiIcon(name) {
  return '<svg class="icon" aria-hidden="true"><use href="#icon-' + name + '"/></svg>';
}

function initials(name) {
  return name.trim().split(/\s+/).slice(0, 2).map(word => Array.from(word)[0] || '').join('').toUpperCase();
}

function button(label, attrs, style = '') {
  return '<button type="button" class="' + style + '" ' + attrs + '>' + esc(label) + '</button>';
}
function link(label, destination, category = '') {
  return button(label, 'data-page="' + destination + '" data-category="' + esc(category) + '"', 'text-button');
}
function action(label, mode, id = '', style = '') {
  return button(label, 'data-action="' + mode + '" data-id="' + esc(id) + '"', style);
}
function section(title, body, extra = '') {
  return '<section class="card"><div class="section-head"><h2>' + esc(title) + '</h2>' + extra +
    '</div><div class="section-body">' + body + '</div></section>';
}
function metric(title, value, highlighted = false) {
  return '<div class="card' + (highlighted ? ' inverse' : '') + '"><span class="metric-label">' +
    esc(title) + '</span><strong class="value">' + fmt(value) + '</strong></div>';
}
function row(name, detail, value, attrs = '') {
  const body = '<span><strong>' + esc(name) + '</strong>' + (detail ? '<small>' + esc(detail) + '</small>' : '') +
    '</span><strong class="row-value">' + esc(value) + '</strong>' +
    (attrs ? '<svg class="icon row-chevron" aria-hidden="true"><use href="#icon-right"/></svg>' : '');
  return attrs ? '<button type="button" class="row row-action" ' + attrs + '>' + body + '</button>' : '<div class="row">' + body + '</div>';
}
function empty(title) {
  return '<div class="empty"><strong>' + esc(title) + '</strong></div>';
}
function indicator(label, value, max) {
  return '<div class="bar"><progress aria-label="' + esc(label) + '" value="' +
    Math.min(value, max) + '" max="' + Math.max(max, 1) + '"></progress></div>';
}
function options(values, selected) {
  return values.map(item => {
    const [value, label] = Array.isArray(item) ? item : [item, item];
    return '<option value="' + esc(value) + '"' + (value === selected ? ' selected' : '') + '>' + esc(label) + '</option>';
  }).join('');
}
function journal(items) {
  return items.length ? items.map(item => row(item.name, item.category + ' · ' + showDate(item.date),
    (item.type === 'expense' ? '−' : '+') + fmt(item.amount), 'data-action="operation" data-id="' + esc(item.id) + '"')).join('')
    : empty('За этот месяц операций нет');
}

function operationCategories(type) {
  if (type === 'expense') return expenseCategories;
  if (type === 'income') return incomeCategories;
  return [...expenseCategories, ...incomeCategories];
}

function matchesSearch(item, search) {
  return item.name.toLocaleLowerCase('ru').includes(search.trim().toLocaleLowerCase('ru'));
}

function operationResults() {
  const items = monthData(month).operations.filter(item =>
    (!filters.category || filters.category === item.category) &&
    (!filters.type || filters.type === item.type) &&
    matchesSearch(item, filters.search));
  const emptyFilters = !items.length && Object.values(filters).some(Boolean);
  const html = emptyFilters ? empty('Операции не найдены') : journal(items);
  return {count: 'Найдено: ' + items.length, html};
}

function operationsView() {
  const reset = button('Сбросить фильтры', 'data-action="reset-filters"' +
    (Object.values(filters).some(Boolean) ? '' : ' disabled'), 'text-button');
  const results = operationResults();
  return section('Журнал', '<div class="filters">' +
    '<label>Поиск<input type="search" id="operation-search" placeholder="По описанию" maxlength="70" value="' + esc(filters.search) + '"></label>' +
    '<label>Тип<select id="type-filter">' +
    options([['', 'Все типы'], ['expense', 'Расходы'], ['income', 'Доходы']], filters.type) +
    '</select></label><label>Категория<select id="category-filter">' +
    options([['', 'Любая'], ...operationCategories(filters.type)], filters.category) +
    '</select></label></div><p id="operation-count" class="result-count" role="status">' + results.count +
    '</p><div id="operation-results">' + results.html + '</div>', reset);
}

function monthData(selected) {
  const operations = data.operations.filter(item => item.date.startsWith(selected))
    .sort((a, b) => b.date.localeCompare(a.date));
  const income = operations.filter(item => item.type === 'income').reduce((total, item) => total + item.amount, 0);
  const expenses = operations.filter(item => item.type === 'expense');
  const spent = expenses.reduce((total, item) => total + item.amount, 0);
  const byCategory = Object.fromEntries(expenseCategories.map(name =>
    [name, expenses.filter(item => item.category === name).reduce((total, item) => total + item.amount, 0)]));
  return {operations, income, spent, byCategory};
}

function limitsTable(values, full) {
  const limits = data.limits[month] || {};
  const categories = full ? expenseCategories : expenseCategories.filter(name => limits[name] > 0);
  if (!categories.length) return empty('Лимитов на этот месяц пока нет');
  return categories.map(name => {
    const planned = limits[name] || 0;
    const spent = values[name];
    const note = !planned ? 'Лимит не установлен' : spent > planned
      ? 'Превышение на ' + fmt(spent - planned)
      : spent === planned ? 'Лимит исчерпан' : 'Осталось ' + fmt(planned - spent);
    return '<div class="budget-row">' + row(name, note, fmt(spent) + (planned ? ' / ' + fmt(planned) : ''),
      'data-action="limit" data-id="' + esc(name) + '"') +
      (planned ? indicator(name, spent, planned) : '') +
      (full && spent ? link('Операции категории', 'operations', name) : '') + '</div>';
  }).join('');
}

function budgetView(current) {
  const limits = Object.entries(data.limits[month] || {}).filter(([, amount]) => amount > 0);
  const planned = limits.reduce((total, [, amount]) => total + amount, 0);
  const spent = limits.reduce((total, [category]) => total + (current.byCategory[category] || 0), 0);
  const exceeded = limits.filter(([category, amount]) => current.byCategory[category] > amount).length;
  const summary = planned ? '<div class="metrics">' +
    metric('Сумма лимитов', planned) + metric('Расходы по лимитам', spent) +
    metric(spent > planned ? 'Сверх лимитов' : 'Остаток по лимитам', Math.abs(planned - spent), true) + '</div>' : '';
  const notice = exceeded ? '<p class="budget-notice">Категорий с превышением лимита: ' + exceeded + '</p>' : '';
  return summary + section('Лимиты по категориям', notice + limitsTable(current.byCategory, true));
}

function goalCards() {
  if (!data.goals.length) return section('Накопления', empty('Целей пока нет'));
  return '<div class="goal-grid">' + data.goals.map(goal => section(goal.name,
    '<p class="goal-total">' + fmt(goal.saved) + '</p><p class="card-note">' +
    (goal.saved >= goal.target ? 'Цель достигнута' : 'Из ' + fmt(goal.target) + ' · осталось ' + fmt(goal.target - goal.saved)) +
    '</p>' + indicator(goal.name, goal.saved, goal.target) + '<div class="card-actions">' +
    action('Пополнить', 'contribution', goal.id, 'primary') + action('Изменить', 'goal', goal.id) + '</div>')).join('') + '</div>';
}

function analytics(current) {
  const previousMonth = offsetMonth(month, -1);
  const previous = monthData(previousMonth);
  const difference = current.spent - previous.spent;
  const breakdown = expenseCategories.filter(name => current.byCategory[name])
    .sort((a, b) => current.byCategory[b] - current.byCategory[a]).map(name => {
      const amount = current.byCategory[name];
      return row(name, Math.round(amount / current.spent * 100) + '% расходов', fmt(amount),
        'data-page="operations" data-category="' + esc(name) + '"') + indicator(name, amount, current.spent);
    }).join('');
  const maximum = Math.max(current.spent, previous.spent);
  return '<div class="columns">' +
    section('По категориям', breakdown || empty('Расходов пока нет')) +
    section('Сравнение месяцев', row(showMonth(month), '', fmt(current.spent)) +
      indicator('Расходы: ' + showMonth(month), current.spent, maximum) +
      row(showMonth(previousMonth), '', fmt(previous.spent)) +
      indicator('Расходы: ' + showMonth(previousMonth), previous.spent, maximum) +
      row('Разница', '', (difference > 0 ? '+' : '') + fmt(difference))) + '</div>';
}

function setting(icon, title, detail, mode) {
  const contents = '<span class="setting-icon">' + uiIcon(icon) + '</span><span class="setting-text"><strong>' +
    esc(title) + '</strong>' + (detail ? '<small>' + esc(detail) + '</small>' : '') + '</span>';
  if (!mode) return '<div class="setting-row">' + contents + '</div>';
  return '<button type="button" class="setting-row" data-action="' + mode + '" data-id="' + mode + '">' +
    contents + uiIcon('right') + '</button>';
}

function profileView() {
  const name = data.profile.name;
  const identity = '<div class="profile-identity"><span class="profile-avatar" aria-hidden="true">' +
    esc(initials(name)) + '</span><div><h3>' + esc(name) + '</h3><p>' +
    esc(serverMode ? accountProfile.email : 'Демонстрационный режим') + '</p></div></div>';
  const personal = section('Учётная запись', identity +
    setting('edit', 'Изменить имя', '', 'profile') +
    (serverMode ? setting('mail', 'Изменить почту', '', 'email') : '') +
    setting('budget', 'Валюта бюджета', 'Российский рубль'));
  const security = serverMode
    ? section('Безопасность', setting('lock', 'Сменить пароль', '', 'password') +
      setting('exit', 'Выйти из аккаунта', '', 'logout'))
    : section('Доступ к кабинету', '<a class="profile-link" href="http://127.0.0.1:18765/">Вход и регистрация</a>');
  return '<div class="columns profile-columns">' + personal + security + '</div>';
}

function render() {
  const current = monthData(month);
  const [title, primary] = screens[page];
  document.querySelector('#page-title').textContent = title;
  document.querySelector('#period-label').hidden = !['overview', 'operations', 'budget', 'analytics'].includes(page);
  period.value = month;
  previousMonthButton.disabled = month === period.min;
  nextMonthButton.disabled = month === period.max;
  add.hidden = !primary;
  add.querySelector('span').textContent = primary;
  add.querySelector('use').setAttribute('href', page === 'budget' ? '#icon-edit' :
    page === 'analytics' ? '#icon-operations' : '#icon-plus');
  document.title = title + ' | Личный бюджет';
  document.querySelectorAll('.sidebar [data-page]').forEach(item => {
    if (item.dataset.page === page) item.setAttribute('aria-current', 'page');
    else item.removeAttribute('aria-current');
  });
  const views = {
    overview: () => '<div class="metrics">' + metric('Баланс за месяц', current.income - current.spent, true) +
      metric('Доходы', current.income) + metric('Расходы', current.spent) + '</div><div class="columns overview-columns">' +
      section('Последние операции', journal(current.operations.slice(0, 4)), link('Все операции', 'operations')) +
      section('Лимиты по категориям', limitsTable(current.byCategory, false), link('Открыть бюджет', 'budget')) + '</div>',
    operations: operationsView,
    budget: () => budgetView(current),
    goals: goalCards,
    analytics: () => analytics(current),
    profile: profileView
  };
  content.innerHTML = views[page]();
}

function route() {
  const [name, query] = location.hash.slice(1).split('?');
  const params = new URLSearchParams(query);
  page = Object.hasOwn(screens, name) ? name : 'overview';
  const type = ['income', 'expense'].includes(params.get('type')) ? params.get('type') : '';
  const category = params.get('category') || '';
  filters = {type, category: operationCategories(type).includes(category) ? category : '',
    search: (params.get('search') || '').slice(0, 70)};
}
function navigate(destination, category = '', type = '') {
  const params = new URLSearchParams();
  if (category) params.set('category', category);
  if (type) params.set('type', type);
  const hash = destination + (params.size ? '?' + params : '');
  if (location.hash.slice(1) === hash) revealPage();
  else location.hash = hash;
}
function saveFilters() {
  const query = new URLSearchParams(Object.entries(filters).filter(([, value]) => value));
  history.replaceState(null, '', '#operations' + (query.size ? '?' + query : ''));
}
function updateFilters() {
  const category = document.querySelector('#category-filter');
  const type = document.querySelector('#type-filter').value;
  const available = operationCategories(type);
  const selected = available.includes(category.value) ? category.value : '';
  if (filters.type !== type) category.innerHTML = options([['', 'Любая'], ...available], selected);
  filters = {type, category: selected, search: document.querySelector('#operation-search').value};
  saveFilters();
  const results = operationResults();
  document.querySelector('#operation-count').textContent = results.count;
  document.querySelector('#operation-results').innerHTML = results.html;
  document.querySelector('[data-action=reset-filters]').disabled = !Object.values(filters).some(Boolean);
}

function field(title, name, value = '', attrs = 'required') {
  return '<label>' + esc(title) + '<input name="' + name + '" value="' + esc(value) + '" ' + attrs + '></label>';
}
function passwordField(title, name, autocomplete, minimum = 1) {
  const id = 'editor-' + name;
  return '<div class="password-field"><label for="' + id + '">' + esc(title) + '</label>' +
    '<div class="password-control"><input id="' + id + '" name="' + name + '" type="password" required autocomplete="' +
    autocomplete + '" minlength="' + minimum + '" maxlength="128">' +
    passwordToggle(id) + '</div></div>';
}
function passwordToggle(id) {
  return '<button type="button" data-action="toggle-password" aria-controls="' + id +
    '" aria-label="Показать пароль" aria-pressed="false" title="Показать пароль">' + uiIcon('eye') + '</button>';
}
function setPasswordVisibility(button, visible) {
  const input = document.getElementById(button.getAttribute('aria-controls'));
  input.type = visible ? 'text' : 'password';
  const label = visible ? 'Скрыть пароль' : 'Показать пароль';
  button.setAttribute('aria-pressed', String(visible));
  button.setAttribute('aria-label', label);
  button.title = label;
  button.querySelector('use').setAttribute('href', visible ? '#icon-eye-off' : '#icon-eye');
}
function select(title, name, values, selected) {
  return '<label>' + esc(title) + '<select required name="' + name + '">' + options(values, selected) + '</select></label>';
}
function inputMoney(amount) {
  return amount == null ? '' : (amount / 100).toFixed(2).replace('.', ',');
}
function readAmount(input) {
  const match = /^(\d{1,9}|\d{1,3}(?:[ \u00a0\u202f]\d{3}){1,2})(?:[.,](\d{1,2}))?$/.exec(String(input).trim());
  return match ? Number(match[1].replace(/\s/g, '')) * 100 + Number((match[2] || '').padEnd(2, '0')) : null;
}
function selectMonth(value) {
  month = value;
  if (!serverMode) {
    try { localStorage.setItem(key + '.month', JSON.stringify(value)); } catch {}
  }
}

function offsetMonth(value, difference) {
  const date = new Date(value + '-01T12:00:00');
  date.setMonth(date.getMonth() + difference);
  return String(date.getFullYear()).padStart(4, '0') + '-' + String(date.getMonth() + 1).padStart(2, '0');
}

function stepMonth(difference) {
  const next = offsetMonth(month, difference);
  if (next.length !== 7 || next < period.min || next > period.max) return;
  selectMonth(next);
  render();
}
previousMonthButton.addEventListener('click', () => stepMonth(-1));
nextMonthButton.addEventListener('click', () => stepMonth(1));

function dateInMonth() {
  const now = new Date();
  const actual = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
  return month + '-' + (month === actual ? String(now.getDate()).padStart(2, '0') : '01');
}

function openEditor(mode, id = '', source = null) {
  const operation = data.operations.find(item => item.id === id);
  const goal = data.goals.find(item => item.id === id);
  const types = [['expense', 'Расход'], ['income', 'Доход']];
  const amountAttrs = 'required inputmode="decimal" maxlength="14"';
  let title;
  let markup;
  if (!dialog.open) returnTarget = source || add;
  editing = {mode, id};
  const limitCategory = id || expenseCategories[0];
  remove.hidden = !((mode === 'operation' && operation) || (mode === 'goal' && goal) ||
    (mode === 'limit' && data.limits[month]?.[limitCategory]));
  saveButton.textContent = 'Сохранить';
  saveButton.disabled = false;
  saveButton.classList.toggle('destructive', mode.startsWith('delete-'));
  if (mode === 'operation') {
    title = operation ? 'Редактировать операцию' : 'Новая операция';
    const category = operation?.category || (page === 'operations' ? filters.category : '');
    const kind = operation?.type || (page === 'operations' && filters.type) ||
      (incomeCategories.includes(category) ? 'income' : 'expense');
    markup = select('Тип', 'type', types, kind) + select('Категория', 'category', operationCategories(kind), category) +
      field('Сумма, ₽', 'amount', inputMoney(operation?.amount), amountAttrs) +
      field('Дата', 'date', operation?.date || dateInMonth(), 'required type="date" min="1900-01-01" max="9999-12-31"') +
      field('Описание', 'description', operation?.name, 'required maxlength="70"');
  } else if (mode === 'limit') {
    title = 'Месячный лимит';
    markup = '<p class="card-note">' + esc(showMonth(month)) + '</p>' +
      select('Категория', 'category', expenseCategories, limitCategory) + field('Лимит, ₽', 'amount',
        inputMoney(data.limits[month]?.[limitCategory]), amountAttrs);
  } else if (mode === 'goal') {
    title = goal ? 'Редактировать цель' : 'Новая цель';
    markup = field('Название', 'description', goal?.name, 'required maxlength="70"') +
      field('Сумма цели, ₽', 'amount', inputMoney(goal?.target), amountAttrs) +
      (goal ? field('Уже накоплено, ₽', 'savedAmount', inputMoney(goal.saved), 'required inputmode="decimal" maxlength="20"') : '');
  } else if (mode === 'contribution') {
    title = 'Пополнить цель';
    markup = '<p class="card-note">' + esc(goal?.name) + '</p>' +
      field('Взнос, ₽', 'amount', '', amountAttrs);
  } else if (mode === 'profile') {
    title = 'Имя профиля';
    markup = field('Имя', 'description', data.profile.name, 'required maxlength="60"');
  } else if (mode === 'password') {
    title = 'Сменить пароль';
    markup = passwordField('Текущий пароль', 'currentPassword', 'current-password') +
      passwordField('Новый пароль', 'password', 'new-password', 12) +
      passwordField('Повторите новый пароль', 'confirmation', 'new-password', 12);
  } else if (mode === 'email') {
    title = 'Изменить почту';
    markup = field('Новая электронная почта', 'email', '', 'required type="email" autocomplete="email" maxlength="254"') +
      passwordField('Текущий пароль', 'currentPassword', 'current-password');
  } else if (mode === 'logout') {
    title = 'Выйти из аккаунта?';
    markup = '';
    saveButton.textContent = 'Выйти';
  } else {
    title = mode === 'delete-operation' ? 'Удалить операцию?' : mode === 'delete-goal' ? 'Удалить цель?' : 'Удалить лимит?';
    const subject = operation?.name || goal?.name || id;
    markup = '<p>' + esc(subject) + '</p>';
    saveButton.textContent = 'Удалить';
  }
  document.querySelector('#modal-title').textContent = title;
  fields.innerHTML = markup;
  formError.textContent = '';
  if (!dialog.open) dialog.showModal();
  (fields.querySelector('input, select') || document.querySelector('#cancel')).focus();
}

form.addEventListener('change', event => {
  const name = event.target.name;
  if (!editing) return;
  if (editing.mode === 'operation' && name === 'type') {
    form.elements.category.innerHTML = options(operationCategories(event.target.value));
  }
  if (editing.mode === 'limit' && name === 'category') {
    const amount = data.limits[month]?.[event.target.value];
    form.elements.amount.value = inputMoney(amount);
    remove.hidden = !amount;
  }
});

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (!editing || saveButton.disabled) return;
  const {mode, id} = editing;
  const values = Object.fromEntries(new FormData(form));
  if (mode === 'logout') {
    await logoutAccount();
    return;
  }
  const originalGoal = mode === 'goal' ? data.goals.find(item => item.id === id) : null;
  const amount = readAmount(values.amount);
  const description = String(values.description || '').trim();
  const error = (message, field) => {
    formError.textContent = message;
    form.elements[field].focus();
  };
  if (['operation', 'limit', 'goal', 'contribution'].includes(mode) && amount <= 0) {
    return error('Введите допустимую сумму больше нуля. Можно указать два знака после запятой.', 'amount');
  }
  const saved = originalGoal
    ? values.savedAmount === inputMoney(originalGoal.saved) ? originalGoal.saved : readAmount(values.savedAmount)
    : 0;
  if (saved === null) return error('Введите допустимую сумму накоплений.', 'savedAmount');
  if (['operation', 'goal', 'profile'].includes(mode) && !description) return error('Заполните это поле.', 'description');
  if (mode === 'password' && values.password !== values.confirmation) return error('Пароли не совпадают.', 'confirmation');
  const before = serverMode ? structuredClone(data) : null;
  const newId = () => crypto.randomUUID();
  let message;
  let afterSave;
  if (mode === 'operation') {
    const item = {id: id || newId(), name: description, type: values.type, category: values.category, date: values.date, amount};
    data.operations = [item, ...data.operations.filter(row => row.id !== item.id)];
    afterSave = () => {
      selectMonth(item.date.slice(0, 7));
      if (page === 'operations') {
        if (filters.type && filters.type !== item.type) filters.type = '';
        if (filters.category && filters.category !== item.category) filters.category = '';
        if (!matchesSearch(item, filters.search)) filters.search = '';
        saveFilters();
      }
    };
    message = 'Операция сохранена.';
  } else if (mode === 'limit') {
    data.limits[month] = {...data.limits[month], [values.category]: amount};
    message = 'Лимит сохранён.';
  } else if (mode === 'goal') {
    if (originalGoal) Object.assign(originalGoal, {name: description, target: amount, saved});
    else data.goals.push({id: newId(), name: description, target: amount, saved: 0});
    message = 'Цель сохранена.';
  } else if (mode === 'contribution') {
    const goal = data.goals.find(item => item.id === id);
    if (!goal || !Number.isSafeInteger(goal.saved + amount)) return error('Укажите меньшую сумму.', 'amount');
    goal.saved += amount;
    message = 'Взнос сохранён.';
  } else if (mode === 'profile') {
    data.profile.name = description;
    message = 'Имя обновлено.';
  } else if (mode === 'password') {
    message = 'Пароль изменён.';
  } else if (mode === 'email') {
    message = 'Почта обновлена.';
  } else if (mode === 'delete-operation') {
    data.operations = data.operations.filter(item => item.id !== id);
    message = 'Операция удалена.';
  } else if (mode === 'delete-goal') {
    data.goals = data.goals.filter(item => item.id !== id);
    message = 'Цель удалена.';
  } else if (mode === 'delete-limit') {
    delete data.limits[month][id];
    if (!Object.keys(data.limits[month]).length) delete data.limits[month];
    message = 'Лимит удалён.';
  }
  if (message) await commit(message, before, afterSave, mode, values);
});

dialog.addEventListener('close', () => {
  if (dialog.open || !editing) return;
  fields.replaceChildren();
  const {action, id} = returnTarget?.dataset || {};
  const replacement = id ? content.querySelector('[data-action="' + CSS.escape(action) + '"][data-id="' + CSS.escape(id) + '"]') : null;
  (returnTarget?.isConnected ? returnTarget : replacement || (add.hidden ? document.querySelector('#page-title') : add))
    .focus({preventScroll: true});
  returnTarget = null;
  editing = null;
  draftBeforeDelete = null;
});
dialog.addEventListener('click', event => {
  if (event.target !== dialog || saving) return;
  const box = dialog.getBoundingClientRect();
  if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
});
dialog.addEventListener('cancel', event => {
  if (saving) event.preventDefault();
});

document.addEventListener('click', event => {
  const item = event.target.closest('button');
  if (item?.dataset.page) navigate(item.dataset.page, item.dataset.category || '');
  const mode = item?.dataset.action;
  if (!mode) return;
  if (saving && dialog.contains(item)) return;
  if (mode === 'toggle-password') {
    setPasswordVisibility(item, item.getAttribute('aria-pressed') !== 'true');
  } else if (mode === 'reset-filters') {
    document.querySelector('#operation-search').value = '';
    document.querySelector('#type-filter').value = '';
    document.querySelector('#category-filter').value = '';
    updateFilters();
    document.querySelector('#operation-search').focus();
  } else if (mode === 'cancel') {
    if (item.id === 'cancel' && draftBeforeDelete) {
      const {mode, id, fields} = draftBeforeDelete;
      openEditor(mode, id);
      if (mode === 'operation') {
        form.elements.category.innerHTML = options(operationCategories(fields.type), fields.category);
      }
      for (const [name, value] of Object.entries(fields)) form.elements[name].value = value;
      draftBeforeDelete = null;
    } else dialog.close();
  } else if (mode === 'delete') {
    const id = editing.mode === 'limit' ? form.elements.category.value : editing.id;
    draftBeforeDelete = {mode: editing.mode, id, fields: Object.fromEntries(new FormData(form))};
    openEditor('delete-' + editing.mode, id);
  }
  else if (mode === 'primary') {
    if (page === 'analytics') navigate('operations', '', 'expense');
    else openEditor(({budget:'limit', goals:'goal'})[page] || 'operation', '', item);
  }
  else openEditor(mode, item.dataset.id, item);
});
document.addEventListener('change', event => {
  if (event.target === period) {
    if (period.value && period.checkValidity()) selectMonth(period.value);
    else announce('Выберите допустимый месяц.');
    render();
  }
  if (['type-filter', 'category-filter'].includes(event.target.id)) updateFilters();
});
document.addEventListener('input', event => {
  if (event.target.id === 'operation-search') updateFilters();
  if (form.contains(event.target) && formError.textContent) formError.textContent = '';
});
window.addEventListener('hashchange', () => { route(); revealPage(); });
const layout = document.querySelector('.layout');
const sidebar = document.querySelector('#sidebar');
const main = document.querySelector('#main');
const mobileToggle = document.querySelector('#nav-toggle');
const sidebarToggle = document.querySelector('#sidebar-toggle');
const close = document.querySelector('#nav-close');
const sidebarItems = sidebar.querySelectorAll('button[data-page]');
const narrow = matchMedia('(max-width: 830px)');
const panelKey = 'personal-budget.sidebar';
let desktopCollapsed = false;
let mobileOpen = false;
try { desktopCollapsed = localStorage.getItem(panelKey) === 'collapsed'; } catch {}

function updateNavigation() {
  const compact = !narrow.matches && desktopCollapsed;
  const overlay = narrow.matches && mobileOpen;
  layout.classList.toggle('nav-collapsed', compact);
  layout.classList.toggle('nav-open', overlay);
  sidebar.inert = narrow.matches && !overlay;
  main.inert = overlay;
  mobileToggle.setAttribute('aria-expanded', String(overlay));
  sidebarToggle.setAttribute('aria-expanded', String(!compact));
  const label = compact ? 'Развернуть меню' : 'Свернуть меню';
  sidebarToggle.setAttribute('aria-label', label);
  sidebarToggle.title = label;
  sidebarItems.forEach(item => { item.title = compact ? item.textContent.trim() : ''; });
}

function dismissMobile(restoreFocus = true) {
  mobileOpen = false;
  updateNavigation();
  if (restoreFocus) mobileToggle.focus();
}

function revealPage() {
  if (layout.hidden) return;
  if (mobileOpen) dismissMobile(false);
  if (dialog.open) dialog.close();
  render();
  content.classList.remove('entering');
  void content.offsetWidth;
  content.classList.add('entering');
  window.scrollTo(0, 0);
  document.querySelector('#page-title').focus({preventScroll: true});
}

mobileToggle.addEventListener('click', () => {
  mobileOpen = true;
  updateNavigation();
  close.focus();
});
sidebarToggle.addEventListener('click', () => {
  desktopCollapsed = !desktopCollapsed;
  try { localStorage.setItem(panelKey, desktopCollapsed ? 'collapsed' : 'expanded'); } catch {}
  updateNavigation();
});
close.addEventListener('click', () => dismissMobile());
document.querySelector('.scrim').addEventListener('click', () => dismissMobile());
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && mobileOpen) dismissMobile();
});
narrow.addEventListener('change', () => {
  const active = document.activeElement;
  mobileOpen = false;
  updateNavigation();
  if (narrow.matches && sidebar.contains(active)) mobileToggle.focus();
  if (!narrow.matches && (active === mobileToggle || active === close)) sidebarToggle.focus();
});
updateNavigation();

route();
if (!serverMode) {
  layout.hidden = false;
  render();
}
