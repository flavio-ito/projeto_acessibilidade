import React from 'react';
import { getDelayComparison, journeySteps } from './navigation';
import type { AppState } from './navigation';
import { Text } from 'react-native';
import { Button, Card, useUi } from './ui';

export const helpTopics = {
  stop: 'Encontrar o ponto de ônibus',
  delay: 'Atraso do ônibus',
  descent: 'Saber onde descer',
  transfer: 'Fazer uma baldeação',
  location: 'Localização indisponível',
  review: 'Consultar minha rota',
  other: 'Outra dificuldade durante a viagem',
};
export type HelpTopic = keyof typeof helpTopics;

export function TripHelp({ state, topic, onChoose }: {
  state: AppState;
  topic: HelpTopic | null;
  onChoose: (topic: HelpTopic | null) => void;
}) {
  const ui = useUi();
  const steps = journeySteps(state);
  const currentStep = state.phase === 'arrived' ? undefined : steps[state.stepIndex];
  const transitSteps = steps.slice(1, -1);
  const relevantTransitSteps = currentStep && transitSteps.includes(currentStep) ? [currentStep] : transitSteps;
  const delay = getDelayComparison(state);

  return <>
    {currentStep && <Card title={state.phase === 'active' ? 'Etapa atual' : 'Primeira etapa'} tone="tinted">
      {`Destino: ${state.destination}\n${currentStep.title}`}
    </Card>}
    {!topic && <>
      <Text style={[ui.body, ui.mapCaption]}>Escolha a dificuldade para ver o que fazer.</Text>
      {(Object.keys(helpTopics) as HelpTopic[]).map(item =>
        <Button key={item} icon="arrow" onPress={() => onChoose(item)}>{helpTopics[item]}</Button>)}
    </>}
    {topic === 'stop' && <Card title="Confira o ponto de embarque">
      {steps.length ? `${steps[0].detail} ${steps[1].title}.`
        : 'Escolha uma rota e abra Viagens para ver o ponto de embarque, a linha e o sentido do ônibus.'}
    </Card>}
    {topic === 'delay' && <Card title="Decida como continuar">
      {state.delay?.decision === 'pending' && delay
        ? `Na simulação, a espera estimada pelo ônibus ${delay.current.bus} no ponto é de ${delay.wait} min. Volte à viagem para manter a rota ou comparar a chegada ao destino com a opção do ônibus ${delay.alternative.bus}.`
        : 'Quando houver um atraso, abra o aviso na viagem. Confira a previsão de chegada do ônibus ao ponto e decida se prefere esperar ou comparar outra rota.'}
    </Card>}
    {topic === 'location' && <Card title={state.locationStatus === 'offline' ? 'Viagem sem localização em tempo real' : 'Retome pela etapa atual'}>
      {state.locationStatus === 'offline'
        ? 'Confira as placas e siga as instruções da etapa. Para tentar restabelecer o sinal simulado, abra o teste de localização na viagem.'
        : 'Na tela de falha, tente atualizar a localização. Se o sinal continuar indisponível, escolha Continuar sem localização. Use as placas e as instruções do percurso para seguir.'}
    </Card>}
    {topic === 'transfer' && (
      steps.length > 3
        ? steps.slice(2, -1).map(step => <Card key={step.title} title={step.title}>{step.detail}</Card>)
        : <Card title={steps.length ? 'Viagem sem baldeação' : 'Troca de ônibus ou metrô'}>
            {steps.length ? 'Fique no mesmo ônibus até o ponto de desembarque indicado. Depois, consulte a última etapa para chegar ao destino.'
              : 'Baldeação é a troca de ônibus ou metrô. Após escolher uma rota, abra Viagens e confira a linha, o sentido e a plataforma na etapa correspondente.'}
          </Card>
    )}
    {topic === 'descent' && (relevantTransitSteps.length
      ? relevantTransitSteps.map(step => <Card key={step.title} title={step.title}>{step.detail}</Card>)
      : <Card title="Confira o local de desembarque">Depois de escolher uma rota, abra a etapa de embarque para ver em qual ponto você desce.</Card>)}
    {topic === 'review' && <Card title="Consulte as etapas da viagem">
      {steps.length
        ? 'Feche a ajuda e abra Viagens. Durante a viagem, use Ver todas as etapas para rever a linha, o sentido e o ponto de desembarque.'
        : 'Abra Início, informe a partida e o destino, e escolha uma rota para consultar as etapas.'}
    </Card>}
    {topic === 'other' && <Card title="Peça orientação no local">
      Se precisar de ajuda no ponto ou na estação, mostre o destino, o número da linha ou o ponto de desembarque a um funcionário do transporte. Em Viagens você encontra esses dados.
    </Card>}
    {topic && <Button quiet icon="back" onPress={() => onChoose(null)}>Ver todos os tópicos</Button>}
  </>;
}
