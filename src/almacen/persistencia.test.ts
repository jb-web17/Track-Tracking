import { datosDelEjemplo } from '../dominio/ayuda-pruebas';
import { abiertaInstalada, esPrimerEntreno, pedirPersistencia, type NavegadorPersistencia } from './persistencia';

/** Un navegador falso que apunta cuántas veces se pidió el permiso. */
function navegador(yaPersistente: boolean, concede: boolean) {
  const llamadas = { persist: 0 };
  const nav: NavegadorPersistencia = {
    storage: {
      persisted: async () => yaPersistente,
      persist: async () => {
        llamadas.persist++;
        return concede;
      },
    },
  };
  return { nav, llamadas };
}

describe('almacenamiento persistente (sección 10)', () => {
  it('lo pide si aún no lo tiene y dice si lo concedió', async () => {
    const si = navegador(false, true);
    expect(await pedirPersistencia(si.nav)).toBe(true);
    expect(si.llamadas.persist).toBe(1);
    const no = navegador(false, false);
    expect(await pedirPersistencia(no.nav)).toBe(false);
  });

  it('si ya lo tiene, no lo vuelve a pedir', async () => {
    const { nav, llamadas } = navegador(true, true);
    expect(await pedirPersistencia(nav)).toBe(true);
    expect(llamadas.persist).toBe(0);
  });

  it('un navegador sin la función o con un error no rompe nada', async () => {
    expect(await pedirPersistencia({})).toBe(false);
    expect(await pedirPersistencia({ storage: { persist: () => Promise.reject(new Error('no')) } })).toBe(false);
  });

  it('sabe si la app está abierta instalada', () => {
    const ventana = (standalone: boolean, ios?: boolean) => ({
      matchMedia: (q: string) => ({ matches: standalone && q === '(display-mode: standalone)' }),
      navigator: { standalone: ios },
    });
    expect(abiertaInstalada(ventana(true))).toBe(true);
    expect(abiertaInstalada(ventana(false))).toBe(false);
    expect(abiertaInstalada(ventana(false, true))).toBe(true); // Safari en iPhone
  });

  it('el primer entreno guardado, y no los siguientes', () => {
    const datos = datosDelEjemplo();
    expect(esPrimerEntreno(datos)).toBe(false); // el ejemplo tiene 6
    expect(esPrimerEntreno({ ...datos, sesiones: datos.sesiones.slice(0, 1) })).toBe(true);
    const conBorrador = { ...datos, sesiones: [datos.sesiones[0]!, { ...datos.sesiones[1]!, estado: 'borrador' as const }] };
    expect(esPrimerEntreno(conBorrador)).toBe(true); // el entreno en curso no cuenta
  });
});
