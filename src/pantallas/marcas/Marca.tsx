// «Nueva marca» y «Editar marca» (4.6): cada sección pide solo lo que distingue
// la marca de las demás. Antes de guardar dice qué cambia. Lo que se escribe y
// lo que sale de ahí están en formulario.ts.
import { useMemo, useState } from 'preact/hooks';
import { es } from '../../textos/es';
import { esCalistenia, rmDe, seccionDeTipo } from '../../dominio/catalogo';
import { llevaApoyos } from '../../dominio/ejercicios';
import { formatearEntero } from '../../dominio/formato';
import { ofrecerPeso } from '../../dominio/lanzamientos';
import { aplicarMarca, avisosRM, type CambioDeMarca, type ResultadoMarca } from '../../dominio/marcas';
import { GESTOS, ORIGENES, SECCIONES, type Datos, type Ejercicio, type Fecha, type Referencia, type Sesion } from '../../dominio/tipos';
import { Ajuste, Opciones, useHojas, verElegido } from '../comunes';
import { ElegirEjercicio } from '../ejercicios/ElegirEjercicio';
import { ElegirPeso } from '../ejercicios/pesos';
import { lineasDeMarca } from '../sesion/edicion';
import { cifrasDe, textoTiempo } from '../tiempo';
import { elegirEjercicio, elegirSeccion, formularioDe, loQueFalta, marcaDeClave, marcaDelFormulario, marcaVacia, moverApoyos, type FormularioMarca } from './formulario';
import { HojaBorrarMarca, HojaConfirmar, HojaEpley } from './Hojas';
import { textoAviso } from './logica';

const t = es.marcas;

/** Con qué se abre una marca nueva. */
export interface PartidaMarca {
  seccion: FormularioMarca['seccion'];
  ejercicio_id: string | null;
  fecha: Fecha;
  /** Desde un detalle: la clave que se está viendo, para empezar con ella puesta. */
  clave?: string;
}

interface Props {
  datos: Datos;
  enCurso: Sesion | null;
  hoy: Fecha;
  /** La que se corrige, o con qué empieza una nueva. */
  abrir: Referencia | PartidaMarca;
  alEscribir: (cambio: CambioDeMarca) => Promise<ResultadoMarca>;
  /** Guarda los pesos que ofrece un ejercicio, en el catálogo (4.2). */
  alGuardarEjercicio: (ejercicio: Ejercicio) => void;
  /** La flecha ‹. */
  alVolver: () => void;
  /** Ya está guardada o borrada: vuelve de una vez a la pantalla de debajo. */
  alAcabar: () => void;
}

type HojaMarca = { tipo: 'ejercicio' | 'epley' } | { tipo: 'confirmar' | 'borrar'; lineas: string[] };

