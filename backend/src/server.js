const express = require('express');
const pool = require('./database/db');
const path = require('path');

const app = express();

// 🔥 IMPORTANTE
app.use(express.json());

// 📱 Servir frontend (index, login, alumno)
app.use(express.static(path.join(__dirname, '../public')));

/* =========================
   LOGIN PROFESOR
========================= */
app.post('/login', async (req, res) => {
  const { usuario, password } = req.body;

  try {
    const result = await pool.query(
      'SELECT * FROM profesores WHERE usuario=$1 AND password=$2',
      [usuario, password]
    );

    if (result.rowCount === 0) {
      return res.json({ mensaje: 'error' });
    }

    res.json({ mensaje: 'ok' });
  } catch (error) {
    console.error(error);
    res.json({ mensaje: 'error' });
  }
});

/* =========================
   LOGIN ALUMNO (PIN)
========================= */
app.post('/login-alumno', async (req, res) => {
  const { pin } = req.body;

  try {
    const result = await pool.query(
      'SELECT * FROM alumnos WHERE pin=$1',
      [pin]
    );

    if (result.rowCount === 0) {
      return res.json({ ok: false });
    }

    res.json({
      ok: true,
      alumno: result.rows[0]
    });

  } catch (error) {
    console.error(error);
    res.json({ ok: false });
  }
});

/* =========================
   CREAR ALUMNO
========================= */
app.post('/alumnos', async (req, res) => {
  const { nombre, telefono } = req.body;

  const pin = Math.floor(1000 + Math.random() * 9000).toString();

  try {
    await pool.query(
      `INSERT INTO alumnos 
      (nombre, telefono, clases_totales, clases_usadas, clases_restantes, pin)
      VALUES ($1,$2,0,0,0,$3)`,
      [nombre, telefono, pin]
    );

    res.json({ mensaje: 'Alumno creado', pin });
  } catch (error) {
    console.error(error);
    res.send('Error crear alumno');
  }
});

/* =========================
   LISTAR ALUMNOS (APP PROFESOR)
========================= */
app.get('/app/profesor/alumnos', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM alumnos ORDER BY id ASC'
    );

    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.send('Error alumnos');
  }
});

/* =========================
   COMPRA DE CLASES (BONOS)
========================= */
app.post('/compra', async (req, res) => {
  const { alumno_id, tipo } = req.body;

  let clases = 0;

  if (tipo === 1) clases = 1;
  if (tipo === 5) clases = 5;
  if (tipo === 8) clases = 8;
  if (tipo === 10) clases = 10;

  if (clases === 0) {
    return res.send('Tipo inválido');
  }

  try {
    await pool.query(
      `UPDATE alumnos 
       SET clases_totales = clases_totales + $1,
           clases_restantes = clases_restantes + $1
       WHERE id = $2`,
      [clases, alumno_id]
    );

    res.send(`Compra realizada: ${clases}`);
  } catch (error) {
    console.error(error);
    res.send('Error compra');
  }
});

/* =========================
   DESCONTAR CLASE (PIN)
========================= */
app.post('/clase', async (req, res) => {
  const { pin } = req.body;

  try {
    const result = await pool.query(
      `UPDATE alumnos 
       SET clases_usadas = clases_usadas + 1,
           clases_restantes = clases_restantes - 1
       WHERE pin = $1 AND clases_restantes > 0
       RETURNING *`,
      [pin]
    );

    if (result.rowCount === 0) {
      return res.send('PIN incorrecto o sin clases');
    }

    // 📊 Guardar historial
    await pool.query(
      'INSERT INTO historial_clases (alumno_id) VALUES ($1)',
      [result.rows[0].id]
    );

    res.send('Clase validada');
  } catch (error) {
    console.error(error);
    res.send('Error clase');
  }
});

/* =========================
   DESCONTAR CLASE RÁPIDA
========================= */
app.put('/alumnos/:id/restar-directo', async (req, res) => {
  const { id } = req.params;

  try {
    const result = await pool.query(
      `UPDATE alumnos 
       SET clases_usadas = clases_usadas + 1,
           clases_restantes = clases_restantes - 1
       WHERE id = $1 AND clases_restantes > 0
       RETURNING *`,
      [id]
    );

    if (result.rowCount === 0) {
      return res.send('Sin clases');
    }

    // 📊 Guardar historial
    await pool.query(
      'INSERT INTO historial_clases (alumno_id) VALUES ($1)',
      [id]
    );

    res.send('Clase descontada');
  } catch (error) {
    console.error(error);
    res.send('Error');
  }
});

/* =========================
   HISTORIAL DEL ALUMNO
========================= */
app.get('/historial/:id', async (req, res) => {
  const { id } = req.params;

  try {
    const result = await pool.query(
      'SELECT * FROM historial_clases WHERE alumno_id=$1 ORDER BY fecha DESC',
      [id]
    );

    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.send('Error historial');
  }
});

/* =========================
   SERVIDOR
========================= */
app.listen(3000, '0.0.0.0', () => {
  console.log('Servidor en http://localhost:3000');
});