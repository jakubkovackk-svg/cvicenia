const infoEl = document.getElementById('vystupInfo');
const theadEl = document.getElementById('vystupHead');
const tbodyEl = document.getElementById('vystupBody');
const uloziskoVystupu = 'poslednyVystup';

async function nacitajVystup(typ, nazovZostavy) {
    localStorage.setItem(uloziskoVystupu, JSON.stringify({
        typ: typ,
        nazovZostavy: nazovZostavy
    }));
    infoEl.textContent = `Načítavam zostavu: ${nazovZostavy}`;
    theadEl.replaceChildren();
    tbodyEl.replaceChildren();

    try {
        const odpoved = await fetch(`/api/vystupy/${encodeURIComponent(typ)}`);
        if (!odpoved.ok) {
            const chyba = await odpoved.text();
            throw new Error(chyba || 'Výstup sa nepodarilo načítať');
        }

        const data = await odpoved.json();
        infoEl.textContent = `Zostava: ${nazovZostavy} | Počet záznamov: ${data.length}`;
        if (data.length === 0) return;

        const stlpce = Object.keys(data[0]);
        const riadokHlavicky = document.createElement('tr');
        stlpce.forEach(function (stlpec) {
            const bunka = document.createElement('th');
            bunka.scope = 'col';
            bunka.textContent = stlpec;
            riadokHlavicky.appendChild(bunka);
        });
        theadEl.appendChild(riadokHlavicky);

        data.forEach(function (zaznam) {
            const riadok = document.createElement('tr');
            stlpce.forEach(function (stlpec) {
                const bunka = document.createElement('td');
                const hodnota = zaznam[stlpec];
                if (hodnota === null || hodnota === undefined) {
                    bunka.textContent = 'NULL';
                } else if (stlpec === 'vratena') {
                    bunka.textContent = hodnota ? 'Áno' : 'Nie';
                } else {
                    bunka.textContent = hodnota;
                }
                riadok.appendChild(bunka);
            });
            tbodyEl.appendChild(riadok);
        });
    } catch (chyba) {
        infoEl.textContent = chyba.message;
    }
}

document.querySelectorAll('#vystupyTlacidla button').forEach(function (tlacidlo) {
    tlacidlo.addEventListener('click', function () {
        nacitajVystup(tlacidlo.dataset.typ, tlacidlo.textContent);
    });
});

const ulozenyVystup = localStorage.getItem(uloziskoVystupu);
if (ulozenyVystup) {
    try {
        const predvolba = JSON.parse(ulozenyVystup);
        const tlacidlo = Array.from(document.querySelectorAll('#vystupyTlacidla button'))
            .find(function (prvok) {
                return prvok.dataset.typ === predvolba.typ;
            });
        if (tlacidlo) nacitajVystup(tlacidlo.dataset.typ, tlacidlo.textContent);
    } catch (chyba) {
        console.error('Poslednú zostavu sa nepodarilo obnoviť', chyba);
    }
}
