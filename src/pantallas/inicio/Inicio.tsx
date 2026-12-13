// Pantalla de inicio (boceto/Inicio.dc.html): semana actual, iniciar o
// continuar el entreno, calendario de semanas de carga y objetivo.
import { useState } from 'preact/hooks';
import { es } from '../../textos/es';
import { lunesDe } from '../../dominio/fechas';
import {
  diasDeLaSemana,
  formatearDia,
  formatearDiaMes,
  formatearFechaCorta,
  formatearFechaLarga,
  formatearHora,
  formatearMesAnio,
  formatearPorcentaje,
  formatearTiempo,
  mayusculaInicial,
} from '../../dominio/formato';
import { progresoObjetivo } from '../../dominio/objetivo';
import { semanaDeFecha } from '../../dominio/resumen';
import { cicloDeFecha, sugerirTipoSemana } from '../../dominio/semanas';
import type { Datos, Fecha, Objetivo, Sesion } from '../../dominio/tipos';
import { COLOR_SECCION, EtiquetaTipo, Hoja } from '../comunes';
import { colorTipoSemana, filasDelMes } from './calendario';

export type OpcionInicio = 'gym' | 'carrera' | 'saltos' | 'lanz' | 'libre';

const OPCIONES_INICIO: { opcion: OpcionInicio; color: string }[] = [
  { opcion: 'gym', color: COLOR_SECCION.gym },
  { opcion: 'carrera', color: COLOR_SECCION.carrera },
  { opcion: 'saltos', color: COLOR_SECCION.horiz },
  { opcion: 'lanz', color: COLOR_SECCION.lanz },
  { opcion: 'libre', color: '#888780' },
];

interface Props {
  datos: Datos;
  borrador: Sesion | null;
  hoy: Fecha;
  alIniciar: (opcion: OpcionInicio) => void;
  alContinuar: () => void;
  alElegirTipoSemana: (lunes: Fecha, tipo: string) => Promise<void>;
}

type HojaAbierta = null | { tipo: 'inicio' } | { tipo: 'semana'; lunes: Fecha };

