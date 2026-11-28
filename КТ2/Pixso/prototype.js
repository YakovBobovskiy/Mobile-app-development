const movies = [
    ['interstellar', 'Интерстеллар', 2014, 'Фантастика', 'Бывший пилот Купер отправляется в космос искать новый дом для человечества.', '#46556e'],
    ['ratatouille', 'Рататуй', 2007, 'Анимация', 'Крыс Реми мечтает стать поваром и находит способ готовить на кухне парижского ресторана.', '#826344'],
    ['knives-out', 'Достать ножи', 2019, 'Детектив', 'Детектив Бенуа Блан расследует смерть писателя и выясняет, что его семья скрывает.', '#745049'],
    ['truman-show', 'Шоу Трумана', 1998, 'Драма', 'Труман Бёрбанк начинает замечать странности в своём городе и узнаёт, что его жизнь показывают по телевидению.', '#416352'],
].map(([id, title, year, genre, summary, tone]) => ({id, title, year, genre, summary, tone}));

const topLevel = {home: 'Главная', catalog: 'Каталог', journal: 'Дневник', stats: 'Итоги'};
const titles = {...topLevel, home: 'Киноклуб', search: 'Поиск', movie: 'Карточка фильма', watchlist: 'Хочу посмотреть', log: 'Оценка и отзыв', reviews: 'Мои отзывы', entry: 'Моя запись'};
const screen = document.querySelector('#screen');
const header = document.querySelector('#header');
const nav = document.querySelector('#nav');
const key = 'kinoclub-diary-v1';
const diary = loadDiary();
const trail = [];
let route = {name:'home', id:movies[0].id};

function element(tag, value = '', className = '') {
    const node = document.createElement(tag);
    node.textContent = value;
    node.className = className;
    return node;
}

function block(parent, className, ...children) {
    const container = element('div', '', className);
    container.append(...children);
    parent.append(container);
    return container;
}

function button(label, action, style = '') {
    const node = element('button', label, style);
    node.type = 'button';
    node.addEventListener('click', action);
    return node;
}

function list(parent, items, details = movie => `${movie.year} · ${movie.genre}`, destination = 'movie') {
    for (const movie of items) {
        const row = button('', () => open(destination, movie.id), 'movie');
        const initial = element('span', movie.title[0], 'initial');
        initial.style.setProperty('--tone', movie.tone);
        initial.setAttribute('aria-hidden', 'true');
        const label = element('span', movie.title);
        label.append(element('small', details(movie)));
        const arrow = element('span', '›', 'chevron');
        arrow.setAttribute('aria-hidden', 'true');
        row.append(initial, label, arrow);
        parent.append(row);
    }
}

function cover(movie, big = false) {
    const node = element('div', movie.title, big ? 'cover detail' : 'cover');
    node.style.setProperty('--tone', movie.tone);
    return node;
}

function open(name, id = route.id) {
    if (Object.hasOwn(topLevel, name)) trail.length = 0;
    else trail.push(route);
    route = {name, id};
    render();
    window.scrollTo(0,0);
}

function back() {
    route = trail.pop() || {name:'home', id:movies[0].id};
    render();
    window.scrollTo(0,0);
}

function persist() {
    try {
        localStorage.setItem(key, JSON.stringify(diary));
    } catch {
        return;
    }
}

function loadDiary() {
    try {
        const saved = JSON.parse(localStorage.getItem(key));
        if (saved && Array.isArray(saved.planned) && saved.entries) {
            const ids = new Set(movies.map(movie => movie.id));
            const planned = saved.planned.filter(id => ids.has(id));
            const entries = Object.fromEntries(Object.entries(saved.entries).filter(([id, entry]) =>
                ids.has(id) && Number.isInteger(entry?.rating) && entry.rating >= 1 && entry.rating <= 5 && typeof entry.review === 'string'
            ));
            return {planned, entries};
        }
    } catch {
        return {planned: [], entries: {}};
    }
    return {planned: [], entries: {}};
}

