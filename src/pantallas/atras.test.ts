import { Atras, entradaDeNivel, nivelDe, type Capa, type EntradaHistorial, type Historial } from './atras';

/**
 * Un historial de navegador de mentira: guarda las entradas, se mueve con
 * `back`/`go` y deja los `popstate` en cola hasta `entregar`, porque el
 * navegador de verdad los lanza después, no en el momento.
 */
class HistorialFalso implements Historial {
  entradas: unknown[];
  pos: number;
  /** Se retrocedió desde la primera entrada: el navegador ha salido de la app. */
  salio = false;
  apilados = 0;
  private cola: unknown[] = [];

  constructor(entradas: unknown[] = [null], pos = entradas.length - 1) {
    this.entradas = entradas;
    this.pos = pos;
  }

  get state(): unknown {
    return this.entradas[this.pos];
  }
  pushState(estado: EntradaHistorial): void {
    this.entradas = [...this.entradas.slice(0, this.pos + 1), estado];
    this.pos++;
    this.apilados++;
  }
  replaceState(estado: EntradaHistorial): void {
    this.entradas[this.pos] = estado;
  }
  back(): void {
    this.go(-1);
  }
  forward(): void {
    this.go(1);
  }
  go(delta: number): void {
    const destino = this.pos + delta;
    if (destino < 0) {
      this.salio = true;
      return;
    }
    if (destino >= this.entradas.length || delta === 0) return;
    this.pos = destino;
    this.cola.push(this.entradas[destino]);
  }
  entregar(atras: Atras): void {
    while (this.cola.length > 0) atras.alPopstate(this.cola.shift());
  }
}

function preparar(h = new HistorialFalso()) {
  const atras = new Atras(h);
  atras.arrancar();
  const quitadas: string[] = [];
  const capa = (nombre: string, extra: Partial<Capa> = {}): Capa => ({ alQuitar: () => quitadas.push(nombre), ...extra });
  return { h, atras, quitadas, capa };
}

describe('«atrás»: una entrada por pantalla y por hoja', () => {
  it('cada pantalla y cada hoja abierta añaden una entrada; el gesto quita la de arriba y se ve la anterior', () => {
    const { h, atras, quitadas, capa } = preparar();
    atras.abrir(capa('sesion'));
    atras.abrir(capa('hoja del título', { hoja: true }));
    expect(h.entradas.map(nivelDe)).toEqual([0, 1, 2]);

    h.back();
    h.entregar(atras);
    expect(quitadas).toEqual(['hoja del título']);
    expect(atras.capas).toBe(1);

    h.back();
    h.entregar(atras);
    expect(quitadas).toEqual(['hoja del título', 'sesion']);
    expect(atras.capas).toBe(0);
  });

  it('la flecha ‹ llama a history.back(): el mismo camino que el gesto', () => {
    const { h, atras, quitadas, capa } = preparar();
    atras.abrir(capa('tus datos'));
    atras.atras();
    expect(h.pos).toBe(0); // el navegador retrocede…
    expect(quitadas).toEqual([]); // …y la pantalla se quita al llegar el popstate, como con el gesto
    h.entregar(atras);
    expect(quitadas).toEqual(['tus datos']);
  });

  it('con una hoja abierta, «atrás» la cierra y no sale de la pantalla', () => {
    const { h, atras, quitadas, capa } = preparar();
    atras.abrir(capa('sesion'));
    atras.abrir(capa('hoja de borrar', { hoja: true }));
    h.back();
    h.entregar(atras);
    expect(quitadas).toEqual(['hoja de borrar']);
    expect(atras.capas).toBe(1);
    expect(h.pos).toBe(1);
  });

  it('un doble toque en «Cancelar» cierra la hoja y no sale de la pantalla', () => {
    const { h, atras, quitadas, capa } = preparar();
    atras.abrir(capa('sesion'));
    const hoja = capa('hoja de descartar', { hoja: true });
    atras.abrir(hoja);
    atras.cerrar(hoja);
    atras.cerrar(hoja); // antes de que llegue el popstate
    h.entregar(atras);
    atras.cerrar(hoja); // después: la hoja ya no está
    h.entregar(atras);
    expect(quitadas).toEqual(['hoja de descartar']);
    expect(atras.capas).toBe(1);
    expect(h.pos).toBe(1);
  });

  it('dos toques seguidos en la flecha ‹ retroceden una sola vez', () => {
    const { h, atras, quitadas, capa } = preparar();
    atras.abrir(capa('sesion'));
    atras.abrir(capa('vista terminar'));
    atras.atras();
    atras.atras();
    h.entregar(atras);
    expect(quitadas).toEqual(['vista terminar']);
    expect(h.pos).toBe(1);
  });

  it('desde Inicio, «atrás» sale de la app, y la flecha no existe (atras() no hace nada)', () => {
    const { h, atras } = preparar();
    atras.atras();
    expect(h.salio).toBe(false);
    h.back();
    expect(h.salio).toBe(true);
  });
});

