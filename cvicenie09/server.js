const express = require('express');
const mysql = require('mysql2');
const bcrypt = require('bcryptjs');
const path = require('path');

const app = express();
app.use(express.json());
app.use(express.static(__dirname));

const db = mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: '',
    database: 'kniznica_db'
});

db.connect(function (chyba) {
    if (chyba) {
        console.log('Chyba databázy:', chyba);
    } else {
        console.log('Databáza je pripojená');
    }
});

function spracujKnihu(body) {
    if (!body || typeof body !== 'object') return null;

    const nazov = typeof body.nazov === 'string' ? body.nazov.trim() : '';
    const autor = typeof body.autor === 'string' ? body.autor.trim() : '';
    const rok = Number(body.rok);
    const cena = Number(body.cena);

    if (
        !nazov ||
        nazov.length > 150 ||
        !autor ||
        autor.length > 120 ||
        body.rok === undefined ||
        body.rok === null ||
        String(body.rok).trim() === '' ||
        !Number.isInteger(rok) ||
        rok <= 0 ||
        body.cena === undefined ||
        body.cena === null ||
        String(body.cena).trim() === '' ||
        !Number.isFinite(cena) ||
        cena < 0
    ) {
        return null;
    }

    return {nazov: nazov, autor: autor, rok: rok, cena: cena};
}

function spracujId(hodnota) {
    const id = Number(hodnota);
    return Number.isInteger(id) && id > 0 ? id : null;
}

function spracujCenu(hodnota) {
    if (
        hodnota === undefined ||
        hodnota === null ||
        String(hodnota).trim() === ''
    ) {
        return null;
    }
    const cena = Number(hodnota);
    return Number.isFinite(cena) && cena >= 0 ? cena : null;
}

app.get(['/api/knihy', '/knihy'], function (req, res) {
    const hladat = typeof req.query.hladat === 'string' ? req.query.hladat.trim() : '';
    const zoradit = typeof req.query.zoradit === 'string' ? req.query.zoradit : 'cena';
    const smer = req.query.smer === 'DESC' ? 'DESC' : 'ASC';
    const povoleneStlpce = ['id', 'nazov', 'autor', 'rok', 'cena'];
    const stlpec = povoleneStlpce.includes(zoradit) ? zoradit : 'cena';
    let sql = 'SELECT * FROM knihy';
    const parametre = [];

    if (hladat !== '') {
        sql += ' WHERE nazov LIKE ? OR autor LIKE ?';
        parametre.push(`%${hladat}%`, `%${hladat}%`);
    }
    sql += ` ORDER BY ${stlpec} ${smer}`;

    db.query(sql, parametre, function (chyba, knihy) {
        if (chyba) return res.status(500).send('Chyba SQL');
        res.json(knihy);
    });
});

app.post(['/api/knihy', '/knihy'], function (req, res) {
    const kniha = spracujKnihu(req.body);
    if (!kniha) {
        res.status(400).send('Neplatné údaje');
        return;
    }

    const sql = 'INSERT INTO knihy (nazov, autor, rok, cena) VALUES (?, ?, ?, ?)';
    db.query(sql, [kniha.nazov, kniha.autor, kniha.rok, kniha.cena], function (chyba) {
        if (chyba) res.status(500).send('Chyba pridania');
        else res.send('Pridané');
    });
});

app.patch(['/api/knihy/:id/cena', '/knihy/:id/cena'], function (req, res) {
    const id = spracujId(req.params.id);
    const cena = spracujCenu(req.body && req.body.cena);
    if (id === null || cena === null) {
        res.status(400).send('Neplatné údaje');
        return;
    }

    db.query('SELECT id FROM knihy WHERE id = ?', [id], function (chyba, knihy) {
        if (chyba) {
            res.status(500).send('Chyba kontroly knihy');
        } else if (knihy.length === 0) {
            res.status(404).send('Kniha neexistuje');
        } else {
            db.query('UPDATE knihy SET cena = ? WHERE id = ?', [cena, id], function (chybaUpdate) {
                if (chybaUpdate) res.status(500).send('Chyba ceny');
                else res.send('Cena zmenená');
            });
        }
    });
});

app.put(['/api/knihy/:id', '/knihy/:id'], function (req, res) {
    const id = spracujId(req.params.id);
    const kniha = spracujKnihu(req.body);
    if (id === null || !kniha) {
        res.status(400).send('Neplatné údaje');
        return;
    }

    db.query('SELECT id FROM knihy WHERE id = ?', [id], function (chyba, knihy) {
        if (chyba) {
            res.status(500).send('Chyba kontroly knihy');
        } else if (knihy.length === 0) {
            res.status(404).send('Kniha neexistuje');
        } else {
            const sql = 'UPDATE knihy SET nazov = ?, autor = ?, rok = ?, cena = ? WHERE id = ?';
            db.query(sql, [kniha.nazov, kniha.autor, kniha.rok, kniha.cena, id], function (chybaUpdate) {
                if (chybaUpdate) res.status(500).send('Chyba úpravy knihy');
                else res.send('Kniha upravená');
            });
        }
    });
});