const views = {
    home() {
        block(screen, 'stack', element('h2', 'Дневник фильмов'), element('p', 'Выбери фильм, отметь просмотр и сохрани свою оценку.'));
        block(screen, 'group', button('Открыть каталог', () => open('catalog'), 'primary'),
            button('Хочу посмотреть', () => open('watchlist')));
    },
    catalog() {
        block(screen, 'stack', button('Поиск по каталогу', () => open('search')));
        const group = block(screen, 'group', element('h2','Все фильмы'));
        list(group, movies);
    },
    search() {
        const input = element('input');
        input.type = 'search';
        input.placeholder = 'Название или жанр';
        input.setAttribute('aria-label',input.placeholder);
        input.value = route.query || '';
        const results = block(screen, 'stack',input);
        const items = block(results, 'sheet stack');
        const search = () => {
            items.replaceChildren();
            route.query = input.value;
            const query = route.query.trim().toLowerCase();
            const found = movies.filter(movie => `${movie.title} ${movie.genre}`.toLowerCase().includes(query));
            if (!found.length) items.append(element('p','Ничего не найдено. Попробуй другое название.'));
            list(items,found);
        };
        input.addEventListener('input',search);
        search();
    },
    movie(movie) {
        screen.append(cover(movie,true));
        block(screen,'group',element('h2',movie.title),element('p',`${movie.year} · ${movie.genre}`),element('p',movie.summary));
        const entry = diary.entries[movie.id];
        if (entry) block(screen,'sheet',element('p',`Твоя оценка: ${entry.rating} из 5`));
        const actions = block(screen,'group',button(entry ? 'Изменить запись' : 'Отметить просмотр',() => open('log',movie.id),'primary'));
        if (!entry) {
            const isPlanned = () => diary.planned.includes(movie.id);
            const label = () => isPlanned() ? 'Убрать из списка' : 'Хочу посмотреть';
            const watch = button(label(),() => {
                diary.planned = isPlanned() ? diary.planned.filter(id => id !== movie.id) : [...diary.planned,movie.id];
                persist();
                watch.textContent = label();
            });
            actions.append(watch);
        }
    },
    watchlist() {
        const group = block(screen,'stack');
        list(group,movies.filter(movie => diary.planned.includes(movie.id)));
        if (!diary.planned.length) group.append(element('h2','Список пока пуст'),element('p','Сохрани фильм из каталога, чтобы вернуться к нему позже.'),
            button('Открыть каталог',() => open('catalog'),'primary'));
    },
    journal() {
        block(screen,'stack',button('Хочу посмотреть',() => open('watchlist')),button('Мои отзывы',() => open('reviews')));
        const group = block(screen,'group',element('h2','Просмотрено'));
        const watched = reviewedMovies();
        if (!watched.length) group.append(element('p','Здесь появятся фильмы, которые ты отметишь просмотренными.'));
        list(group,watched,movie => `${diary.entries[movie.id].rating} из 5`,'entry');
    },
    log(movie) {
        let rating = diary.entries[movie.id]?.rating || 0;
        const review = element('textarea');
        review.id = 'movie-review';
        review.placeholder = 'Что запомнилось? (необязательно)';
        review.rows = 4;
        review.maxLength = 1000;
        review.value = diary.entries[movie.id]?.review || '';
        const warning = element('p','Выбери оценку от 1 до 5','warning');
        warning.setAttribute('role','alert');
        warning.hidden = true;
        const select = element('div','','rating');
        select.setAttribute('role','group');
        select.setAttribute('aria-label','Оценка');
        for (let value = 1; value <= 5; value++) {
            const option = button(String(value),() => {
                rating = value;
                warning.hidden = true;
                [...select.children].forEach((choice,index) => choice.setAttribute('aria-pressed',String(rating === index+1)));
            });
            option.setAttribute('aria-pressed',String(rating === value));
            select.append(option);
        }
        const label = element('label','Отзыв');
        label.htmlFor = review.id;
        block(screen,'stack',element('h2',movie.title),element('label','Оценка'),select,warning,label,review);
        block(screen,'group',button('Сохранить',() => {
            if (!rating) { warning.hidden = false; return; }
            diary.entries[movie.id] = {rating,review:review.value.trim(),updatedAt:Date.now()};
            diary.planned = diary.planned.filter(id => id !== movie.id);
            persist();
            open('journal');
        },'primary'));
    },
    reviews() {
        const group = block(screen,'stack');
        const withReviews = reviewedMovies().filter(movie => diary.entries[movie.id].review);
        if (!withReviews.length) group.append(element('p','Здесь появятся отзывы, которые ты оставишь после просмотра.'));
        list(group,withReviews,movie => diary.entries[movie.id].review.slice(0,54),'entry');
    },
    entry(movie) {
        const entry = diary.entries[movie.id];
        const section = block(screen,'stack',element('h2',movie.title));
        if (entry) {
            section.append(element('p',`Оценка: ${entry.rating} из 5`), element('p',new Date(entry.updatedAt).toLocaleDateString('ru-RU',{dateStyle:'medium'})));
            block(screen,'group',element('h2','Отзыв'),element('p',entry.review || 'Отзыв пока не написан.','review-copy'));
        }
        block(screen,'group',button('Изменить запись',() => open('log',movie.id),'primary'));
    },
    stats() {
        const entries = Object.values(diary.entries);
        const average = entries.length ? `${(entries.reduce((last,entry) => last + entry.rating,0)/entries.length).toFixed(1).replace('.',',')} из 5` : '—';
        const rows = [['Просмотрено',entries.length],['Хочу посмотреть',diary.planned.length],['Написано отзывов',entries.filter(entry => entry.review).length],['Средняя оценка',average]];
        const stack = block(screen,'stack');
        for (const [name,value] of rows) block(stack,'stat',element('p',name),element('strong',String(value)));
    },
};

function reviewedMovies() {
    return movies.filter(movie => diary.entries[movie.id]).sort((a,b) => diary.entries[b.id].updatedAt - diary.entries[a.id].updatedAt);
}

function render() {
    const {name,id} = route;
    const movie = movies.find(item => item.id === id) || movies[0];
    header.replaceChildren();
    screen.replaceChildren();
    screen.dataset.name = name;
    const root = Object.hasOwn(topLevel,name);
    if (!root) {
        const control = button('‹',back);
        control.setAttribute('aria-label','Назад');
        header.append(control);
    }
    header.append(element('h1',titles[name]));
    nav.hidden = !root;
    nav.replaceChildren();
    if (root) for (const [destination,label] of Object.entries(topLevel)) {
        const control = button(label,() => open(destination));
        if (destination === name) control.setAttribute('aria-current','page');
        nav.append(control);
    }
    views[name](movie);
}

render();
