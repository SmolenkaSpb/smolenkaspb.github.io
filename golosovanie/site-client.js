(() => {
    const app = document.querySelector('[data-api]');
    const api = app.dataset.api;
    const notice = document.querySelector('#service-status');

    async function call(path, options = {}) {
        const abort = new AbortController();
        const timer = setTimeout(() => abort.abort(), 12000);
        try {
            const response = await fetch(api + path, {
                ...options, signal: abort.signal, credentials: 'omit', cache: 'no-store'
            });
            if (!response.ok) {
                const result = await response.json().catch(() => ({}));
                throw new Error(result.error || 'Не удалось выполнить запрос.');
            }
            return options.download ? await response.blob() : await response.json();
        } finally {
            clearTimeout(timer);
        }
    }

    function showError(error) {
        notice.textContent = error instanceof TypeError || error.name === 'AbortError' ?
            'Сервис временно недоступен. Попробуйте ещё раз.' : error.message;
        notice.hidden = false;
    }

    function add(parent, tag, text, className) {
        const element = document.createElement(tag);
        if (text !== undefined) element.textContent = text;
        if (className) element.className = className;
        parent.append(element);
        return element;
    }

    function showResults(container, data) {
        container.replaceChildren();
        const caption = data.preliminary ? 'Гаражей в сводке: ' : 'Учтено бюллетеней: ';
        add(container, 'p', caption + data.total + '.');
        if (data.garage_numbers && data.garage_numbers.length) {
            const card = add(container, 'section', undefined, 'step');
            add(card, 'h2', 'Номера гаражей');
            const list = add(card, 'ul', undefined, 'garage-list');
            data.garage_numbers.forEach(number => add(list, 'li', '№' + number));
        }
        data.results.forEach(([number, wording, counts]) => {
            const card = add(container, 'section', undefined, 'step');
            add(card, 'h2', number + '. ' + wording);
            const list = add(card, 'ul', undefined, 'result-bars');
            counts.forEach((count, i) => {
                const row = add(list, 'li');
                add(row, 'span', ['За', 'Против', 'Воздержались'][i]);
                add(row, 'strong', String(count));
                const bar = add(row, 'progress');
                bar.setAttribute('aria-hidden', 'true');
                bar.max = Math.max(1, data.total);
                bar.value = count;
            });
        });
    }

    if (app.dataset.screen === 'vote') {
        const form = document.querySelector('#ballot');
        const send = document.querySelector('#send-ballot');
        call('/api/status').then(state => {
            if (!state.open) {
                notice.textContent = 'Приём голосов закрыт.';
                return;
            }
            if (state.version !== app.dataset.version) {
                notice.textContent = 'Бюллетень обновился. Обновите страницу и попробуйте снова.';
                return;
            }
            notice.hidden = true;
            const date = new Intl.DateTimeFormat('ru-RU', {
                dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Moscow'
            }).format(new Date(state.closes_at));
            const label = state.test_mode ? 'Тестовый режим. Пробные голоса не войдут в официальные итоги. ' : '';
            document.querySelector('#deadline').textContent = label + 'До ' + date + ' по Москве';
            form.hidden = false;
        }).catch(showError);

        form.addEventListener('submit', async event => {
            if (event.defaultPrevented) return;
            event.preventDefault();
            notice.hidden = true;
            const body = new URLSearchParams(new FormData(form));
            body.set('version', app.dataset.version);
            try {
                await call('/api/vote', {method: 'POST', body});
                form.hidden = true;
                const received = document.querySelector('#received');
                received.hidden = false;
                received.focus();
            } catch (error) {
                showError(error);
                notice.focus();
            } finally {
                send.disabled = false;
                send.textContent = 'Отправить бюллетень';
            }
        });
    }

    if (app.dataset.screen === 'results') {
        const container = document.querySelector('#results');
        let loading = false;
        let last = '';
        const refresh = async () => {
            if (loading) return;
            loading = true;
            try {
                const data = await call('/api/results');
                const current = JSON.stringify(data);
                if (current !== last && (data.published || data.preliminary)) showResults(container, data);
                last = current;
                notice.hidden = false;
                if (data.published) notice.textContent = 'Окончательные итоги после проверки бюллетеней.';
                else if (data.test_mode) notice.textContent = 'Тестовые результаты. Пробные голоса не войдут в официальные итоги.';
                else notice.textContent = 'Предварительный подсчёт по последнему бюллетеню каждого гаража.';
            } catch (error) {
                showError(error);
            } finally {
                loading = false;
            }
        };
        refresh();
        setInterval(() => { if (!document.hidden) refresh(); }, 15000);
        document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
    }

    if (app.dataset.screen === 'admin') {
        notice.hidden = true;
        const login = document.querySelector('#login');
        const work = document.querySelector('#admin-work');
        let authorization;
        const admin = (path, options = {}) =>
            call(path, {...options, headers: {...options.headers, Authorization: authorization}});

        async function load(mode = 'register') {
            const container = document.querySelector('#admin-content');
            notice.hidden = true;
            const preview = mode === 'results';
            const data = await admin('/api/admin' + (preview ? '/results' : ''));
            container.replaceChildren();
            if (preview) {
                showResults(container, data);
                const back = add(container, 'button', 'К реестру', 'secondary');
                back.addEventListener('click', () => load().catch(showError));
                if (data.can_publish) {
                    const publish = add(container, 'button', 'Опубликовать итоги');
                    publish.addEventListener('click', async () => {
                        if (!confirm('Показать итоговые суммы всем участникам?')) return;
                        publish.disabled = true;
                        try {
                            await admin('/api/admin/results/publish', {
                                method: 'POST', body: new URLSearchParams({csrf: data.csrf, version: data.version})
                            });
                            await load('results');
                        } catch (error) {
                            showError(error);
                            publish.disabled = false;
                        }
                    });
                }
                return;
            }

            add(container, 'p', 'Отправок: ' + data.rows.length + '. Гаражей: ' +
                data.garages + '. Учтено: ' + data.accepted + '.');
            const actions = add(container, 'div', undefined, 'button-row');
            const results = add(actions, 'button', 'Предварительные итоги', 'secondary');
            results.addEventListener('click', () => load('results').catch(showError));
            const download = add(actions, 'button', 'Скачать CSV', 'secondary');
            download.addEventListener('click', async () => {
                try {
                    const file = await admin('/api/admin/ballots.csv', {download: true});
                    const url = URL.createObjectURL(file);
                    const link = document.createElement('a');
                    link.href = url;
                    link.download = 'smolenka-ballots.csv';
                    container.append(link);
                    link.click();
                    link.remove();
                    setTimeout(() => URL.revokeObjectURL(url), 1000);
                } catch (error) { showError(error); }
            });
            const form = add(container, 'form');
            const region = add(form, 'div', undefined, 'table-scroll');
            region.tabIndex = 0;
            region.setAttribute('role', 'region');
            region.setAttribute('aria-label', 'Реестр бюллетеней');
            const table = add(region, 'table');
            add(table, 'caption', 'Бюллетени для проверки');
            const header = add(add(table, 'thead'), 'tr');
            data.headings.forEach(label => { add(header, 'th', label).scope = 'col'; });
            const rows = add(table, 'tbody');
            data.rows.forEach(([state, id, ...cells]) => {
                const row = add(rows, 'tr');
                const counted = add(row, 'td');
                if (state === 'Заменён' || data.published) counted.textContent = state;
                else {
                    const label = add(counted, 'label', undefined, 'review-toggle');
                    const checkbox = add(label, 'input');
                    checkbox.type = 'checkbox';
                    checkbox.name = 'accepted';
                    checkbox.value = id;
                    checkbox.checked = state === 'Да';
                    checkbox.setAttribute('aria-label', 'Учесть бюллетень ' + id);
                }
                [id, ...cells].forEach(cell => add(row, 'td', cell));
            });
            if (!data.published) {
                const save = add(form, 'button', 'Сохранить и показать итоги');
                save.type = 'submit';
                form.addEventListener('submit', async event => {
                    event.preventDefault();
                    save.disabled = true;
                    const body = new URLSearchParams(new FormData(form));
                    body.set('csrf', data.csrf);
                    body.set('version', data.version);
                    try {
                        await admin('/api/admin/review', {method: 'POST', body});
                        await load('results');
                    } catch (error) {
                        showError(error);
                        save.disabled = false;
                    }
                });
            }
        }

        login.addEventListener('submit', async event => {
            event.preventDefault();
            const input = document.querySelector('#admin-password');
            const button = login.querySelector('button');
            button.disabled = true;
            try {
                authorization = 'Basic ' + btoa('admin:' + input.value);
                await load();
                input.value = '';
                login.hidden = true;
                work.hidden = false;
            } catch (error) {
                authorization = undefined;
                showError(error);
            } finally {
                button.disabled = false;
            }
        });
        document.querySelector('#logout').addEventListener('click', () => {
            authorization = undefined;
            document.querySelector('#admin-content').replaceChildren();
            work.hidden = true;
            notice.hidden = true;
            login.hidden = false;
            document.querySelector('#admin-password').focus();
        });
    }
})();
