import { qrDibujado, $, el, encabezado, vista, seccion, vacio, cargando } from './vista/base.js?v=1bb8a5b52892';
import { pedir, alDia } from './datos/red.js?v=1bb8a5b52892';
import { alas, desde, dia } from './dominio/tiempo.js?v=1bb8a5b52892';
import { parecido } from './dominio/correo.js?v=1bb8a5b52892';
import { cajon } from './datos/cajon.js?v=1bb8a5b52892';
import { ficha, confirmado, porConfirmar, notaChica, SIN_CONFIRMAR } from './vista/obra.js?v=1bb8a5b52892';
import { EMAIL, hojaDeIngreso as hoja } from './vista/ingreso.js?v=1bb8a5b52892';
import { control } from './robots.js?v=1bb8a5b52892';
import qrcode from '/qrcode.js?v=1bb8a5b52892';
const app = $('#app'); let correo = '', ultimo = '', pidiendo = false, seguro = '';
const enviar = (r, b, plazo) => pedir(r, b, plazo).catch(e => ({ error: e.servidor ? 'servidor' : 'red' })), SIN_RED = 'Sin conexión. Intentá de nuevo.', NO_SE_PUDO = 'No se pudo. Intentá de nuevo.';
const noSalio = e => e === 'red' ? SIN_RED : NO_SE_PUDO, chico = (t, onclick) => el('button', { type: 'button', className: 'auth-cancel', onclick }, t);
// Si el teléfono no deja guardar, al cerrar la página se pierde el QR: se dice, y los enlaces de votar no piden la sesión.
const guarda = cajon.poner('voto.guarda', '1');
// La página se recarga sola mientras la persona busca el código en su email: por diez minutos vuelve a la misma pantalla.
const ESPERA = 'voto.codigo', enEspera = () => { try { const x = JSON.parse(cajon.leer(ESPERA) || 'null'); return Date.now() - x?.t < 6e5 && x.correo; } catch { return null; } };
const falta = m => m > 60 ? `${Math.ceil(m / 60)} h` : `${m} min`;
const pintar = (...n) => app.replaceChildren(...n);

