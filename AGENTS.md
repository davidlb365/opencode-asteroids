# Asteroids

Canvas HTML5 puro, sin framework, bundler, dependencias ni tests.

## Correr / verificar

```bash
npx serve .          # http://localhost:3000 (o abrir index.html directamente)
node --check game.js # único chequeo automático disponible; el resto es manual en navegador
```

No hay `package.json`, lint, typecheck ni CI. No inventar comandos de build/test.

## Estructura

- `index.html` — canvas 800×600 + CSS inline, carga `game.js` con `<script>` clásico al final del `<body>`.
- `game.js` — todo el juego (~420 líneas): clases `Bullet`, `Asteroid`, `Ship`, `Particle` y estado global mutable (`ship`, `bullets`, `asteroids`, `particles`, `score`, `lives`, `level`, `state`).
- `favicon.svg` — sólo el ícono.

## Gotchas que cuestan tiempo

- Sin módulos ni exports: no usar `import`/`export` sin convertir también `index.html`. El script asume DOM listo y ejecuta `initGame()` + `requestAnimationFrame(loop)` al cargar.
- Tamaño duplicado: `width`/`height` del canvas en `index.html` y constantes `W`/`H` en `game.js`. Cambiar uno sin el otro rompe el juego.
- `README.md` está al día: power-ups, estrella fugaz y skins (`SKINS`, tecla `C`) sí existen en `game.js`. La skin `MORADA` es la única con `scale: 2` y `scoreMultiplier: 2`; el radio de la nave (`Ship.radius`), la nariz de disparo, el escudo y el icono de vidas leen la escala de la skin activa.
- Mundo toroidal vía `wrap(v, max)` para nave, balas y asteroides — pero `Particle` no envuelve (muere por TTL) y las colisiones (`dist()` euclídeo) ignoran el borde: no hay distancia toroidal.
- Tamaño de asteroide invertido a la intuición: `3`=grande, `2`=mediano, `1`=pequeño; arreglos `RADII`/`SPEEDS`/`POINTS` indexados por tamaño con índice `0` sin usar. `split()` genera 2 de `size-1`; nave vs asteroide usa hitbox reducida `radius * 0.82`.
- Input: `pressed(code)` consume `justPressed` al leerlo (un disparo por pulsación, sin auto-repeat sosteniendo Espacio) y `keydown` previene default en flechas/Espacio. Llamar `pressed()` dos veces para la misma tecla en un frame pierde el evento.
- Física atada al frame: `dt` clampeado a `0.05` en `loop()`, pero el drag de la nave (`* 0.987`) se aplica por update sin escalar por `dt`. Ajustes de movimiento deben probarse a 60 Hz.
- Máquina de estados global `state`: `'playing' | 'dead' | 'gameover'`; en `dead` (timer 2 s) sólo avanzan partículas/asteroides, en `gameover` sólo partículas y Espacio reinicia con `initGame()`.
- Constantes de tuning inline dentro de cada clase/método (`Bullet` velocidad/TTL, `Ship.tryShoot` cooldown `0.2`, `spawnAsteroids` distancia segura `130`, cantidad `3 + level`). No hay archivo de config.

## Convenciones

- Identificadores en inglés, comentarios y textos de UI en español (HUD ya mezcla `NIVEL`/`SCORE`/`GAME OVER`: mantener el estilo existente).
- Respetar `update(dt)` / `draw()` por clase y filtrado por `dead` en `update()`: las entidades se marcan `dead`, no se borran en el loop de colisión.
