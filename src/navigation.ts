export type Screen = 'home' | 'routes' | 'moreRoutes' | 'trips' | 'trip' | 'alternative' | 'journey' | 'delay' | 'location';
type Phase = 'planning' | 'active' | 'arrived';
type Delay = { originalRoute: number; decision: 'pending' | 'keep' | 'switch' };
const locationStatuses = ['idle', 'failed', 'retry-failed', 'restored', 'offline'] as const;

export type AppState = {
  screen: Screen;
  history: Screen[];
  origin: string;
  destination: string;
  selectedRoute: number | null;
  phase: Phase;
  stepIndex: number;
  delay: Delay | null;
  locationStatus: (typeof locationStatuses)[number];
};

export type Action =
  | { type: 'navigate'; screen: Screen }
  | { type: 'back' }
  | { type: 'search'; origin: string; destination: string }
  | { type: 'select'; route: number }
  | { type: 'start' }
  | { type: 'advance'; stepIndex: number }
  | { type: 'simulateDelay' }
  | { type: 'decideDelay'; decision: 'keep' | 'switch' }
  | { type: 'retryLocation' }
  | { type: 'continueWithoutLocation' }
  | { type: 'restore'; state: unknown };

export const simulationDeparture = 14 * 60 + 55;
export const ufscarTrip = {
  origin: 'Rua Nove de Julho, 2585 - Centro, São Carlos-SP',
  destination: 'Portaria Sul - UFSCar São Carlos',
  boarding: 'Estação Norte (Rodoviária)',
  boardingAddress: 'Rua São Joaquim, 2420',
  stop: 'UFSCar – Área Sul',
  stopAddress: 'Avenida do Bosque',
  walkToBoarding: 550,
  walkToDestination: 140,
};

const fictionalRoutes = [
  { name: 'Mais rápida', minutes: 35, changes: 1, walk: 450, bus: '32', approach: 350, fare: 'R$ 5,00' },
  { name: 'Menos caminhada', minutes: 39, changes: 2, walk: 150, bus: '32', approach: 50, fare: 'R$ 5,00' },
  { name: 'Sem baldeação', minutes: 43, changes: 0, walk: 600, bus: '32', approach: 500, fare: 'R$ 5,00' },
  { name: 'Alternativa', minutes: 36, changes: 1, walk: 550, bus: '27', approach: 350, fare: 'R$ 5,00' },
  { name: 'Menor tarifa', minutes: 46, changes: 1, walk: 350, bus: '54', approach: 250, fare: 'R$ 4,50' },
];
const alternativeRoute = 3;
const ufscarRouteMetrics = {
  changes: 0, approach: ufscarTrip.walkToBoarding,
  walk: ufscarTrip.walkToBoarding + ufscarTrip.walkToDestination, fare: 'R$ 5,25',
};
const ufscarRoutes = [
  { ...ufscarRouteMetrics, name: 'Linha 64 · UFSCar USE', minutes: 31, bus: '64', direction: 'UFSCar USE via Hospital Universitário' },
  { ...ufscarRouteMetrics, name: 'Linha 01 · UFSCar Norte', minutes: 35, bus: '01', direction: 'UFSCar Norte' },
] as const;
const ufscarRouteIndexes = ufscarRoutes.map((_, index) => fictionalRoutes.length + index);
export const routeOptions = [...fictionalRoutes, ...ufscarRoutes];
const fictionalListings = { routes: [0, 1, 2], moreRoutes: [4] };
const ufscarListings = { routes: ufscarRouteIndexes, moreRoutes: [] };
const screenNames: Screen[] = ['home', 'routes', 'moreRoutes', 'trips', 'trip', 'alternative', 'journey', 'delay', 'location'];

export const initialState: AppState = {
  screen: 'home', history: [], origin: ufscarTrip.origin, destination: ufscarTrip.destination,
  selectedRoute: null, phase: 'planning', stepIndex: 0, delay: null, locationStatus: 'idle',
};

function normalizeAddress(value: string) {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

export function isUfscarTrip({ origin, destination }: Pick<AppState, 'origin' | 'destination'>) {
  return /^(?:rua|r) (?:nove|9) de julho 2585\b/.test(normalizeAddress(origin))
    && /^(?:portaria sul ufscar|ufscar portaria sul)(?: sao carlos)?$/.test(normalizeAddress(destination));
}

export function routeListingsFor(state: Pick<AppState, 'origin' | 'destination'>) {
  return isUfscarTrip(state) ? ufscarListings : fictionalListings;
}

function isSelectableRoute(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value)
    && value >= 0 && value < routeOptions.length && value !== alternativeRoute;
}