app.delete(['/api/knihy/:id', '/knihy/:id'], function (req, res) {
    const id = spracujId(req.params.id);
    if (id === null) {
        res.status(400).send('Neplatné ID knihy');
        return;
    }

    db.query('SELECT id FROM knihy WHERE id = ?', [id], function (chyba, knihy) {
        if (chyba) {
            res.status(500).send('Chyba kontroly knihy');
        } else if (knihy.length === 0) {
            res.status(404).send('Kniha neexistuje');
        } else {
            db.query('DELETE FROM knihy WHERE id = ?', [id], function (chybaDelete) {
                if (chybaDelete) res.status(500).send('Chyba vymazania');
                else res.send('Vymazané');
            });
        }
    });
});

app.get('/api/pouzivatelia', function (req, res) {
    const sql = 'SELECT id, meno, email FROM pouzivatelia ORDER BY id ASC';
    db.query(sql, function (chyba, pouzivatelia) {
        if (chyba) return res.status(500).send('Chyba SQL');
        res.json(pouzivatelia);
    });
});

app.post('/api/pouzivatelia', async function (req, res) {
    const body = req.body || {};
    const meno = typeof body.meno === 'string' ? body.meno.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim() : '';
    const heslo = typeof body.heslo === 'string' ? body.heslo : '';

    if (!meno || !email || !heslo) {
        return res.status(400).send('Vyplňte meno, e-mail aj heslo');
    }
    if (heslo.length < 6) {
        return res.status(400).send('Heslo musí mať aspoň 6 znakov');
    }

    try {
        const hesloHash = await bcrypt.hash(heslo, 10);
        const sql = 'INSERT INTO pouzivatelia (meno, email, heslo_hash) VALUES (?, ?, ?)';
        db.query(sql, [meno, email, hesloHash], function (chyba) {
            if (chyba) {
                if (chyba.code === 'ER_DUP_ENTRY') {
                    return res.status(409).send('Používateľ s týmto e-mailom už existuje');
                }
                return res.status(500).send('Chyba SQL');
            }
            res.status(201).send('Používateľ bol úspešne zaregistrovaný');
        });
    } catch (chyba) {
        res.status(500).send('Chyba pri spracovaní hesla');
    }
});

app.delete('/api/pouzivatelia/:id', function (req, res) {
    const id = spracujId(req.params.id);
    if (id === null) return res.status(400).send('Neplatné ID používateľa');

    const sql = 'DELETE FROM pouzivatelia WHERE id = ?';
    db.query(sql, [id], function (chyba, vysledok) {
        if (chyba) return res.status(500).send('Chyba SQL');
        if (!vysledok.affectedRows) return res.sendStatus(404);
        res.send('Používateľ vymazaný');
    });
});

app.post('/api/prihlasenie', function (req, res) {
    const body = req.body || {};
    const email = typeof body.email === 'string' ? body.email.trim() : '';
    const heslo = typeof body.heslo === 'string' ? body.heslo : '';

    if (!email || !heslo) {
        return res.status(400).json({sprava: 'Zadajte e-mail aj heslo'});
    }

    const sql = 'SELECT * FROM pouzivatelia WHERE email = ?';
    db.query(sql, [email], async function (chyba, vysledok) {
        if (chyba) return res.status(500).json({sprava: 'Chyba SQL'});
        if (vysledok.length === 0) {
            return res.status(401).json({sprava: 'Nesprávny e-mail alebo heslo'});
        }

        try {
            const pouzivatel = vysledok[0];
            const zhoda = await bcrypt.compare(heslo, pouzivatel.heslo_hash);
            if (!zhoda) {
                return res.status(401).json({sprava: 'Nesprávny e-mail alebo heslo'});
            }

            res.json({
                sprava: 'Prihlásenie úspešné',
                pouzivatel: {
                    id: pouzivatel.id,
                    meno: pouzivatel.meno,
                    email: pouzivatel.email
                }
            });
        } catch (chybaHesla) {
            res.status(500).json({sprava: 'Chyba pri overovaní hesla'});
        }
    });
});

app.use(function (req, res) {
    res.status(404).sendFile(path.join(__dirname, '404.html'));
});

app.listen(3000, function () {
    console.log('Server: http://localhost:3000');
});
