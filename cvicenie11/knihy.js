const API_URL = '/api/knihy';
const formular = document.getElementById('formular');
const tabulka = document.getElementById('tabulka');
const sprava = document.getElementById('sprava');
const editor = document.getElementById('editor');
const editForm = document.getElementById('edit-form');
const editorCeny = document.getElementById('editor-ceny');
const cenaForm = document.getElementById('cena-form');
const hladatInput = document.getElementById('hladatInput');
const zoraditSelect = document.getElementById('zoraditSelect');
const smerSelect = document.getElementById('smerSelect');
const mojeVypozickyTabulka = document.getElementById('mojeVypozicky');
const spravaVypoziciek = document.getElementById('spravaVypoziciek');
const vymazVrateneBtn = document.getElementById('vymazVratene');
const poznamkaNovejVypozickyInput = document.getElementById('poznamkaNovejVypozicky');
let upravovanaKnihaId = null;
let menenaCenaKnihaId = null;
let nacitavanieController;

try {
    const poslednyFilter = JSON.parse(localStorage.getItem('poslednyFilter') || 'null');
    if (poslednyFilter && typeof poslednyFilter === 'object') {
        if (typeof poslednyFilter.hladat === 'string') hladatInput.value = poslednyFilter.hladat;
        if (['id', 'nazov', 'autor', 'rok', 'cena'].includes(poslednyFilter.zoradit)) {
            zoraditSelect.value = poslednyFilter.zoradit;
        }
        if (['ASC', 'DESC'].includes(poslednyFilter.smer)) smerSelect.value = poslednyFilter.smer;
    }
} catch (chyba) {
    console.error('Uložený filter sa nepodarilo načítať', chyba);
}

function ulozFilter() {
    localStorage.setItem('poslednyFilter', JSON.stringify({
        hladat: hladatInput.value,
        zoradit: zoraditSelect.value,
        smer: smerSelect.value
    }));
}

function zobrazSpravu(text) {
    sprava.textContent = text;
}

async function precitajOdpoved(odpoved) {
    const text = await odpoved.text();
    if (!odpoved.ok) {
        throw new Error(text || 'Požiadavka zlyhala');
    }
    return text;
}

function pridajBunku(riadok, hodnota) {
    const bunka = document.createElement('td');
    bunka.textContent = hodnota;
    riadok.appendChild(bunka);
    return bunka;
}

function pridajTlacidlo(kontajner, text, akcia) {
    const tlacidlo = document.createElement('button');
    tlacidlo.type = 'button';
    tlacidlo.textContent = text;
    tlacidlo.addEventListener('click', akcia);
    kontajner.appendChild(tlacidlo);
}

function vytvorRiadok(kniha) {
    const riadok = document.createElement('tr');
    pridajBunku(riadok, kniha.id);
    pridajBunku(riadok, kniha.nazov);
    pridajBunku(riadok, kniha.autor);
    pridajBunku(riadok, kniha.rok);
    pridajBunku(riadok, kniha.kategoria || 'Beletria');
    pridajBunku(riadok, kniha.pocet_kusov);
    pridajBunku(riadok, `${Number(kniha.cena).toFixed(2)} €`);

    const akcie = document.createElement('td');
    pridajTlacidlo(akcie, 'Upraviť', function () {
        otvorUpravu(kniha);
    });
    pridajTlacidlo(akcie, 'Zmeniť cenu', function () {
        zmenCenu(kniha);
    });
    pridajTlacidlo(akcie, 'Požičať', function () {
        pozicajKnihu(kniha.id);
    });
    pridajTlacidlo(akcie, 'Vymazať', function () {
        vymazKnihu(kniha.id);
    });
    riadok.appendChild(akcie);
    return riadok;
}

async function nacitajKnihy() {
    if (nacitavanieController) {
        nacitavanieController.abort();
    }
    const controller = new AbortController();
    nacitavanieController = controller;
    ulozFilter();
    const hladat = hladatInput.value;
    const zoradit = zoraditSelect.value;
    const smer = smerSelect.value;
    const params = new URLSearchParams({hladat: hladat, zoradit: zoradit, smer: smer});

    try {
        const odpoved = await fetch(`${API_URL}?${params.toString()}`, {
            signal: controller.signal
        });
        if (!odpoved.ok) {
            throw new Error(await odpoved.text() || 'Knihy sa nepodarilo načítať');
        }
        const knihy = await odpoved.json();
        tabulka.replaceChildren(...knihy.map(vytvorRiadok));
    } catch (chyba) {
        if (chyba.name !== 'AbortError') {
            zobrazSpravu(chyba.message);
        }
    }
}

