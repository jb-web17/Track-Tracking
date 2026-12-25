// Las hojas de Marcas: la marca que viene de un test, estimar el RM y las
// confirmaciones antes de guardar y de borrar (4.6 y 7, regla 5).
import { useState } from 'preact/hooks';
import { es } from '../../textos/es';
import { cifraParaCampo, formatearDiaMesAnio, formatearKg } from '../../dominio/formato';
import { avisosRM, elegirRMDesdeAhora, serieDeMarca } from '../../dominio/marcas';
import type { Datos, Fecha, Referencia, SerieGym, Sesion } from '../../dominio/tipos';
import { Hoja } from '../comunes';
import { rmEstimado } from './formulario';
import { opcionesRM, textoAviso, textoValor, tituloDeClave } from './logica';

const t = es.marcas;

// ---------- La marca de un test ----------

interface PropsTest {
  marca: Referencia;
  datos: Datos;
  /** El entreno en curso: el cambio de RM cuenta desde su inicio (4.6). */
  enCurso: Sesion | null;
  hoy: Fecha;
  ocupado: boolean;
  error: string | null;
  alGuardar: (marca: Referencia) => void;
  alCorregir: () => void;
  alBorrar: () => void;
  alCerrar: () => void;
}

/** Una marca que sigue a su serie: aquí se elige el RM de los % y la nota; los kg, las reps y la fecha, en el entreno. */
export function HojaMarcaDeTest({ marca, datos, enCurso, hoy, ocupado, error, alGuardar, alCorregir, alBorrar, alCerrar }: PropsTest) {
  const [nueva, setNueva] = useState(marca);
  const [ahora] = useState(Date.now);
  const origen = serieDeMarca(marca, datos.sesiones);
  const serie = origen?.ctx.seccion === 'gym' ? (origen.ctx.serie as SerieGym) : null;
  const { kg, reps } = serie ?? { kg: null, reps: null };
  const hecho = kg !== null && reps !== null ? es.gimnasio.porKg(reps, formatearKg(kg)) : textoValor(marca.seccion, marca.clave, marca.valor);
  const opciones = marca.test_gym ? opcionesRM(marca.test_gym) : [];
  const nota = (nueva.nota ?? '').trim() || null;
  const mismoRM = nueva.metodo === marca.metodo;
  return (
    <Hoja
      titulo={t.partes([tituloDeClave(marca.seccion, marca.clave, datos.ejercicios), textoValor(nueva.seccion, nueva.clave, nueva.valor)])}
      {...(origen ? { sub: t.deTest.de(origen.sesion.titulo || t.deTest.sinTitulo, formatearDiaMesAnio(origen.sesion.fecha, hoy), hecho) } : {})}
      alCerrar={alCerrar}
    >
      {opciones.length > 1 && (
        <div class="test">
          <div class="opciones">
            {opciones.map((o) => (
              <button key={o.metodo} aria-pressed={nueva.metodo === o.metodo} onClick={() => setNueva((r) => ({ ...(o.metodo === marca.metodo ? marca : elegirRMDesdeAhora(marca, o.metodo, datos.sesiones, enCurso, ahora)), nota: r.nota }))}>
                <span>{o.nombre}</span>
                <strong>{o.valor}</strong>
              </button>
            ))}
          </div>
        </div>
      )}
      {!mismoRM && (
        <span class="aviso-verde" role="status">
          {[t.deTest.desdeAhora, ...avisosRM(datos, enCurso, nueva).map((a) => textoAviso(a, hoy))].join(' ')}
        </span>
      )}
      <label class="campo">
        <span class="campo-nombre">
          {t.nota} <span class="campo-opcional">{es.sesion.opcional}</span>
        </span>
        <textarea
          class="area-texto"
          rows={2}
          value={nueva.nota ?? ''}
          onInput={(e) => {
            const texto = (e.target as HTMLTextAreaElement).value;
            setNueva((r) => ({ ...r, nota: texto }));
          }}
        />
      </label>
      {error && (
        <span class="error-texto" role="alert">
          {error}
        </span>
      )}
      <button class="boton boton-acento" disabled={ocupado || (mismoRM && nota === marca.nota)} onClick={() => alGuardar({ ...nueva, nota })}>
        {ocupado ? t.guardando : t.deTest.guardar}
      </button>
      <button class="boton boton-borde" disabled={ocupado} onClick={alCorregir}>
        {t.deTest.corregir}
      </button>
      <span class="campo-ayuda">{t.deTest.corregirNota(marca.seccion === 'gym')}</span>
      <button class="enlace-peligro" disabled={ocupado} onClick={alBorrar}>
        {t.borrar}
      </button>
    </Hoja>
  );
}