describe('«atrás» en modo edición (4.4.1)', () => {
  /** La pantalla de edición: con cambios sin guardar, se queda y pregunta. */
  function conEdicion() {
    const p = preparar();
    const estado = { cambios: true, preguntas: 0 };
    p.atras.abrir(
      p.capa('edicion', {
        retener: () => {
          if (!estado.cambios) return false;
          estado.preguntas++;
          return true;
        },
      }),
    );
    return { ...p, estado };
  }

  it('con cambios: pregunta y NO vuelve a apilar la entrada al recibir popstate', () => {
    const { h, atras, quitadas, estado } = conEdicion();
    const apiladosAntes = h.apilados;
    h.back();
    h.entregar(atras);
    expect(estado.preguntas).toBe(1);
    expect(quitadas).toEqual([]); // la edición sigue en pantalla
    expect(h.apilados).toBe(apiladosAntes); // nada apilado sin un toque
    expect(h.pos).toBe(0);
    expect(atras.pendiente).toBe(true);
  });

  it('«Seguir editando» apila de nuevo la entrada (es un toque) y «atrás» vuelve a preguntar', () => {
    const { h, atras, estado } = conEdicion();
    h.back();
    h.entregar(atras);
    atras.reponer();
    expect(h.pos).toBe(1);
    expect(nivelDe(h.state)).toBe(1);
    expect(atras.pendiente).toBe(false);
    h.back();
    h.entregar(atras);
    expect(estado.preguntas).toBe(2);
  });

  it('«Salir sin guardar» no apila nada y quita la edición', () => {
    const { h, atras, quitadas } = conEdicion();
    h.back();
    h.entregar(atras);
    const apilados = h.apilados;
    atras.soltar();
    expect(quitadas).toEqual(['edicion']);
    expect(h.apilados).toBe(apilados);
    expect(h.pos).toBe(0);
    expect(atras.capas).toBe(0);
  });

  it('«atrás» otra vez con la pregunta abierta: el navegador ya está en la primera entrada y sale de la app', () => {
    const { h, atras, quitadas } = conEdicion();
    h.back();
    h.entregar(atras);
    // La flecha y la ✕ de la pregunta no llaman a back(): con la pregunta abierta, atras() no hace nada.
    atras.atras();
    expect(h.salio).toBe(false);
    // El gesto sí: no queda ninguna entrada de la app por debajo.
    h.back();
    expect(h.salio).toBe(true);
    expect(quitadas).toEqual([]); // no llega ningún popstate: la app se cierra con lo no guardado
  });

  it('sin cambios: «atrás» sale de la edición sin preguntar', () => {
    const { h, atras, quitadas, estado } = conEdicion();
    estado.cambios = false;
    h.back();
    h.entregar(atras);
    expect(estado.preguntas).toBe(0);
    expect(quitadas).toEqual(['edicion']);
  });

  it('«Descartar cambios» en la vista de terminar: la pregunta es una hoja con su entrada', () => {
    const { h, atras, quitadas, estado } = conEdicion();
    atras.abrir({ alQuitar: () => quitadas.push('vista terminar') });
    atras.abrir({ hoja: true, alQuitar: () => quitadas.push('pregunta') });
    expect(h.pos).toBe(3);

    // «Seguir editando»: cierra solo la pregunta.
    atras.atras();
    h.entregar(atras);
    expect(quitadas).toEqual(['pregunta']);

    // Otra vez la pregunta, y «Salir sin guardar»: a Inicio de una vez, sin volver a preguntar.
    atras.abrir({ hoja: true, alQuitar: () => quitadas.push('pregunta') });
    atras.volverAlInicio({ sinPreguntar: true });
    h.entregar(atras);
    expect(quitadas).toEqual(['pregunta', 'pregunta', 'vista terminar', 'edicion']);
    expect(estado.preguntas).toBe(0);
    expect(h.pos).toBe(0);
  });
});

