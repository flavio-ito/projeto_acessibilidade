import React, { ReactNode, useState } from 'react';
import { AccessibilityInfo, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Circle, Path, Rect, Text as SvgText } from 'react-native-svg';
import { createThemedStyles, minTarget, radius, space, useTheme } from './theme';
import { ufscarTrip } from './navigation';
import type { routeDetails } from './navigation';

export type IconName = 'bus' | 'home' | 'help' | 'clock' | 'back' | 'origin' | 'pin' | 'route' | 'settings' | 'walk' | 'train' | 'check' | 'warning' | 'info' | 'location' | 'arrow' | 'list';

const paths: Record<IconName, ReactNode> = {
  bus: <><Rect x={5} y={3} width={14} height={16} rx={3}/><Path d="M5 10h14M8 19v2m8-2v2M8.5 15h.01m7 0h.01"/></>,
  home: <Path d="m3 10 9-7 9 7v10h-6v-7H9v7H3z"/>,
  help: <><Circle cx={12} cy={12} r={9}/><Path d="M9.5 9a2.5 2.5 0 0 1 5 0c0 2-2.5 2-2.5 4m0 3h.01"/></>,
  clock: <><Circle cx={12} cy={12} r={9}/><Path d="M12 6v6l4 2"/></>,
  back: <Path d="m12 5-7 7 7 7M5 12h14"/>,
  origin: <><Circle cx={12} cy={12} r={7}/><Circle cx={12} cy={12} r={2.5}/></>,
  pin: <><Path d="M19 10c0 5-7 10.5-7 10.5S5 15 5 10a7 7 0 1 1 14 0Z"/><Circle cx={12} cy={10} r={2.2}/></>,
  route: <><Circle cx={6} cy={18} r={2.5}/><Circle cx={18} cy={6} r={2.5}/><Path d="M8.5 18h7a3 3 0 0 0 0-6h-7a3 3 0 0 1 0-6h7"/></>,
  settings: <Path d="M4 6h16M4 12h16M4 18h16M8 4v4m8 2v4m-6 2v4"/>,
  walk: <><Circle cx={13} cy={4.5} r={2}/><Path d="m5 12 4-3 3-1 3 4h4m-7-4-2 7 4 2 1 4m-5-6-4 6"/></>,
  train: <><Rect x={5} y={3} width={14} height={15} rx={3}/><Path d="M5 11h14M12 4v7m-3 7-3 3m9-3 3 3M8.5 14.5h.01m7 0h.01"/></>,
  check: <Path d="m5 12 4 4L19 6"/>,
  warning: <Path d="M10.4 4.8 3.1 18a1.3 1.3 0 0 0 1.1 2h15.6a1.3 1.3 0 0 0 1.1-2L13.6 4.8a1.8 1.8 0 0 0-3.2 0ZM12 9v4m0 3h.01"/>,
  info: <><Circle cx={12} cy={12} r={9}/><Path d="M12 11v5m0-8h.01"/></>,
  location: <><Circle cx={12} cy={12} r={7}/><Circle cx={12} cy={12} r={2}/><Path d="M12 2v3m0 14v3M2 12h3m14 0h3"/></>,
  arrow: <Path d="m12 5 7 7-7 7M19 12H5"/>,
  list: <Path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>,
};

export function Icon({ name, size = 22, color }: { name: IconName; size?: number; color?: string }) {
  const { colors } = useTheme();
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color ?? colors.secondary} strokeWidth={1.8}
    strokeLinecap="round" strokeLinejoin="round" accessible={false} aria-hidden>{paths[name]}</Svg>;
}

export function moveFocus(control: Text | TextInput | View | null) {
  if (!control) return;
  if (Platform.OS === 'web') control.focus();
  else AccessibilityInfo.sendAccessibilityEvent(control, 'focus');
}

export function FocusPressable({ style, onFocus, onBlur, ref, ...props }: React.ComponentProps<typeof Pressable> & { ref?: React.Ref<View> }) {
  const ui = useUi();
  const [focused, setFocused] = useState(false);
  return <Pressable {...props} ref={ref}
    onFocus={event => { setFocused(true); onFocus?.(event); }}
    onBlur={event => { setFocused(false); onBlur?.(event); }}
    style={state => [typeof style === 'function' ? style(state) : style, focused && ui.focusRing]}/>;
}