function formatDatum(hodnota) {
    if (!hodnota) return '—';
    if (typeof hodnota === 'string') {
        const zhoda = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/.exec(hodnota);
        if (zhoda) {
            const datum = `${zhoda[3]}. ${zhoda[2]}. ${zhoda[1]}`;
            return zhoda[4] ? `${datum}, ${zhoda[4]}:${zhoda[5]}` : datum;
        }
    }
    const datum = new Date(hodnota);
    return Number.isNaN(datum.getTime()) ? hodnota : datum.toLocaleString('sk-SK');
}

async function nacitajMojeVypozicky() {
    try {
        const odpoved = await fetch('/api/vypozicky/moje');
        if (odpoved.status === 401) {
            mojeVypozickyTabulka.replaceChildren();
            spravaVypoziciek.textContent = 'Pre správu výpožičiek sa prihláste.';
            vymazVrateneBtn.hidden = true;
            return;
        }
        if (!odpoved.ok) {
            const data = await odpoved.json();
            throw new Error(data.sprava || 'Výpožičky sa nepodarilo načítať');
        }

        const vypozicky = await odpoved.json();
        mojeVypozickyTabulka.replaceChildren();
        vymazVrateneBtn.hidden = false;
        vymazVrateneBtn.disabled = !vypozicky.some(function (vypozicka) {
            return Boolean(vypozicka.vratena);
        });
        spravaVypoziciek.textContent = vypozicky.length
            ? ''
            : 'Zatiaľ nemáte žiadne výpožičky.';

        vypozicky.forEach(function (vypozicka) {
            const riadok = document.createElement('tr');
            [vypozicka.nazov, vypozicka.autor, formatDatum(vypozicka.datum_vypozicky),
                vypozicka.vratena ? 'Áno' : 'Nie'].forEach(function (hodnota) {
                pridajBunku(riadok, hodnota);
            });

            const bunkaPoznamky = pridajBunku(riadok, '');
            let poznamkaInput = null;
            if (vypozicka.vratena) {
                bunkaPoznamky.textContent = vypozicka.poznamka || '—';
            } else {
                poznamkaInput = document.createElement('input');
                poznamkaInput.type = 'text';
                poznamkaInput.maxLength = 200;
                poznamkaInput.value = vypozicka.poznamka || '';
                poznamkaInput.setAttribute('aria-label', `Poznámka k výpožičke ${vypozicka.nazov}`);
                bunkaPoznamky.appendChild(poznamkaInput);
            }

            const akcie = document.createElement('td');
            if (!vypozicka.vratena) {
                pridajTlacidlo(akcie, 'Uložiť poznámku', function () {
                    ulozPoznamkuVypozicky(vypozicka.id, poznamkaInput.value);
                });
                pridajTlacidlo(akcie, 'Vrátiť', function () {
                    vratKnihu(vypozicka.id);
                });
            } else {
                akcie.textContent = 'Vrátená';
            }
            riadok.appendChild(akcie);
            mojeVypozickyTabulka.appendChild(riadok);
        });
    } catch (chyba) {
        spravaVypoziciek.textContent = chyba.message;
    }
}

async function pozicajKnihu(knihaId) {
    try {
        const odpoved = await fetch('/api/vypozicky', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
                kniha_id: knihaId,
                poznamka: poznamkaNovejVypozickyInput.value.trim()
            })
        });
        const data = await odpoved.json();
        if (!odpoved.ok) throw new Error(data.sprava || 'Knihu sa nepodarilo požičať');
        spravaVypoziciek.textContent = data.sprava;
        poznamkaNovejVypozickyInput.value = '';
        await nacitajKnihy();
        await nacitajMojeVypozicky();
    } catch (chyba) {
        spravaVypoziciek.textContent = chyba.message;
    }
}

async function ulozPoznamkuVypozicky(vypozickaId, poznamka) {
    try {
        const odpoved = await fetch(`/api/vypozicky/${vypozickaId}/poznamka`, {
            method: 'PATCH',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({poznamka: poznamka})
        });
        const data = await odpoved.json();
        if (!odpoved.ok) throw new Error(data.sprava || 'Poznámku sa nepodarilo uložiť');
        spravaVypoziciek.textContent = data.sprava;
    } catch (chyba) {
        spravaVypoziciek.textContent = chyba.message;
    }
}

