import React, { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Keyboard, KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, Switch, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { appReducer, boardingName, canSimulateDelay, getDelayComparison, initialState, isUfscarTrip, journeySteps, routeDetails, routeListingsFor, routeOptions, Screen, simulationDeparture } from './src/navigation';
import type { Action, AppState } from './src/navigation';
import { useJourneyStorage } from './src/journeyStorage';
import { fontSizes, usePreferences } from './src/preferences';
import { helpTopics, TripHelp } from './src/TripHelp';
import type { HelpTopic } from './src/TripHelp';
import { Button, Card, FocusPressable, Heading, Icon, LocationInput, moveFocus, RouteMap, SectionTitle, useUi } from './src/ui';
import { BoardingIllustration, DemoPreview, RouteChoice, RouteMetrics, StepList, TripProgress } from './src/routeUI';
import { createTheme, createThemedStyles, minTarget, radius, space, ThemeContext, useTheme } from './src/theme';

type Dialog = 'map' | 'steps' | 'help' | 'preferences' | 'replace' | 'switchRoute' | null;
const webPreviewWidth = 440;

const preferenceControls = [
  { key: 'highContrast', label: 'Alto contraste', detail: 'Usa fundo escuro, texto claro e controles com contornos mais visíveis.' },
  { key: 'reduceMotion', label: 'Reduzir movimento', detail: 'Abre os diálogos sem animação e usa texto durante o carregamento.' },
  { key: 'currentStepOnly', label: 'Mostrar só a etapa atual', detail: 'As etapas anterior e seguinte continuam disponíveis em Ver todas as etapas.' },
  { key: 'essentialNoticesOnly', label: 'Mostrar só avisos essenciais', detail: 'Oculta confirmações opcionais, como o lembrete de sinal restabelecido na viagem. Alertas de atraso e falha continuam visíveis.' },
] as const;

function formatTime(minutes: number) {
  return `${Math.floor(minutes / 60)}h${String(minutes % 60).padStart(2, '0')}`;
}

function LocationRecovery({ state, stage, dispatch, onHelp, helpRef, titleRef }: {
  state: AppState;
  stage: string;
  dispatch: React.Dispatch<Action>;
  onHelp: () => void;
  helpRef: React.Ref<View>;
  titleRef: React.Ref<Text>;
}) {
  const ui = useUi();
  const styles = useStyles();
  const [retrying, setRetrying] = useState(false);
  const restored = state.locationStatus === 'restored';

  useEffect(() => {
    if (!retrying) return;
    const timer = setTimeout(() => {
      dispatch({ type: 'retryLocation' });
      setRetrying(false);
    }, 700);
    return () => clearTimeout(timer);
  }, [retrying, dispatch]);

  return <>
    <Heading headingRef={titleRef}>{restored ? 'Localização restabelecida' : 'Falha de localização'}</Heading>
    <Card title={restored ? 'Sinal simulado disponível' : 'Sinal simulado indisponível'} tone={restored ? 'success' : 'error'}>
      <Text accessibilityLiveRegion="polite" style={ui.body}>
        {retrying ? 'Verificando a localização na simulação…'
          : restored ? 'O sinal simulado voltou. Você pode retomar a viagem na mesma etapa.'
          : state.locationStatus === 'retry-failed' ? 'O sinal simulado continua indisponível. Você pode tentar de novo ou seguir as instruções da rota.'
          : 'A simulação perdeu o sinal de localização. Sua rota e as instruções continuam disponíveis.'}
      </Text>
    </Card>
    <Card title="Sua rota atual" tone="tinted">{`Destino: ${state.destination}\nEtapa ${state.stepIndex + 1}: ${stage}`}</Card>
    {restored ? <Button primary onPress={() => dispatch({ type: 'navigate', screen: 'trip' })}>Retomar viagem</Button> : <>
      <Button primary busy={retrying} onPress={() => setRetrying(true)}>{retrying ? 'Verificando localização…' : 'Tentar novamente'}</Button>
      <Button onPress={() => dispatch({ type: 'continueWithoutLocation' })}>Continuar sem localização</Button>
      <Text style={[ui.body, styles.marginBottom]}>Sem localização em tempo real, use as placas e as instruções da rota para confirmar cada etapa.</Text>
    </>}
    <Button controlRef={helpRef} onPress={onHelp}>Preciso de ajuda</Button>
  </>;
}

function RotaClara({ settings }: { settings: ReturnType<typeof usePreferences> }) {
  const styles = useStyles();
  const ui = useUi();
  const { colors, highContrast } = useTheme();
  const { width } = useWindowDimensions();
  const web = Platform.OS === 'web';
  const wide = !web && width >= 840;
  const framedPreview = web && width > webPreviewWidth;
  const [state, dispatch] = useReducer(appReducer, initialState);
  const { storageStatus, retryRestore, saveCurrent } = useJourneyStorage(state, dispatch);
  const { preferences, systemReducedMotion, status: preferencesStatus, changePreference, retrySave } = settings;
  const fontSizeIndex = fontSizes.indexOf(preferences.fontSize);
  const reduceMotion = systemReducedMotion || preferences.reduceMotion || preferencesStatus === 'loading';
  const [origin, setOrigin] = useState(initialState.origin);
  const [destination, setDestination] = useState(initialState.destination);
  const [showFieldErrors, setShowFieldErrors] = useState(false);
  const [preferenceChanged, setPreferenceChanged] = useState(false);
  const [comparisonDetails, setComparisonDetails] = useState(false);
  const [focusedPreference, setFocusedPreference] = useState<string | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [dialogPresented, setDialogPresented] = useState(false);
  const [helpTopic, setHelpTopic] = useState<HelpTopic | null>(null);
  const scroll = useRef<ScrollView>(null);
  const originInput = useRef<TextInput>(null);
  const destinationInput = useRef<TextInput>(null);
  const navHelp = useRef<View>(null);
  const contextHelp = useRef<View>(null);
  const preferencesButton = useRef<View>(null);
  const mapButton = useRef<View>(null);
  const stepsButton = useRef<View>(null);
  const searchButton = useRef<View>(null);
  const switchButton = useRef<View>(null);
  const screenTitle = useRef<Text>(null);
  const dialogTitle = useRef<Text>(null);
  const previousPage = useRef<string | null>(null);
  const dialogTrigger = useRef<React.RefObject<View | null> | null>(null);
  const route = state.selectedRoute === null ? null : routeDetails(state.selectedRoute, state.delay);
  const boarding = boardingName(state.selectedRoute);
  const routeListings = routeListingsFor(state);
  const delay = getDelayComparison(state);
  const go = (screen: Screen) => {
    setDialog(null);
    setComparisonDetails(false);
    Keyboard.dismiss();
    dispatch({ type: 'navigate', screen });
  };
  const openTrips = () => go(state.selectedRoute === null ? 'trips' : state.phase === 'planning' ? 'journey' : 'trip');

  function adjustFontSize(step: -1 | 1) {
    const nextSize = fontSizes[fontSizeIndex + step];
    if (nextSize === undefined) return;
    changePreference('fontSize', nextSize);
    setPreferenceChanged(true);
  }

  function openDialog(name: NonNullable<Dialog>, trigger: React.RefObject<View | null>) {
    dialogTrigger.current = trigger;
    Keyboard.dismiss();
    setDialogPresented(false);
    setDialog(name);
  }

  function openHelp(topic: HelpTopic | null = null) {
    setHelpTopic(topic);
    openDialog('help', topic ? contextHelp : navHelp);
  }

  function restoreDialogFocus() {
    const control = dialogTrigger.current?.current;
    dialogTrigger.current = null;
    if (control) moveFocus(control);
    else if (screenTitle.current) moveFocus(screenTitle.current);
  }

  useEffect(() => {
    if (dialog !== null || Platform.OS !== 'android' || !dialogTrigger.current) return;
    const frame = requestAnimationFrame(restoreDialogFocus);
    return () => cancelAnimationFrame(frame);
  }, [dialog]);

  useEffect(() => {
    if (dialog !== 'help') return;
    const frame = requestAnimationFrame(() => moveFocus(dialogTitle.current));
    return () => cancelAnimationFrame(frame);
  }, [dialog, helpTopic]);

  useEffect(() => {
    setOrigin(state.origin);
    setDestination(state.destination);
  }, [state.origin, state.destination]);
  useEffect(() => { scroll.current?.scrollTo({ y: 0, animated: false }); }, [state.screen, state.stepIndex, state.phase]);
  useEffect(() => {
    if (storageStatus === 'loading') return;
    const page = `${state.screen}:${state.phase}:${state.stepIndex}:${state.delay?.decision}`;
    const changed = previousPage.current !== null && previousPage.current !== page;
    previousPage.current = page;
    if (!changed || dialog !== null) return;
    const frame = requestAnimationFrame(() => moveFocus(screenTitle.current));
    return () => cancelAnimationFrame(frame);
  }, [dialog, state.screen, state.phase, state.stepIndex, state.delay?.decision, storageStatus]);
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (dialog) { setDialog(null); return true; }
      if (state.history.length) { dispatch({ type: 'back' }); return true; }
      return false;
    });
    return () => subscription.remove();
  }, [dialog, state.history]);

  function submitSearch() {
    Keyboard.dismiss();
    dispatch({ type: 'search', origin, destination });
  }

  function search() {
    if (!origin.trim() || !destination.trim()) {
      setShowFieldErrors(true);
      (origin.trim() ? destinationInput : originInput).current?.focus();
      return;
    }
    setShowFieldErrors(false);
    if (state.phase === 'active') openDialog('replace', searchButton);
    else submitSearch();
  }
  const originError = showFieldErrors && !origin.trim() ? 'Informe um endereço ou ponto de partida.' : undefined;
  const destinationError = showFieldErrors && !destination.trim() ? 'Informe o destino, como o nome de um local ou um endereço.' : undefined;
  const heading = (title: string, intro?: string, large = false) => <><Heading headingRef={screenTitle} large={large}>{title}</Heading>{intro && <Text style={styles.intro}>{intro}</Text>}</>;
  const steps = journeySteps(state);
  const currentStep = steps[state.stepIndex];
  const nextStep = steps[state.stepIndex + 1];
  const waitingForDecision = state.delay?.decision === 'pending';
  const keepRoute = () => dispatch({ type: 'decideDelay', decision: 'keep' });
  const switchRoute = () => {
    setDialog(null);
    dispatch({ type: 'decideDelay', decision: 'switch' });
  };
  const delayTimes = delay && `Horário simulado do ônibus no ponto: ${formatTime(delay.scheduledAtStop)}. Nova previsão no ponto: ${formatTime(delay.expectedAtStop)}, cerca de ${delay.wait} min após a atualização das ${formatTime(delay.observedAt)}. Motivo do atraso ainda não informado.`;
  const map = route && <RouteMap origin={state.origin} boarding={boarding} route={route}/>;
  let content: React.ReactNode;
  switch (state.screen) {
    case 'home': content = <View style={[styles.homeLayout, wide && styles.homeWide]}>
      <View style={[styles.homeMain, wide && styles.homeColumn]}>
        {heading('Para onde você vai?', 'Simule o trajeto da Rua Nove de Julho até a Portaria Sul da UFSCar.', true)}
        <View style={styles.form}>
          <LocationInput id="origin" label="Local de partida" icon="origin" value={origin} onChange={setOrigin}
            placeholder="Endereço ou ponto de partida" error={originError} inputRef={originInput}
            returnKeyType="next" onSubmit={() => destinationInput.current?.focus()}/>
          <LocationInput id="destination" label="Destino" icon="pin" value={destination} onChange={setDestination}
            placeholder="Nome do local ou endereço" error={destinationError} inputRef={destinationInput}
            returnKeyType="search" onSubmit={search}/>
          <View style={styles.departure}>
            <Icon name="clock" size={19} color={colors.primary}/>
            <Text style={[ui.caption, ui.flexText]}>{'Trajetos simulados · saída às ' + formatTime(simulationDeparture)}</Text>
          </View>
          <Button primary icon="arrow" controlRef={searchButton} onPress={search}>Buscar rotas</Button>
          {(origin !== initialState.origin || destination !== initialState.destination) &&
            <Button quiet onPress={() => {
              setOrigin(initialState.origin);
              setDestination(initialState.destination);
              setShowFieldErrors(false);
              originInput.current?.focus();
            }}>Preencher com endereços de exemplo</Button>}
        </View>
        {state.phase === 'active' &&
          <Button icon="route" onPress={openTrips}>Retomar viagem</Button>}
      </View>
      <View style={[styles.homeMain, wide && styles.previewColumn]}>
        <DemoPreview origin={initialState.origin} destination={initialState.destination}/>
      </View>
    </View>; break;
    case 'routes':
    case 'moreRoutes': content = <>
      {heading(state.screen === 'routes' ? 'Escolha sua rota' : 'Outras rotas')}
      <Card title={state.destination} icon="pin" tone="tinted">{'Partida de ' + state.origin}</Card>
      <Text style={styles.intro}>{isUfscarTrip(state)
        ? 'As duas linhas passam pela Área Sul da UFSCar. As distâncias a pé foram consultadas no Google Maps. Os horários e tempos são simulados.'
        : 'Para estes endereços, a demonstração usa rotas fictícias. Baldeação é a troca de ônibus ou metrô.'}</Text>
      <View style={wide && styles.routeGrid}>
        {routeListings[state.screen].map(index => <RouteChoice key={index} route={routeOptions[index]}
          select={() => dispatch({ type: 'select', route: index })}/>)}
      </View>
      {state.screen === 'routes' ? routeListings.moreRoutes.length > 0 && <Button icon="list" onPress={() => go('moreRoutes')}>Ver outras rotas</Button>
        : <Button icon="back" onPress={() => dispatch({ type: 'back' })}>Voltar às rotas iniciais</Button>}
    </>; break;
    case 'trips': content = <>
      {heading('Viagens', 'Escolha uma rota para iniciar uma viagem.')}
      <Button primary onPress={() => go('home')}>Planejar uma viagem</Button>
    </>; break;
    case 'journey': content = route && currentStep && <>
      {heading('Planeje sua viagem', 'Confira o percurso antes de iniciar.')}
      <Card title={state.destination} tone="tinted" icon="pin">
        <Text style={ui.body}>{'Partida de ' + state.origin}</Text>
        <Text style={styles.summary}>{route.minutes + ' min simulados · ' + steps.length + ' etapas'}</Text>
      </Card>
      <Card title="Primeira ação" icon="walk">{currentStep.title + '. ' + currentStep.detail}</Card>
      <SectionTitle>Etapas seguintes</SectionTitle>
      <StepList steps={steps} startAt={1}/>
      <Button primary icon="arrow" onPress={() => dispatch({ type: 'start' })}>Iniciar viagem</Button>
      <Button controlRef={mapButton} icon="route" onPress={() => openDialog('map', mapButton)}>Ver esquema do ponto de embarque</Button>
    </>; break;
    case 'trip': content = state.phase === 'arrived' ? <>
      {heading('Você chegou ao destino', state.destination)}
      <Card title="Viagem concluída" tone="success">{'Você concluiu as ' + steps.length + ' etapas do percurso.'}</Card>
      <Button primary icon="arrow" onPress={() => go('home')}>Planejar outra viagem</Button>
      <Button controlRef={stepsButton} icon="list" onPress={() => openDialog('steps', stepsButton)}>Rever todas as etapas</Button>
    </> : currentStep && <>
      {heading('Sua viagem', 'Destino: ' + state.destination)}
      <TripProgress index={state.stepIndex} total={steps.length}/>
      {state.locationStatus === 'offline' && <Card title="Viagem sem localização em tempo real" tone="warning">Siga as instruções da rota e use as placas para confirmar cada etapa.</Card>}
      {state.locationStatus === 'restored' && !preferences.essentialNoticesOnly && <Text style={styles.intro}>Localização simulada restabelecida.</Text>}
      {(state.locationStatus === 'failed' || state.locationStatus === 'retry-failed') &&
        <Card title="Localização simulada indisponível" tone="warning">Use as instruções da rota ou abra o teste de localização para tentar de novo.</Card>}
      {delay && state.delay?.decision === 'keep' && state.stepIndex === 1 &&
        <Card title={'Rota mantida: ônibus ' + delay.current.bus} tone="success" announce>{'Ponto de embarque: ' + boarding + '. Previsão no destino: ' + formatTime(delay.delayedArrival) + '.'}</Card>}
      {delay && state.delay?.decision === 'switch' && state.stepIndex === 1 &&
        <Card title={'Rota alterada: ônibus ' + delay.alternative.bus} tone="success" announce>{'Embarque no mesmo ponto. Previsão no destino: ' + formatTime(delay.alternativeArrival) + '.'}</Card>}
      <Card title="Faça agora" tone="tinted" icon="route">
        <Text style={[ui.sectionTitle, styles.actionTitle]}>{waitingForDecision && delay ? 'Aguarde no ponto de embarque' : currentStep.title}</Text>
        <Text style={ui.body}>{waitingForDecision && delay ? 'Confira o aviso de atraso antes de continuar.' : currentStep.detail}</Text>
      </Card>
      {waitingForDecision && delay && <>
        <Card title={'Ônibus ' + delay.current.bus + ': ' + delay.lateBy + ' min de atraso no ponto'} tone="warning" announce>
          {'Previsão do ônibus no ponto: ' + formatTime(delay.expectedAtStop) + '. A rota continua disponível.'}
        </Card>
        <Button primary onPress={() => go('delay')}>Ver detalhes do atraso</Button>
        <Button onPress={() => go('alternative')}>Comparar com outra rota</Button>
      </>}
      {state.phase === 'active' && !waitingForDecision &&
        <Button primary icon="check" onPress={() => dispatch({ type: 'advance', stepIndex: state.stepIndex })}>{currentStep.done}</Button>}
      {state.stepIndex === 1 && route && 'direction' in route && !waitingForDecision && <BoardingIllustration/>}
      {!preferences.currentStepOnly && nextStep && <Card title="Próxima etapa" icon="arrow">{nextStep.title}</Card>}
      <View style={styles.tripTools}>
        <Button controlRef={stepsButton} icon="list" onPress={() => openDialog('steps', stepsButton)}>Ver todas as etapas</Button>
        {state.stepIndex <= 1 &&
          <Button controlRef={mapButton} icon="route" onPress={() => openDialog('map', mapButton)}>Ver esquema do ponto de embarque</Button>}
      </View>
      {state.phase === 'active' && <View style={styles.simulationTools}>
        <SectionTitle>Testar um imprevisto</SectionTitle>
        {canSimulateDelay(state) && <Button quiet onPress={() => dispatch({ type: 'simulateDelay' })}>Simular atraso do ônibus</Button>}
        <Button quiet onPress={() => go('location')}>
          {['offline', 'failed', 'retry-failed'].includes(state.locationStatus) ? 'Abrir teste de localização' : 'Simular falha de localização'}
        </Button>
      </View>}
    </>; break;
    case 'alternative': content = delay && <>
      {heading('Compare as duas rotas', 'Destino: ' + state.destination)}
      <Card title="Mesmo ponto de embarque" tone="info">
        {'Embarque das duas linhas: ' + boarding + '. Na simulação, a alternativa chega ' + (delay.delayedArrival - delay.alternativeArrival) + ' min mais cedo.'}
      </Card>
      <Text style={styles.intro}>{'Tempos restantes a partir da atualização simulada das ' + formatTime(delay.observedAt) + '.'}</Text>
      <View style={wide && styles.routeGrid}>
        {[
          { label: 'Rota atual', index: delay.currentIndex, route: delay.current, arrival: delay.delayedArrival },
          { label: 'Nova alternativa', index: delay.alternativeIndex, route: delay.alternative, arrival: delay.alternativeArrival },
        ].map(option => <View key={option.label} style={wide && styles.comparisonColumn}>
          <Card title={option.label + ' · ônibus ' + option.route.bus} icon="bus">
            <Text style={styles.arrival}>{'Chegada estimada ' + formatTime(option.arrival)}</Text>
            <RouteMetrics route={option.route} minutes={option.arrival - delay.observedAt}/>
            {comparisonDetails && <StepList steps={journeySteps({ ...state, selectedRoute: option.index })}/>}
          </Card>
        </View>)}
      </View>
      <Button quiet icon="list" onPress={() => setComparisonDetails(!comparisonDetails)}>
        {comparisonDetails ? 'Ocultar etapas das rotas' : 'Comparar etapas das rotas'}
      </Button>
      <Button onPress={keepRoute}>{'Manter rota do ônibus ' + delay.current.bus}</Button>
      <Button controlRef={switchButton} onPress={() => openDialog('switchRoute', switchButton)}>{'Usar rota do ônibus ' + delay.alternative.bus}</Button>
      <Button quiet controlRef={contextHelp} icon="help" onPress={() => openHelp('delay')}>Ajuda com o atraso</Button>
    </>; break;
    case 'delay': content = delay && <>
      {heading(`O ônibus ${delay.current.bus} está atrasado`, `Destino: ${state.destination}`)}
      <Card title={`Atraso no ponto: ${delay.lateBy} min`} tone="warning">{delayTimes}</Card>
      <Card title="Impacto na chegada ao destino">{`Previsão original: ${formatTime(delay.originalArrival)}. Nova previsão: ${formatTime(delay.delayedArrival)}. Você pode manter a rota.`}</Card>
      <Button onPress={keepRoute}>{`Continuar esperando o ônibus ${delay.current.bus}`}</Button>
      <Button onPress={() => go('alternative')}>Comparar com outra rota</Button>
      <Button quiet icon="help" controlRef={contextHelp} onPress={() => openHelp('delay')}>Ajuda com o atraso</Button>
    </>; break;
    case 'location': content = currentStep && <LocationRecovery state={state} stage={currentStep.title} dispatch={dispatch} helpRef={contextHelp} titleRef={screenTitle} onHelp={() => openHelp('location')}/>; break;
  }
  if (storageStatus === 'loading') return <SafeAreaView style={styles.loading}>
    {!reduceMotion && <ActivityIndicator color={colors.primary} size="large"/>}
    <Text accessibilityLiveRegion="polite" style={ui.body}>Carregando viagem…</Text>
  </SafeAreaView>;
  const restoreError = storageStatus === 'read-error' || storageStatus === 'invalid';
  const homeActive = state.screen === 'home' || state.screen === 'routes' || state.screen === 'moreRoutes';
  const modalTitle = dialog === 'map' ? 'Esquema do embarque'
    : dialog === 'steps' ? 'Etapas da viagem'
    : dialog === 'help' ? (helpTopic ? helpTopics[helpTopic] : 'Ajuda com a viagem')
    : dialog === 'replace' ? 'Planejar outra viagem?'
    : dialog === 'switchRoute' ? 'Confirme a mudança de rota'
    : 'Preferências';
  const fullWidth = state.screen === 'home' || state.screen === 'routes' || state.screen === 'moreRoutes' || state.screen === 'alternative';
  return <SafeAreaView style={[styles.safe, framedPreview && styles.previewCanvas]} edges={['top', 'left', 'right']}>
    <StatusBar style={highContrast ? 'light' : 'dark'}/>
    <View style={[styles.shell, web && styles.webShell, framedPreview && styles.previewFrame]}
      accessibilityElementsHidden={dialog !== null} importantForAccessibility={dialog ? 'no-hide-descendants' : 'auto'}
      aria-hidden={Platform.OS === 'web' && dialog !== null && dialogPresented ? true : undefined}>
      <View style={styles.headerSurface}><View style={[styles.header, wide && styles.wideHorizontal]} {...(Platform.OS === 'web' ? { role: 'banner' as const } : {})}>
        <View style={styles.brand}><View style={styles.brandIcon} aria-hidden><Icon name="route" color={colors.onPrimary}/></View><Text style={styles.brandText}>Rota Clara</Text></View>
        <View style={styles.headerActions}>
          {!!state.history.length && <FocusPressable accessibilityRole="button" accessibilityLabel="Voltar" onPress={() => dispatch({ type: 'back' })} style={styles.headerControl}><Icon name="back" color={colors.primary}/></FocusPressable>}
          <FocusPressable ref={preferencesButton} accessibilityRole="button" onPress={() => openDialog('preferences', preferencesButton)}
            {...(Platform.OS === 'web' ? { 'aria-haspopup': 'dialog' } : {})}
            style={styles.headerControl}><Icon name="settings" size={19} color={colors.primary}/><Text style={styles.headerActionLabel}>Preferências</Text></FocusPressable>
        </View>
      </View></View>
      <KeyboardAvoidingView {...(Platform.OS === 'web' ? { role: 'main' as const } : {})} style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView ref={scroll} contentContainerStyle={[styles.content, fullWidth && styles.contentWide, wide && styles.wideHorizontal]} keyboardShouldPersistTaps="handled">
          {restoreError && <Card title="Não foi possível restaurar a viagem" tone="warning">
            <Text accessibilityLiveRegion="polite" style={[ui.body, styles.marginBottom]}>
              {storageStatus === 'invalid' ? 'Os dados da viagem salva não puderam ser lidos.' : 'Não foi possível acessar a viagem salva neste dispositivo.'}
              {state.selectedRoute === null ? ' Você pode planejar uma viagem agora.' : ' A viagem atual só está disponível nesta sessão. Salvá-la vai substituir os dados anteriores neste dispositivo.'}
            </Text>
            {state.selectedRoute !== null
              ? <Button onPress={saveCurrent}>Salvar a viagem atual</Button>
              : storageStatus === 'read-error' && <Button onPress={() => void retryRestore()}>Tentar restaurar novamente</Button>}
          </Card>}
          {storageStatus === 'write-error' && <Card title="Não foi possível salvar a viagem" tone="warning">
            <Text accessibilityLiveRegion="polite" style={[ui.body, styles.marginBottom]}>As alterações continuam disponíveis nesta sessão. Tente salvar de novo antes de fechar o aplicativo.</Text>
            <Button onPress={saveCurrent}>Tentar salvar novamente</Button>
          </Card>}
          {content}
        </ScrollView>
      </KeyboardAvoidingView>
      <SafeAreaView edges={['bottom']} style={styles.navSafe}>
        <View {...(Platform.OS === 'web' ? { role: 'navigation' as const, 'aria-label': 'Navegação principal' } : {})} style={[styles.nav, wide && styles.wideNav]}>
          {([{ name: 'Início', icon: 'home', active: homeActive, press: () => go('home') }, { name: 'Viagens', icon: 'bus', active: !homeActive, press: openTrips }, { name: 'Ajuda', icon: 'help', active: false, press: () => openHelp() }] as const).map(item => <FocusPressable key={item.name} ref={item.name === 'Ajuda' ? navHelp : undefined}
            accessibilityRole="button" accessibilityLabel={item.name}
            {...(Platform.OS === 'web' ? { 'aria-current': item.active ? 'page' : undefined, 'aria-haspopup': item.name === 'Ajuda' ? 'dialog' : undefined } : { accessibilityState: item.active ? { selected: true } : undefined })}
            onPress={item.press} style={({ hovered, pressed }: { pressed: boolean; hovered?: boolean }) => [
              styles.navButton, (hovered || pressed) && ui.secondaryHover, item.active && styles.navSelected,
            ]}>
            <Icon name={item.icon} color={item.active ? colors.primary : colors.secondary}/>
            <Text style={[styles.navText, item.active && styles.navSelectedText]}>{item.name}</Text>
          </FocusPressable>)}
        </View>
      </SafeAreaView>
    </View>
    <Modal visible={dialog !== null} transparent animationType={reduceMotion ? 'none' : 'fade'}
      {...(Platform.OS === 'web' ? { 'aria-labelledby': 'dialog-title' } : {})}
      onRequestClose={() => setDialog(null)} onDismiss={restoreDialogFocus}
      onShow={() => {
        moveFocus(dialogTitle.current);
        setDialogPresented(true);
      }}>
      <View style={styles.overlay}><SafeAreaView style={[styles.modalSafe, web && styles.webModalSafe]}>
        <View accessibilityViewIsModal style={styles.modalCard}><ScrollView key={dialog === 'help' ? helpTopic ?? 'topics' : dialog} contentContainerStyle={styles.modalContent} style={styles.modalScroll}>
          {dialog !== null && <Heading id="dialog-title" headingRef={dialogTitle}>{modalTitle}</Heading>}
          {dialog === 'map' && map}
          {dialog === 'steps' && <>
            <Text style={styles.intro}>Destino: {state.destination}</Text>
            <StepList steps={steps} current={state.phase === 'active' ? state.stepIndex : undefined} finished={state.phase === 'arrived'}/>
          </>}
          {dialog === 'replace' && <Text style={ui.body}>Buscar outras rotas encerra a viagem em andamento até {state.destination}. Feche esta mensagem para manter a viagem.</Text>}
          {dialog === 'switchRoute' && delay && <Text style={ui.body}>
            {'Use o ônibus ' + delay.alternative.bus + ' no mesmo ponto. A previsão de chegada é ' + formatTime(delay.alternativeArrival) + '. Seu destino e as etapas concluídas serão mantidos.'}
          </Text>}
          {dialog === 'help' && <TripHelp state={state} topic={helpTopic} onChoose={setHelpTopic}/>}
          {dialog === 'preferences' && <>
            <Text style={styles.intro}>Ajuste a aparência e o acompanhamento da viagem neste dispositivo.</Text>
            <Card title="Tamanho da fonte">
              <Text accessibilityLiveRegion="polite" style={[ui.body, styles.fontSizeLabel]}>
                {preferences.fontSize + '% do tamanho padrão'}
              </Text>
              <View style={styles.fontButtons}>
                <View style={styles.fontButton}>
                  <Button onPress={() => adjustFontSize(-1)} disabled={preferencesStatus === 'loading' || fontSizeIndex === 0}>
                    Diminuir fonte
                  </Button>
                </View>
                <View style={styles.fontButton}>
                  <Button onPress={() => adjustFontSize(1)} disabled={preferencesStatus === 'loading' || fontSizeIndex === fontSizes.length - 1}>
                    Aumentar fonte
                  </Button>
                </View>
              </View>
            </Card>
            {preferenceControls.map(option => <View key={option.key} style={[ui.card, styles.preferenceRow]}>
              <View style={styles.preferenceText}>
                <Text style={ui.cardTitle}>{option.label}</Text>
                <Text nativeID={'preference-' + option.key} style={ui.caption}>{option.detail}</Text>
              </View>
              <Switch accessibilityLabel={option.label} accessibilityHint={option.detail} {...(Platform.OS === 'web' ? { 'aria-describedby': 'preference-' + option.key } : {})} disabled={preferencesStatus === 'loading'}
                onFocus={() => setFocusedPreference(option.key)} onBlur={() => setFocusedPreference(null)}
                style={[styles.preferenceSwitch, focusedPreference === option.key && ui.focusRing]}
                value={preferences[option.key]} onValueChange={enabled => {
                  changePreference(option.key, enabled);
                  setPreferenceChanged(true);
                }}
                trackColor={{ true: colors.primary, false: colors.controlBorder }} thumbColor={colors.surface}/>
            </View>)}
            {preferenceChanged && preferencesStatus === 'ready' &&
              <Text accessibilityLiveRegion="polite" style={styles.preferenceFeedback}>Preferências atualizadas.</Text>}
            {systemReducedMotion && <Text style={styles.intro}>A redução de movimento do sistema está ativa e é respeitada pelo aplicativo.</Text>}
            {preferencesStatus === 'read-error' && <Card title="Preferências indisponíveis" tone="warning">Não foi possível carregar os ajustes anteriores. Ao mudar uma opção, os ajustes atuais serão salvos.</Card>}
            {preferencesStatus === 'write-error' && <Card title="Preferências não salvas" tone="warning"><Button onPress={retrySave}>Tentar salvar novamente</Button></Card>}
          </>}
        </ScrollView><View style={styles.modalFooter}>
          {dialog === 'replace' && <Button onPress={() => { setDialog(null); submitSearch(); }}>Encerrar viagem e buscar rotas</Button>}
          {dialog === 'switchRoute' && <Button onPress={switchRoute}>Confirmar mudança de rota</Button>}
          <Button primary={dialog !== 'replace' && dialog !== 'switchRoute'} onPress={() => setDialog(null)}>
            {dialog === 'switchRoute' ? 'Voltar à comparação' : 'Fechar'}
          </Button>
        </View></View>
      </SafeAreaView></View>
    </Modal>
  </SafeAreaView>;
}
export default function App() {
  const settings = usePreferences();
  const { fontSize, highContrast } = settings.preferences;
  const theme = useMemo(() => createTheme(fontSize, highContrast), [fontSize, highContrast]);
  return <SafeAreaProvider>
    <ThemeContext.Provider value={theme}>
      <RotaClara settings={settings}/>
    </ThemeContext.Provider>
  </SafeAreaProvider>;
}