export function Button({ children, onPress, primary = false, quiet = false, disabled = false, busy = false, icon, controlRef }: {
  children: string;
  onPress: () => void;
  primary?: boolean;
  quiet?: boolean;
  disabled?: boolean;
  busy?: boolean;
  icon?: IconName;
  controlRef?: React.Ref<View>;
}) {
  const ui = useUi();
  const { colors } = useTheme();
  const unavailable = disabled || busy;
  const ink = unavailable ? colors.muted : primary ? colors.onPrimary : colors.primary;
  return <FocusPressable ref={controlRef} accessibilityRole="button" accessibilityState={{ disabled: unavailable, busy }}
    disabled={unavailable} onPress={onPress}
    style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
      ui.button, primary && ui.primary, quiet && ui.quiet,
      !unavailable && (pressed ? (primary ? ui.primaryPressed : ui.secondaryPressed)
        : hovered && (primary ? ui.primaryHover : ui.secondaryHover)),
      unavailable && ui.disabled,
    ]}>
    {icon && <Icon name={icon} size={19} color={ink}/>}
    <Text style={[ui.buttonText, { color: ink }]}>{children}</Text>
  </FocusPressable>;
}

export function Heading({ children, headingRef, id, large = false }: {
  children: string; headingRef: React.Ref<Text>; id?: string; large?: boolean;
}) {
  const ui = useUi();
  const webProps = Platform.OS === 'web' ? { tabIndex: -1, 'aria-level': 1 } : {};
  return <Text ref={headingRef} nativeID={id} accessibilityRole="header" {...webProps} style={[ui.title, large && ui.largeTitle]}>{children}</Text>;
}

export function SectionTitle({ children }: { children: string }) {
  const ui = useUi();
  return <Text accessibilityRole="header" {...(Platform.OS === 'web' ? { 'aria-level': 2 } : {})} style={ui.sectionTitle}>{children}</Text>;
}

const useCardTones = createThemedStyles(({ colors }) => ({
  plain: { background: colors.surface, ink: colors.text },
  tinted: { background: colors.primarySubtle, ink: colors.primary },
  warning: { background: colors.warningSubtle, ink: colors.warning, icon: 'warning' },
  success: { background: colors.successSubtle, ink: colors.success, icon: 'check' },
  error: { background: colors.errorSubtle, ink: colors.error, icon: 'location' },
  info: { background: colors.informationSubtle, ink: colors.information, icon: 'info' },
} as const));

export function Card({ title, children, tone = 'plain', icon, announce = false }: {
  title: string; children: ReactNode; tone?: keyof ReturnType<typeof useCardTones>; icon?: IconName; announce?: boolean;
}) {
  const ui = useUi();
  const toneStyle = useCardTones()[tone];
  const { background, ink } = toneStyle;
  const symbol = icon ?? ('icon' in toneStyle ? toneStyle.icon : undefined);
  return <View accessibilityLiveRegion={announce ? 'polite' : undefined} style={[ui.card, { backgroundColor: background }]}>
    <View style={ui.cardHeading}>
      {symbol && <Icon name={symbol} size={20} color={ink}/>}
      <Text accessibilityRole="header" {...(Platform.OS === 'web' ? { 'aria-level': 2 } : {})} style={[ui.cardTitle, ui.flexText, { color: ink }]}>{title}</Text>
    </View>
    {typeof children === 'string' ? <Text style={ui.body}>{children}</Text> : children}
  </View>;
}

export function LocationInput({ id, label, icon, value, onChange, placeholder, error, inputRef, onSubmit, returnKeyType }: {
  id: string; label: string; icon: IconName; value: string; onChange: (value: string) => void;
  placeholder: string; error?: string; inputRef: React.RefObject<TextInput | null>;
  onSubmit: () => void; returnKeyType: 'next' | 'search';
}) {
  const ui = useUi();
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  const labelId = id + '-label';
  const errorId = id + '-error';
  return <View style={ui.fieldGroup}>
    <Text nativeID={labelId} style={ui.fieldLabel}>{label}</Text>
    <View style={[ui.field, error && ui.invalidField, focused && ui.focusRing]}>
      <Icon name={icon} size={21} color={error ? colors.error : colors.primary}/>
      <TextInput ref={inputRef} accessibilityLabel={label} accessibilityLabelledBy={labelId}
        accessibilityHint={error}
        {...(Platform.OS === 'web' ? { 'aria-required': true, 'aria-invalid': error ? true : undefined, 'aria-describedby': error ? errorId : undefined } : {})}
        value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={colors.muted}
        style={ui.input} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
        returnKeyType={returnKeyType} onSubmitEditing={onSubmit}
        autoComplete={id === 'origin' ? 'street-address' : 'off'}/>
    </View>
    {error && <Text nativeID={errorId} accessibilityLiveRegion="polite" style={ui.fieldError}>{error}</Text>}
  </View>;
}

