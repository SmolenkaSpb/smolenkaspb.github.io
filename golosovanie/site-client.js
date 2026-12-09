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
        const caption = data.preliminary ? 'Участников в сводке: ' : 'Учтено бюллетеней: ';
        add(container, 'p', caption + data.total + '.');
        if (data.garage_numbers && data.garage_numbers.length) {
            const card = add(container, 'section', undefined, 'step');
            add(card, 'h2', 'Номера гаражей');
            const list = add(card, 'ul', undefined, 'garage-list');
            data.garage_numbers.forEach(number => add(list, 'li', '№' + number));
        }
        data.results.forEach(([number, wording, counts, labels]) => {
            const card = add(container, 'section', undefined, 'step');
            add(card, 'h2', number + '. ' + wording);
            const list = add(card, 'ul', undefined, 'result-bars');
            counts.forEach((count, i) => {
                const row = add(list, 'li');
                add(row, 'span', (labels || ['За', 'Против', 'Воздержались'])[i]);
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
        const cabinet = document.querySelector('#cabinet');
        const savedAnswers = document.querySelector('#saved-answers');
        const edit = document.querySelector('#edit-ballot');
        const goBack = document.querySelector('#return-to-cabinet');
        const stateText = document.querySelector('#cabinet-state');
        const invite = new URLSearchParams(location.hash.slice(1)).get('invite');
        const dateFormat = new Intl.DateTimeFormat('ru-RU', {
            dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Moscow'
        });
        let saved = null;
        let open = false;

        function showCabinet(focus = false, justSaved = false) {
            form.hidden = true;
            cabinet.hidden = false;
            edit.hidden = !open || !saved;
            savedAnswers.replaceChildren();
            stateText.textContent = saved ?
                (justSaved ? 'Ваш голос учтён в предварительной сводке. ' : '') +
                    'Бюллетень отправлен ' + dateFormat.format(new Date(saved.received_at)) + ' по Москве.' :
                'Бюллетень ещё не отправлен.';
            if (saved) {
                form.querySelectorAll('[data-number]').forEach(question => {
                    const number = question.dataset.number;
                    if (!Object.hasOwn(saved.answers, number)) return;
                    const row = add(savedAnswers, 'li', undefined, 'review-item');
                    add(row, 'p', question.querySelector('legend').textContent);
                    const answer = saved.answers[number];
                    const field = Array.from(question.querySelectorAll('input[type="radio"]'))
                        .find(input => input.value === answer);
                    const label = field ? field.closest('label').querySelector('span').textContent : answer;
                    add(row, 'p', label, 'review-answer');
                });
            }
            if (focus) document.querySelector('#cabinet-heading').focus();
        }

        if (!invite) {
            notice.textContent = 'Откройте личную ссылку, которую прислал председатель.';
        } else {
            call('/api/status').then(async state => {
                if (state.version !== app.dataset.version) {
                    notice.textContent = 'Бюллетень обновился. Обновите страницу и попробуйте снова.';
                    return;
                }
                const identity = await call('/api/invitation', {
                    method: 'POST', body: new URLSearchParams({invite})
                });
                const label = identity.surname + ' · гараж №' + identity.garage;
                document.querySelector('#voter-identity').textContent = label;
                document.querySelector('#cabinet-identity').textContent = label;
                saved = identity.ballot;
                open = identity.open;
                document.querySelector('#deadline').textContent = !open ? 'Приём голосов закрыт.' :
                    state.closes_at ? 'До ' + dateFormat.format(new Date(state.closes_at)) + ' по Москве' :
                        'Приём голосов открыт.';
                notice.hidden = true;
                if (saved || !open) showCabinet();
                else form.hidden = false;
            }).catch(showError);
        }

        edit.addEventListener('click', () => {
            form.querySelectorAll('input[type="radio"]').forEach(input => {
                input.checked = input.value === saved.answers[input.name];
            });
            notice.hidden = true;
            cabinet.hidden = true;
            form.hidden = false;
            goBack.hidden = false;
            form.dispatchEvent(new Event('ballot:review'));
        });

        goBack.querySelector('button').addEventListener('click', () => showCabinet(true));

        form.addEventListener('submit', async event => {
            if (event.defaultPrevented) return;
            event.preventDefault();
            notice.hidden = true;
            const body = new URLSearchParams(new FormData(form));
            body.set('version', app.dataset.version);
            body.set('invite', invite);
            body.set('previous_ballot', saved ? saved.id : 0);
            try {
                saved = await call('/api/vote', {method: 'POST', body});
                showCabinet(true, true);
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
                else notice.textContent = 'Предварительный подсчёт по последнему бюллетеню каждого участника.';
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
        const receivedTime = new Intl.DateTimeFormat('ru-RU', {
            day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Moscow'
        });
        let authorization;
        const admin = (path, options = {}) =>
            call(path, {...options, headers: {...options.headers, Authorization: authorization}});

        function metricRow(parent, title) {
            const cell = add(parent, 'div', undefined, 'registry-cell');
            add(cell, 'dt', title);
            return add(cell, 'dd');
        }

        function addBallot(list, row, questions, published, documents) {
            const [state, id, when, garage, surname, repeated, ...answers] = row;
            const entry = add(list, 'li', undefined, 'registry-ballot');
            const fields = add(entry, 'dl', undefined, 'registry-ballot-fields');
            metricRow(fields, 'Гараж').textContent = '№' + garage;
            metricRow(fields, 'Участник').textContent = surname;
            metricRow(fields, 'Документ о членстве').textContent = documents[id];
            const time = add(metricRow(fields, 'Получен (МСК)'), 'time', receivedTime.format(new Date(when)));
            time.dateTime = when;
            const status = state === 'Заменён' ? state : state === 'Да' ? 'Учтён' : published ? 'Не учтён' : 'На проверке';
            const statusField = metricRow(fields, 'Статус');
            add(statusField, 'span', status, state === 'Да' ? 'registry-status accepted' : 'registry-status');
            if (repeated) add(statusField, 'span', 'Последний голос по гаражу', 'registry-note');

            const selection = metricRow(fields, 'Решение организатора');
            if (!published && state !== 'Заменён') {
                const label = add(selection, 'label', undefined, 'registry-select');
                const checkbox = add(label, 'input');
                checkbox.type = 'checkbox';
                checkbox.name = 'accepted';
                checkbox.value = id;
                checkbox.checked = state === 'Да';
                checkbox.setAttribute('aria-label', 'Учесть бюллетень ' + id + ' гаража ' + garage);
                add(label, 'span', 'Учесть');
            } else {
                selection.textContent = state === 'Да' ? 'Учтён' : 'Не учтён';
            }
            const details = add(entry, 'details', undefined, 'registry-answers');
            add(details, 'summary', 'Ответы · бюллетень №' + id);
            const listOfAnswers = add(details, 'dl');
            questions.forEach(([number, label], i) => {
                const answer = metricRow(listOfAnswers, number + '. ' + label);
                answer.textContent = answers[i] || 'Ответ отсутствует';
            });
        }

        async function load(mode = 'register') {
            const container = document.querySelector('#admin-content');
            notice.hidden = true;
            const preview = mode === 'results';
            const session = authorization;
            const data = await admin('/api/admin' + (preview ? '/results' : ''));
            if (session !== authorization) return;
            container.replaceChildren();
            if (preview) {
                const actions = add(container, 'div', undefined, 'button-row registry-actions');
                const back = add(actions, 'button', 'К реестру', 'secondary');
                back.addEventListener('click', () => load().catch(showError));
                if (data.can_publish) {
                    const publish = add(actions, 'button', 'Опубликовать итоги');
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
                showResults(add(container, 'div'), data);
                return;
            }

            const stats = add(container, 'dl', undefined, 'registry-stats');
            metricRow(stats, 'Отправок').textContent = data.rows.length;
            metricRow(stats, 'Участников').textContent = data.garages;
            metricRow(stats, 'Учтено').textContent = data.accepted;
            const actions = add(container, 'div', undefined, 'button-row registry-actions');
            const results = add(actions, 'button', 'Итоги по проверенным', 'secondary');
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
            if (!data.rows.length) {
                add(container, 'p', 'Бюллетеней пока нет.', 'step');
                return;
            }
            const form = add(container, 'form');
            const rows = add(form, 'ul', undefined, 'registry-ballots');
            const questions = data.questions || data.headings.slice(6).map(number => [number, '']);
            data.rows.forEach(row => addBallot(rows, row, questions, data.published, data.membership_documents));
            if (!data.published) {
                const save = add(add(form, 'div', undefined, 'registry-save'), 'button', 'Сохранить и показать итоги');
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
