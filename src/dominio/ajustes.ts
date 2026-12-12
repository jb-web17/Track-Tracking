// Ajustes por defecto y datos de una instalación nueva (4.1 y anexo A).
import { completarPredefinidos } from './catalogo';
import { VERSION_ESQUEMA, type Ajustes, type Datos, type Instante } from './tipos';

export const ID_AJUSTES = 'ajustes';

export function ajustesPorDefecto(ahora: Instante): Ajustes {
  return {
    id: ID_AJUSTES,
    version_esquema: VERSION_ESQUEMA,
    nombre_atleta: null,
    objetivo: null,
    objetivos_distancia_cs: { '60': 750, '150': 2000, '200': 2700 },
    tipos_semana: ['Carga 1', 'Carga 2', 'Carga 3', 'Descarga'],
    pertigas: [], // cada atleta añade las suyas
    unidad_agarre: 'puños', // como el boceto de Saltos verticales
    temporada_mes_inicio: 9,
    creado_en: ahora,
    actualizado_en: ahora,
  };
}

/** Lo que hay en el dispositivo la primera vez que se abre la app: ajustes y los 21 predefinidos. */
export function datosIniciales(ahora: Instante): Datos {
  return {
    ajustes: ajustesPorDefecto(ahora),
    ejercicios: completarPredefinidos([], ahora),
    ciclos: [],
    semanas: [],
    sesiones: [],
    referencias: [],
    competiciones: [],
  };
}