export function Marca({ datos, enCurso, hoy, abrir, alEscribir, alGuardarEjercicio, alVolver, alAcabar }: Props) {
  const original = 'id' in abrir ? abrir : null;
  const [f, setF] = useState<FormularioMarca>(() => {
    if ('id' in abrir) return formularioDe(abrir, hoy);
    if (abrir.clave !== undefined) return marcaDeClave(abrir.seccion, abrir.clave, abrir.fecha);
    const vacia = marcaVacia(abrir.seccion, abrir.fecha);
    const e = datos.ejercicios.find((x) => x.id === abrir.ejercicio_id);
    return e ? elegirEjercicio(vacia, e) : vacia;
  });
  const [id] = useState(() => crypto.randomUUID());
  const hojas = useHojas<HojaMarca>();
  const { hoja } = hojas;
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const poner = (cambio: Partial<FormularioMarca>) => setF((x) => ({ ...x, ...cambio }));
  const { seccion } = f;
  const ejercicio = datos.ejercicios.find((e) => e.id === f.ejercicio_id);
  // Los que se miden, y el que ya tenía aunque esté archivado.
  const elegibles = datos.ejercicios.filter((e) => seccionDeTipo(e.tipo) === seccion && e.tipo_gym !== 'transicion' && (!e.archivado || e.id === f.ejercicio_id));
  /** De quién salen sus %, si no son suyos. */
  const base = ejercicio?.tipo === 'gym' ? datos.ejercicios.find((e) => e.id !== ejercicio.id && e.id === rmDe(ejercicio, datos.ejercicios)) : undefined;

  const falta = loQueFalta(f, hoy);
  const marca = useMemo(() => marcaDelFormulario(f, hoy, id, Date.now(), original), [f, hoy, id, original]);
  const avisos = useMemo(() => (marca ? avisosRM(datos, enCurso, marca) : []), [datos, enCurso, marca]);

  const escribir = async (cambio: CambioDeMarca) => {
    setError(null);
    setOcupado(true);
    const r = await alEscribir(cambio);
    setOcupado(false);
    if (r.ok) return alAcabar();
    hojas.cerrar();
    setError(r.error);
  };

  const guardar = () => {
    if (!marca) return;
    const previa = aplicarMarca(datos, { guardar: marca }, Date.now());
    if (!previa.ok) return setError(previa.error);
    const lineas = lineasDeMarca(previa.repercusion, datos);
    if (lineas.length > 0) hojas.abrir({ tipo: 'confirmar', lineas });
    else void escribir({ guardar: marca });
  };

  const pedirBorrar = () => {
    if (!original) return;
    const previa = aplicarMarca(datos, { borrar: original.id }, Date.now());
    hojas.abrir({ tipo: 'borrar', lineas: previa.ok ? lineasDeMarca(previa.repercusion, datos) : [] });
  };

  /** Un campo de texto corto. En el móvil, con el teclado de números que toque. */
  const campo = (nombre: string, clave: 'distancia' | 'vallas_n' | 'vallas_altura' | 'vallas_separacion', modo: 'numeric' | 'decimal') => (
    <label class="campo">
      <span class="campo-nombre">{nombre}</span>
      <input class="entrada" inputMode={modo} autocomplete="off" value={f[clave]} onInput={(e) => poner({ [clave]: (e.target as HTMLInputElement).value })} />
    </label>
  );

  return (
    <>
      <div class="pantalla">
        <div class="sesion-cabecera">
          <button class="boton-volver" aria-label={t.volver} onClick={alVolver}>
            ‹
          </button>
          <div class="sesion-cabecera-textos">
            <div class="sesion-titulo">{original ? t.editar : t.nueva}</div>
            {original && <div class="sesion-sub">{es.secciones[seccion]}</div>}
          </div>
        </div>

        <div class="desplazable nuevo-ejercicio">
          {!original && (
            <div class="campo">
              <span class="campo-nombre">{t.seccion}</span>
              <div class="filtros" ref={verElegido} role="group" aria-label={t.seccion}>
                {SECCIONES.map((s) => (
                  <button key={s} aria-pressed={s === seccion} onClick={() => setF((x) => elegirSeccion(x, s))}>
                    {es.secciones[s]}
                  </button>
                ))}
              </div>
            </div>
          )}

          {seccion !== 'carrera' && (
            <div class="campo">
              <span class="campo-nombre">{t.ejercicio}</span>
              <button class={`campo-titulo${ejercicio ? '' : ' vacio'}`} onClick={() => hojas.abrir({ tipo: 'ejercicio' })}>
                <span>{ejercicio?.nombre ?? t.elegirEjercicio}</span>
                <span class="campo-flecha" aria-hidden="true">
                  ›
                </span>
              </button>
              {ejercicio && base && (
                <div class="aviso-nombre" role="status">
                  {t.rmDeOtro(ejercicio.nombre, base.nombre)}
                  <div class="aviso-nombre-botones">
                    <button class="boton-borde" onClick={() => setF((x) => ({ ...elegirEjercicio(x, base), valor: '' }))}>
                      {t.escribirRMDe(base.nombre)}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {seccion === 'carrera' && (
            <>
              {campo(t.distancia, 'distancia', 'numeric')}
              <div class="campo">
                <span class="campo-nombre">{t.llevaVallas}</span>
                <Opciones valores={['no', 'si']} textos={t.vallasOpciones} valor={f.conVallas ? 'si' : 'no'} alElegir={(v) => poner({ conVallas: v === 'si' })} />
              </div>
              {f.conVallas && (
                <div class="campos-fila">
                  {campo(t.vallasN, 'vallas_n', 'numeric')}
                  {campo(t.vallasAltura, 'vallas_altura', 'decimal')}
                  {campo(t.vallasSeparacion, 'vallas_separacion', 'decimal')}
                </div>
              )}
            </>
          )}

          {ejercicio && llevaApoyos(ejercicio.tipo) && (
            <Ajuste
              nombre={ejercicio.tipo === 'multisaltos' ? t.saltos : t.apoyos}
              valor={formatearEntero(f.apoyos)}
              alMover={(n) => setF((x) => moverApoyos(x, n, ejercicio.tipo === 'multisaltos' ? 2 : 1))}
            />
          )}

          {seccion === 'lanz' && ejercicio && (
            <>
              <div class="campo">
                <span class="campo-nombre">{t.peso}</span>
                <ElegirPeso
                  key={ejercicio.id}
                  pesos={ejercicio.pesos_g ?? []}
                  peso_g={f.peso_g}
                  alElegir={(peso_g) => poner({ peso_g })}
                  alOfrecer={(peso_g) => alGuardarEjercicio(ofrecerPeso(ejercicio, peso_g))}
                />
              </div>
              <div class="campo">
                <span class="campo-nombre">{t.gesto}</span>
                <Opciones valores={GESTOS} textos={es.gestos} valor={f.gesto} alElegir={(gesto) => poner({ gesto })} />
              </div>
            </>
          )}

          {seccion !== 'gym' && seccion !== 'lanz' && (
            <div class="campo">
              <span class="campo-nombre">{t.calzado}</span>
              <Opciones valores={['clavos', 'zapatillas']} textos={t.calzados} valor={f.clavos ? 'clavos' : 'zapatillas'} alElegir={(v) => poner({ clavos: v === 'clavos' })} />
            </div>
          )}

          <div class="campo">
            <label class="campo-nombre" for="valor-marca">
              {t.valor[seccion]}
            </label>
            {seccion === 'carrera' ? (
              <>
                {/* Las cifras entran por la derecha. El campo se reescribe aquí, aunque lo tecleado no cambie nada (una letra). */}
                <input
                  id="valor-marca"
                  class="nombre-ejercicio"
                  inputMode="numeric"
                  autocomplete="off"
                  placeholder={t.ejemplo.carrera}
                  value={textoTiempo(f.valor)}
                  onInput={(e) => {
                    const entrada = e.target as HTMLInputElement;
                    const valor = cifrasDe(entrada.value);
                    entrada.value = textoTiempo(valor);
                    poner({ valor });
                  }}
                />
                <span class="campo-ayuda">{t.tiempoAyuda}</span>
              </>
            ) : (
              <input
                id="valor-marca"
                class="nombre-ejercicio"
                inputMode="decimal"
                autocomplete="off"
                placeholder={t.ejemplo[seccion]}
                value={f.valor}
                onInput={(e) => poner({ valor: (e.target as HTMLInputElement).value })}
              />
            )}
            {/* En calistenia los kg son el lastre: Epley no cuenta el peso corporal. */}
            {seccion === 'gym' && !(ejercicio && esCalistenia(datos.ejercicios, ejercicio.id)) && (
              <button class="enlace-acento" onClick={() => hojas.abrir({ tipo: 'epley' })}>
                {t.epley.boton}
              </button>
            )}
          </div>

          <div class="campo">
            <label class="campo-nombre" for="fecha-marca">
              {t.fecha}
            </label>
            <div class="marca-fecha">
              <input id="fecha-marca" class="entrada" type="date" max={hoy} disabled={f.sinFecha} value={f.fecha} onInput={(e) => poner({ fecha: (e.target as HTMLInputElement).value })} />
              <button class="peso" aria-pressed={f.sinFecha} onClick={() => poner({ sinFecha: !f.sinFecha })}>
                {t.noLaRecuerdo}
              </button>
            </div>
            {f.sinFecha && <span class="campo-ayuda">{t.noLaRecuerdoNota}</span>}
          </div>

          <div class="campo">
            <span class="campo-nombre">{t.origen}</span>
            <Opciones valores={ORIGENES} textos={es.origenes} valor={f.origen} alElegir={(origen) => poner({ origen })} />
          </div>

          <label class="campo">
            <span class="campo-nombre">
              {t.nota} <span class="campo-opcional">{es.sesion.opcional}</span>
            </span>
            <textarea class="area-texto" rows={2} placeholder={t.notaEjemplo} value={f.nota} onInput={(e) => poner({ nota: (e.target as HTMLTextAreaElement).value })} />
          </label>

          {original && (
            <button class="enlace-peligro" disabled={ocupado} onClick={pedirBorrar}>
              {t.borrar}
            </button>
          )}
        </div>

        <div class="pie pie-columna">
          {avisos.map((a) => (
            <span key={a.tipo} class="aviso-verde" role="status">
              {textoAviso(a, hoy)}
            </span>
          ))}
          {error ? (
            <span class="error-texto" role="alert">
              {error}
            </span>
          ) : (
            falta && <span class="pista">{t.falta[falta]}</span>
          )}
          <button class="boton boton-acento" disabled={marca === null || ocupado} onClick={guardar}>
            {ocupado ? t.guardando : t.guardar}
          </button>
        </div>
      </div>

      {hoja?.tipo === 'ejercicio' && (
        <ElegirEjercicio
          titulo={t.elegirEjercicio}
          sub={seccion === 'gym' ? t.elegirEjercicioSub.gym : t.elegirEjercicioSub.resto}
          ejercicios={elegibles}
          alElegir={(e) => {
            setF((x) => elegirEjercicio(x, e));
            hojas.cerrar();
          }}
          alCerrar={hojas.cerrar}
        />
      )}
      {hoja?.tipo === 'epley' && (
        <HojaEpley
          alUsar={(valor) => {
            poner({ valor });
            hojas.cerrar();
          }}
          alCerrar={hojas.cerrar}
        />
      )}
      {hoja?.tipo === 'confirmar' && marca && <HojaConfirmar lineas={hoja.lineas} ocupado={ocupado} alAceptar={() => void escribir({ guardar: marca })} alCerrar={hojas.cerrar} />}
      {hoja?.tipo === 'borrar' && original && (
        <HojaBorrarMarca marca={original} datos={datos} lineas={hoja.lineas} ocupado={ocupado} alAceptar={() => void escribir({ borrar: original.id })} alCerrar={hojas.cerrar} />
      )}
    </>
  );
}
