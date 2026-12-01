import React from 'react';
import { Image, Platform, StyleSheet, Text, View } from 'react-native';
import { createThemedStyles, radius, space, useTheme } from './theme';
import { Button, Card, Icon, SectionTitle, UfscarRouteDrawing, useUi } from './ui';
import type { IconName } from './ui';
import { ufscarTrip } from './navigation';
import type { journeySteps, routeOptions } from './navigation';

type Route = (typeof routeOptions)[number];
type Step = ReturnType<typeof journeySteps>[number];

export function BoardingIllustration() {
  const styles = useStyles();
  const ui = useUi();
  return <View style={styles.boardingFigure}>
    <Text style={[ui.caption, styles.boardingCredit]}>Ilustração gerada por IA (OpenAI)</Text>
    <View style={styles.boardingImageFrame}>
      <Image
        source={require('../assets/embarque-estacao-norte.jpg')}
        accessible
        accessibilityRole={Platform.OS === 'web' ? undefined : 'image'}
        accessibilityLabel="Uma pessoa espera na calçada, junto a um abrigo azul, enquanto um ônibus está parado com a porta dianteira aberta."
        resizeMode="contain"
        style={styles.boardingImage}
      />
    </View>
  </View>;
}

export function RouteMetrics({ route, minutes = route.minutes }: { route: Route; minutes?: number }) {
  const styles = useStyles();
  const facts = [
    { label: 'Tempo simulado', value: minutes + ' min' },
    { label: 'Baldeações', value: String(route.changes) },
    { label: 'Caminhada', value: route.walk + ' m' },
    { label: 'Tarifa', value: route.fare },
  ];
  return <View style={styles.metrics}>
    {facts.map(({ label, value }) => <View key={label} style={styles.metric}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={styles.metricValue}>{value}</Text>
    </View>)}
  </View>;
}

export function RouteChoice({ route, select }: { route: Route; select: () => void }) {
  const styles = useStyles();
  return <View style={styles.choice}>
    <Card title={route.name} icon={route.changes === 0 ? 'bus' : route.name === 'Menos caminhada' ? 'walk' : 'route'}>
      <RouteMetrics route={route}/>
      <Button onPress={select} icon="arrow">{'Escolher: ' + route.name}</Button>
    </Card>
  </View>;
}

export function TripProgress({ index, total }: { index: number; total: number }) {
  const styles = useStyles();
  return <View style={styles.progress}>
    <Text accessibilityLiveRegion="polite" style={styles.progressLabel}>{'Etapa ' + (index + 1) + ' de ' + total}</Text>
    <View aria-hidden importantForAccessibility="no-hide-descendants" style={styles.progressTrack}>
      {Array.from({ length: total }, (_, segment) => <View key={segment} style={[
        styles.progressSegment, segment < index && styles.progressComplete, segment === index && styles.progressCurrent,
      ]}/>)}
    </View>
  </View>;
}

export function StepList({ steps, current, finished = false, startAt = 0 }: {
  steps: Step[]; current?: number; finished?: boolean; startAt?: number;
}) {
  const styles = useStyles();
  const ui = useUi();
  const { colors } = useTheme();
  return <View style={ui.card}>
    {steps.slice(startAt).map((step, position) => {
      const index = startAt + position;
      const complete = finished || (current !== undefined && index < current);
      const active = current === index && !finished;
      return <View key={step.title} style={styles.timelineRow}>
        <View style={styles.timelineRail}>
          <View aria-hidden style={[styles.stepNumber, active && styles.activeNumber, complete && styles.completedNumber]}>
            {complete ? <Icon name="check" size={16} color={colors.success}/> : <Text style={[
              styles.numberText, active && styles.activeNumberText,
            ]}>{index + 1}</Text>}
          </View>
          {index < steps.length - 1 && <View style={styles.timelineLine}/>}
        </View>
        <View style={styles.stepText}>
          <Text style={styles.stepLabel}>{'Etapa ' + (index + 1) + (complete ? ' · Concluída' : active ? ' · Atual' : '')}</Text>
          <Text style={ui.cardTitle}>{step.title}</Text>
          <Text style={ui.body}>{step.detail}</Text>
        </View>
      </View>;
    })}
  </View>;
}