function delayAlternative(index: number) {
  const ufscarIndex = ufscarRouteIndexes.indexOf(index);
  return ufscarIndex < 0 ? alternativeRoute : ufscarRouteIndexes[1 - ufscarIndex];
}

export function boardingName(routeIndex: number | null) {
  return routeIndex !== null && ufscarRouteIndexes.includes(routeIndex) ? ufscarTrip.boarding : 'ponto Avenida Central';
}

export function routeDetails(routeIndex: number, delay: AppState['delay'] = null) {
  const route = routeOptions[routeIndex];
  if (routeIndex !== alternativeRoute || !delay) return route;
  const approach = routeOptions[delay.originalRoute].approach;
  return { ...route, approach, walk: approach + route.walk - route.approach };
}

export function journeySteps(state: Pick<AppState, 'selectedRoute' | 'destination' | 'delay'>) {
  if (state.selectedRoute === null) return [];
  const route = routeDetails(state.selectedRoute, state.delay);
  if ('direction' in route) return [
    { title: 'Caminhe até a Estação Norte', detail: `Caminhe cerca de ${ufscarTrip.walkToBoarding} m. Procure o embarque urbano no lado de baixo da Rodoviária, no ponto identificado como ${ufscarTrip.boardingAddress}.`, done: 'Cheguei ao ponto' },
    { title: `Pegue o ônibus ${route.bus}, sentido ${route.direction}`, detail: `Confirme o sentido no letreiro. Desça na parada ${ufscarTrip.stop}, na ${ufscarTrip.stopAddress}. A linha segue para dentro do campus.`, done: 'Desci na Área Sul' },
    { title: `Siga até a ${state.destination}`, detail: `Ao desembarcar na Área Sul, caminhe cerca de ${ufscarTrip.walkToDestination} m até a portaria junto à entrada do campus.`, done: 'Cheguei ao destino' },
  ];
  const steps = [
    { title: 'Caminhe até o ponto Avenida Central', detail: `Caminhe ${route.approach} m até o ponto. Isso leva cerca de ${Math.max(1, Math.round(route.approach / 90))} min.`, done: 'Cheguei ao ponto' },
    { title: `Pegue o ônibus ${route.bus}, sentido Centro`, detail: 'Embarque no ponto Avenida Central e desça na Praça Central após 6 paradas.', done: 'Desci na Praça Central' },
  ];
  if (route.changes > 1) {
    steps.push({ title: 'Pegue o ônibus 18', detail: 'Embarque na Praça Central e desça na Estação Central.', done: 'Desci na Estação Central' });
  }
  if (route.changes > 0) {
    const access = state.selectedRoute === alternativeRoute
      ? 'Caminhe 100 m da Praça Central até a Estação República. '
      : route.changes > 1 ? 'Entre na Estação Central. ' : 'Entre na Estação República, junto à Praça Central. ';
    steps.push({ title: 'Pegue o metrô na plataforma B12', detail: `${access}Pegue a Linha Azul, sentido Norte. Desça na Estação Museu após 2 paradas.`, done: 'Desci na Estação Museu' });
  }
  steps.push({ title: `Caminhe até ${state.destination}`, detail: 'Siga as placas e caminhe os últimos 100 m.', done: 'Cheguei ao destino' });
  return steps;
}

