const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const vm = require('node:vm');
const compiled = ts.transpileModule(fs.readFileSync('src/navigation.ts', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const sandbox = { exports: {} };
vm.runInNewContext(compiled, sandbox);
const { appReducer, initialState, isAppState, journeySteps, canSimulateDelay, getDelayComparison, routeListingsFor, routeOptions } = sandbox.exports;
const search = { type: 'search', origin: ' Rua A ', destination: ' Biblioteca ' };
const navigate = screen => ({ type: 'navigate', screen });
const advance = state => appReducer(state, { type: 'advance', stepIndex: state.stepIndex });
const restore = state => appReducer(initialState, { type: 'restore', state: JSON.parse(JSON.stringify(state)) });

function searchUfscar() {
  return appReducer(initialState, { type: 'search', origin: initialState.origin, destination: initialState.destination });
}

test('as duas linhas da UFSCar saem da Estação Norte e desembarcam na Área Sul', () => {
  const results = searchUfscar();
  const { routes, moreRoutes } = routeListingsFor(results);
  assert.deepEqual(Array.from(routes, index => routeOptions[index].bus), ['64', '01']);
  assert.equal(moreRoutes.length, 0);
  assert.equal(appReducer(results, { type: 'select', route: 0 }), results);
  for (const route of routes) {
    const planned = appReducer(results, { type: 'select', route });
    const steps = journeySteps(planned);
    assert.equal(steps.length, 3);
    assert.equal(routeOptions[route].walk, 690);
    assert.match(steps[0].detail, /550 m.*Rua São Joaquim, 2420/);
    assert.match(steps[1].detail, /UFSCar – Área Sul, na Avenida do Bosque/);
    assert.match(steps[2].title, /Portaria Sul/);
    assert.match(steps[2].detail, /140 m/);
    let state = appReducer(planned, { type: 'start' });
    for (const step of steps) state = advance(state);
    assert.equal(restore(state).phase, 'arrived');
  }
});

test('a troca de linha da UFSCar preserva o embarque e pode ser restaurada', () => {
  const results = searchUfscar();
  const routes = routeListingsFor(results).routes;
  for (const route of routes) {
    const planned = appReducer(results, { type: 'select', route });
    const waitingAtStop = advance(appReducer(planned, { type: 'start' }));
    const delayedTrip = appReducer(waitingAtStop, { type: 'simulateDelay' });
    const comparison = getDelayComparison(delayedTrip);
    assert(comparison.alternativeArrival < comparison.delayedArrival);
    const switched = appReducer(appReducer(delayedTrip, navigate('alternative')), { type: 'decideDelay', decision: 'switch' });
    const resumed = restore(switched);
    assert.equal(resumed.selectedRoute, comparison.alternativeIndex);
    assert.notEqual(resumed.selectedRoute, route);
    assert.equal(resumed.stepIndex, 1);
    assert.equal(journeySteps(resumed)[0].detail, journeySteps(waitingAtStop)[0].detail);
  }
});

function plan(route) {
  return appReducer(appReducer(initialState, search), { type: 'select', route });
}

function waiting(route) {
  return advance(appReducer(plan(route), { type: 'start' }));
}

function delayed(route) {
  return appReducer(waiting(route), { type: 'simulateDelay' });
}

test('as três rotas chegam ao destino sem atraso obrigatório', () => {
  for (const [route, count] of [4, 5, 3].entries()) {
    const planned = plan(route);
    assert.equal(planned.screen, 'journey');
    assert.equal(planned.destination, 'Biblioteca');
    assert.equal(journeySteps(planned).length, count);
    assert.equal(advance(planned), planned);
    let state = appReducer(planned, { type: 'start' });
    assert.equal(state.screen, 'trip');
    assert.equal(state.phase, 'active');
    assert.equal(state.delay, null);
    for (let index = 0; index < count; index++) {
      assert.equal(state.stepIndex, index);
      assert.equal(state.phase, 'active');
      state = advance(state);
      assert(isAppState(state));
    }
    assert.equal(state.phase, 'arrived');
    assert.equal(state.destination, 'Biblioteca');
    assert.equal(advance(state), state);
    assert.deepEqual(restore(state), JSON.parse(JSON.stringify(state)));
  }
});

test('uma confirmação repetida não avança duas etapas e o atraso só pode ocorrer no ponto', () => {
  const walking = appReducer(plan(0), { type: 'start' });
  assert.equal(appReducer(walking, { type: 'simulateDelay' }), walking);
  const arrivedAtStop = advance(walking);
  assert.equal(appReducer(arrivedAtStop, { type: 'advance', stepIndex: 0 }), arrivedAtStop);
  assert(canSimulateDelay(arrivedAtStop));
  assert(!canSimulateDelay(advance(arrivedAtStop)));
});

test('atraso informado não muda a rota e manter permite retomar a etapa', () => {
  let state = delayed(0);
  assert.equal(state.selectedRoute, 0);
  assert.equal(state.screen, 'trip');
  assert.equal(advance(state), state);
  const timing = getDelayComparison(state);
  assert.equal(timing.expectedAtStop - timing.scheduledAtStop, 18);
  assert.equal(timing.expectedAtStop - timing.observedAt, 4);
  assert.equal(timing.originalArrival, 15 * 60 + 30);
  assert.equal(timing.delayedArrival, 15 * 60 + 48);
  assert.equal(timing.alternativeArrival, 15 * 60 + 36);
  state = restore(appReducer(state, navigate('delay')));
  assert.equal(state.screen, 'delay');
  state = appReducer(state, { type: 'decideDelay', decision: 'keep' });
  assert.equal(state.screen, 'trip');
  assert.equal(state.selectedRoute, 0);
  assert.equal(state.stepIndex, 1);
  assert.equal(state.delay.decision, 'keep');
  assert.equal(advance(state).stepIndex, 2);
});

test('trocar preserva destino e caminhada concluída e encerra a comparação anterior', () => {
  let state = delayed(1);
  const completedWalk = journeySteps(state)[0].detail;
  assert(journeySteps(state).some(step => step.title.includes('18')));
  state = appReducer(state, navigate('delay'));
  state = appReducer(state, navigate('alternative'));
  state = appReducer(state, { type: 'decideDelay', decision: 'switch' });
  assert.equal(state.screen, 'trip');
  assert.equal(state.selectedRoute, 3);
  assert.equal(state.stepIndex, 1);
  assert.equal(state.destination, 'Biblioteca');
  assert.equal(journeySteps(state)[0].detail, completedWalk);
  assert(journeySteps(state)[1].title.includes('27'));
  assert.equal(journeySteps(advance(state))[2].title, 'Pegue o metrô na plataforma B12');
  assert.equal(appReducer(state, navigate('alternative')), state);
  assert.equal(appReducer(state, { type: 'simulateDelay' }), state);
  const back = appReducer(state, { type: 'back' });
  assert(!['delay', 'alternative'].includes(back.screen));
  const atPlatform = advance(state);
  const restored = restore(appReducer(atPlatform, navigate('location')));
  assert.equal(restored.screen, 'location');
  const resumed = appReducer(restored, navigate('trip'));
  assert.equal(resumed.selectedRoute, 3);
  assert.equal(resumed.destination, 'Biblioteca');
  assert.equal(resumed.stepIndex, 2);
  assert(!resumed.history.includes('location'));
});
test('voltar respeita o histórico e início encerra a pilha', () => {
  let state = appReducer(initialState, { type: 'search', origin: 'Rua A', destination: 'Rua B' });
  state = appReducer(state, { type: 'select', route: 1 });
  state = appReducer(state, { type: 'back' });
  assert.equal(state.screen, 'routes');
  state = appReducer(state, { type: 'navigate', screen: 'home' });
  assert.equal(state.history.length, 0);
  assert.equal(appReducer(state, { type: 'back' }), state);
});

test('voltar de uma viagem ativa preserva o percurso e não reabre a escolha de rota', () => {
  const active = waiting(0);
  const home = appReducer(active, { type: 'back' });
  assert.equal(home.screen, 'home');
  assert.equal(appReducer(home, navigate('routes')), home);
  const resumed = appReducer(home, navigate('trip'));
  assert.equal(resumed.stepIndex, 1);
  assert.equal(resumed.selectedRoute, 0);
  assert.equal(restore({ ...active, screen: 'journey' }).screen, 'trip');
  assert.equal(restore({ ...active, screen: 'routes' }).screen, 'trip');
});
test('rota sem baldeação não exibe metrô e personaliza o destino', () => {
  const state = { ...initialState, selectedRoute: 2, destination: 'Biblioteca' };
  assert.equal(journeySteps(state).length, 3);
  assert(!journeySteps(state).some(step => step.title.includes('metrô')));
  assert(journeySteps(state).at(-1).title.includes('Biblioteca'));
  assert.equal(journeySteps({ ...state, selectedRoute: 1 }).length, 5);
});
test('busca inválida, rota inválida e estado salvo corrompido são rejeitados', () => {
  assert.equal(appReducer(initialState, { type: 'search', origin: ' ', destination: 'Rua B' }), initialState);
  assert.equal(appReducer(initialState, { type: 'select', route: 99 }), initialState);
  for (const value of [null, {}, { ...initialState, selectedRoute: -1 }, { ...initialState, history: ['inexistente'] }, { ...initialState, phase: 'inexistente' }, { ...plan(0), stepIndex: 20 }]) {
    assert.equal(isAppState(value), false);
    assert.equal(appReducer(initialState, { type: 'restore', state: value }), initialState);
  }
  assert.equal(isAppState(JSON.parse(JSON.stringify(initialState))), true);
});

test('nova busca limpa a rota anterior e Viagens fica sem seleção antes da escolha', () => {
  assert.equal(appReducer(initialState, navigate('journey')), initialState);
  assert.equal(appReducer(initialState, navigate('trips')).selectedRoute, null);
  const state = appReducer(delayed(0), { ...search, destination: 'Estação' });
  assert.equal(state.destination, 'Estação');
  assert.equal(state.selectedRoute, null);
  assert.equal(state.delay, null);
  assert.equal(state.stepIndex, 0);
});

test('viagem salva no formato anterior retoma sem atraso fictício', () => {
  const legacy = { screen: 'delay', history: ['home', 'journey'], origin: 'Rua A', destination: 'Biblioteca', selectedRoute: 3, started: true };
  const migrated = restore(legacy);
  assert.equal(migrated.screen, 'trip');
  assert.equal(migrated.phase, 'active');
  assert.equal(migrated.selectedRoute, 3);
  assert.equal(migrated.destination, 'Biblioteca');
  assert.equal(migrated.delay, null);
  assert.equal(restore({ ...legacy, screen: 'routes', started: false }).selectedRoute, null);
});

test('uma retentativa falha e outra restabelece o sinal sem mudar a etapa', () => {
  const atPlatform = advance(waiting(0));
  let state = appReducer(atPlatform, navigate('location'));
  assert.equal(state.locationStatus, 'failed');
  state = appReducer(state, { type: 'retryLocation' });
  assert.equal(state.locationStatus, 'retry-failed');
  state = appReducer(restore(state), { type: 'retryLocation' });
  assert.equal(state.locationStatus, 'restored');
  assert.equal(state.screen, 'location');
  const resumed = appReducer(state, navigate('trip'));
  assert.equal(resumed.stepIndex, atPlatform.stepIndex);
  assert.equal(resumed.selectedRoute, atPlatform.selectedRoute);
  assert.equal(resumed.destination, atPlatform.destination);
  assert.equal(advance(resumed).stepIndex, atPlatform.stepIndex + 1);
});

test('continuar sem localização preserva o modo ao restaurar e ignora retentativa abandonada', () => {
  const atPlatform = advance(waiting(0));
  const failed = appReducer(atPlatform, navigate('location'));
  const resumed = appReducer(failed, { type: 'continueWithoutLocation' });
  assert.equal(resumed.screen, 'trip');
  assert.equal(resumed.locationStatus, 'offline');
  assert.equal(resumed.stepIndex, atPlatform.stepIndex);
  assert(!resumed.history.includes('location'));
  assert.equal(appReducer(resumed, { type: 'retryLocation' }), resumed);
  assert.equal(restore(resumed).locationStatus, 'offline');
  assert.equal(restore(advance(resumed)).stepIndex, atPlatform.stepIndex + 1);
  assert.equal(appReducer(resumed, search).locationStatus, 'idle');
});

test('viagem salva com progresso anterior ganha um estado de localização compatível', () => {
  const atPlatform = advance(waiting(0));
  const { locationStatus, ...previous } = atPlatform;
  assert.equal(restore(previous).locationStatus, 'idle');
  assert.equal(restore(previous).stepIndex, atPlatform.stepIndex);
  assert.equal(restore({ ...previous, screen: 'location' }).locationStatus, 'failed');
  assert.equal(restore({ ...previous, locationStatus: 'desconhecido' }), initialState);
});

test('a lista adicional permite escolher a rota de menor tarifa e voltar à lista com a busca preservada', () => {
  const results = appReducer(initialState, search);
  assert.equal(appReducer(results, { type: 'select', route: 4 }), results);
  const more = appReducer(results, navigate('moreRoutes'));
  assert(isAppState(more));
  assert.equal(appReducer(more, { type: 'select', route: 3 }), more);
  const planned = appReducer(more, { type: 'select', route: 4 });
  assert.equal(planned.screen, 'journey');
  assert.equal(journeySteps(planned)[1].title, 'Pegue o ônibus 54, sentido Centro');
  assert.equal(journeySteps(planned).length, 4);
  const back = appReducer(restore(planned), { type: 'back' });
  assert.equal(back.screen, 'moreRoutes');
  assert.equal(back.origin, 'Rua A');
  assert.equal(back.destination, 'Biblioteca');
  assert.equal(appReducer(back, { type: 'back' }).screen, 'routes');

  let trip = appReducer(planned, { type: 'start' });
  for (let stepIndex = 0; stepIndex < 4; stepIndex++) trip = advance(trip);
  assert.equal(trip.phase, 'arrived');
  assert.equal(restore(trip).selectedRoute, 4);
});

test('o atraso compara a rota adicional com o desvio sem confundir a tarifa ou o ônibus', () => {
  const more = appReducer(appReducer(initialState, search), navigate('moreRoutes'));
  const selected = appReducer(more, { type: 'select', route: 4 });
  const atStop = advance(appReducer(selected, { type: 'start' }));
  const delay = appReducer(atStop, { type: 'simulateDelay' });
  const comparison = getDelayComparison(restore(delay));
  assert.equal(comparison.current.bus, '54');
  assert.equal(comparison.current.fare, 'R$ 4,50');
  assert.equal(comparison.alternative.bus, '27');
  assert.equal(comparison.alternative.fare, 'R$ 5,00');
});
