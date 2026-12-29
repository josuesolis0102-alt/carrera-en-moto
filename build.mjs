// Une todo en dist/index.html, un solo archivo. La clave pública sale del entorno o de .env; nunca queda en el código.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';

if (existsSync('.env')) process.loadEnvFile('.env'); // no pisa las variables que ya existen
const url = process.env.SUPABASE_URL?.trim() ?? '';
const clave = process.env.SUPABASE_ANON_KEY?.trim() ?? '';
let rol = '';
try { rol = JSON.parse(Buffer.from(clave.split('.')[1] ?? '', 'base64url').toString()).role ?? ''; } catch { /* sb_publishable_… no es JWT */ }
if (rol === 'service_role' || clave.startsWith('sb_secret_')) throw new Error('Esa es la clave secreta. Usa la anon / publishable key.');
if (!url || !clave) console.warn('AVISO: sin SUPABASE_URL o SUPABASE_ANON_KEY; el juego queda sin carreras en línea.');

const { outputFiles } = await build({
  entryPoints: ['src/juego.js'], bundle: true, minify: true, write: false, format: 'esm', target: 'es2022', charset: 'utf8', loader: { '.bin': 'binary' },
  define: { SUPABASE_URL: JSON.stringify(url), SUPABASE_CLAVE: JSON.stringify(clave) },
});
const js = outputFiles[0].text.replaceAll('</script', '<\\/script');
mkdirSync('dist', { recursive: true });
cpSync('public', 'dist', { recursive: true });
// Piezas de Blender completas, una tras otra con su largo adelante
const piezas = readdirSync('blender/partes').filter((f) => f.endsWith('.bin') && !f.endsWith('-ligera.bin')).map((f) => readFileSync('blender/partes/' + f));
writeFileSync('dist/piezas.bin', Buffer.concat(piezas.flatMap((b) => { const n = Buffer.alloc(4); n.writeUInt32LE(b.length); return [n, b]; })));
writeFileSync('dist/index.html', readFileSync('src/index.html', 'utf8').replace('/*JUEGO*/', () => js));
console.log(`dist/index.html listo (${Math.round(js.length / 1024)} KB)`);