export function Inicio({ datos, borrador, hoy, alIniciar, alContinuar, alElegirTipoSemana }: Props) {
  const [hoja, setHoja] = useState<HojaAbierta>(null);
  const [elegido, setElegido] = useState<Fecha>(hoy);
  const tipos = datos.ajustes.tipos_semana;
  const lunesHoy = lunesDe(hoy);
  const semanaHoy = semanaDeFecha(datos.semanas, hoy);
  const sugerida = sugerirTipoSemana(tipos, datos.semanas, lunesHoy);
  const ciclo = semanaHoy?.ciclo_id ? (datos.ciclos.find((c) => c.id === semanaHoy.ciclo_id) ?? null) : cicloDeFecha(datos.ciclos, hoy);
  const filas = filasDelMes(hoy, datos.semanas);
  const semanaElegida = semanaDeFecha(datos.semanas, elegido);
  const cerrar = () => setHoja(null);

  return (
    <div class="pantalla">
      <div class="desplazable inicio">
        <div class="inicio-cabecera">
          <div>
            <div class="inicio-fecha">{mayusculaInicial(formatearFechaLarga(hoy))}</div>
            <div class="inicio-titulo">{es.inicio.hoyToca}</div>
          </div>
          {semanaHoy && <EtiquetaTipo tipos={tipos} tipo={semanaHoy.tipo} />}
        </div>

        {!semanaHoy && (
          <div class="aviso-semana">
            <div class="aviso-semana-titulo">{es.inicio.semanaNueva}</div>
            <div class="aviso-semana-texto">{es.inicio.sugerencia(sugerida)}</div>
            <div class="aviso-semana-botones">
              <button class="boton-ambar" onClick={() => void alElegirTipoSemana(lunesHoy, sugerida)}>
                {es.inicio.empezarSemana(sugerida)}
              </button>
              <button class="boton-ambar-borde" onClick={() => setHoja({ tipo: 'semana', lunes: lunesHoy })}>
                {es.inicio.elegirOtra}
              </button>
            </div>
          </div>
        )}

        <button class="boton-iniciar" onClick={borrador ? alContinuar : () => setHoja({ tipo: 'inicio' })}>
          <span class="boton-iniciar-textos">
            <span class="boton-iniciar-titulo">{borrador ? es.inicio.continuar : es.inicio.iniciar}</span>
            <span class="boton-iniciar-sub">
              {borrador ? es.inicio.continuarSub(formatearHora(borrador.inicio_ms), borrador.titulo.trim()) : es.inicio.iniciarSub}
            </span>
          </span>
          <span class="flecha" aria-hidden="true">
            ›
          </span>
        </button>

        <div class="tarjeta">
          <div class="tarjeta-cabecera">
            <span class="tarjeta-titulo">{mayusculaInicial(formatearMesAnio(hoy))}</span>
            {ciclo && <span class="tarjeta-nota">{ciclo.nombre}</span>}
          </div>

          <div class="calendario-fila">
            <div class="calendario-etiqueta" />
            {diasDeLaSemana().map((d) => (
              <div key={d} class="calendario-nombre-dia">
                {mayusculaInicial(d)}
              </div>
            ))}
          </div>

          <div class="calendario-dias">
            {filas.map((fila) => {
              const color = colorTipoSemana(tipos, fila.semana?.tipo ?? null);
              const nombre = fila.semana?.tipo ?? es.inicio.sinSemana;
              return (
                <div key={fila.lunes} class="calendario-fila">
                  <button
                    class="calendario-semana"
                    style={{ background: color.fondo, color: color.texto }}
                    aria-label={es.inicio.cambiarSemana(nombre)}
                    onClick={() => setHoja({ tipo: 'semana', lunes: fila.lunes })}
                  >
                    {nombre}
                  </button>
                  {fila.dias.map((dia) => (
                    <button
                      key={dia.fecha}
                      class={`calendario-dia${dia.delMes ? '' : ' fuera'}${dia.fecha === hoy ? ' hoy' : ''}`}
                      aria-pressed={dia.fecha === elegido}
                      aria-label={formatearFechaLarga(dia.fecha)}
                      disabled={!dia.delMes}
                      onClick={() => setElegido(dia.fecha)}
                    >
                      <span class="calendario-numero">{formatearDia(dia.fecha)}</span>
                    </button>
                  ))}
                </div>
              );
            })}
          </div>

          <div class="leyenda">
            {tipos.map((t) => (
              <span key={t}>
                <span class="leyenda-color" style={{ background: colorTipoSemana(tipos, t).fondo }} />
                {t}
              </span>
            ))}
          </div>

          <div class="calendario-seleccion">
            {es.inicio.dia(mayusculaInicial(formatearFechaCorta(elegido)), semanaElegida?.tipo ?? es.inicio.sinSemana)}
          </div>
        </div>

        {datos.ajustes.objetivo && <TarjetaObjetivo objetivo={datos.ajustes.objetivo} datos={datos} />}
      </div>

      {hoja?.tipo === 'inicio' && (
        <Hoja titulo={es.inicio.hojaInicio.titulo} sub={es.inicio.hojaInicio.sub} alCerrar={cerrar} sinCruz>
          {OPCIONES_INICIO.map(({ opcion, color }) => (
            <button
              key={opcion}
              class="opcion"
              onClick={() => {
                cerrar();
                alIniciar(opcion);
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span class="punto" style={{ background: color }} />
                {es.inicio.hojaInicio[opcion].nombre}
              </span>
              <span class="opcion-nota">{es.inicio.hojaInicio[opcion].sub}</span>
            </button>
          ))}
          <button class="boton-texto" onClick={cerrar}>
            {es.navegacion.cancelar}
          </button>
        </Hoja>
      )}

      {hoja?.tipo === 'semana' && (
        <HojaSemana
          tipos={tipos}
          actual={datos.semanas.find((s) => s.fecha_inicio === hoja.lunes)?.tipo ?? null}
          sugerida={sugerirTipoSemana(tipos, datos.semanas, hoja.lunes)}
          alElegir={(tipo) => {
            cerrar();
            void alElegirTipoSemana(hoja.lunes, tipo);
          }}
          alCerrar={cerrar}
        />
      )}
    </div>
  );
}

interface PropsHojaSemana {
  tipos: readonly string[];
  /** El tipo que ya tiene la semana, o `null` si aún no está definida. */
  actual: string | null;
  sugerida: string;
  alElegir: (tipo: string) => void;
  alCerrar: () => void;
}

/** «¿Qué semana es?»: marca el tipo actual o, si la semana no existe, el sugerido. */
function HojaSemana({ tipos, actual, sugerida, alElegir, alCerrar }: PropsHojaSemana) {
  const marcado = actual ?? sugerida;
  return (
    <Hoja titulo={es.inicio.hojaSemana.titulo} sub={es.inicio.hojaSemana.sub} alCerrar={alCerrar} sinCruz>
      {tipos.map((t) => (
        <button key={t} class="opcion" aria-pressed={t === marcado} onClick={() => alElegir(t)}>
          <span>{t}</span>
          <span class="opcion-nota">{t === marcado ? (actual ? es.inicio.hojaSemana.actual : es.inicio.hojaSemana.sugerida) : ''}</span>
        </button>
      ))}
      <button class="boton-texto" onClick={alCerrar}>
        {es.navegacion.cancelar}
      </button>
    </Hoja>
  );
}

function TarjetaObjetivo({ objetivo, datos }: { objetivo: Objetivo; datos: Datos }) {
  const p = progresoObjetivo(objetivo, datos);
  let progreso: string;
  if (p.falta_cs === null) progreso = es.inicio.sinMarcaAun(objetivo.prueba);
  else if (p.falta_cs === 0) progreso = es.inicio.cumplido;
  else progreso = es.inicio.progreso(formatearPorcentaje(p.fraccion), formatearTiempo(p.falta_cs));
  return (
    <div class="tarjeta" style={{ gap: '10px' }}>
      <div class="tarjeta-cabecera">
        <span class="tarjeta-titulo">{es.inicio.objetivo}</span>
        <span class="tarjeta-nota">{es.inicio.objetivoPara(formatearDiaMes(objetivo.fecha_limite))}</span>
      </div>
      <div class="objetivo-marca">
        <span class="objetivo-meta">{formatearTiempo(objetivo.meta_cs)}</span>
        <span class="texto-suave" style={{ fontSize: '14px' }}>
          {objetivo.prueba}
        </span>
      </div>
      <div class="barra">
        <div class="barra-relleno" style={{ width: `${Math.round(p.fraccion * 100)}%` }} />
      </div>
      <div class="objetivo-cifras">
        <span>{es.inicio.marcaInicio(formatearTiempo(objetivo.inicio_cs))}</span>
        <span class="objetivo-ahora">{es.inicio.marcaAhora(p.ahora_cs === null ? es.inicio.sinMarca : formatearTiempo(p.ahora_cs))}</span>
        <span>{es.inicio.marcaMeta(formatearTiempo(objetivo.meta_cs))}</span>
      </div>
      <div class="objetivo-progreso">{progreso}</div>
    </div>
  );
}