function inscripcion(error, ...mas) {
  cajon.poner(ESPERA, '');
  const humano = control(si => { const b = $('.auth-send-btn'); if (b) b.disabled = si; });
  const campo = el('input', { className: 'auth-email-inp', ...EMAIL, autocomplete: 'email', placeholder: 'Tu email', required: true, value: correo, 'aria-label': 'Tu email' });
  pintar(encabezado(), hoja('Tu voto cuenta.', 'Un solo QR para todos los festivales.', async () => { correo = campo.value;
    // Un email parecido a uno conocido se pregunta una vez; si está bien así, el segundo toque lo envía.
    const quiso = seguro !== correo && parecido(correo); seguro = correo;
    if (quiso) return inscripcion(`¿Quisiste decir ${quiso}?`, chico('Sí, corregir', () => { correo = quiso; inscripcion(); }));
    const robots = await humano.prueba();
    const r = robots === null ? { error: navigator.onLine ? 'robot' : 'red' } : await enviar('codigo', { correo, robots }); humano.quitar();
    r.ok ? codigo() : r.error === 'espera' ? codigo(`Ya te enviamos un código. Podés pedir otro en ${r.segundos} s.`) : r.error === 'limite' ? r.vigente ? codigo(`Usá el último código enviado. Podés pedir otro en ${falta(r.minutos)}.`) : inscripcion(`No podemos enviarte un código ahora. Probá en ${falta(r.minutos)}.`) : inscripcion(['red', 'servidor', 'robot', 'envio'].includes(r.error) ? noSalio(r.error) : 'Revisá tu email.'); }, [campo, humano.caja], error, 'Enviar código',
  ...mas, el('p', { className: 'texto' }, 'Solo usamos tu email para\u00a0tu voto.')));
}
function codigo(error) {
  cajon.poner(ESPERA, JSON.stringify({ correo, t: Date.now() }));
  const campo = el('input', { className: 'pin-display auth-email-inp', inputMode: 'numeric', autocomplete: 'one-time-code', oninput: () => { campo.value = campo.value.replace(/\D/g, '').slice(0, 6); }, required: true, 'aria-label': 'Código' });
  // Con señal lenta se espera más: soltarlo antes de la respuesta obligaba a escribirlo otra vez.
  pintar(encabezado(), hoja('Ingresá el código', `Lo enviamos a\u00a0${correo}. Si no lo ves, buscalo en spam.`, async () => { const r = await enviar('entrar', { correo, codigo: campo.value }, 30e3);
    if (r.error === 'intentos') return inscripcion('Demasiados intentos. Pedí otro código.');
    if (!r.sesion) return codigo(r.error === 'codigo' ? 'Código incorrecto o expirado. Intentá de nuevo.' : noSalio(r.error)); cajon.poner(ESPERA, ''); cajon.poner('voto.pase', ''); ultimo = ''; cajon.poner('voto.sesion', r.sesion); pase(r.sesion); }, campo, error, 'Entrar',
  chico('No me llegó', () => inscripcion('Revisá que tu email esté bien escrito.'))));
  campo.focus();
}
const olvidar = () => { ultimo = ''; correo = ''; cajon.poner('voto.pase', ''); cajon.poner('voto.sesion', ''); inscripcion(); scrollTo(0, 0); };
// Sin señal, lo guardado se lee con la hora de ahora: lo que ya abrió se puede votar, y lo que cerró no.
const alaHora = d => ({ ...d, funciones: d.funciones.map(f => f.estado !== 'espera' && f.estado !== 'abierta' ? f : { ...f, estado: Date.now() < +new Date(f.abre) ? 'espera' : Date.now() < +new Date(f.cierra) ? 'abierta' : 'cerrada' }) });
async function pase(sesion) {
  // Primero el pase guardado, sin esperar a la red; después, lo nuevo si llega.
  const guardado = JSON.parse(cajon.leer('voto.pase') || 'null'), hay = guardado?.qr; hay ? !ultimo && mostrar(alaHora(guardado)) : pintar(encabezado(), cargando());
  let d, falla; pidiendo = true; try { d = await pedir('pase', { sesion, abiertas: !guarda }); } catch (e) { falla = e.servidor ? 'Algo salió mal' : 'Sin conexión'; } finally { pidiendo = false; }
  // Se cerró la sesión mientras llegaba la respuesta: no se vuelve a guardar nada.
  if (cajon.leer('voto.sesion') !== sesion) return;
  if (!d) return hay ? mostrar(alaHora(guardado), falla) : pintar(encabezado(), vacio('alert', falla, null, el('button', { className: 'empty-state-cta', onclick: () => pase(sesion) }, 'Reintentar')));
  // Solo una sesión que el servidor ya no reconoce vuelve a pedir el email.
  if (d.error) return olvidar();
  cajon.poner('voto.pase', JSON.stringify(d)); mostrar(d);
}
// Apple en iPhone, Google en Android. Las insignias son los archivos originales (español de Latinoamérica): no se redibujan, no se recolorean ni se atenúan.
const APPLE = ['wallet', '/agregar-a-apple-wallet.svg', 'Agregar a Apple Wallet', 151], GOOGLE = ['google', '/agregar-a-google-wallet.svg', 'Agregar a la Billetera de Google', 209];
const aWallet = ([ruta, src, alt, width]) => { const aviso = el('p', { className: 'auth-msg', role: 'alert' }); return [el('button', { className: 'insignia', onclick: async e => { const b = e.currentTarget; b.disabled = true; aviso.textContent = '';
  const r = await enviar(ruta, { sesion: cajon.leer('voto.sesion') }); b.disabled = false; r.enlace ? location.href = r.enlace : aviso.textContent = r.error === 'red' ? SIN_RED : NO_SE_PUDO; } }, el('img', { src, alt, width, height: 48 })), aviso]; };