describe('«atrás»: recargar, hojas que llevan a pantallas, pantalla final, pestañas', () => {
  it('la primera vez, la entrada de la app queda marcada como Inicio', () => {
    const { h } = preparar();
    expect(h.state).toEqual(entradaDeNivel(0));
  });

  it('al recargar en una pantalla interior, arranca en Inicio y retrocede hasta la primera entrada, sin rehacer la pila vieja', () => {
    const vieja = new HistorialFalso([entradaDeNivel(0), entradaDeNivel(1), entradaDeNivel(2)]);
    const { h, atras, capa } = preparar(vieja);
    h.entregar(atras);
    expect(h.pos).toBe(0);
    expect(atras.capas).toBe(0);
    // Lo que se abra después pisa las entradas viejas.
    atras.abrir(capa('sesion'));
    expect(h.entradas.map(nivelDe)).toEqual([0, 1]);
    // Y desde Inicio, un solo «atrás» sale.
    h.back();
    h.entregar(atras);
    h.back();
    expect(h.salio).toBe(true);
  });

  it('una pantalla abierta desde una hoja ocupa su entrada: «atrás» vuelve a Inicio, no a la hoja', () => {
    const { h, atras, quitadas, capa } = preparar();
    atras.abrir(capa('¿con qué empiezas?', { hoja: true }));
    atras.abrir(capa('sesion'));
    expect(h.entradas.length).toBe(2);
    h.back();
    h.entregar(atras);
    expect(quitadas).toEqual(['sesion']);
    expect(atras.capas).toBe(0);
  });

  it('«Volver a la sesión» quita de una vez la hoja y la lista, y la sesión queda como estaba', () => {
    const { h, atras, quitadas, capa } = preparar();
    const sesion = capa('sesion');
    atras.abrir(sesion);
    const debajo = atras.arriba;
    expect(debajo).toBe(sesion);
    atras.abrir(capa('lista'));
    atras.abrir(capa('añadido', { hoja: true }));
    atras.volverA(debajo);
    atras.volverA(debajo); // un doble toque no retrocede de más
    h.entregar(atras);
    expect(quitadas).toEqual(['añadido', 'lista']);
    expect(atras.arriba).toBe(sesion);
    expect(h.pos).toBe(1);
    // «Atrás» sigue llevando a Inicio.
    h.back();
    h.entregar(atras);
    expect(quitadas).toEqual(['añadido', 'lista', 'sesion']);
  });

  it('volver a una pantalla que ya está arriba o que ya no está no hace nada', () => {
    const { h, atras, quitadas, capa } = preparar();
    const sesion = capa('sesion');
    atras.abrir(sesion);
    atras.volverA(sesion);
    atras.volverA(capa('otra'));
    atras.volverA(null);
    h.entregar(atras);
    expect(quitadas).toEqual([]);
    expect(h.pos).toBe(1);
  });

  it('volver a una edición con cambios desde la lista no pregunta: la edición sigue abierta', () => {
    const { h, atras, quitadas, capa } = preparar();
    const retener = vi.fn(() => true);
    const edicion = capa('edicion', { retener });
    atras.abrir(edicion);
    atras.abrir(capa('lista'));
    atras.abrir(capa('añadido', { hoja: true }));
    atras.volverA(edicion);
    h.entregar(atras);
    expect(quitadas).toEqual(['añadido', 'lista']);
    expect(retener).not.toHaveBeenCalled();
    expect(atras.pendiente).toBe(false);
  });

  it('tras guardar, «atrás» desde la pantalla final va a Inicio de una vez', () => {
    const { h, atras, quitadas, capa } = preparar();
    atras.abrir(capa('sesion'));
    atras.abrir(capa('vista terminar'));
    atras.finalizar(capa('entreno guardado'));
    h.back();
    h.entregar(atras);
    expect(quitadas).toEqual(['entreno guardado', 'sesion']);
    expect(h.pos).toBe(0);
    expect(atras.capas).toBe(0);
  });

  describe('«Corregir en el entreno», desde Marcas', () => {
    function corregir(conCambios: boolean) {
      const p = preparar();
      const marcas = p.capa('marcas');
      p.atras.abrir(marcas);
      p.atras.abrir(p.capa('hoja del test', { hoja: true }));
      const desde = p.atras.pantalla;
      const retener = vi.fn(() => conCambios);
      p.atras.abrir(p.capa('edicion', { retener })); // ocupa la entrada de la hoja
      p.atras.abrir(p.capa('gimnasio'));
      return { ...p, marcas, desde, retener };
    }

    it('la pantalla de debajo es Marcas, aunque tenga una hoja encima', () => {
      const { marcas, desde } = corregir(false);
      expect(desde).toBe(marcas);
    });

    it('al guardar, «atrás» o «Volver a Marcas» llevan a Marcas de una vez', () => {
      for (const salir of ['atras', 'boton'] as const) {
        const { h, atras, marcas, quitadas, capa, retener } = corregir(true);
        atras.abrir(capa('vista terminar'));
        atras.finalizar(capa('cambios guardados'), marcas);
        if (salir === 'atras') h.back();
        else atras.volverA(marcas);
        h.entregar(atras);
        expect(atras.arriba).toBe(marcas);
        expect(h.pos).toBe(1);
        expect(quitadas).toContain('edicion');
        expect(quitadas).not.toContain('marcas');
        expect(retener).not.toHaveBeenCalled();
        // Y desde Marcas, «atrás» va a Inicio.
        h.back();
        h.entregar(atras);
        expect(atras.capas).toBe(0);
      }
    });

    it('con cambios, «atrás» desde el entreno pregunta; «Salir sin guardar» deja en Marcas', () => {
      const { h, atras, marcas } = corregir(true);
      h.back(); // de Gimnasio al entreno
      h.entregar(atras);
      h.back();
      h.entregar(atras);
      expect(atras.pendiente).toBe(true);
      atras.soltar();
      expect(atras.arriba).toBe(marcas);
      expect(h.pos).toBe(1);
    });

    it('«Descartar cambios» vuelve a Marcas sin preguntar otra vez', () => {
      const { h, atras, marcas, capa, retener } = corregir(true);
      atras.abrir(capa('¿salir?', { hoja: true }));
      atras.volverA(marcas, { sinPreguntar: true });
      h.entregar(atras);
      expect(atras.arriba).toBe(marcas);
      expect(retener).not.toHaveBeenCalled();
    });
  });

  describe('Ver un entreno, desde el Resumen, y editarlo', () => {
    function editar() {
      const p = preparar();
      const [resumen, ver] = [p.capa('resumen'), p.capa('ver')];
      p.atras.abrir(resumen);
      p.atras.abrir(ver);
      p.atras.abrir(p.capa('edicion', { retener: () => true }));
      p.atras.abrir(p.capa('vista terminar'));
      return { ...p, resumen, ver };
    }

    it('al guardar se vuelve al entreno, y de ahí al Resumen', () => {
      const { h, atras, resumen, ver, capa } = editar();
      atras.finalizar(capa('cambios guardados'), ver);
      h.back();
      h.entregar(atras);
      expect(atras.arriba).toBe(ver);
      h.back();
      h.entregar(atras);
      expect(atras.arriba).toBe(resumen);
    });

    it('al borrarlo se vuelve al Resumen de una vez, con «atrás» o con el botón: el entreno ya no está', () => {
      for (const salir of ['atras', 'boton'] as const) {
        const { h, atras, resumen, quitadas, capa } = editar();
        atras.finalizar(capa('entreno borrado'), resumen);
        if (salir === 'atras') h.back();
        else atras.volverA(resumen);
        h.entregar(atras);
        expect(atras.arriba).toBe(resumen);
        expect(quitadas).toContain('ver');
        expect(h.pos).toBe(1);
      }
    });
  });

  it('«Volver al inicio» desde la pantalla final, también de una vez', () => {
    const { h, atras, quitadas, capa } = preparar();
    atras.abrir(capa('edicion', { retener: () => true }));
    atras.abrir(capa('vista terminar'));
    atras.abrir(capa('hoja de borrar', { hoja: true }));
    atras.finalizar(capa('entreno borrado'));
    atras.volverAlInicio();
    h.entregar(atras);
    expect(quitadas).toEqual(['entreno borrado', 'vista terminar', 'edicion']); // las muertas no preguntan
    expect(h.pos).toBe(0);
  });

  it('pestañas: de Inicio a Marcas se apila, de Marcas a Resumen se sustituye; «atrás» vuelve a Inicio', () => {
    const { h, atras, quitadas, capa } = preparar();
    atras.abrir(capa('marcas'));
    atras.sustituir(capa('resumen'));
    expect(h.entradas.length).toBe(2);
    h.back();
    h.entregar(atras);
    expect(quitadas).toEqual(['resumen']);
    expect(atras.capas).toBe(0);
  });

  it('«adelante» del navegador del ordenador se ignora', () => {
    const { h, atras, quitadas, capa } = preparar();
    atras.abrir(capa('tus datos'));
    h.back();
    h.entregar(atras);
    h.forward();
    h.entregar(atras);
    expect(h.pos).toBe(0);
    expect(atras.capas).toBe(0);
    expect(quitadas).toEqual(['tus datos']);
  });
});
