# RETRO MANGA SQUAD!!

Juego arcade **beat 'em up 16-bit estilo Retro Manga** protagonizado por los 4 personajes de las ilustraciones originales, con **cut-ins de cómic a pantalla completa**, asistencias de equipo en tiempo real, filtros visuales (*Color*, *Manga B&N* y *CRT 90s*) y banda sonora chiptune generada por Web Audio API.

## Los 4 Protagonistas

| Personaje | Rol | Técnica Especial (Cut-In) | Asistencia |
| :--- | :--- | :--- | :--- |
| **Oussama** | Luchador Urbano (gorro y sudadera roja) | **Huracán Carmesí** (`必殺・紅嵐`) | Uppercut Callejero |
| **Pedro** | Titán de Choque (abrigo azul y bufanda gris) | **Impacto Glacial** (`奥義・氷震`) | Placaje Ártico |
| **Oscar** | Estratega Marcial (camiseta negra) | **Tinta Zenit** (`極意・墨斬`) | Onda Caligráfica |
| **Sua** | Relámpago Peludo (perrito negro con placa azul) | **Mega Ladrido** (`必殺・超咆哮`) | Tornado Zoomies |

> **¿Quieres poner sus nombres reales?** Abre [`src/characters.js`](src/characters.js) y edita el campo `name` (y las frases `introLine`/`victoryLine` si quieres) de cada uno de los 4 personajes.

## Controles

- **Moverse (2.5D):** `W A S D` o `Flechas`
- **Combo de 3 golpes:** `J` o `Z`
- **Saltar / Patada aérea:** `K` o `Espacio`
- **Esquive de Tinta (Dash):** `Shift` o `B`
- **Súper Cut-In Manga (100% Tinta):** `L` o `X`
- **Llamar Asistencia de Equipo:** `C` o `U` (o clic en el retrato del HUD)
- **Cambiar de Personaje al instante:** `Q` o `Tab`
- **Pausa:** `P`

También incluye controles táctiles automáticos para móvil y tablet.

## Capítulos

1. **Capítulo 01 — Callejón de Tinta** · Jefe: *Capitán Borrador*
2. **Capítulo 02 — Azotea Halftone** · Jefe: *Kuro-Pen*
3. **Capítulo Final — El Panel Definitivo** · Jefe: *Sensei Mancha*

## Ejecutar localmente y tests

```bash
# Servidor local estático
python3 -m http.server 8080

# Ejecutar tests unitarios (Node 22+)
node --test tests/game.test.mjs
```
