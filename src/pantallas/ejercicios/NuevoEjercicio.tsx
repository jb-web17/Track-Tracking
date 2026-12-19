// «Nuevo ejercicio» (boceto/Ejercicio.dc.html): el nombre, con aviso si ya hay
// uno igual o parecido, el tipo y los ajustes de ese tipo (contrato, 4.2). El
// formulario lo guarda Ejercicios.tsx: volver a la lista no lo borra.
import { useMemo, useState } from 'preact/hooks';
import { es } from '../../textos/es';
import { seccionDeTipo } from '../../dominio/catalogo';
import {
  anadirPeso,
  ARTEFACTOS,
  baseDe,
  buscarParecido,
  cambiarNombre,
  elegirArtefacto,
  elegirRol,
  elegirTipo,
  esPesoValido,
  loQueFalta,
  moverApoyos,
  moverDescanso,
  partirDe,
  quitarPeso,
  type Artefacto,
  type FormularioEjercicio,
  type TipoCreable,
} from '../../dominio/ejercicios';
import { formatearDuracion, formatearEntero, formatearPesoArtefacto, leerPesoArtefacto } from '../../dominio/formato';
import { GESTOS, MODALIDADES, ROLES, SECCIONES, TIPOS_EJERCICIO, type Ejercicio } from '../../dominio/tipos';
import { Contador, useHojas } from '../comunes';
import { ElegirEjercicio } from './ElegirEjercicio';

const esCreable = (tipo: string): tipo is TipoCreable => tipo !== 'carrera';

/** Los tipos, por su sección. Carrera no sale: solo hay un ejercicio de carrera (4.2). */
const GRUPOS_DE_TIPOS = SECCIONES.filter((s) => s !== 'carrera').map((seccion) => ({
  seccion,
  tipos: TIPOS_EJERCICIO.filter(esCreable).filter((tipo) => seccionDeTipo(tipo) === seccion),
}));

const CON_APOYOS: readonly TipoCreable[] = ['salto_carrera', 'multisaltos', 'salto_altura', 'pertiga'];

interface Props {
  ejercicios: readonly Ejercicio[];
  form: FormularioEjercicio;
  alCambiar: (cambio: (f: FormularioEjercicio) => FormularioEjercicio) => void;
  ocupado: boolean;
  error: string | null;
  alVolver: () => void;
  /** «Usar «X»»: el parecido que ya existe, en vez de crear otro. */
  alUsar: (ejercicio: Ejercicio) => void;
  alCrear: () => void;
}

