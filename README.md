# Carrera en moto

Juégalo aquí: https://josuesolis0102-alt.github.io/carrera-en-moto/

Juego de motos en 3D para el navegador: celular, tablet o computadora. Tú aceleras, frenas y giras; puedes parar y cambiar de calzada en los retornos. Cinco motos (Yamaha MT-09, Yamaha R1, BMW S1000RR, Kawasaki Z900 y Honda Africa Twin), tres escapes con su propio sonido, modo solo y carreras en línea de hasta 4 personas.

En celular se juega en horizontal. Pasar un radar a más de 120 km/h llama a la policía: cada 25 segundos que te siga sube un nivel (hasta 5), con más patrullas y más velocidad. Para perderla hay que mantenerse a más de 60 metros unos segundos.

## Controles

| | Computadora | Celular |
|---|---|---|
| Acelerar | Flecha arriba o W | Botón Acelerar |
| Frenar | Flecha abajo, S o espacio | Botón Freno |
| Girar | Flechas o A y D | Deslizar el control de la izquierda |
| Cámara | C | Botón Cámara |
| Corte del motor | X | Botón Corte, o mantener el dedo sobre la moto en el garaje |
| Reversa | Mantener el freno ya detenido | Mantener Freno ya detenido |
| Dar la vuelta (solo) | Q | Botón Dar la vuelta |

## Jugar en esta computadora

Necesita Node 24 o más.

```powershell
npm install
npm start
```

Abre http://localhost:8010. Un celular en el mismo Wi-Fi entra con la dirección IP de la computadora, por ejemplo `http://192.168.1.20:8010`.

## Carreras en línea

1. Copia `.env.example` como `.env`.
2. Pon la URL y la clave **anon / publishable** de un proyecto de Supabase. Nunca la `service_role`.
3. Vuelve a correr `npm start`.

Usa Supabase Realtime y no crea tablas ni guarda datos. El plan gratis alcanza más o menos para una carrera de 4 personas a la vez.

## Sin internet en iPhone

Funciona cuando el juego está publicado con `https`. Abre el link en Safari, toca Compartir y luego "Agregar a inicio". Ábrelo una vez con internet desde ese ícono; después el modo solo funciona sin conexión.

## Publicar

Cada cambio en `main` se publica solo en GitHub Pages (`.github/workflows/publicar.yml`). Para activar las carreras en línea, agrega los secretos `SUPABASE_URL` y `SUPABASE_ANON_KEY` en Settings → Secrets and variables → Actions y vuelve a correr "Publicar".

## Código

| Archivo | Qué hace |
|---|---|
| `src/reglas.js` | Reglas, motos y tráfico, sin gráficos. Pruebas: `npm test` |
| `src/motos.js`, `src/carros.js`, `src/formas.js` | Modelos 3D |
| `src/mundo.js` | Cielo, carretera y paisaje |
| `src/sonido.js` | Motor, escapes y golpes |
| `src/voces.js` | Lo medido en el sonido de cada moto |
| `src/online.js` | Salas en vivo |
| `src/piloto.js` | El piloto: cara, ropa a elección y movimiento |
| `src/trajes.js` | Dibujos de la ropa, zapatillas y cascos |
| `src/modelos.js` | Lee las piezas hechas en Blender. Las ligeras van dentro de la página; las completas (`piezas.bin`) se bajan en computadoras y en calidad buena |
| `src/ligero.js` | Modo rápido de los celulares: une piezas y usa materiales más simples |
| `blender/` | Guiones que modelan el piloto y la moto; el resultado queda en `blender/partes/`. Ejemplo: `blender --background --factory-startup --python blender/piloto.py -- calle` |
| `src/muneco.js` | Física del cuerpo del piloto al caerse |
| `src/garaje.js` | El garaje del menú |
| `src/juego.js`, `src/index.html` | Controles, cámara y pantallas |
| `public/` | Ícono y modo sin internet |
| `version-1.html` | La primera versión, en 2D |