// Dos toques, como «Eliminar cuenta» en la app. Sin red no se cierra: en la puerta, la persona quedaría sin pase y sin forma de volver a entrar.
const armado = {};
function dosToques(ruta, className, nombre, seguroQue) {
  const aviso = el('p', { className: 'auth-msg', role: 'alert' }), b = el('button', { className, onclick: async () => {
    const t = Date.now() - (armado[ruta] || 0); if (t < 600) return; aviso.textContent = '';
    if (t > 4000) { armado[ruta] = Date.now(); pintarlo(); return; }
    armado[ruta] = 0; b.disabled = true; const r = await enviar(ruta, { sesion: cajon.leer('voto.sesion') }); b.disabled = false;
    if (r.ok) return olvidar(); pintarlo(); aviso.textContent = noSalio(r.error); } });
  const pintarlo = () => { const falta = (armado[ruta] || 0) + 4000 - Date.now(); b.textContent = falta > 0 ? 'Tocá de nuevo para confirmar' : nombre; if (seguroQue) aviso.textContent = falta > 0 ? seguroQue : ''; if (falta > 0) setTimeout(pintarlo, falta + 20); };
  pintarlo(); return [b, aviso];
}
const salidas = () => el('div', { className: 'salida' }, dosToques('salir', 'auth-signout-btn', 'Cerrar sesión'), dosToques('olvidar', 'auth-delete-btn', 'Eliminar mis datos', 'Tu QR deja de servir. Tus votos quedan sin\u00a0tu\u00a0email.'));
function mostrar(d, falla) {
  const huella = JSON.stringify([d, falla]); if (huella === ultimo) return; ultimo = huella;
  const q = qrcode(0, 'M'); q.addData(d.qr); q.make();
  const marco = qrDibujado(q.createSvgTag({ scalable: true, margin: 0 }), 'Tu QR para votar');
  // De un programa se vota cada obra: va una sola tarjeta, con cuántas lleva. Queda pendiente mientras falte alguna.
  const votada = f => f.programa ? f.programa.votadas > 0 : f.puntaje, completa = f => f.programa ? f.programa.votadas >= f.programa.obras : f.puntaje;
  // Lo pendiente va grande y primero; si no hay nada pendiente, la última obra. El resto, en chico.
  const pendiente = f => !f.en_otra && f.entrada !== 'no' && (f.estado === 'espera' || (f.estado === 'abierta' && !completa(f))), obras = [...d.funciones].reverse();
  const grandes = obras.some(pendiente) ? obras.filter(pendiente).sort((x, y) => (y.estado === 'abierta') - (x.estado === 'abierta')) : obras.slice(0, 1);
  const enOrden = [...grandes, ...obras.filter(f => !grandes.includes(f))];
  const linea = t => el('p', { className: 'texto' }, t), boton = (f, clase, t) => el('button', { className: clase, onclick: () => { location.href = `/votar.html#${f.boleta}`; } }, t);
  // Entrada por revisar: se vota igual, y el voto cuenta si la coordinación la acepta.
  const cuenta = () => el('p', { className: 'texto con-corte' }, SIN_CONFIRMAR);
  const suya = f => f.programa ? linea(`Votaste ${f.programa.votadas} de ${f.programa.obras} obras`) : notaChica(f.puntaje);
  const dudosa = f => f.entrada === 'revisar' && !f.en_otra, anulado = f => f.corregida && !votada(f) && f.estado !== 'cerrada';
  const estado = f => f.estado === 'cancelada' ? [linea('Función cancelada')]
    // Cerrada el acta, una entrada que nadie revisó ya no se va a confirmar.
    : f.acta && dudosa(f) ? [el('p', { className: 'texto con-corte' }, votada(f) ? 'No confirmamos tu entrada:\ntu voto no contó.' : 'No confirmamos tu entrada.')]
    : anulado(f) ? [el('p', { className: 'texto con-corte' }, f.estado === 'espera' ? `Corregimos tu función.\nVotá de nuevo ${desde(f.abre)}.` : 'Corregimos tu función.\nVotá de nuevo.')]
    : f.entrada === 'no' ? [linea('No registramos tu entrada.')]
    : dudosa(f) && (votada(f) || f.estado !== 'cerrada') ? [votada(f) ? suya(f) : porConfirmar(), f.estado === 'espera' ? linea(`Votá ${desde(f.abre)}`) : cuenta()]
    : f.en_otra ? [suya(f), linea(f.programa ? 'Ya votaste por estas obras.' : 'Ya votaste por esta obra.')]
    : f.estado === 'espera' ? [confirmado('Entrada registrada'), linea(`Votá ${desde(f.abre)}`)]
    : f.estado === 'cerrada' ? [votada(f) && suya(f), linea('Votación cerrada')] : votada(f) && [suya(f)];
  const accion = f => !f.en_otra && f.entrada !== 'no' && f.estado === 'abierta' && (completa(f) ? [boton(f, 'pv-btn-later', 'Cambiar')]
    : [boton(f, 'auth-send-btn', 'Votar'), linea(`Hasta el ${dia(f.cierra)} ${alas(f.cierra)}`)]);
  pintar(encabezado(d.festival), vista(seccion('star', 'Voto del público'), el('div', { className: 'bloque' }, el('p', { className: 'texto' }, d.correo), marco,
    el('p', { className: 'texto' }, d.funciones.length ? 'Mostralo en la entrada. Al terminar la función, votá desde acá.' : 'Mostralo en la entrada. Tu\u00a0obra aparece acá después.'),
    falla && el('p', { className: 'auth-msg', role: 'status' }, falla === 'Sin conexión' ? 'Sin conexión. Mostramos lo último que se guardó.' : `${falla}. Mostramos lo último que se guardó.`),
    !guarda && el('p', { className: 'auth-msg', role: 'status' }, 'Tu teléfono no guarda esta página. Sacale una captura a\u00a0tu\u00a0QR.'), d.wallet && /iPhone/.test(navigator.userAgent) && aWallet(APPLE), d.google && /Android/.test(navigator.userAgent) && aWallet(GOOGLE)),
    // Con obras de varios festivales, cada grupo lleva el nombre del suyo; con uno solo, ya está arriba.
    [...new Set(enOrden.map(f => f.festival))].map(t => [!d.festival && t && seccion('film', t), enOrden.filter(f => f.festival === t).map(f => ficha(f, grandes.includes(f), estado(f), accion(f)))]).flat(2), salidas()));
}
const s = cajon.leer('voto.sesion');
if (s) pase(s); else { correo = enEspera() || ''; correo ? codigo() : inscripcion(); }
// Un pedido viejo no pisa al que está en curso.
alDia(() => { const x = cajon.leer('voto.sesion'); if (x && ultimo && !pidiendo) pase(x); });
