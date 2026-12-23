// Взнос за квартал, в рублях. Сумма за полгода и год считается от него.
var FEE_PER_QUARTER = 4500;

// Реквизиты для QR-кода по ГОСТ Р 56042 (ST00012 = текст в UTF-8).
var PAYEE = {
  Name: 'ПОТРЕБИТЕЛЬСКИЙ КООПЕРАТИВ ПО СТРОИТЕЛЬСТВУ И ЭКСПЛУАТАЦИИ ГАРАЖЕЙ "СМОЛЕНКА"',
  PersonalAcc: '40703810517135000049',
  BankName: 'ФИЛИАЛ "ЦЕНТРАЛЬНЫЙ" БАНКА ВТБ (ПАО)',
  BIC: '044525411',
  CorrespAcc: '30101810145250000411',
  PayeeINN: '7801089116',
  KPP: '780101001'
};

// Чистая логика: её же проверяет тест в Node.
function buildPayment(garage, kind, part, year) {
  garage = String(garage || '').trim();
  var period, quarters;
  if (kind === 'y') {
    period = year + ' год';
    quarters = 4;
  } else if (kind === 'h') {
    period = part + ' полугодие ' + year + ' года';
    quarters = 2;
  } else {
    period = part + ' квартал ' + year + ' года';
    quarters = 1;
  }
  var sum = FEE_PER_QUARTER * quarters;
  var purpose = 'Взнос за ' + period + ', гараж № ' + (garage || 'Х');
  var fields = ['ST00012'];
  Object.keys(PAYEE).forEach(function (k) { fields.push(k + '=' + PAYEE[k]); });
  fields.push('Purpose=' + purpose);
  fields.push('Sum=' + sum * 100); // в копейках
  return { ready: garage !== '', purpose: purpose, sum: sum, qrText: fields.join('|') };
}

function qrMatrix(text) {
  qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
  var qr = qrcode(0, 'M');
  qr.addData(text, 'Byte');
  qr.make();
  return qr;
}

if (typeof module !== 'undefined') {
  module.exports = { buildPayment: buildPayment, PAYEE: PAYEE };
}