export function isAppState(value: unknown): value is AppState {
  if (!value || typeof value !== 'object') return false;
  const state = value as AppState;
  if (!screenNames.includes(state.screen) || !Array.isArray(state.history)
    || !state.history.every(screen => screenNames.includes(screen))
    || typeof state.origin !== 'string' || !state.origin.trim()
    || typeof state.destination !== 'string' || !state.destination.trim()
    || (state.selectedRoute !== null && state.selectedRoute !== alternativeRoute && !isSelectableRoute(state.selectedRoute))
    || !['planning', 'active', 'arrived'].includes(state.phase)
    || !Number.isInteger(state.stepIndex) || state.stepIndex < 0
    || !locationStatuses.includes(state.locationStatus)) return false;

  if (state.selectedRoute !== null && ufscarRouteIndexes.includes(state.selectedRoute) && !isUfscarTrip(state)) return false;
  if (state.delay !== null) {
    const delay = state.delay;
    if (!delay || !isSelectableRoute(delay.originalRoute) || !['pending', 'keep', 'switch'].includes(delay.decision)
      || state.phase === 'planning' || state.stepIndex < 1
      || state.selectedRoute !== (delay.decision === 'switch' ? delayAlternative(delay.originalRoute) : delay.originalRoute)
      || (delay.decision === 'pending' && (state.phase !== 'active' || state.stepIndex !== 1))) return false;
  }
  if (state.phase === 'planning' && state.locationStatus !== 'idle') return false;
  if (state.selectedRoute === null) return state.phase === 'planning' && state.stepIndex === 0
    && ['home', 'routes', 'moreRoutes', 'trips'].includes(state.screen);
  if (state.phase === 'planning' && state.stepIndex !== 0) return false;
  if (['delay', 'alternative'].includes(state.screen) && state.delay?.decision !== 'pending') return false;
  if (state.screen === 'location' && (state.phase !== 'active' || state.locationStatus === 'idle' || state.locationStatus === 'offline')) return false;
  const lastStepIndex = journeySteps(state).length - 1;
  return state.phase === 'arrived' ? state.stepIndex === lastStepIndex : state.stepIndex <= lastStepIndex;
}

export function restoreTrip(value: unknown): AppState | null {
  if (isAppState(value)) {
    if (value.screen === 'home' && value.selectedRoute === null && value.origin === 'Avenida Central, 125' && value.destination === 'Museu da Cidade') {
      return { ...value, origin: initialState.origin, destination: initialState.destination };
    }
    if (value.screen === 'journey' && value.phase !== 'planning') return { ...value, screen: 'trip' };
    if (value.screen === 'trip' && value.phase === 'planning') return { ...value, screen: 'journey' };
    if (value.phase === 'active' && (value.screen === 'routes' || value.screen === 'moreRoutes')) return { ...value, screen: 'trip' };
    return value;
  }
  if (!value || typeof value !== 'object' || 'locationStatus' in value) return null;
  if ('phase' in value) {
    const migrated = { ...value, locationStatus: 'screen' in value && value.screen === 'location' ? 'failed' : 'idle' };
    return isAppState(migrated) ? restoreTrip(migrated) : null;
  }
  if (!('started' in value)) return null;
  const previous = value as Omit<AppState, 'phase' | 'stepIndex' | 'delay' | 'locationStatus'> & { started: boolean };
  if (typeof previous.started !== 'boolean' || !screenNames.includes(previous.screen)
    || (previous.selectedRoute !== alternativeRoute && !isSelectableRoute(previous.selectedRoute))) return null;
  const { started, screen, origin, destination, selectedRoute } = previous;
  const hasTrip = ['trip', 'journey', 'delay', 'alternative', 'location'].includes(screen) || (screen === 'home' && started);
  const migrated: AppState = {
    ...initialState, origin, destination,
    selectedRoute: hasTrip ? selectedRoute : null,
    phase: hasTrip && started ? 'active' : 'planning',
    screen: hasTrip && screen !== 'home' ? (started ? 'trip' : 'journey') : screen,
    history: hasTrip && screen !== 'home' ? ['home'] : [],
  };
  return isAppState(migrated) ? migrated : null;
}

function canVisit(state: AppState, screen: Screen) {
  switch (screen) {
    case 'routes': return state.phase !== 'active';
    case 'moreRoutes': return state.phase !== 'active' && routeListingsFor(state).moreRoutes.length > 0;
    case 'trip': return state.selectedRoute !== null && state.phase !== 'planning';
    case 'journey': return state.selectedRoute !== null && state.phase === 'planning';
    case 'alternative': case 'delay': return state.delay?.decision === 'pending';
    case 'location': return state.phase === 'active';
    default: return true;
  }
}

function navigate(state: AppState, screen: Screen): AppState {
  if (screen === state.screen || !canVisit(state, screen)) return state;
  if (screen === 'location') {
    const locationStatus = state.locationStatus === 'retry-failed' ? 'retry-failed' : 'failed';
    return { ...state, screen, history: [...state.history, state.screen], locationStatus };
  }
  if (screen === 'trip' && ['location', 'delay', 'alternative'].includes(state.screen)) {
    const tripIndex = state.history.lastIndexOf('trip');
    const history = tripIndex >= 0 ? state.history.slice(0, tripIndex)
      : state.history.filter(previous => previous !== 'location' && previous !== 'delay' && previous !== 'alternative');
    return { ...state, screen, history };
  }
  return { ...state, screen, history: screen === 'home' ? [] : [...state.history, state.screen] };
}