// ---------- «¿No sabes tu RM?» ----------

/** Solo rellena el campo: la marca se guarda como escrita a mano. */
export function HojaEpley({ alUsar, alCerrar }: { alUsar: (kg: string) => void; alCerrar: () => void }) {
  const [reps, setReps] = useState('');
  const [kg, setKg] = useState('');
  const rm = rmEstimado(reps, kg);
  const campo = (nombre: string, valor: string, modo: 'numeric' | 'decimal', poner: (texto: string) => void) => (
    <label class="campo">
      <span class="campo-nombre">{nombre}</span>
      <input class="entrada" inputMode={modo} autocomplete="off" value={valor} onInput={(e) => poner((e.target as HTMLInputElement).value)} />
    </label>
  );
  return (
    <Hoja titulo={t.epley.titulo} sub={t.epley.sub} alCerrar={alCerrar}>
      <div class="campos-fila">
        {campo(t.epley.reps, reps, 'numeric', setReps)}
        {campo(t.epley.kg, kg, 'decimal', setKg)}
      </div>
      <button class="boton boton-acento" disabled={rm === null} onClick={() => rm !== null && alUsar(cifraParaCampo(rm, 2))}>
        {rm === null ? t.epley.usarVacio : t.epley.usar(formatearKg(rm))}
      </button>
    </Hoja>
  );
}

// ---------- Antes de guardar y de borrar ----------

interface PropsConfirmar {
  /** Lo que cambia en los entrenos guardados. */
  lineas: readonly string[];
  ocupado: boolean;
  alAceptar: () => void;
  alCerrar: () => void;
}

const Lineas = ({ lineas }: Pick<PropsConfirmar, 'lineas'>) => (
  <>
    {lineas.map((l) => (
      <p key={l} class="hoja-texto">
        {l}
      </p>
    ))}
  </>
);

export function HojaConfirmar({ lineas, ocupado, alAceptar, alCerrar }: PropsConfirmar) {
  const c = es.edicion.hojaConfirmar;
  return (
    <Hoja titulo={c.titulo} sub={c.sub} alCerrar={alCerrar} sinCruz>
      <Lineas lineas={lineas} />
      <button class="boton boton-acento" disabled={ocupado} onClick={alAceptar}>
        {c.guardar}
      </button>
      <button class="boton boton-borde" disabled={ocupado} onClick={alCerrar}>
        {c.volver}
      </button>
    </Hoja>
  );
}

export function HojaBorrarMarca({ marca, datos, lineas, ocupado, alAceptar, alCerrar }: PropsConfirmar & { marca: Referencia; datos: Datos }) {
  const nombre = tituloDeClave(marca.seccion, marca.clave, datos.ejercicios);
  return (
    <Hoja titulo={t.hojaBorrar.titulo} sub={t.hojaBorrar.sub(nombre, textoValor(marca.seccion, marca.clave, marca.valor))} alCerrar={alCerrar} sinCruz peligro>
      <Lineas lineas={marca.serie_id === null ? lineas : [t.hojaBorrar.deTest, ...lineas]} />
      <button class="boton boton-peligro" disabled={ocupado} onClick={alAceptar}>
        {t.borrar}
      </button>
      <button class="boton boton-borde" disabled={ocupado} onClick={alCerrar}>
        {es.navegacion.cancelar}
      </button>
    </Hoja>
  );
}
