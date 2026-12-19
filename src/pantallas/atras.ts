// El «atrás» de la app, sin interfaz: el gesto de Android, el botón del
// navegador y la flecha ‹ de cada pantalla.
//
// Cada pantalla y cada hoja que se abre es una «capa» con su propia entrada en
// el historial del navegador (`pushState`). Cuando el navegador retrocede
// (`popstate`), la app quita las capas que quedan por encima de esa entrada y
// se ve la anterior. La flecha ‹ y los cierres de una hoja (✕, velo,
// «Cancelar») llaman a `history.back()`: los dos «atrás» van por el mismo camino.
//
// Inicio no es una capa: es el nivel 0. Desde ahí, «atrás» sale de la app.
//
// Dos casos especiales:
// - Edición con cambios sin guardar: la capa se queda (`retener`) y pregunta.
//   El navegador ya ha retrocedido y aquí NO se vuelve a apilar nada: Chrome en
//   Android se salta al ir atrás las entradas añadidas sin un toque. La entrada
//   se repone con `reponer()` al tocar «Seguir editando»; «Salir sin guardar»
//   llama a `soltar()`, que no apila nada.
// - Al guardar, descartar o borrar un entreno, la pantalla final sustituye a la
//   capa de arriba y las de debajo quedan «muertas»: «atrás» las salta hasta
//   Inicio, o hasta la pantalla desde la que se abrió el entreno (Marcas).

/** Marca de las entradas de esta app en el historial. */
const MARCA = 'entreno-atletismo';

/** Lo que la app guarda en cada entrada del historial: cuántas capas había abiertas (0 es Inicio). */
export interface EntradaHistorial {
  app: typeof MARCA;
  nivel: number;
}

/** Lo que la app usa de `window.history`. En las pruebas se cambia por uno falso. */
export interface Historial {
  readonly state: unknown;
  pushState(estado: EntradaHistorial, titulo: string): void;
  replaceState(estado: EntradaHistorial, titulo: string): void;
  back(): void;
  go(delta: number): void;
}

export interface Capa {
  /** Es una hoja (el panel que sube desde abajo). Una pantalla que se abre desde una hoja ocupa su entrada. */
  hoja?: boolean;
  /** «Atrás» la quita: la pantalla o la hoja deja de verse. Puede llamarse aunque ya no se vea. */
  alQuitar: () => void;
  /**
   * Antes de quitarla: si devuelve `true`, se queda (la edición con cambios sin
   * guardar, que pregunta «¿Salir sin guardar?»). El navegador ya retrocedió:
   * después se llama a `reponer()` o a `soltar()`.
   */
  retener?: () => boolean;
}

interface CapaEnPila {
  capa: Capa;
  /** De un entreno que ya se guardó, se descartó o se borró: «atrás» la salta. */
  muerta: boolean;
}

export function entradaDeNivel(nivel: number): EntradaHistorial {
  return { app: MARCA, nivel };
}

/** El nivel de una entrada del historial; 0 si no es de esta app (o no tiene estado). */
export function nivelDe(estado: unknown): number {
  if (typeof estado !== 'object' || estado === null) return 0;
  const e = estado as Partial<EntradaHistorial>;
  return e.app === MARCA && typeof e.nivel === 'number' && Number.isInteger(e.nivel) && e.nivel > 0 ? e.nivel : 0;
}

export class Atras {
  private pila: CapaEnPila[] = [];
  /** El nivel de la entrada en la que está el navegador. Normalmente, el número de capas. */
  private nivelHistorial = 0;
  /** El próximo `popstate` quita las capas sin preguntar («Salir sin guardar» desde una hoja). */
  private sinPreguntar = false;
  /** Al arrancar sobre una entrada vieja, se retrocede hasta la primera sin hacer nada más. */
  private arrancando = false;
  /** Se pidió al navegador que se mueva y aún no llegó el `popstate`: un doble toque no retrocede dos veces. */
  private esperando = false;

  constructor(private readonly historial: Historial) {}

  /**
   * Al abrir la app: empieza en Inicio y no intenta rehacer la pila vieja. Si
   * la página se recargó en una pantalla interior (nivel 2, por ejemplo),
   * retrocede hasta la primera entrada, para que «atrás» desde Inicio salga.
   */
  arrancar(): void {
    const nivel = nivelDe(this.historial.state);
    if (nivel > 0) {
      this.arrancando = true;
      this.mover(-nivel);
    } else {
      this.historial.replaceState(entradaDeNivel(0), '');
    }
  }

  /** Cuántas capas hay abiertas (0: Inicio). */
  get capas(): number {
    return this.pila.length;
  }

  /** La pantalla o la hoja que se ve ahora (`null` en Inicio). Sirve para volver a ella después con `volverA`. */
  get arriba(): Capa | null {
    return this.pila[this.pila.length - 1]?.capa ?? null;
  }

  /** La pantalla que se ve, sin contar la hoja que tenga encima (`null` en Inicio). */
  get pantalla(): Capa | null {
    return this.pila.findLast((c) => !c.capa.hoja)?.capa ?? null;
  }

  /** Una capa preguntó al retroceder y el historial va un paso por detrás. */
  get pendiente(): boolean {
    return this.pila.length > this.nivelHistorial;
  }

