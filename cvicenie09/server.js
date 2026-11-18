const express = require('express');
const mysql = require('mysql2');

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

app.get('/knihy', function (req, res) {
    db.query('SELECT * FROM knihy', function (chyba, knihy) {
        if (chyba) res.status(500).send('Chyba načítania');
        else res.json(knihy);
    });
});

app.post('/knihy', function (req, res) {
    const nazov = req.body.nazov.trim();
    const autor = req.body.autor.trim();
    const rok = Number(req.body.rok);
    const cena = Number(req.body.cena);

    if (!nazov || !autor || rok <= 0 || cena < 0) {
        res.status(400).send('Neplatné údaje');
        return;
    }

    const sql = 'INSERT INTO knihy (nazov, autor, rok, cena) VALUES (?, ?, ?, ?)';
    db.query(sql, [nazov, autor, rok, cena], function (chyba) {
        if (chyba) res.status(500).send('Chyba pridania');
        else res.send('Pridané');
    });
});

app.patch('/knihy/:id/cena', function (req, res) {
    const cena = Number(req.body.cena);

    if (cena < 0) {
        res.status(400).send('Neplatná cena');
        return;
    }

    db.query('SELECT id FROM knihy WHERE id = ?', [req.params.id], function (chyba, knihy) {
        if (chyba) {
            res.status(500).send('Chyba kontroly knihy');
        } else if (knihy.length == 0) {
            res.status(404).send('Kniha neexistuje');
        } else {
            db.query('UPDATE knihy SET cena = ? WHERE id = ?',
                [cena, req.params.id],
                function (chybaUpdate) {
                    if (chybaUpdate) res.status(500).send('Chyba ceny');
                    else res.send('Cena zmenená');
                });
        }
    });
});

app.delete('/knihy/:id', function (req, res) {
    db.query('SELECT id FROM knihy WHERE id = ?', [req.params.id], function (chyba, knihy) {
        if (chyba) {
            res.status(500).send('Chyba kontroly knihy');
        } else if (knihy.length == 0) {
            res.status(404).send('Kniha neexistuje');
        } else {
            db.query('DELETE FROM knihy WHERE id = ?', [req.params.id], function (chybaDelete) {
                if (chybaDelete) res.status(500).send('Chyba vymazania');
                else res.send('Vymazané');
            });
        }
    });
});

app.use(function (req, res) {
    res.status(404).sendFile(__dirname + '/404.html');
});

app.listen(3000, function () {
    console.log('Server: http://localhost:3000');
});