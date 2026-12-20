import { ENTRE_BUSQUEDAS_MS, vigilarVersion } from './version';

const AHORA = 1796300000000;

class Trabajador extends EventTarget {
  mensajes: unknown[] = [];
  constructor(public state: string) {
    super();
  }
  postMessage(m: unknown) {
    this.mensajes.push(m);
  }
  pasarA(state: string) {
    this.state = state;
    this.dispatchEvent(new Event('statechange'));
  }
}

/** Lo que se usa del navegador, con las versiones que haya al abrir. */
class Registro extends EventTarget {
  installing: Trabajador | null = null;
  waiting: Trabajador | null = null;
  active: Trabajador | null = null;
  busquedas = 0;
  falla = false;
  async update() {
    this.busquedas++;
    if (this.falla) throw new Error('sin conexión');
  }
  /** El navegador encuentra una versión y la descarga entera. */
  descargar(): Trabajador {
    const nueva = new Trabajador('installing');
    this.installing = nueva;
    this.dispatchEvent(new Event('updatefound'));
    this.installing = null;
    this.waiting = nueva;
    nueva.pasarA('installed');
    return nueva;
  }
  activar(nueva: Trabajador) {
    this.waiting = null;
    this.active = nueva;
    nueva.pasarA('activated');
  }
}

async function abrir(registro: Registro) {
  const pedidos: unknown[] = [];
  const contenedor = Object.assign(new EventTarget(), {
    register: async (...datos: unknown[]) => {
      pedidos.push(datos);
      return registro;
    },
  });
  const avisos = { alHaberNueva: vi.fn(), alActivarseEnOtra: vi.fn(), recargar: vi.fn() };
  const vigilante = await vigilarVersion(contenedor as unknown as ServiceWorkerContainer, '/Track-Tracking/', avisos, AHORA);
  return { vigilante, avisos, contenedor, pedidos };
}

describe('aviso de versión nueva', () => {
  it('la primera instalación no avisa', async () => {
    const registro = new Registro();
    const { avisos, pedidos } = await abrir(registro);
    expect(pedidos).toEqual([['/Track-Tracking/sw.js', { scope: '/Track-Tracking/' }]]);
    registro.activar(registro.descargar());
    expect(avisos.alHaberNueva).not.toHaveBeenCalled();
    expect(avisos.recargar).not.toHaveBeenCalled();
  });

  it('avisa si se descarga con la app abierta, si ya esperaba al abrirla o si se estaba descargando', async () => {
    const registro = new Registro();
    registro.active = new Trabajador('activated');
    const abierta = await abrir(registro);
    expect(abierta.avisos.alHaberNueva).not.toHaveBeenCalled();
    registro.descargar();
    expect(abierta.avisos.alHaberNueva).toHaveBeenCalledTimes(1);

    expect((await abrir(registro)).avisos.alHaberNueva).toHaveBeenCalledTimes(1);

    const aMedias = new Registro();
    aMedias.active = new Trabajador('activated');
    const nueva = (aMedias.installing = new Trabajador('installing'));
    const { avisos } = await abrir(aMedias);
    expect(avisos.alHaberNueva).not.toHaveBeenCalled();
    aMedias.waiting = nueva;
    nueva.pasarA('installed');
    expect(avisos.alHaberNueva).toHaveBeenCalledTimes(1);
  });

  it('«Actualizar» la activa y recarga una vez, cuando ya está activa', async () => {
    const registro = new Registro();
    registro.active = new Trabajador('activated');
    const { vigilante, avisos, contenedor } = await abrir(registro);
    const nueva = registro.descargar();
    vigilante.actualizar();
    vigilante.actualizar(); // dos toques
    expect(nueva.mensajes[0]).toEqual({ type: 'SKIP_WAITING' });
    nueva.pasarA('activating');
    expect(avisos.recargar).not.toHaveBeenCalled();
    contenedor.dispatchEvent(new Event('controllerchange'));
    registro.activar(nueva);
    expect(avisos.recargar).toHaveBeenCalledTimes(1);
    expect(avisos.alActivarseEnOtra).not.toHaveBeenCalled();
  });

  it('si se activa desde otra ventana, esta no se recarga sola: lo dice', async () => {
    const registro = new Registro();
    registro.active = new Trabajador('activated');
    const { vigilante, avisos, contenedor } = await abrir(registro);
    const nueva = registro.descargar();
    contenedor.dispatchEvent(new Event('controllerchange'));
    registro.activar(nueva);
    expect(avisos.alActivarseEnOtra).toHaveBeenCalledTimes(1);
    expect(avisos.recargar).not.toHaveBeenCalled();
    vigilante.actualizar(); // ya no hay ninguna esperando
    expect(avisos.recargar).toHaveBeenCalledTimes(1);
  });

  it('al volver a la app busca otra, como mucho una vez por hora, y sin conexión no falla', async () => {
    const registro = new Registro();
    const { vigilante } = await abrir(registro);
    vigilante.buscar(AHORA + ENTRE_BUSQUEDAS_MS - 1);
    expect(registro.busquedas).toBe(0);
    registro.falla = true;
    vigilante.buscar(AHORA + ENTRE_BUSQUEDAS_MS);
    vigilante.buscar(AHORA + ENTRE_BUSQUEDAS_MS + 1000);
    expect(registro.busquedas).toBe(1);
  });
});
