// Salas en vivo con Supabase Realtime. No se guarda nada: todo pasa por un canal y desaparece al salir.
import { RealtimeClient } from '@supabase/realtime-js';
import { leerEstado, leerJugador } from './reglas.js';

export const hayOnline = !!(SUPABASE_URL && SUPABASE_CLAVE);
export const MAX_JUGADORES = 4; // el plan gratis de Supabase aguanta 100 mensajes por segundo
const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const nuevoCodigo = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), (n) => LETRAS[n % LETRAS.length]).join('');
export const limpiarCodigo = (t) => String(t ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);

// al: { jugadores(Map), estado(id, e), salida(semilla), fin(id, t), conexion('lista' | 'cortada') }
export function entrar(codigo, yo, al) {
  const id = nuevoCodigo() + nuevoCodigo();
  const cliente = new RealtimeClient(SUPABASE_URL.replace(/^http/, 'ws') + '/realtime/v1', { params: { apikey: SUPABASE_CLAVE } });
  const canal = cliente.channel('moto:' + codigo, { config: { presence: { key: id }, broadcast: { self: false } } });
  let cerrado = false, datos = yo;
  canal
    .on('presence', { event: 'sync' }, () => {
      if (cerrado) return;
      const lista = Object.entries(canal.presenceState()).map(([k, v]) => [k, leerJugador(v.at(-1))]);
      al.jugadores(new Map(lista.sort((a, b) => (a[0] < b[0] ? -1 : 1))));
    })
    .on('broadcast', { event: 'e' }, ({ payload }) => { const e = leerEstado(payload); if (e) al.estado(String(payload.id), e); })
    .on('broadcast', { event: 'salida' }, ({ payload }) => { if (Number.isInteger(payload?.semilla)) al.salida(payload.semilla); })
    .on('broadcast', { event: 'fin' }, ({ payload }) => { if (Number.isFinite(payload?.t) && payload.t > 0) al.fin(String(payload.id), payload.t); })
    .subscribe((estado) => {
      if (cerrado) return;
      if (estado === 'SUBSCRIBED') { canal.track(datos); al.conexion('lista'); } else al.conexion('cortada');
    });
  return {
    id,
    enviar: (event, payload) => canal.send({ type: 'broadcast', event, payload: { ...payload, id } }),
    actualizar(d) { datos = d; canal.track(d); },
    salir() { cerrado = true; canal.unsubscribe(); cliente.disconnect(); },
  };
}
