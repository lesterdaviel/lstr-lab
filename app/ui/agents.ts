// Los agentes del equipo, con lo que el propio sitio cuenta de cada uno. La planta de agentes (robots y fichas)
// y el logro LA SINGULARIDAD leen de aquí: si se añade un agente, todo se adapta solo.
export const AGENTS = [
  { id: 'planner', name: 'Planner', model: 'Sonnet · lee', text: 'Planifica sin tocar código: decide el cambio mínimo y escribe los criterios antes de empezar.' },
  { id: 'builder', name: 'Builder', model: 'Opus · edita', text: 'Programa el cambio mínimo que cumple esos criterios.' },
  { id: 'qa', name: 'Gameplay QA', model: 'Sonnet · navegador', text: 'Juega en el navegador con Chrome DevTools para comprobar que el cambio se ve y funciona.' },
  { id: 'checks', name: 'Checks + e2e', model: 'run-checks.mjs', text: 'Lanza las comprobaciones y las pruebas e2e con un script propio.' },
  { id: 'evaluator', name: 'Evaluator', model: 'Sonnet · audita', text: 'Audita el resultado contra los criterios escritos al principio. Si falla, vuelve al builder con una instrucción concreta, hasta dos rondas.' },
] as const;
