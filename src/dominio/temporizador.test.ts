// El temporizador de descanso (4.4): cuenta con la hora de fin, no restando segundos.
import { arrancarDescanso, moverDescansoEnMarcha, progresoDescanso, segundosQueFaltan } from './temporizador';

const T = 1_796_300_000_000;
const tres = () => arrancarDescanso(180, T)!;

describe('temporizador de descanso', () => {
  it('arranca con el descanso del ejercicio y cuenta hacia atrás', () => {
    expect(segundosQueFaltan(tres(), T)).toBe(180);
    expect(segundosQueFaltan(tres(), T + 19_000)).toBe(161); // 2:41
    expect(segundosQueFaltan(tres(), T + 179_200)).toBe(1); // aún no ha acabado: 0:01
    expect(segundosQueFaltan(tres(), T + 180_000)).toBe(0);
  });

  it('con el móvil bloqueado 60 s, al volver marca 60 s menos', () => {
    // Nadie ha avisado al temporizador en ese minuto: solo mira la hora.
    expect(segundosQueFaltan(tres(), T + 30_000) - segundosQueFaltan(tres(), T + 90_000)).toBe(60);
  });

  it('nunca baja de 0, aunque pase mucho tiempo', () => {
    expect(segundosQueFaltan(tres(), T + 3_600_000)).toBe(0);
    expect(progresoDescanso(tres(), T + 3_600_000)).toBe(1);
  });

  it('un ejercicio sin descanso no arranca nada', () => {
    expect(arrancarDescanso(0, T)).toBeNull();
  });

  it('+15 alarga el total y −15 lo acerca al final', () => {
    const mas = moverDescansoEnMarcha(tres(), 15, T + 60_000);
    expect(segundosQueFaltan(mas, T + 60_000)).toBe(135);
    expect(mas.total_s).toBe(195);
    const menos = moverDescansoEnMarcha(tres(), -15, T + 60_000);
    expect(segundosQueFaltan(menos, T + 60_000)).toBe(105);
    expect(menos.total_s).toBe(180);
  });

  it('−15 cuando quedan 10 s lo acaba; +15 después lo pone otra vez en marcha con 15 s', () => {
    const acabado = moverDescansoEnMarcha(tres(), -15, T + 170_000);
    expect(segundosQueFaltan(acabado, T + 170_000)).toBe(0);
    const otro = moverDescansoEnMarcha(acabado, 15, T + 200_000);
    expect(segundosQueFaltan(otro, T + 200_000)).toBe(15);
  });

  it('la barra va de 0 a 1', () => {
    expect(progresoDescanso(tres(), T)).toBe(0);
    expect(progresoDescanso(tres(), T + 90_000)).toBeCloseTo(0.5);
    expect(progresoDescanso(tres(), T + 180_000)).toBe(1);
  });
});