export function NuevoEjercicio({ ejercicios, form: f, alCambiar, ocupado, error, alVolver, alUsar, alCrear }: Props) {
  const t = es.nuevoEjercicio;
  const hojas = useHojas<'copiar' | 'rm'>();
  const parecido = useMemo(() => buscarParecido(f.nombre, ejercicios, f.copiado_de), [f.nombre, f.copiado_de, ejercicios]);
  const falta = loQueFalta(f, parecido);
  const nombreDe = (id: string | null) => ejercicios.find((e) => e.id === id)?.nombre;
  const deGimnasio = f.tipo === null || f.tipo === 'gym';
  const transicion = f.rol === 'transicion';

  /** «Copiado de Sentadilla profunda · variante de Sentadilla a 90°»: el principal solo se dice si es otro. */
  const suPrincipal = f.copiado_de && baseDe(f.copiado_de) !== f.copiado_de.id ? nombreDe(baseDe(f.copiado_de)) : undefined;

  return (
    <>
      <div class="pantalla">
        <div class="sesion-cabecera">
          <button class="boton-volver" aria-label={t.volver} onClick={alVolver}>
            ‹
          </button>
          <div class="sesion-cabecera-textos">
            <div class="sesion-titulo">{t.titulo}</div>
            <div class="sesion-sub">{deGimnasio ? t.sub : t.subSinMarcar}</div>
          </div>
        </div>

        <div class="desplazable nuevo-ejercicio">
          <div class="campo">
            <button class="enlace-morado" onClick={() => hojas.abrir('copiar')}>
              {t.copiar.boton}
            </button>
            {f.copiado_de && (
              <div class="copiado-de">
                <span>
                  {t.copiar.copiadoDe} <strong>{f.copiado_de.nombre}</strong>
                  {suPrincipal && ` · ${t.copiar.varianteDe(suPrincipal)}`}
                </span>
                <button aria-label={t.copiar.quitar} onClick={() => alCambiar((x) => ({ ...x, copiado_de: null }))}>
                  ✕
                </button>
              </div>
            )}
          </div>

          <div class="campo">
            <label class="campo-nombre" for="nombre-ejercicio">
              {t.nombre}
            </label>
            <input
              id="nombre-ejercicio"
              class={`nombre-ejercicio${parecido?.grado === 'igual' ? ' mal' : falta === 'parecido' ? ' aviso' : ''}`}
              value={f.nombre}
              placeholder={t.nombreEjemplo}
              autocomplete="off"
              onInput={(e) => {
                const nombre = (e.target as HTMLInputElement).value;
                alCambiar((x) => cambiarNombre(x, nombre));
              }}
            />
            {parecido?.grado === 'igual' && (
              <div class="aviso-nombre mal" role="status">
                {t.igual(parecido.ejercicio.nombre)}
              </div>
            )}
            {parecido?.grado === 'parecido' && !f.es_otro && (
              <div class="aviso-nombre" role="status">
                {t.parecido(parecido.ejercicio.nombre)}
                <div class="aviso-nombre-botones">
                  <button class="boton-borde" onClick={() => alUsar(parecido.ejercicio)}>
                    {t.usar(parecido.ejercicio.nombre)}
                  </button>
                  <button class="boton-acento" onClick={() => alCambiar((x) => ({ ...x, es_otro: true }))}>
                    {t.esOtro}
                  </button>
                </div>
              </div>
            )}
          </div>

          <div class="campo">
            <span class="campo-nombre">
              {t.tipo} <span class="campo-opcional">{t.tipoAyuda}</span>
            </span>
            {GRUPOS_DE_TIPOS.map(({ seccion, tipos }) => (
              <div key={seccion} class="tipos">
                <span class="titulillo">{es.secciones[seccion]}</span>
                {tipos.map((tipo) => (
                  <button key={tipo} class="tipo" aria-pressed={f.tipo === tipo} onClick={() => alCambiar((x) => elegirTipo(x, tipo))}>
                    <span class="tipo-nombre">{es.tiposEjercicio[tipo].nombre}</span>
                    <span class="fila-datos">{es.tiposEjercicio[tipo].nota}</span>
                  </button>
                ))}
              </div>
            ))}
          </div>

          {f.tipo && (
            <div class="se-anota">
              <strong>{t.seAnota}</strong>
              <div class="se-anota-campos">
                {t.anota[f.tipo === 'gym' && transicion ? 'transicion' : f.tipo].map((c) => (
                  <span key={c}>{c}</span>
                ))}
              </div>
            </div>
          )}

          {f.tipo === 'gym' && (
            <>
              <div class="campo">
                <span class="campo-nombre">{t.rol}</span>
                <Opciones valores={ROLES} textos={es.roles} valor={f.rol} alElegir={(rol) => alCambiar((x) => elegirRol(x, rol))} />
                <span class="campo-ayuda">{t.rolNota[f.rol]}</span>
              </div>
              <div class="campo">
                <span class="campo-nombre">{t.modalidad}</span>
                <Opciones valores={MODALIDADES} textos={es.modalidades} valor={f.modalidad} alElegir={(modalidad) => alCambiar((x) => ({ ...x, modalidad }))} />
              </div>
              {!transicion && (
                <div class="campo">
                  <span class="campo-nombre">{t.rmDe}</span>
                  <button class="campo-titulo" onClick={() => hojas.abrir('rm')}>
                    <span>{nombreDe(f.rm_de_id) ?? t.elMismo}</span>
                    <span class="campo-flecha" aria-hidden="true">
                      ›
                    </span>
                  </button>
                  <span class="campo-ayuda">{t.rmDeNota}</span>
                </div>
              )}
            </>
          )}

          {f.tipo && CON_APOYOS.includes(f.tipo) && (
            <Ajuste nombre={f.tipo === 'multisaltos' ? t.saltos : t.apoyos} nota={t.apoyosNota} valor={formatearEntero(f.apoyos_defecto)} alMover={(n) => alCambiar((x) => moverApoyos(x, n))} />
          )}

          {f.tipo === 'lanzamiento' && <PesosDelArtefacto f={f} alCambiar={alCambiar} />}

          {f.tipo && <Ajuste nombre={t.descanso} nota={t.descansoNota} valor={formatearDuracion(f.descanso_s)} alMover={(n) => alCambiar((x) => moverDescanso(x, n))} />}
        </div>

        <div class="pie pie-columna">
          {error ? (
            <span class="error-texto" role="alert">
              {error}
            </span>
          ) : (
            falta && <span class="pista">{t.falta[falta]}</span>
          )}
          <button class="boton boton-acento" disabled={falta !== null || ocupado} onClick={alCrear}>
            {ocupado ? t.creando : deGimnasio ? t.crearYMarcar : t.crear}
          </button>
        </div>
      </div>

      {hojas.hoja === 'copiar' && (
        <ElegirEjercicio
          titulo={t.copiar.titulo}
          sub={t.copiar.sub}
          ejercicios={ejercicios.filter((e) => e.tipo !== 'carrera')}
          nombreDe={nombreDe}
          alElegir={(e) => {
            if (e) alCambiar(() => partirDe(e));
            hojas.cerrar();
          }}
          alCerrar={hojas.cerrar}
        />
      )}

      {hojas.hoja === 'rm' && (
        <ElegirEjercicio
          titulo={t.hojaRm.titulo}
          sub={t.hojaRm.sub}
          ejercicios={ejercicios.filter((e) => e.tipo === 'gym' && e.rol !== 'transicion')}
          // Sin «% de…»: aquí se elige el RM de cada uno, y el ajuste de ese otro no cuenta (no hay cadenas, 4.2).
          nombreDe={() => undefined}
          elegido={f.rm_de_id}
          primera={{ nombre: t.elMismo, nota: t.elMismoNota }}
          alElegir={(e) => {
            alCambiar((x) => ({ ...x, rm_de_id: e?.id ?? null }));
            hojas.cerrar();
          }}
          alCerrar={hojas.cerrar}
        />
      )}
    </>
  );
}