const ufscarMapPoints = [
  { number: 1, x: 58, y: 412, labelX: 38, labelY: 413 },
  { number: 2, x: 145, y: 377, labelX: 166, labelY: 385 },
  { number: 3, x: 247, y: 27, labelX: 224, labelY: 27 },
  { number: 4, x: 274, y: 42, labelX: 287, labelY: 23 },
];
const ufscarApproach = 'M58 412V401Q58 397 63 397H93Q99 397 99 391V383Q99 377 106 377H145';
const ufscarBus = 'M145 377V365Q145 359 139 359L118 355Q105 354 104 344L98 207Q97 191 102 176L132 78Q138 62 155 58L179 51Q187 49 197 52L225 61Q242 66 252 77Q266 88 274 72L290 59Q306 52 295 40Q285 31 270 29L247 27';
const ufscarArrival = 'M247 27Q251 34 259 35L274 42';
const washingtonLuis = 'M-12 9L63 26Q122 43 186 44Q245 49 330 93';
const localStreets = [
  'M-10 78L40 68L78 82L130 88L205 82L249 86M-12 122L38 109L76 115L132 119L201 115L237 118M-12 162L48 150L88 156L151 153L210 151',
  'M17 45L34 90L56 171L60 229L68 305L72 373L69 446M75 42L93 87L108 150M146 79L155 226L170 327L169 446M201 82L203 134L191 170L201 252L209 336L215 450',
  'M-12 201L49 195L103 202L176 189L222 174L258 145L333 126M-12 244L77 240L139 227L202 218L265 185L337 167M-12 284L64 281L116 276L182 263L267 226L331 216',
  'M-10 321L55 329L119 324L194 309L270 279L333 264M-8 361L68 364L130 362L210 347L272 325L331 308M-10 397L72 403L141 402L218 387L333 354M-10 431L47 432L123 437L225 423L333 395',
  'M15 190L25 260L31 345L29 441M92 230L100 314L108 406L110 440M243 148L261 223L261 288L283 371L289 449M277 131L296 205L295 267L319 342',
];

export function UfscarRouteDrawing({ boardingOnly = false }: { boardingOnly?: boolean }) {
  const ui = useUi();
  const { colors, scale } = useTheme();
  const points = boardingOnly ? ufscarMapPoints.slice(0, 2) : ufscarMapPoints;
  const labelRadius = 9 + 5 * scale;
  return <>
    <View aria-hidden importantForAccessibility="no-hide-descendants" style={[ui.drawing, { aspectRatio: boardingOnly ? 172 / 128 : 320 / 440 }]}>
      <Svg width="100%" height="100%" viewBox={boardingOnly ? '17 312 172 128' : '0 0 320 440'} accessible={false}>
        <Path d="M179 0H320V71L284 55L250 45L211 42L186 25Z" fill={colors.mapCampus}/>
        {localStreets.map(path => <Path key={path} d={path} fill="none" stroke={colors.mapGrid} strokeWidth={1.6}/>)}
        <Path d={washingtonLuis} fill="none" stroke={colors.mapGrid} strokeWidth={14}/>
        <Path d={washingtonLuis} fill="none" stroke={colors.mapDeep} strokeWidth={1.5}/>
        <Path d={ufscarBus} fill="none" stroke={colors.mapPath} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round"/>
        <Path d={ufscarApproach + (boardingOnly ? '' : ' ' + ufscarArrival)} fill="none" stroke={colors.mapWalk} strokeWidth={5} strokeDasharray="1 8" strokeLinecap="round"/>
        {points.map(({ number, x, y, labelX, labelY }) => <React.Fragment key={number}>
          <Path d={`M${x} ${y}L${labelX} ${labelY}`} stroke={colors.mapLabel} strokeWidth={1.5}/>
          <Circle cx={x} cy={y} r={4.5} fill={colors.mapDeep} stroke={colors.mapLabel} strokeWidth={2}/>
          <Circle cx={labelX} cy={labelY} r={labelRadius} fill={colors.mapDeep} stroke={colors.mapLabel} strokeWidth={2}/>
          <SvgText x={labelX} y={labelY + 4 * scale} textAnchor="middle" fontSize={12 * scale} fontWeight="700" fill={colors.mapLabel}>{number}</SvgText>
        </React.Fragment>)}
      </Svg>
    </View>
    <Text style={[ui.caption, ui.mapCaption]}>A pé em linha pontilhada. Ônibus em linha contínua. Esquema sem escala.</Text>
  </>;
}

