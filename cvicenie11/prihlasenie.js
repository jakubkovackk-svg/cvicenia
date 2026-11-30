const prihlasenieForm = document.getElementById("prihlasenieForm");
const vysledokEl = document.getElementById("vysledok");

function zobrazStavPrihlasenia(pouzivatel) {
    vysledokEl.innerHTML = "";

    const info = document.createElement("p");
    info.style.color = "green";
    info.textContent = `Prihlásený používateľ: ${pouzivatel.meno} (${pouzivatel.email})`;
    vysledokEl.appendChild(info);
}

prihlasenieForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    const udaje = {
        email: document.getElementById("email").value,
        heslo: document.getElementById("heslo").value
    };

    const odpoved = await fetch("/api/prihlasenie", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(udaje)
    });
    const data = await odpoved.json();

    if (!odpoved.ok) {
        vysledokEl.innerHTML = "";
        const chyba = document.createElement("p");
        chyba.style.color = "red";
        chyba.textContent = data.sprava;
        vysledokEl.appendChild(chyba);
        return;
    }

    prihlasenieForm.reset();
    zobrazStavPrihlasenia(data.pouzivatel);
});

fetch("/api/me")
    .then(function (odpoved) {
        if (odpoved.status === 401) return null;
        if (!odpoved.ok) throw new Error("Stav prihlásenia sa nepodarilo overiť");
        return odpoved.json();
    })
    .then(function (data) {
        if (data && data.prihlaseny) zobrazStavPrihlasenia(data.pouzivatel);
    })
    .catch(function (chyba) {
        vysledokEl.textContent = chyba.message;
    });
