const express = require('express');
const mysql = require('mysql2');
const bcrypt = require('bcryptjs');
const cookieParser = require('cookie-parser');
const path = require('path');

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use(express.static(__dirname));

const db = mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: '',
    database: 'kniznica_db',
    charset: 'utf8mb4',
    dateStrings: true
});

db.connect(function (chyba) {
    if (chyba) {
        console.log('Chyba databázy:', chyba);
    } else {
        console.log('Databáza je pripojená');
        db.query(
            'SHOW INDEX FROM pouzivatelia WHERE Column_name = ? AND Non_unique = 0',
            ['email'],
            function (chybaIndex, riadkyIndex) {
                if (chybaIndex) {
                    console.log('Chyba kontroly obmedzenia e-mailu:', chybaIndex);
                } else if (riadkyIndex.length === 0) {
                    db.query(
                        'ALTER TABLE pouzivatelia ADD UNIQUE INDEX uq_pouzivatelia_email (email)',
                        function (chybaUnique) {
                            if (chybaUnique) console.log('Chyba nastavenia obmedzenia e-mailu:', chybaUnique);
                        }
                    );
                }
            }
        );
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

function overPrihlasenehoPouzivatela(req, res, pokracuj) {
    const userId = spracujId(req.cookies && req.cookies.user_id);
    if (userId === null) {
        return res.status(401).json({sprava: 'Prihláste sa'});
    }

    db.query(
        'SELECT id, meno, email FROM pouzivatelia WHERE id = ?',
        [userId],
        function (chyba, pouzivatelia) {
            if (chyba) return res.status(500).json({sprava: 'Chyba SQL'});
            if (pouzivatelia.length === 0) {
                return res.status(401).json({sprava: 'Prihláste sa'});
            }
            pokracuj(pouzivatelia[0]);
        }
    );
}

function zobrazKnihy(req, res) {
    const hladat = typeof req.query.hladat === 'string' ? req.query.hladat.trim() : '';
    const zoradit = typeof req.query.zoradit === 'string' ? req.query.zoradit : 'cena';
    const smer = req.query.smer === 'DESC' ? 'DESC' : 'ASC';
    const povoleneStlpce = ['id', 'nazov', 'autor', 'rok', 'cena', 'pocet_kusov', 'kategoria'];
    const stlpec = povoleneStlpce.includes(zoradit) ? zoradit : 'cena';
    let sql = 'SELECT id, nazov, autor, rok, cena, pocet_kusov, kategoria FROM knihy';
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
}

app.get('/api/knihy', zobrazKnihy);
app.get('/knihy', zobrazKnihy);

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
                if (chybaDelete && chybaDelete.code === 'ER_ROW_IS_REFERENCED_2') {
                    return res.status(409).send('Knihu nemožno vymazať, má históriu výpožičiek');
                }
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
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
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
        if (chyba && chyba.code === 'ER_ROW_IS_REFERENCED_2') {
            return res.status(409).send('Používateľa nemožno vymazať, má výpožičky');
        }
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

    const sql = 'SELECT id, meno, email, heslo_hash FROM pouzivatelia WHERE email = ?';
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

            res.cookie('user_id', pouzivatel.id, {
                httpOnly: true,
                sameSite: 'lax',
                secure: process.env.NODE_ENV === 'production',
                maxAge: 3600000,
                path: '/'
            });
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

app.get('/api/me', function (req, res) {
    overPrihlasenehoPouzivatela(req, res, function (pouzivatel) {
        res.json({prihlaseny: true, pouzivatel: pouzivatel});
    });
});

app.post('/api/odhlasenie', function (req, res) {
    res.clearCookie('user_id', {path: '/', sameSite: 'lax'});
    res.json({sprava: 'Odhlásenie úspešné'});
});

app.get('/api/vypozicky/moje', function (req, res) {
    overPrihlasenehoPouzivatela(req, res, function (pouzivatel) {
        const sql = `
            SELECT v.id, v.kniha_id, k.nazov, k.autor,
                   v.datum_vypozicky, v.vratena, v.poznamka
            FROM vypozicky v
            JOIN knihy k ON k.id = v.kniha_id
            WHERE v.pouzivatel_id = ?
            ORDER BY v.datum_vypozicky DESC, v.id DESC
        `;
        db.query(sql, [pouzivatel.id], function (chyba, vypozicky) {
            if (chyba) return res.status(500).json({sprava: 'Chyba SQL'});
            res.json(vypozicky);
        });
    });
});

app.post('/api/vypozicky', function (req, res) {
    const knihaId = spracujId(req.body && req.body.kniha_id);
    const poznamka = req.body && typeof req.body.poznamka === 'string'
        ? req.body.poznamka.trim()
        : '';
    if (knihaId === null) {
        return res.status(400).json({sprava: 'Neplatné ID knihy'});
    }
    if (poznamka.length > 200) {
        return res.status(400).json({sprava: 'Poznámka môže mať najviac 200 znakov'});
    }

    overPrihlasenehoPouzivatela(req, res, function (pouzivatel) {
        const sqlUpdate = 'UPDATE knihy SET pocet_kusov = pocet_kusov - 1 WHERE id = ? AND pocet_kusov > 0';
        db.query(sqlUpdate, [knihaId], function (chyba, vysledok) {
            if (chyba) return res.status(500).json({sprava: 'Chyba pri kontrole skladu'});
            if (!vysledok.affectedRows) {
                return db.query('SELECT id FROM knihy WHERE id = ?', [knihaId], function (chybaKontroly, knihy) {
                    if (chybaKontroly) return res.status(500).json({sprava: 'Chyba pri kontrole knihy'});
                    if (knihy.length === 0) {
                        return res.status(404).json({sprava: 'Kniha neexistuje'});
                    }
                    res.status(409).json({sprava: 'Kniha nie je na sklade'});
                });
            }

            const sqlInsert = `
                INSERT INTO vypozicky
                    (pouzivatel_id, kniha_id, datum_vypozicky, vratena, poznamka)
                VALUES (?, ?, CURRENT_TIMESTAMP, FALSE, ?)
            `;
            db.query(sqlInsert, [pouzivatel.id, knihaId, poznamka || null], function (chybaVypozicky) {
                if (chybaVypozicky) {
                    return db.query(
                        'UPDATE knihy SET pocet_kusov = pocet_kusov + 1 WHERE id = ?',
                        [knihaId],
                        function (chybaVratenehoKusu) {
                            if (chybaVratenehoKusu) {
                                console.error('Nepodarilo sa obnoviť sklad po chybe výpožičky:', chybaVratenehoKusu);
                            }
                            res.status(500).json({sprava: 'Výpožičku sa nepodarilo vytvoriť'});
                        }
                    );
                }
                res.status(201).json({sprava: 'Kniha bola úspešne požičaná'});
            });
        });
    });
});

app.patch('/api/vypozicky/:id/poznamka', function (req, res) {
    const vypozickaId = spracujId(req.params.id);
    const poznamka = req.body && typeof req.body.poznamka === 'string'
        ? req.body.poznamka.trim()
        : null;
    if (vypozickaId === null) {
        return res.status(400).json({sprava: 'Neplatné ID výpožičky'});
    }
    if (poznamka === null) {
        return res.status(400).json({sprava: 'Zadajte text poznámky'});
    }
    if (poznamka.length > 200) {
        return res.status(400).json({sprava: 'Poznámka môže mať najviac 200 znakov'});
    }

    overPrihlasenehoPouzivatela(req, res, function (pouzivatel) {
        const sqlKontrola = `
            SELECT id FROM vypozicky
            WHERE id = ? AND pouzivatel_id = ? AND vratena = FALSE
        `;
        db.query(sqlKontrola, [vypozickaId, pouzivatel.id], function (chyba, vypozicky) {
            if (chyba) return res.status(500).json({sprava: 'Chyba pri kontrole výpožičky'});
            if (vypozicky.length === 0) {
                return res.status(404).json({sprava: 'Aktívna výpožička neexistuje'});
            }

            const sqlUprava = `
                UPDATE vypozicky SET poznamka = ?
                WHERE id = ? AND pouzivatel_id = ? AND vratena = FALSE
            `;
            db.query(sqlUprava, [poznamka || null, vypozickaId, pouzivatel.id], function (chybaUpravy) {
                if (chybaUpravy) return res.status(500).json({sprava: 'Poznámku sa nepodarilo uložiť'});
                res.json({sprava: 'Poznámka bola uložená'});
            });
        });
    });
});

app.patch('/api/vypozicky/:id/vratit', function (req, res) {
    const vypozickaId = spracujId(req.params.id);
    if (vypozickaId === null) {
        return res.status(400).json({sprava: 'Neplatné ID výpožičky'});
    }

    overPrihlasenehoPouzivatela(req, res, function (pouzivatel) {
        const sql = 'SELECT kniha_id FROM vypozicky WHERE id = ? AND pouzivatel_id = ? AND vratena = FALSE';
        db.query(sql, [vypozickaId, pouzivatel.id], function (chyba, vypozicky) {
            if (chyba) return res.status(500).json({sprava: 'Chyba SQL'});
            if (vypozicky.length === 0) {
                return res.status(404).json({sprava: 'Aktívna výpožička sa nenašla'});
            }

            const knihaId = vypozicky[0].kniha_id;
            const sqlVratena = 'UPDATE vypozicky SET vratena = TRUE WHERE id = ? AND pouzivatel_id = ? AND vratena = FALSE';
            db.query(sqlVratena, [vypozickaId, pouzivatel.id], function (chybaVratena, vysledok) {
                if (chybaVratena) return res.status(500).json({sprava: 'Chyba pri aktualizácii výpožičky'});
                if (!vysledok.affectedRows) {
                    return res.status(404).json({sprava: 'Aktívna výpožička sa nenašla'});
                }

                db.query('UPDATE knihy SET pocet_kusov = pocet_kusov + 1 WHERE id = ?', [knihaId], function (chybaSkladu) {
                    if (!chybaSkladu) return res.json({sprava: 'Kniha bola vrátená'});
                    db.query('UPDATE vypozicky SET vratena = FALSE WHERE id = ?', [vypozickaId], function (chybaObnovy) {
                        if (chybaObnovy) {
                            console.error('Nepodarilo sa obnoviť stav výpožičky:', chybaObnovy);
                        }
                        res.status(500).json({sprava: 'Sklad knihy sa nepodarilo aktualizovať'});
                    });
                });
            });
        });
    });
});

app.delete('/api/vypozicky/vratene', function (req, res) {
    overPrihlasenehoPouzivatela(req, res, function (pouzivatel) {
        const sql = 'DELETE FROM vypozicky WHERE pouzivatel_id = ? AND vratena = TRUE';
        db.query(sql, [pouzivatel.id], function (chyba, vysledok) {
            if (chyba) return res.status(500).json({sprava: 'Vrátené výpožičky sa nepodarilo vymazať'});
            res.json({
                sprava: `Počet vymazaných záznamov: ${vysledok.affectedRows}`,
                pocet: vysledok.affectedRows
            });
        });
    });
});

app.get('/api/vystupy/:typ', function (req, res) {
    let sql = '';
    let parametre = [];

    switch (req.params.typ) {
        case 'lacne-dostupne':
            sql = `
                SELECT id, nazov, autor, cena, pocet_kusov
                FROM knihy
                WHERE pocet_kusov > 0 AND cena <= 15.00
                ORDER BY cena ASC
            `;
            break;
        case 'tolkien-herbert':
            sql = `
                SELECT id, nazov, autor, rok, cena
                FROM knihy
                WHERE (autor LIKE '%Tolkien%' OR autor LIKE '%Herbert%') AND rok > 1950
                ORDER BY rok ASC
            `;
            break;
        case 'scifi-fantasy-obdobie':
            sql = `
                SELECT nazov, autor, kategoria, rok, cena
                FROM knihy
                WHERE kategoria IN ('Sci-Fi', 'Fantasy') AND rok BETWEEN 1935 AND 1985
                ORDER BY kategoria ASC, cena DESC
            `;
            break;
        case 'rizikove-vypozicky':
            sql = `
                SELECT id, pouzivatel_id, kniha_id, datum_vypozicky, poznamka
                FROM vypozicky
                WHERE vratena = FALSE
                  AND (poznamka IS NOT NULL OR datum_vypozicky < '2026-11-20')
                ORDER BY datum_vypozicky ASC
            `;
            break;
        case 'moje-vypozicky':
            if (!req.cookies.user_id) {
                return res.status(401).send('Pre zobrazenie vašich výpožičiek sa prihláste');
            }
            return overPrihlasenehoPouzivatela(req, res, function (pouzivatel) {
                const mojeSql = `
                    SELECT v.id AS vypozicka_id, k.nazov, k.autor,
                           v.datum_vypozicky, v.vratena
                    FROM vypozicky v
                    JOIN knihy k ON v.kniha_id = k.id
                    WHERE v.pouzivatel_id = ?
                    ORDER BY v.vratena ASC, v.datum_vypozicky DESC
                `;
                db.query(mojeSql, [pouzivatel.id], function (chyba, riadky) {
                    if (chyba) {
                        console.error('Chyba SQL zostavy moje-vypozicky:', chyba);
                        return res.status(500).send('Chyba SQL');
                    }
                    res.json(riadky);
                });
            });
        default:
            return res.status(400).send('Neznámy typ výstupu');
    }

    db.query(sql, parametre, function (chyba, riadky) {
        if (chyba) {
            console.error(`Chyba SQL zostavy ${req.params.typ}:`, chyba);
            return res.status(500).send('Chyba SQL');
        }
        res.json(riadky);
    });
});

app.get('/api/vystupy', function (req, res) {
    function cisloZQuery(nazov, predvolenaHodnota) {
        const hodnota = req.query[nazov];
        if (hodnota === undefined) return predvolenaHodnota;
        return typeof hodnota === 'string' && hodnota.trim() !== '' ? Number(hodnota) : NaN;
    }

    const rokOd = cisloZQuery('rokOd', 0);
    const rokDo = cisloZQuery('rokDo', new Date().getFullYear());
    const cenaOd = cisloZQuery('cenaOd', 0);
    const cenaDo = cisloZQuery('cenaDo', 99999999.99);
    if (
        !Number.isInteger(rokOd) ||
        !Number.isInteger(rokDo) ||
        rokOd < 0 ||
        rokDo < rokOd ||
        !Number.isFinite(cenaOd) ||
        !Number.isFinite(cenaDo) ||
        cenaOd < 0 ||
        cenaDo < cenaOd
    ) {
        return res.status(400).json({sprava: 'Neplatný rozsah filtrov'});
    }

    const reporty = [
        {
            kluc: 'knihyPodlaRoku',
            sql: 'SELECT id, nazov, autor, rok, cena, pocet_kusov, kategoria FROM knihy WHERE rok BETWEEN ? AND ? ORDER BY rok ASC, nazov ASC',
            parametre: [rokOd, rokDo]
        },
        {
            kluc: 'cenoveVybery',
            sql: 'SELECT id, nazov, autor, rok, cena, pocet_kusov, kategoria FROM knihy WHERE cena BETWEEN ? AND ? AND (rok < ? OR autor LIKE ?) ORDER BY cena DESC, nazov ASC',
            parametre: [cenaOd, cenaDo, rokDo, '%Tolkien%']
        },
        {
            kluc: 'vypozicky',
            sql: `
                SELECT p.meno, k.nazov, k.autor,
                       v.datum_vypozicky, v.vratena, v.poznamka
                FROM vypozicky v
                JOIN pouzivatelia p ON p.id = v.pouzivatel_id
                JOIN knihy k ON k.id = v.kniha_id
                WHERE v.datum_vypozicky BETWEEN DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 1 YEAR) AND CURRENT_TIMESTAMP
                  AND (v.vratena = FALSE OR v.poznamka IS NOT NULL)
                ORDER BY v.datum_vypozicky DESC
            `,
            parametre: []
        }
    ];

    Promise.all(reporty.map(function (report) {
        return new Promise(function (resolve, reject) {
            db.query(report.sql, report.parametre, function (chyba, riadky) {
                if (chyba) return reject(chyba);
                resolve([report.kluc, riadky]);
            });
        });
    }))
        .then(function (vysledky) {
            res.json(Object.fromEntries(vysledky));
        })
        .catch(function (chyba) {
            console.error('Chyba načítania reportov:', chyba);
            res.status(500).json({sprava: 'Reporty sa nepodarilo načítať'});
        });
});

app.use(function (req, res) {
    res.status(404).sendFile(path.join(__dirname, '404.html'));
});

app.listen(3000, function () {
    console.log('Server: http://localhost:3000');
});