if (typeof document !== 'undefined') (function () {
  var $ = function (id) { return document.getElementById(id); };
  var garage = $('garage');
  var form = $('form');
  var picture = $('qr');
  var matrix;
  var download = $('save-qr');
  var rendered = null;
  var current = null;
  var touch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;

  form.querySelectorAll('[data-quarters]').forEach(function (price) {
    price.textContent = money(FEE_PER_QUARTER * Number(price.dataset.quarters));
  });

  // Годы: прошлый, текущий, следующий.
  var now = new Date();
  var thisYear = now.getFullYear();
  [thisYear - 1, thisYear, thisYear + 1].forEach(function (y) {
    var label = document.createElement('label');
    var input = document.createElement('input');
    input.type = 'radio'; input.name = 'year'; input.value = y;
    if (y === thisYear) input.checked = true;
    var span = document.createElement('span');
    span.textContent = y;
    label.appendChild(input); label.appendChild(span);
    $('years').appendChild(label);
  });
  var q = Math.floor(now.getMonth() / 3) + 1;
  form.elements.quarter.value = String(q);
  form.elements.half.value = q <= 2 ? '1' : '2';

  try { garage.value = localStorage.getItem('garage') || ''; } catch (e) {}

  function money(n) { return String(n).replace(/\B(?=(\d{3})+$)/g, ' ') + ' ₽'; }

  function pngCanvas(qr) {
    var canvas = document.createElement('canvas');
    var n = qr.getModuleCount();
    var scale = 8, quiet = 4;
    var size = (n + quiet * 2) * scale;
    canvas.width = size; canvas.height = size;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#000';
    for (var r = 0; r < n; r++) {
      for (var c = 0; c < n; c++) {
        if (qr.isDark(r, c)) ctx.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
      }
    }
    return canvas;
  }

  function update() {
    var kind = form.elements.kind.value;
    $('f-quarter').hidden = kind !== 'q';
    $('f-half').hidden = kind !== 'h';
    var part = kind === 'q' ? form.elements.quarter.value : form.elements.half.value;
    var num = garage.value.replace(/\s+/g, '');
    current = buildPayment(num, kind, part, form.elements.year.value);

    $('purpose').textContent = current.ready ? current.purpose : 'Сначала введите номер гаража';
    $('purpose').className = current.ready ? '' : 'todo';
    $('sum').textContent = money(current.sum);
    $('print-summary').textContent = current.ready
      ? current.purpose + ' · ' + money(current.sum)
      : 'Для печати укажите номер гаража в форме оплаты.';
    garage.classList.toggle('need', !current.ready);

    $('qr-empty').hidden = current.ready;
    $('qr-ready').hidden = !current.ready;
    $('qr-hint').hidden = !current.ready;
    if (current.ready) {
      if (rendered !== current.qrText) {
        matrix = qrMatrix(current.qrText);
        picture.src = matrix.createDataURL(4, 16);
        rendered = current.qrText;
      }
      $('qr-hint').textContent = touch
        ? 'Скачайте QR-код и откройте его в приложении банка. Если нужен снимок в галерее, сделайте скриншот.'
        : 'Отсканируйте QR-код камерой в приложении банка: реквизиты, назначение и сумма подставятся сами.';
    }
    try { localStorage.setItem('garage', num); } catch (e) {}
  }

  form.addEventListener('input', update);
  form.addEventListener('change', update);
  window.addEventListener('pageshow', update);
  download.addEventListener('click', function () {
    update();
    if (!current.ready) return;
    var canvas = pngCanvas(matrix);
    var link = document.createElement('a');
    link.download = 'smolenka-garazh-' + garage.value.replace(/[^0-9A-Za-zА-Яа-я]/g, '') + '.png';
    function save(url) {
      link.href = url;
      document.body.appendChild(link);
      link.click();
      link.remove();
    }
    function failed() {
      $('qr-hint').textContent = 'Не удалось создать файл. Сделайте скриншот QR-кода.';
    }
    try {
      var png = canvas.toDataURL('image/png');
      if (png.indexOf('data:image/png;base64,') === 0) {
        save(png);
        return;
      }
    } catch (e) { /* Try the Blob encoder below. */ }
    try {
      canvas.toBlob(function (blob) {
        if (!blob) return failed();
        var url = URL.createObjectURL(blob);
        save(url);
        setTimeout(function () { URL.revokeObjectURL(url); }, 30000);
      }, 'image/png');
    } catch (e) { failed(); }
  });
  update();

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy') ? resolve() : reject(); } catch (e) { reject(e); }
      document.body.removeChild(ta);
    });
  }
  function flash(btn, label) {
    var old = btn.dataset.label || btn.textContent;
    btn.dataset.label = old;
    btn.textContent = label;
    btn.classList.add('done');
    clearTimeout(btn._t);
    btn._t = setTimeout(function () {
      btn.textContent = old;
      btn.classList.remove('done');
    }, 1500);
  }
  function wire(btn, getText, okLabel) {
    btn.addEventListener('click', function () {
      copyText(getText()).then(
        function () { flash(btn, okLabel || '✓ Готово'); },
        function () { flash(btn, 'Не вышло'); }
      );
    });
  }

  wire($('copy-sum'), function () { return String(current.sum); });

  var rows = document.querySelectorAll('#req .row');
  rows.forEach(function (row) {
    var btn = row.querySelector('button');
    btn.setAttribute('aria-label', 'Копировать: ' + row.querySelector('dt').textContent);
    wire(btn, function () { return row.querySelector('dd').textContent.trim(); });
  });
  $('print-payment').addEventListener('click', function () {
    update();
    if (!current.ready) {
      garage.focus({ preventScroll: true });
      garage.scrollIntoView({ block: 'center' });
      return;
    }
    window.print();
  });
})();