export function DemoPreview({ origin, destination }: { origin: string; destination: string }) {
  const styles = useStyles();
  const ui = useUi();
  const { colors } = useTheme();
  const stops: { label: string; name: string; icon: IconName }[] = [
    { label: 'Local de partida', name: origin, icon: 'origin' },
    { label: 'Ponto de embarque', name: ufscarTrip.boarding, icon: 'bus' },
    { label: 'Ponto de desembarque', name: ufscarTrip.stop, icon: 'bus' },
    { label: 'Destino', name: destination, icon: 'pin' },
  ];
  return <View style={[ui.card, styles.preview]}>
    <SectionTitle>Esquema do trajeto</SectionTitle>
    <UfscarRouteDrawing/>
    <View style={styles.previewStops}>
      {stops.map(({ label, name, icon }, index) => <View key={label} style={styles.previewRow}>
        <View style={styles.previewIcon}><Icon name={icon} color={colors.primary} size={19}/></View>
        <View style={ui.flexText}>
          <Text style={ui.caption}>{(index + 1) + '. ' + label}</Text>
          <Text style={styles.stopName}>{name}</Text>
        </View>
      </View>)}
    </View>
  </View>;
}

const useStyles = createThemedStyles(({ colors, scale, type }) => StyleSheet.create({
  boardingFigure: { gap: space.xs, marginBottom: space.lg },
  boardingCredit: { textAlign: 'right' },
  boardingImageFrame: { width: '100%', aspectRatio: 2, borderRadius: radius.control, overflow: 'hidden' },
  boardingImage: { width: '100%', height: '100%' },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.md, columnGap: space.xs,
    borderTopWidth: 1, borderTopColor: colors.border, paddingTop: space.md, marginBottom: space.lg },
  metric: { width: '48%', flexGrow: 1 },
  metricLabel: { ...type.auxiliary, color: colors.muted },
  metricValue: { ...type.component, color: colors.text },
  choice: { flexGrow: 1, flexBasis: 230, minWidth: 0 },
  progress: { marginBottom: space.lg, gap: space.sm },
  progressLabel: { ...type.label, color: colors.primary },
  progressTrack: { flexDirection: 'row', gap: space.xs },
  progressSegment: { flex: 1, height: 5, borderRadius: radius.pill, backgroundColor: colors.border },
  progressComplete: { backgroundColor: colors.controlBorder },
  progressCurrent: { backgroundColor: colors.primary },
  timelineRow: { flexDirection: 'row', gap: space.md },
  timelineRail: { alignItems: 'center' },
  stepText: { flex: 1, minWidth: 0, gap: space.xs, paddingBottom: space.lg },
  stepLabel: { ...type.auxiliary, color: colors.muted },
  stepNumber: { height: 32 * scale, width: 32 * scale, borderRadius: radius.pill, backgroundColor: colors.surfaceSecondary,
    alignItems: 'center', justifyContent: 'center' },
  activeNumber: { backgroundColor: colors.primary },
  completedNumber: { backgroundColor: colors.successSubtle },
  numberText: { ...type.auxiliary, fontWeight: '700', color: colors.primary },
  activeNumberText: { color: colors.onPrimary },
  timelineLine: { width: 2, flex: 1, backgroundColor: colors.border, marginVertical: space.xs },
  preview: { borderRadius: radius.panel, padding: space.xl, marginBottom: 0 },
  previewStops: { marginVertical: space.md },
  previewRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm },
  previewIcon: { width: 34, height: 34, borderRadius: radius.small, backgroundColor: colors.primarySubtle, alignItems: 'center', justifyContent: 'center' },
  stopName: { ...type.label, color: colors.text },
}));
