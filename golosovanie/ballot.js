(() => {
    const form = document.querySelector('#ballot');
    if (!form) return;

    const steps = Array.from(form.querySelectorAll('[data-step]'));
    const questions = steps.slice(1);
    const review = form.querySelector('#review');
    const reviewList = form.querySelector('#review-list');
    const progressPanel = form.querySelector('#voting-progress');
    const progressText = form.querySelector('#progress-text');
    const progress = form.querySelector('progress');
    const navigation = form.querySelector('#navigation');
    const back = form.querySelector('#back');
    const next = form.querySelector('#next');
    const submit = form.querySelector('#send-ballot');
    const message = form.querySelector('#step-error');
    const garage = form.elements.namedItem('garage');
    const surname = form.elements.namedItem('surname');
    const reviewIndex = steps.length;
    let current = 0;
    let restoreEdit = null;

    function addReviewItem(title, answer, index, editLabel) {
        const item = document.createElement('li');
        item.className = 'review-item';
        const label = document.createElement('p');
        label.textContent = title;
        const value = document.createElement('p');
        value.className = 'review-answer';
        value.textContent = answer;
        const edit = document.createElement('button');
        edit.type = 'button';
        edit.className = 'secondary edit';
        edit.textContent = editLabel;
        edit.addEventListener('click', () => {
            const fields = Array.from(steps[index].querySelectorAll('input'));
            const snapshot = fields.map(field => field.type === 'radio' ? field.checked : field.value);
            restoreEdit = () => fields.forEach((field, i) => {
                if (field.type === 'radio') field.checked = snapshot[i];
                else field.value = snapshot[i];
            });
            show(index);
        });
        item.append(label, value, edit);
        reviewList.append(item);
    }

    function buildReview() {
        reviewList.replaceChildren();
        addReviewItem('Номер гаража и фамилия', garage.value + ', ' + surname.value, 0, 'Изменить данные');
        questions.forEach((question, i) => {
            const title = question.querySelector('legend').textContent;
            const selected = question.querySelector('input:checked');
            addReviewItem(title, selected.value, i + 1, 'Изменить ответ ' + question.dataset.number);
        });
    }

    function show(index, focus = true) {
        current = index;
        const reviewing = index === reviewIndex;
        steps.forEach((step, i) => { step.hidden = i !== index; });
        review.hidden = !reviewing;
        submit.hidden = !reviewing;
        back.hidden = index === 0 && !restoreEdit;
        back.textContent = restoreEdit ? 'Отмена' : 'Назад';
        next.hidden = reviewing;
        if (restoreEdit) next.textContent = 'К проверке';
        else if (index === 0) next.textContent = 'К вопросам';
        else if (index === questions.length) next.textContent = 'Проверить ответы';
        else next.textContent = 'Дальше';
        message.textContent = '';
        progress.value = reviewing ? questions.length : index;
        progressText.textContent = reviewing ? 'Проверка и отправка' :
            (index === 0 ? 'Начало голосования' : 'Вопрос ' + index + ' из ' + questions.length);
        const active = reviewing ? review : steps[index];
        if (reviewing) buildReview();
        if (focus) active.querySelector('[data-heading]').focus();
    }

    function validate(index) {
        if (index === 0) {
            for (const field of [garage, surname]) {
                field.value = field.value.trim();
                if (!field.checkValidity()) {
                    field.reportValidity();
                    return false;
                }
            }
            return true;
        }
        if (steps[index].querySelector('input:checked')) return true;
        message.textContent = 'Выберите один вариант ответа.';
        steps[index].querySelector('input').focus();
        return false;
    }

    function advance() {
        if (!validate(current)) return;
        const destination = restoreEdit ? reviewIndex : current + 1;
        restoreEdit = null;
        show(destination);
    }

    form.addEventListener('change', () => { message.textContent = ''; });
    form.addEventListener('keydown', event => {
        if (current === 0 && event.target instanceof HTMLInputElement && event.key === 'Enter') {
            event.preventDefault();
            advance();
        }
    });
    next.addEventListener('click', advance);
    back.addEventListener('click', () => {
        const destination = restoreEdit ? reviewIndex : current - 1;
        if (restoreEdit) restoreEdit();
        restoreEdit = null;
        show(destination);
    });
    form.addEventListener('submit', event => {
        if (current !== reviewIndex) {
            event.preventDefault();
            return;
        }
        const missing = steps.findIndex((step, index) => index === 0 ?
            !garage.checkValidity() || !surname.checkValidity() : !step.querySelector('input:checked'));
        if (missing !== -1) {
            event.preventDefault();
            show(missing);
            validate(missing);
            return;
        }
        submit.disabled = true;
        submit.textContent = 'Отправляем…';
    });
    window.addEventListener('pageshow', () => {
        submit.disabled = false;
        submit.textContent = 'Отправить бюллетень';
    });

    form.noValidate = true;
    progress.max = questions.length;
    progressPanel.hidden = false;
    navigation.hidden = false;
    show(0, false);
})();