const useStyles = createThemedStyles(({ colors, type }) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  shell: { flex: 1, width: '100%' },
  webShell: { maxWidth: webPreviewWidth, alignSelf: 'center', backgroundColor: colors.background },
  previewCanvas: { backgroundColor: colors.surfaceSecondary },
  previewFrame: { borderLeftWidth: 1, borderRightWidth: 1, borderColor: colors.border },
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background },
  headerSurface: { backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border },
  header: { width: '100%', maxWidth: 1120, alignSelf: 'center', paddingHorizontal: space.lg, paddingVertical: space.sm,
    flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, justifyContent: 'space-between', alignItems: 'center' },
  wideHorizontal: { paddingHorizontal: space.section },
  headerActions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs, alignItems: 'center', maxWidth: '100%' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: space.sm, maxWidth: '100%' },
  brandIcon: { width: 38, height: 38, borderRadius: radius.control, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  brandText: { ...type.section, letterSpacing: -0.5, color: colors.text, flexShrink: 1 },
  headerActionLabel: { ...type.auxiliary, fontWeight: '700', color: colors.primary, flexShrink: 1 },
  headerControl: { minWidth: minTarget, minHeight: minTarget, maxWidth: '100%', paddingHorizontal: space.sm, gap: space.xs,
    borderRadius: radius.small, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: space.lg, paddingTop: space.xxl, paddingBottom: space.section, flexGrow: 1,
    width: '100%', maxWidth: 680, alignSelf: 'center' },
  contentWide: { maxWidth: 1120 },
  intro: { ...type.body, color: colors.secondary, marginBottom: space.lg },
  homeLayout: { gap: space.xxl },
  homeWide: { flexDirection: 'row', alignItems: 'flex-start', gap: space.wide, paddingVertical: space.xxl },
  homeMain: { minWidth: 0 },
  homeColumn: { flex: 1, paddingTop: space.md },
  previewColumn: { flex: 1 },
  form: { padding: space.lg, marginBottom: space.md, borderRadius: radius.panel,
    backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1 },
  departure: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginBottom: space.lg },
  routeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.lg },
  comparisonColumn: { flex: 1, minWidth: 0 },
  summary: { ...type.component, color: colors.primary, marginTop: space.sm },
  actionTitle: { marginBottom: space.xs },
  arrival: { ...type.component, color: colors.primary, marginBottom: space.md },
  tripTools: { marginTop: space.xs },
  simulationTools: { paddingTop: space.lg, borderTopWidth: 1, borderTopColor: colors.border, marginTop: space.sm },
  marginBottom: { marginBottom: space.lg },
  navSafe: { backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border },
  nav: { flexDirection: 'row', alignSelf: 'center', width: '100%', maxWidth: 540, gap: space.sm, padding: space.sm },
  wideNav: { paddingHorizontal: space.xxl },
  navButton: { flex: 1, minHeight: 56, minWidth: 0, alignItems: 'center', justifyContent: 'center',
    gap: space.xs, borderRadius: radius.control, borderWidth: 1, borderColor: 'transparent', paddingVertical: space.sm },
  navSelected: { backgroundColor: colors.primarySubtle, borderColor: colors.primary },
  navText: { ...type.auxiliary, color: colors.secondary, textAlign: 'center', maxWidth: '100%' },
  navSelectedText: { fontWeight: '700', color: colors.primary, textDecorationLine: 'underline' },
  overlay: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'center', paddingHorizontal: space.lg },
  modalSafe: { maxHeight: '96%', width: '100%', maxWidth: 530, alignSelf: 'center' },
  webModalSafe: { maxWidth: webPreviewWidth - 2 * space.lg },
  modalCard: { backgroundColor: colors.background, borderRadius: radius.panel, overflow: 'hidden', flexShrink: 1 },
  modalScroll: { minHeight: 0, flexShrink: 1 },
  modalContent: { padding: space.xl },
  modalFooter: { paddingHorizontal: space.xl, paddingTop: space.md, flexShrink: 0,
    backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border },
  fontSizeLabel: { marginBottom: space.md },
  fontButtons: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.sm },
  fontButton: { flexGrow: 1, flexShrink: 1, flexBasis: 128, minWidth: 0 },
  preferenceRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.md },
  preferenceText: { flexGrow: 1, flexShrink: 1, flexBasis: 135, gap: space.xs },
  preferenceSwitch: { minHeight: 44, minWidth: minTarget, borderRadius: radius.small },
  preferenceFeedback: { ...type.secondary, color: colors.success, marginBottom: space.md },
}));