export function canSimulateDelay(state: AppState) {
  return state.phase === 'active' && state.stepIndex === 1 && state.delay === null && isSelectableRoute(state.selectedRoute);
}

export function getDelayComparison(state: AppState) {
  const delay = state.delay;
  if (!delay) return null;
  const current = routeOptions[delay.originalRoute];
  const otherRoute = delayAlternative(delay.originalRoute);
  const ufscar = 'direction' in current;
  const scheduledAtStop = 15 * 60 + (ufscar ? 10 : 2);
  const observedAt = 15 * 60 + (ufscar ? 20 : 16);
  const expectedAtStop = scheduledAtStop + 18;
  const lateBy = expectedAtStop - scheduledAtStop;
  const originalArrival = simulationDeparture + current.minutes;
  const alternative = routeDetails(otherRoute, delay);
  const alternativeArrival = ufscar
    ? observedAt + 1 + simulationDeparture + alternative.minutes - scheduledAtStop
    : 15 * 60 + alternative.minutes;
  return {
    current, currentIndex: delay.originalRoute,
    alternative, alternativeIndex: otherRoute,
    scheduledAtStop, observedAt, expectedAtStop, lateBy, wait: expectedAtStop - observedAt,
    originalArrival, delayedArrival: originalArrival + lateBy, alternativeArrival,
  };
}

export function appReducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'restore': return restoreTrip(action.state) ?? state;
    case 'navigate': return navigate(state, action.screen);
    case 'back': {
      const history = state.history.filter(screen => canVisit(state, screen)
        && (screen !== 'location' || state.locationStatus === 'failed' || state.locationStatus === 'retry-failed'));
      const screen = history.pop();
      return screen === undefined ? state : { ...state, screen, history };
    }
    case 'search': return action.origin.trim() && action.destination.trim()
      ? { ...initialState, screen: 'routes', history: ['home'], origin: action.origin.trim(), destination: action.destination.trim() }
      : state;
    case 'select': return state.phase !== 'active' && (state.screen === 'routes' || state.screen === 'moreRoutes') && routeListingsFor(state)[state.screen].includes(action.route)
      ? { ...state, screen: 'journey', history: [...state.history, state.screen], selectedRoute: action.route, phase: 'planning', stepIndex: 0, delay: null, locationStatus: 'idle' }
      : state;
    case 'start': return state.screen === 'journey' && state.selectedRoute !== null && state.phase === 'planning'
      ? { ...state, screen: 'trip', phase: 'active' }
      : state;
    case 'advance': {
      if (state.screen !== 'trip' || state.phase !== 'active' || state.stepIndex !== action.stepIndex || state.delay?.decision === 'pending') return state;
      const next = state.stepIndex + 1;
      return next < journeySteps(state).length ? { ...state, stepIndex: next } : { ...state, phase: 'arrived' };
    }
    case 'simulateDelay': return state.screen === 'trip' && canSimulateDelay(state) && state.selectedRoute !== null
      ? { ...state, delay: { originalRoute: state.selectedRoute, decision: 'pending' } }
      : state;
    case 'retryLocation':
      if (state.screen !== 'location') return state;
      if (state.locationStatus === 'failed') return { ...state, locationStatus: 'retry-failed' };
      return state.locationStatus === 'retry-failed' ? { ...state, locationStatus: 'restored' } : state;
    case 'continueWithoutLocation':
      return state.screen === 'location' && state.locationStatus !== 'restored'
        ? { ...navigate(state, 'trip'), locationStatus: 'offline' }
        : state;
    case 'decideDelay': {
      if (state.delay?.decision !== 'pending' || (state.screen !== 'delay' && state.screen !== 'alternative')) return state;
      const history = state.history.filter(screen => screen !== 'trip' && screen !== 'delay' && screen !== 'alternative');
      return {
        ...state, screen: 'trip', history,
        selectedRoute: action.decision === 'switch' ? delayAlternative(state.delay.originalRoute) : state.selectedRoute,
        delay: { ...state.delay, decision: action.decision },
      };
    }
  }
}