function RouteDrawing() {
  const ui = useUi();
  const { colors, scale } = useTheme();
  const points = [{ x: 67, y: 147 }, { x: 337, y: 51 }];
  return <View aria-hidden importantForAccessibility="no-hide-descendants" style={ui.drawing}>
      <Svg width="100%" height={116} viewBox="0 0 400 195" preserveAspectRatio="xMidYMid meet" accessible={false}>
      <Path d="M0 24h400M0 78h400M0 127h400M0 173h400M36 0v195M106 0v195M216 0v195M306 0v195M378 0v195M0 164 183 0M249 195 400 62"
        fill="none" stroke={colors.mapGrid} strokeWidth={1.5}/>
      <Path d="M67 147h91q14 0 14-14V65q0-14 14-14h151" fill="none" stroke={colors.mapPath} strokeWidth={5} strokeLinecap="round"/>
      {points.map(({ x, y }, index) => <React.Fragment key={x}>
        <Circle cx={x} cy={y} r={18 * scale} fill={colors.mapDeep} stroke={colors.mapPath} strokeWidth={2}/>
        <SvgText x={x} y={y + 5.5 * scale} textAnchor="middle" fontSize={16 * scale} fontWeight="700" fill={colors.mapLabel}>{index + 1}</SvgText>
      </React.Fragment>)}
    </Svg>
  </View>;
}

export function RouteMap({ origin, boarding, route }: { origin: string; boarding: string; route: ReturnType<typeof routeDetails> }) {
  const ui = useUi();
  const direction = 'direction' in route ? route.direction : 'Centro';
  const point = 'direction' in route ? `${boarding}, ${ufscarTrip.boardingAddress}` : boarding;
  return <View style={ui.card}>
    {'direction' in route ? <UfscarRouteDrawing boardingOnly/> : <>
      <RouteDrawing/>
      <Text style={[ui.caption, ui.mapCaption]}>Esquema do percurso a pé, sem escala.</Text>
    </>}
    <Text style={ui.body}>{'1. Local de partida: ' + origin}</Text>
    <Text style={ui.body}>{`2. Embarque: ${point}. Caminhada de cerca de ${route.approach} m. Ônibus ${route.bus}, sentido ${direction}.`}</Text>
  </View>;
}

export const useUi = createThemedStyles(({ colors, type }) => StyleSheet.create({
  body: { ...type.body, color: colors.secondary },
  caption: { ...type.secondary, color: colors.muted },
  title: { ...type.page, color: colors.text, marginBottom: space.sm },
  largeTitle: { ...type.hero },
  sectionTitle: { ...type.section, color: colors.text, marginBottom: space.md },
  focusRing: { outlineStyle: 'solid', outlineColor: colors.focus, outlineWidth: 3, outlineOffset: 2 },
  button: { minHeight: minTarget, paddingVertical: space.md, paddingHorizontal: space.lg, borderRadius: radius.control,
    borderWidth: 1, borderColor: colors.controlBorder, backgroundColor: colors.surface, flexDirection: 'row', gap: space.sm,
    alignItems: 'center', justifyContent: 'center', marginBottom: space.md },
  primary: { backgroundColor: colors.primary, borderColor: colors.primary },
  primaryHover: { backgroundColor: colors.primaryHover, borderColor: colors.primaryHover },
  primaryPressed: { backgroundColor: colors.primaryPressed, borderColor: colors.primaryPressed },
  secondaryHover: { backgroundColor: colors.surfaceSecondary },
  secondaryPressed: { backgroundColor: colors.primarySubtle },
  quiet: { backgroundColor: 'transparent', borderColor: 'transparent' },
  disabled: { backgroundColor: colors.disabled, borderColor: colors.disabled },
  buttonText: { ...type.label, textAlign: 'center', flexShrink: 1 },
  card: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, backgroundColor: colors.surface,
    padding: space.lg, marginBottom: space.md },
  cardHeading: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm, marginBottom: space.sm },
  cardTitle: { ...type.component, color: colors.text },
  flexText: { flex: 1, minWidth: 0 },
  fieldGroup: { gap: space.sm, marginBottom: space.lg },
  fieldLabel: { ...type.label, color: colors.text },
  field: { minHeight: minTarget, flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md,
    borderWidth: 1, borderRadius: radius.control, borderColor: colors.controlBorder, backgroundColor: colors.surface },
  invalidField: { borderColor: colors.error, backgroundColor: colors.errorSubtle },
  fieldError: { ...type.secondary, color: colors.error },
  input: { ...type.body, color: colors.text, flex: 1, minWidth: 0, minHeight: minTarget, paddingVertical: space.sm,
    ...(Platform.OS === 'web' ? { outlineWidth: 0 } : {}) },
  drawing: { borderRadius: radius.control, overflow: 'hidden', backgroundColor: colors.mapDeep },
  mapCaption: { marginVertical: space.sm },
}));
