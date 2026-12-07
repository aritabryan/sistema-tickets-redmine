import html2canvas from 'html2canvas-pro';
import './style.css';

// Las peticiones van a /redmine y el proxy de vite.config.js las reenvía
// al servidor con la clave de la API.
const API = '/redmine';
const PROYECTO = import.meta.env.VITE_REDMINE_PROJECT;

type Estado = 'listo' | 'enviando' | 'enviado' | 'error';

const panel = document.querySelector<HTMLElement>('#reporte')!;
const formulario = document.querySelector<HTMLFormElement>('#reporte-form')!;
const asunto = document.querySelector<HTMLInputElement>('#asunto')!;
const asuntoError = document.querySelector<HTMLParagraphElement>('#asunto-error')!;
const detalle = document.querySelector<HTMLTextAreaElement>('#detalle')!;
const enviar = document.querySelector<HTMLButtonElement>('#enviar')!;
const nuevo = document.querySelector<HTMLButtonElement>('#nuevo')!;
const mensaje = document.querySelector<HTMLParagraphElement>('#estado')!;
const numero = document.querySelector<HTMLSpanElement>('#numero')!;

class ErrorDeRedmine extends Error {}

function cambiarEstado(estado: Estado, texto = ''): void {
  panel.dataset.estado = estado;
  mensaje.textContent = texto;
  enviar.textContent = estado === 'enviando' ? 'Enviando…' : 'Enviar reporte';
  enviar.setAttribute('aria-disabled', String(estado === 'enviando'));
  asunto.readOnly = estado === 'enviado';
  detalle.readOnly = estado === 'enviado';
}

// Explica en palabras simples por qué Redmine no aceptó la petición.
async function errorSegunRespuesta(respuesta: Response, paso: string): Promise<ErrorDeRedmine> {
  if (respuesta.status === 401 || respuesta.status === 403) {
    return new ErrorDeRedmine('Redmine no aceptó la clave de la API. Revisa REDMINE_API_KEY en el archivo .env.');
  }
  if (respuesta.status === 404) {
    return new ErrorDeRedmine('Redmine no encontró el proyecto o la API está apagada. Revisa VITE_REDMINE_PROJECT y que el servicio REST esté activado.');
  }
  if (respuesta.status === 422) {
    const datos = (await respuesta.json().catch(() => null)) as { errors?: string[] } | null;
    const detalles = datos?.errors?.join(', ') ?? 'datos no válidos';
    return new ErrorDeRedmine(`Redmine rechazó el ticket: ${detalles}.`);
  }
  if (respuesta.status >= 500) {
    return new ErrorDeRedmine('No hay conexión con Redmine. Revisa que el servidor esté encendido y que REDMINE_URL sea correcta.');
  }
  return new ErrorDeRedmine(`Redmine respondió ${respuesta.status} al ${paso}.`);
}

// Toma una captura de la página sin el talonario.
async function tomarCaptura(): Promise<Blob> {
  const lienzo = await html2canvas(document.body, {
    ignoreElements: (elemento) => elemento === panel,
    backgroundColor: null,
    logging: false,
  });
  return new Promise((resolver, rechazar) => {
    lienzo.toBlob(
      (imagen) => (imagen ? resolver(imagen) : rechazar(new ErrorDeRedmine('No se pudo crear la captura de pantalla.'))),
      'image/png',
    );
  });
}

// Paso 1: subir la imagen. Redmine devuelve un token para adjuntarla.
async function subirCaptura(imagen: Blob): Promise<string> {
  const respuesta = await fetch(`${API}/uploads.json?filename=captura.png`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/octet-stream' },
    body: imagen,
  });
  if (!respuesta.ok) throw await errorSegunRespuesta(respuesta, 'subir la captura');
  const datos = (await respuesta.json()) as { upload: { token: string } };
  return datos.upload.token;
}

// Paso 2: crear el ticket con el asunto, el detalle y la captura adjunta.
async function crearTicket(titulo: string, texto: string, token: string): Promise<number> {
  const respuesta = await fetch(`${API}/issues.json`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      issue: {
        project_id: PROYECTO,
        subject: titulo,
        description: texto,
        uploads: [{ token, filename: 'captura.png', content_type: 'image/png' }],
      },
    }),
  });
  if (!respuesta.ok) throw await errorSegunRespuesta(respuesta, 'crear el ticket');
  const datos = (await respuesta.json()) as { issue: { id: number } };
  return datos.issue.id;
}

function armarDescripcion(texto: string): string {
  const fecha = new Date().toLocaleString('es-HN', { dateStyle: 'long', timeStyle: 'short' });
  return [
    texto || 'Sin detalle.',
    '',
    `Página: ${location.href}`,
    `Enviado: ${fecha}`,
    `Navegador: ${navigator.userAgent}`,
  ].join('\n');
}

formulario.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  if (panel.dataset.estado === 'enviando') return;

  const titulo = asunto.value.trim();
  if (!titulo) {
    asunto.setAttribute('aria-invalid', 'true');
    asuntoError.textContent = 'Escribe el asunto del problema.';
    asunto.focus();
    return;
  }

  cambiarEstado('enviando');
  try {
    const captura = await tomarCaptura();
    const token = await subirCaptura(captura);
    const id = await crearTicket(titulo, armarDescripcion(detalle.value.trim()), token);
    numero.textContent = `#${id}`;
    cambiarEstado('enviado', `Ticket #${id} creado en Redmine con la captura adjunta.`);
  } catch (error) {
    const texto =
      error instanceof ErrorDeRedmine
        ? error.message
        : 'No hay conexión con Redmine. Revisa que el servidor esté encendido.';
    cambiarEstado('error', texto);
  }
});

asunto.addEventListener('input', () => {
  asunto.removeAttribute('aria-invalid');
  asuntoError.textContent = '';
});

nuevo.addEventListener('click', () => {
  formulario.reset();
  numero.textContent = 'nuevo';
  cambiarEstado('listo');
  asunto.focus();
});
