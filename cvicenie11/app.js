function inicializujStav() {
    if (localStorage.getItem('tema') === 'dark') {
        document.body.classList.add('dark-mode');
    }

    const temaBtn = document.getElementById('temaBtn');
    if (temaBtn) {
        temaBtn.addEventListener('click', function () {
            document.body.classList.toggle('dark-mode');
            const tema = document.body.classList.contains('dark-mode') ? 'dark' : 'light';
            localStorage.setItem('tema', tema);
        });
    }

    const stavEl = document.getElementById('stavPrihlasenia');
    if (!stavEl) return;

    fetch('/api/me')
        .then(function (odpoved) {
            if (odpoved.status === 401) return null;
            if (!odpoved.ok) throw new Error('Stav prihlásenia sa nepodarilo overiť');
            return odpoved.json();
        })
        .then(function (data) {
            stavEl.replaceChildren();
            if (!data || !data.prihlaseny) {
                const odkaz = document.createElement('a');
                odkaz.href = 'prihlasenie.html';
                odkaz.textContent = 'Neprihlásený';
                stavEl.appendChild(odkaz);
                return;
            }

            const meno = document.createElement('span');
            meno.textContent = `Prihlásený: ${data.pouzivatel.meno}`;
            stavEl.appendChild(meno);

            const odhlasitBtn = document.createElement('button');
            odhlasitBtn.type = 'button';
            odhlasitBtn.textContent = 'Odhlásiť';
            odhlasitBtn.addEventListener('click', function () {
                fetch('/api/odhlasenie', {method: 'POST'})
                    .then(function (odpoved) {
                        if (!odpoved.ok) throw new Error('Odhlásenie sa nepodarilo');
                        location.reload();
                    })
                    .catch(function (chyba) {
                        stavEl.textContent = chyba.message;
                    });
            });
            stavEl.appendChild(odhlasitBtn);
        })
        .catch(function (chyba) {
            stavEl.textContent = chyba.message;
        });
}

fetch('/topbar.html')
    .then(function (odpoved) {
        if (!odpoved.ok) throw new Error('Navigáciu sa nepodarilo načítať');
        return odpoved.text();
    })
    .then(function (html) {
        const topbar = document.getElementById('topbar');
        if (topbar) {
            topbar.innerHTML = html;
            inicializujStav();
        }
    })
    .catch(function (chyba) {
        console.error(chyba);
    });