  /** Abre una pantalla o una hoja con su entrada. Una pantalla abierta desde una hoja ocupa la entrada de la hoja. */
  abrir(capa: Capa): void {
    if (this.pendiente) this.reponer();
    const arriba = this.pila[this.pila.length - 1];
    if (!capa.hoja && arriba?.capa.hoja) {
      this.pila[this.pila.length - 1] = { capa, muerta: false };
      return;
    }
    this.pila.push({ capa, muerta: false });
    this.nivelHistorial = this.pila.length;
    this.historial.pushState(entradaDeNivel(this.nivelHistorial), '');
  }

  /** Cambia la capa de arriba por otra en la misma entrada (de una pestaña a otra). Desde Inicio, abre. */
  sustituir(capa: Capa): void {
    if (this.pila.length === 0) return this.abrir(capa);
    this.pila[this.pila.length - 1] = { capa, muerta: false };
  }

  /** La flecha ‹: lo mismo que el gesto. En Inicio no hace nada (no hay flecha). */
  atras(): void {
    if (this.pila.length === 0 || this.pendiente || this.esperando) return;
    this.mover(-1);
  }

  /** Cierra `capa` (✕, velo, «Cancelar») si sigue arriba. Si ya se quitó, no hace nada: no se sale de la pantalla de debajo. */
  cerrar(capa: Capa | null | undefined): void {
    if (capa && this.pila[this.pila.length - 1]?.capa === capa) this.atras();
  }

  /**
   * Vuelve a `capa` de una vez, quitando todo lo que tiene encima: «Volver a la
   * sesión», desde la hoja «Añadido al entreno», quita la hoja y la lista. Si
   * `capa` ya está arriba o ya no está, no hace nada. Con `sinPreguntar`,
   * ninguna capa retiene («Salir sin guardar»).
   */
  volverA(capa: Capa | null, opciones: { sinPreguntar?: boolean } = {}): void {
    const i = this.pila.findIndex((c) => c.capa === capa);
    const encima = this.pila.length - 1 - i;
    if (i < 0 || encima === 0 || this.pendiente || this.esperando) return;
    this.sinPreguntar = opciones.sinPreguntar ?? false;
    this.mover(-encima);
  }

  /** Vuelve a Inicio de una vez. Con `sinPreguntar`, ninguna capa retiene («Salir sin guardar»). */
  volverAlInicio(opciones: { sinPreguntar?: boolean } = {}): void {
    if (this.nivelHistorial === 0) {
      this.sinPreguntar = false;
      this.soltar();
      return;
    }
    if (this.esperando) return;
    this.sinPreguntar = opciones.sinPreguntar ?? false;
    this.mover(-this.nivelHistorial);
  }

  /** «Seguir editando»: vuelve a apilar la entrada que el navegador quitó. Se llama desde un toque. */
  reponer(): void {
    while (this.nivelHistorial < this.pila.length) {
      this.nivelHistorial++;
      this.historial.pushState(entradaDeNivel(this.nivelHistorial), '');
    }
  }

  /** «Salir sin guardar» tras preguntar al retroceder: quita la capa que se quedó, sin apilar nada. */
  soltar(): void {
    while (this.pila.length > this.nivelHistorial) this.pila.pop()!.capa.alQuitar();
  }

  /**
   * La pantalla final de un entreno guardado, descartado o borrado: ocupa la
   * entrada de arriba y las capas de debajo quedan muertas. «Atrás» o «Volver
   * al inicio» llevan a Inicio de una vez. Si el entreno se abrió desde otra
   * pantalla (`desde`), esa sigue viva y se vuelve a ella.
   */
  finalizar(capa: Capa, desde: Capa | null = null): void {
    if (this.pila.length === 0) return this.abrir(capa);
    const vivas = this.pila.findIndex((c) => c.capa === desde) + 1;
    for (const c of this.pila.slice(vivas)) c.muerta = true;
    this.pila[this.pila.length - 1] = { capa, muerta: false };
  }

  /** El navegador ha retrocedido (o avanzado) hasta la entrada `estado`. */
  alPopstate(estado: unknown): void {
    this.esperando = false;
    const nivel = nivelDe(estado);
    if (this.arrancando) {
      if (nivel === 0) {
        this.arrancando = false;
        this.historial.replaceState(entradaDeNivel(0), '');
      }
      return;
    }
    // «Adelante» (solo en el ordenador): se ignora, volviendo a donde estaba.
    if (nivel > this.nivelHistorial) {
      this.mover(this.nivelHistorial - nivel);
      return;
    }
    this.nivelHistorial = nivel;
    const sinPreguntar = this.sinPreguntar;
    this.sinPreguntar = false;
    while (this.pila.length > nivel) {
      const arriba = this.pila[this.pila.length - 1]!;
      // Se queda y pregunta; el historial queda un paso por detrás hasta reponer() o soltar().
      if (!sinPreguntar && !arriba.muerta && arriba.capa.retener?.()) return;
      this.pila.pop();
      arriba.capa.alQuitar();
    }
    let muertas = 0;
    while (this.pila.length > 0 && this.pila[this.pila.length - 1]!.muerta) {
      this.pila.pop()!.capa.alQuitar();
      muertas++;
    }
    if (muertas > 0) {
      this.nivelHistorial -= muertas;
      this.mover(-muertas);
    }
  }

  private mover(delta: number): void {
    this.esperando = true;
    this.historial.go(delta);
  }
}
