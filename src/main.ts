import html2canvas from 'html2canvas-pro';
import './style.css';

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
const proyectoId = document.querySelector<HTMLSpanElement>('#proyecto-id')!;
const tituloLista = document.querySelector<HTMLHeadingElement>('#lista-titulo')!;
const resumen = document.querySelector<HTMLParagraphElement>('#resumen')!;
const tabla = document.querySelector<HTMLTableElement>('#tabla')!;
const filas = document.querySelector<HTMLTableSectionElement>('#filas')!;
const recargar = document.querySelector<HTMLButtonElement>('#recargar')!;

class ErrorDeRedmine extends Error {}

type Ticket = {
  id: number;
  subject: string;
  status: { name: string; is_closed?: boolean };
  priority: { name: string };
  author: { name: string };
  created_on: string;
};

function cambiarEstado(estado: Estado, texto = ''): void {
  panel.dataset.estado = estado;
  mensaje.textContent = texto;
  enviar.textContent = estado === 'enviando' ? 'Enviando…' : 'Enviar reporte';
  enviar.setAttribute('aria-disabled', String(estado === 'enviando'));
  asunto.readOnly = estado === 'enviado';
  detalle.readOnly = estado === 'enviado';
}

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

async function tomarCaptura(): Promise<Blob> {
  // Solo lo que se ve en la ventana, como una captura de pantalla.
  const lienzo = await html2canvas(document.body, {
    ignoreElements: (elemento) => elemento === panel,
    x: scrollX,
    y: scrollY,
    width: innerWidth,
    height: innerHeight,
    logging: false,
  });
  return new Promise((resolver, rechazar) => {
    lienzo.toBlob(
      (imagen) => (imagen ? resolver(imagen) : rechazar(new ErrorDeRedmine('No se pudo crear la captura de pantalla.'))),
      'image/png',
    );
  });
}

// Redmine primero recibe la imagen y devuelve un token para adjuntarla al ticket.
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

async function cargarProyecto(): Promise<void> {
  proyectoId.textContent = PROYECTO;
  const respuesta = await fetch(`${API}/projects/${encodeURIComponent(PROYECTO)}.json`).catch(() => null);
  if (!respuesta?.ok) return;
  const datos = (await respuesta.json()) as { project: { name: string } };
  tituloLista.textContent = datos.project.name;
  if (datos.project.name === PROYECTO) proyectoId.textContent = '';
  document.title = `${datos.project.name} · Mesa de ayuda`;
}

function celda(texto: string, clase?: string): HTMLTableCellElement {
  const td = document.createElement('td');
  td.textContent = texto;
  if (clase) td.className = clase;
  return td;
}

async function cargarTickets(resaltar?: number): Promise<void> {
  recargar.disabled = true;
  try {
    const consulta = new URLSearchParams({ project_id: PROYECTO, status_id: '*', sort: 'id:desc', limit: '50' });
    const respuesta = await fetch(`${API}/issues.json?${consulta}`);
    if (!respuesta.ok) throw await errorSegunRespuesta(respuesta, 'cargar los tickets');
    const datos = (await respuesta.json()) as { issues: Ticket[]; total_count: number };

    filas.replaceChildren(
      ...datos.issues.map((ticket) => {
        const fila = document.createElement('tr');
        if (ticket.id === resaltar) fila.className = 'tabla__nuevo';
        if (ticket.status.is_closed) fila.classList.add('tabla__cerrado');
        const fecha = new Date(ticket.created_on).toLocaleDateString('es-HN', { day: 'numeric', month: 'short', year: 'numeric' });
        const asuntoCelda = celda('', 'tabla__asunto');
        const enlace = document.createElement('a');
        enlace.href = `${__REDMINE_URL__}/issues/${ticket.id}`;
        enlace.target = '_blank';
        enlace.rel = 'noopener';
        enlace.textContent = ticket.subject;
        asuntoCelda.append(enlace);
        fila.append(
          celda(String(ticket.id), 'tabla__num'),
          asuntoCelda,
          celda(ticket.status.name, 'tabla__dato'),
          celda(ticket.priority.name, 'tabla__dato'),
          celda(ticket.author.name, 'tabla__autor'),
          celda(fecha, 'tabla__dato'),
        );
        return fila;
      }),
    );

    const total = datos.total_count;
    tabla.hidden = total === 0;
    resumen.textContent =
      total === 0
        ? 'Todavía no hay tickets en este proyecto.'
        : `${total} ${total === 1 ? 'ticket' : 'tickets'}${total > datos.issues.length ? `, se muestran los ${datos.issues.length} más recientes` : ''}.`;
  } catch (error) {
    tabla.hidden = true;
    resumen.textContent =
      error instanceof ErrorDeRedmine ? error.message : 'No hay conexión con Redmine. Revisa que el servidor esté encendido.';
  } finally {
    recargar.disabled = false;
  }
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
    cambiarEstado('enviado', `Ticket #${id} creado en Redmine.`);
    await cargarTickets(id);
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
  cambiarEstado('listo');
  asunto.focus();
});

recargar.addEventListener('click', () => cargarTickets());

cargarProyecto();
cargarTickets();