interface PropsOpciones<T extends string> {
  valores: readonly T[];
  textos: Readonly<Record<T, string>>;
  valor: T;
  alElegir: (valor: T) => void;
}

/** Botones de los que se elige uno. */
function Opciones<T extends string>({ valores, textos, valor, alElegir }: PropsOpciones<T>) {
  return (
    <div class="opciones">
      {valores.map((v) => (
        <button key={v} aria-pressed={v === valor} onClick={() => alElegir(v)}>
          {textos[v]}
        </button>
      ))}
    </div>
  );
}

/** Un ajuste con su contador: «Descanso por defecto  − 2:00 +». */
function Ajuste({ nombre, nota, valor, alMover }: { nombre: string; nota: string; valor: string; alMover: (pasos: -1 | 1) => void }) {
  return (
    <div class="ajuste">
      <span class="fila-textos">
        <span class="campo-nombre">{nombre}</span>
        <span class="campo-ayuda">{nota}</span>
      </span>
      <Contador nombre={nombre} valor={valor} alMover={alMover} />
    </div>
  );
}

/** Los pesos de un lanzamiento: los habituales, otros que se escriben, el de partida y el gesto. */
function PesosDelArtefacto({ f, alCambiar }: Pick<Props, 'alCambiar'> & { f: FormularioEjercicio }) {
  const t = es.nuevoEjercicio;
  const [texto, setTexto] = useState('');
  const [mal, setMal] = useState(false);
  const guardar = () => {
    if (texto.trim() === '') return setMal(false);
    const peso = leerPesoArtefacto(texto.trim());
    if (!esPesoValido(peso)) return setMal(true);
    alCambiar((x) => anadirPeso(x, peso));
    setTexto('');
    setMal(false);
  };
  return (
    <div class="tarjeta pesos">
      <span class="campo-nombre">{t.pesos}</span>
      <span class="campo-ayuda">{t.pesosNota}</span>
      <div class="pesos-fila">
        {(Object.keys(ARTEFACTOS) as Artefacto[]).map((a) => (
          <button key={a} class="peso peso-atajo" onClick={() => alCambiar((x) => elegirArtefacto(x, a))}>
            {t.artefactos[a]}
          </button>
        ))}
      </div>
      <div class="pesos-fila">
        {f.pesos_g.map((p) => (
          <button key={p} class="peso" aria-pressed={p === f.peso_defecto_g} onClick={() => alCambiar((x) => ({ ...x, peso_defecto_g: p }))}>
            {formatearPesoArtefacto(p)}
          </button>
        ))}
      </div>
      <form
        class="titulo-nuevo-fila"
        onSubmit={(e) => {
          e.preventDefault();
          guardar();
        }}
      >
        {/* Al salir del campo también entra: así no se pierde si se toca «Crear ejercicio» sin pulsar «+ Guardar». */}
        <input
          class={`entrada${mal ? ' aviso' : ''}`}
          value={texto}
          inputMode="decimal"
          autocomplete="off"
          placeholder={t.otroPeso}
          aria-label={t.otroPesoAria}
          onInput={(e) => {
            setTexto((e.target as HTMLInputElement).value);
            setMal(false);
          }}
          onBlur={guardar}
        />
        <button class="boton-guardar-peso" type="submit">
          {t.guardarPeso}
        </button>
      </form>
      {mal && (
        <span class="error-texto" role="alert">
          {t.otroPesoMal}
        </span>
      )}
      {/* El último no se puede quitar: un lanzamiento tiene al menos un peso (4.2). */}
      {f.pesos_g.length > 1 && (
        <>
          <span class="campo-ayuda">{t.quitarPesoNota}</span>
          <div class="pesos-fila">
            {f.pesos_g.map((p) => (
              <button key={p} class="peso peso-quitar" aria-label={t.quitarPesoAria(formatearPesoArtefacto(p))} onClick={() => alCambiar((x) => quitarPeso(x, p))}>
                {t.quitarPeso(formatearPesoArtefacto(p))}
              </button>
            ))}
          </div>
        </>
      )}
      <span class="campo-nombre">{t.gesto}</span>
      <Opciones valores={GESTOS} textos={es.gestos} valor={f.gesto_defecto} alElegir={(gesto_defecto) => alCambiar((x) => ({ ...x, gesto_defecto }))} />
    </div>
  );
}
