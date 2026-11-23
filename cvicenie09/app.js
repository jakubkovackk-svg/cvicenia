fetch("/topbar.html")
    .then(function (odpoved) {
        if (!odpoved.ok) throw new Error("Navigáciu sa nepodarilo načítať");
        return odpoved.text();
    })
    .then(function (html) {
        const topbar = document.getElementById("topbar");
        if (topbar) topbar.innerHTML = html;
    })
    .catch(function (chyba) {
        console.error(chyba);
    });