async function vratKnihu(vypozickaId) {
    try {
        const odpoved = await fetch(`/api/vypozicky/${vypozickaId}/vratit`, {method: 'PATCH'});
        const data = await odpoved.json();
        if (!odpoved.ok) throw new Error(data.sprava || 'Knihu sa nepodarilo vrátiť');
        spravaVypoziciek.textContent = data.sprava;
        await nacitajKnihy();
        await nacitajMojeVypozicky();
    } catch (chyba) {
        spravaVypoziciek.textContent = chyba.message;
    }
}

vymazVrateneBtn.addEventListener('click', async function () {
    try {
        const odpoved = await fetch('/api/vypozicky/vratene', {method: 'DELETE'});
        const data = await odpoved.json();
        if (!odpoved.ok) throw new Error(data.sprava || 'Výpožičky sa nepodarilo vymazať');
        spravaVypoziciek.textContent = data.sprava;
        await nacitajMojeVypozicky();
    } catch (chyba) {
        spravaVypoziciek.textContent = chyba.message;
    }
});

formular.addEventListener('submit', async function (udalost) {
    udalost.preventDefault();
    const udaje = new FormData(formular);
    const kniha = {
        nazov: udaje.get('nazov').trim(),
        autor: udaje.get('autor').trim(),
        rok: Number(udaje.get('rok')),
        cena: Number(udaje.get('cena'))
    };

    try {
        const odpoved = await fetch(API_URL, {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(kniha)
        });
        zobrazSpravu(await precitajOdpoved(odpoved));
        formular.reset();
        await nacitajKnihy();
    } catch (chyba) {
        zobrazSpravu(chyba.message);
    }
});

function otvorUpravu(kniha) {
    upravovanaKnihaId = kniha.id;
    const udaje = new FormData();
    udaje.set('nazov', kniha.nazov);
    udaje.set('autor', kniha.autor);
    udaje.set('rok', kniha.rok);
    udaje.set('cena', kniha.cena);
    for (const [nazov, hodnota] of udaje.entries()) {
        editForm.elements.namedItem(nazov).value = hodnota;
    }
    editor.showModal();
}

document.getElementById('zrusit-edit').addEventListener('click', function () {
    editor.close();
});

document.getElementById('zrusit-zmenu-ceny').addEventListener('click', function () {
    editorCeny.close();
});

editForm.addEventListener('submit', async function (udalost) {
    udalost.preventDefault();
    const udaje = new FormData(editForm);
    const kniha = {
        nazov: udaje.get('nazov').trim(),
        autor: udaje.get('autor').trim(),
        rok: Number(udaje.get('rok')),
        cena: Number(udaje.get('cena'))
    };

    try {
        const odpoved = await fetch(`${API_URL}/${upravovanaKnihaId}`, {
            method: 'PUT',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(kniha)
        });
        zobrazSpravu(await precitajOdpoved(odpoved));
        editor.close();
        await nacitajKnihy();
    } catch (chyba) {
        zobrazSpravu(chyba.message);
    }
});

function zmenCenu(kniha) {
    menenaCenaKnihaId = kniha.id;
    cenaForm.elements.namedItem('cena').value = Number(kniha.cena).toFixed(2);
    editorCeny.showModal();
}

cenaForm.addEventListener('submit', async function (udalost) {
    udalost.preventDefault();
    const cenaText = new FormData(cenaForm).get('cena');
    const cena = Number(cenaText);
    if (cenaText === '' || !Number.isFinite(cena) || cena < 0) {
        zobrazSpravu('Neplatná cena');
        return;
    }

    try {
        const odpoved = await fetch(`${API_URL}/${menenaCenaKnihaId}/cena`, {
            method: 'PATCH',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({cena: cena})
        });
        zobrazSpravu(await precitajOdpoved(odpoved));
        editorCeny.close();
        await nacitajKnihy();
    } catch (chyba) {
        zobrazSpravu(chyba.message);
    }
});

async function vymazKnihu(id) {
    if (!confirm('Vymazať knihu?')) return;

    try {
        const odpoved = await fetch(`${API_URL}/${id}`, {method: 'DELETE'});
        zobrazSpravu(await precitajOdpoved(odpoved));
        await nacitajKnihy();
    } catch (chyba) {
        zobrazSpravu(chyba.message);
    }
}

hladatInput.addEventListener('input', nacitajKnihy);
zoraditSelect.addEventListener('change', nacitajKnihy);
smerSelect.addEventListener('change', nacitajKnihy);
document.getElementById('resetFilterBtn').addEventListener('click', function () {
   hladatInput.value = '';
   zoraditSelect.value = 'cena';
   smerSelect.value = 'ASC';
   ulozFilter();
   nacitajKnihy();
});

nacitajKnihy();
nacitajMojeVypozicky();
