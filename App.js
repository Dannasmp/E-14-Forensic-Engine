import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, FlatList, TouchableOpacity,
  StyleSheet, StatusBar, Animated, Easing,
  ScrollView, AppRegistry,
} from 'react-native';

import { SafeAreaView } from 'react-native-safe-area-context';
// ─── CONFIGURACIÓN SUPABASE ───────────────────────────────────────────────────
const SUPABASE_URL  = 'https://gjfzwvfxynwrxdivpsgr.supabase.co';
const SUPABASE_ANON = 'sb_publishable_dbLHFO4JRGMWn-JF7WJpUg_OXDaPhnG';

const QUERY_URL = `${SUPABASE_URL}/rest/v1/e14_forms?` +
  `select=*,polling_tables(registered_voters)&limit=200`;

// ─── DATOS DEMO ───────────────────────────────────────────────────────────────
const DEMO_DATA = [
  { id: 1, table_id: 1, registered_voters: 200, candidate_a_votes: 80,  candidate_b_votes: 70,  blank_votes: 10, null_votes: 5  },
  { id: 2, table_id: 2, registered_voters: 150, candidate_a_votes: 90,  candidate_b_votes: 85,  blank_votes: 20, null_votes: 15 }, // FRAUDE
  { id: 3, table_id: 3, registered_voters: 300, candidate_a_votes: 100, candidate_b_votes: 90,  blank_votes: 15, null_votes: 8  },
  { id: 4, table_id: 4, registered_voters: 180, candidate_a_votes: 120, candidate_b_votes: 110, blank_votes: 40, null_votes: 30 }, // FRAUDE
  { id: 5, table_id: 5, registered_voters: 250, candidate_a_votes: 60,  candidate_b_votes: 55,  blank_votes: 8,  null_votes: 3  },
  { id: 6, table_id: 6, registered_voters: 120, candidate_a_votes: 50,  candidate_b_votes: 45,  blank_votes: 10, null_votes: 5  },
  { id: 7, table_id: 7, registered_voters: 400, candidate_a_votes: 200, candidate_b_votes: 190, blank_votes: 50, null_votes: 20 },
];

// ─── HELPERS ──────────────────────────────────────────────────────────────────

export const getTotalVotes = (mesa) =>
  (mesa.candidate_a_votes  || 0) +
  (mesa.candidate_b_votes  || 0) +
  (mesa.blank_votes        || 0) +
  (mesa.null_votes         || 0);

export const isFraudulent = (mesa) =>
  getTotalVotes(mesa) > (mesa.registered_voters || 0);

export const getExcess = (mesa) =>
  Math.max(0, getTotalVotes(mesa) - (mesa.registered_voters || 0));

const normalizeRow = (row) => ({
  ...row,
  registered_voters: row.polling_tables?.registered_voters ?? row.registered_voters ?? 0,
});

// ─── ALGORITMO DE AUDITORÍA FORENSE ──────────────────────────────────────────

export const runForensicAudit = (mesas) => {
  const logs       = [];
  const fraudMesas = [];
  const cleanMesas = [];
  let totalExcess  = 0;

  logs.push({ type: 'info', msg: `> Iniciando auditoría de ${mesas.length} formularios E-14...` });
  logs.push({ type: 'info', msg: `> Timestamp: ${new Date().toISOString()}` });

  mesas.forEach((m) => {
    const total  = getTotalVotes(m);
    const excess = getExcess(m);

    if (isFraudulent(m)) {
      fraudMesas.push(m);
      totalExcess += excess;
      logs.push({
        type: 'error',
        msg: `> [FRAUDE] Mesa-${m.table_id}: ${total} votos > ${m.registered_voters} registrados (+${excess})`,
      });
    } else {
      cleanMesas.push(m);
      logs.push({
        type: 'ok',
        msg: `> [OK]     Mesa-${m.table_id}: ${total}/${m.registered_voters} votos — VÁLIDA`,
      });
    }
  });

  const fraudRate = mesas.length > 0
    ? ((fraudMesas.length / mesas.length) * 100).toFixed(1)
    : '0.0';

  logs.push({ type: 'info', msg: `> ─────────────────────────────────────` });
  logs.push({
    type: fraudMesas.length > 0 ? 'error' : 'ok',
    msg: `> RESULTADO: ${fraudMesas.length}/${mesas.length} mesas irregulares (${fraudRate}%)`,
  });
  if (totalExcess > 0)
    logs.push({ type: 'error', msg: `> VOTOS FRAUDULENTOS TOTALES: ${totalExcess}` });

  return { fraudMesas, cleanMesas, totalExcess, fraudRate: parseFloat(fraudRate), logs };
};

// ─── COMPONENTE: MesaItem ─────────────────────────────────────────────────────

const MesaItem = ({ item }) => {
  const totalVotos = getTotalVotes(item);
  const fraud      = isFraudulent(item);
  const excess     = getExcess(item);
  const pct        = item.registered_voters > 0
    ? Math.min((totalVotos / item.registered_voters) * 100, 100)
    : 0;

  return (
    <View style={[styles.mesaCard, fraud ? styles.mesaFraud : styles.mesaOk]}>

      {/* Cabecera */}
      <View style={styles.mesaHead}>
        <Text style={styles.mesaId}>
          MESA-{String(item.table_id).padStart(3, '0')}
        </Text>
        <View style={[styles.badge, fraud ? styles.badgeFraud : styles.badgeOk]}>
          <Text style={[styles.badgeText, fraud ? styles.badgeFraudText : styles.badgeOkText]}>
            {fraud ? '⚠ Fraude' : '✓ Válida'}
          </Text>
        </View>
      </View>

      {/* Chips de stats */}
      <View style={styles.statsRow}>
        {[
          { label: 'Censo', value: item.registered_voters },
          { label: 'A',     value: item.candidate_a_votes },
          { label: 'B',     value: item.candidate_b_votes },
          { label: 'Bln',   value: item.blank_votes },
          { label: 'Nul',   value: item.null_votes },
          { label: 'Total', value: totalVotos, danger: fraud },
        ].map(({ label, value, danger }) => (
          <View key={label} style={styles.chip}>
            <Text style={styles.chipLabel}>{label} </Text>
            <Text style={[styles.chipValue, danger && styles.chipDanger]}>{value}</Text>
          </View>
        ))}
      </View>

      {/* Exceso */}
      {fraud && (
        <Text style={styles.excessTag}>⚠ Exceso: +{excess} votos</Text>
      )}

      {/* Barra de progreso */}
      <View style={styles.barWrap}>
        <View style={[
          styles.barFill,
          { width: `${pct}%` },
          fraud ? styles.barFraud : styles.barOk,
        ]} />
      </View>
    </View>
  );
};

// ─── COMPONENTE: LogLine ──────────────────────────────────────────────────────

const LogLine = ({ entry }) => {
  const colorMap = {
    ok:    '#4ade80',
    error: '#f87171',
    info:  '#93c5fd',
    warn:  '#fbbf24',
  };
  return (
    <Text style={[styles.logText, { color: colorMap[entry.type] || '#93c5fd' }]}>
      {entry.msg}
    </Text>
  );
};

// ─── COMPONENTE PRINCIPAL: App ────────────────────────────────────────────────

export default function App() {
  const [mesas,       setMesas]       = useState([]);
  const [loading,     setLoading]     = useState(false);
  const [auditing,    setAuditing]    = useState(false);
  const [auditResult, setAuditResult] = useState(null);
  const [logs,        setLogs]        = useState([]);
  const [connStatus,  setConnStatus]  = useState('Esperando conexión…');
  const [connType,    setConnType]    = useState('info'); // 'info' | 'ok' | 'error'
  const [clock,       setClock]       = useState('');

  const scanAnim = useRef(new Animated.Value(0)).current;

  // Reloj en tiempo real
  useEffect(() => {
    const timer = setInterval(() => {
      setClock(new Date().toLocaleTimeString('es-CO', { hour12: false }));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Animación scan-line sutil
  useEffect(() => {
    Animated.loop(
      Animated.timing(scanAnim, {
        toValue: 1, duration: 5000,
        easing: Easing.linear, useNativeDriver: false,
      })
    ).start();
  }, []);

  const scanTop = scanAnim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });

  // ── Cargar desde Supabase ───────────────────────────────────────────────────
  const fetchFromSupabase = useCallback(async () => {
    setLoading(true);
    setConnStatus('Conectando a Supabase…');
    setConnType('info');
    try {
      const res = await fetch(QUERY_URL, {
        headers: {
          'apikey':        SUPABASE_ANON,
          'Authorization': `Bearer ${SUPABASE_ANON}`,
          'Content-Type':  'application/json',
        },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`);
      const raw        = await res.json();
      const normalized = raw.map(normalizeRow);
      setMesas(normalized);
      setConnStatus(`${normalized.length} formularios E-14 cargados desde Supabase`);
      setConnType('ok');
      setAuditResult(null);
      setLogs([]);
    } catch (err) {
      setConnStatus(`Error: ${err.message}`);
      setConnType('error');
    } finally {
      setLoading(false);
    }
  }, []);

  // ── Cargar demo ─────────────────────────────────────────────────────────────
  const loadDemo = () => {
    setMesas(DEMO_DATA);
    setConnStatus('[DEMO] 7 mesas cargadas — fraude en mesa 2 y mesa 4');
    setConnType('ok');
    setAuditResult(null);
    setLogs([]);
  };

  // ── Ejecutar auditoría ──────────────────────────────────────────────────────
  const handleAudit = useCallback(async () => {
    if (mesas.length === 0) return;
    setAuditing(true);
    setLogs([]);
    setAuditResult(null);
    await new Promise(r => setTimeout(r, 800));
    const result = runForensicAudit(mesas);
    setLogs(result.logs);
    setAuditResult(result);
    setAuditing(false);
  }, [mesas]);

  // ── Estado del botón de auditoría ───────────────────────────────────────────
  const auditBtnStyle = auditing
    ? [styles.auditBtn, styles.auditBtnRunning]
    : auditResult?.fraudMesas?.length > 0
    ? [styles.auditBtn, styles.auditBtnDanger]
    : [styles.auditBtn];

  const auditBtnLabel = auditing
    ? '[ Analizando… ]'
    : auditResult?.fraudMesas?.length > 0
    ? '[ ⚠ Fraude Confirmado ]'
    : '[ Ejecutar Auditoría Forense ]';

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor={BLUE_900} />

      {/* Scan-line sutil */}
      <Animated.View style={[styles.scanLine, { top: scanTop }]} />

      {/* Topbar */}
      <View style={styles.topbar}>
        <Text style={styles.topbarTitle}>E-14 FORENSIC ENGINE v2.0</Text>
        <View style={styles.topbarRight}>
          <View style={styles.statusDot} />
          <Text style={styles.clock}>{clock || '--:--:--'}</Text>
        </View>
      </View>

      {/* Subbar institucional */}
      <View style={styles.subbar}>
        <Text style={styles.subbarText}>
          REGISTRADURÍA NACIONAL · Sistema Anti-Fraude Electoral
        </Text>
      </View>

      <ScrollView style={styles.body} contentContainerStyle={{ paddingBottom: 40 }}>

        {/* Estado de conexión */}
        <Text style={styles.sectionLabel}>CONEXIÓN DE DATOS</Text>
        <View style={[
          styles.connStatus,
          connType === 'ok'    && styles.connOk,
          connType === 'error' && styles.connError,
        ]}>
          <Text style={styles.connText}>{connStatus}</Text>
        </View>

        <View style={styles.btnRow}>
          <TouchableOpacity
            style={[styles.btnPrimary, loading && styles.btnDisabled]}
            onPress={fetchFromSupabase}
            disabled={loading}
          >
            <Text style={styles.btnPrimaryText}>
              {loading ? '[ Cargando… ]' : '[ Supabase ]'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.btnSecondary} onPress={loadDemo}>
            <Text style={styles.btnSecondaryText}>[ Demo ]</Text>
          </TouchableOpacity>
        </View>

        {/* Mesas */}
        {mesas.length > 0 && (
          <>
            <Text style={styles.sectionLabel}>FORMULARIOS E-14 · MESAS DE VOTACIÓN</Text>
            <FlatList
              data={mesas}
              keyExtractor={(item) => String(item.id || item.table_id)}
              renderItem={({ item }) => <MesaItem item={item} />}
              scrollEnabled={false}
            />
          </>
        )}

        {/* Resumen ejecutivo */}
        {auditResult && (
          <>
            <Text style={styles.sectionLabel}>RESUMEN EJECUTIVO</Text>
            <View style={styles.summaryGrid}>
              <View style={styles.sumCard}>
                <Text style={styles.sumLabel}>Total Mesas</Text>
                <Text style={styles.sumValue}>{mesas.length}</Text>
              </View>
              <View style={styles.sumCard}>
                <Text style={styles.sumLabel}>Válidas</Text>
                <Text style={styles.sumValue}>{auditResult.cleanMesas.length}</Text>
              </View>
              <View style={[styles.sumCard, styles.sumCardDanger]}>
                <Text style={styles.sumLabel}>Fraudulentas</Text>
                <Text style={[styles.sumValue, styles.valueDanger]}>
                  {auditResult.fraudMesas.length}
                </Text>
              </View>
              <View style={[styles.sumCard, auditResult.fraudRate > 0 && styles.sumCardDanger]}>
                <Text style={styles.sumLabel}>% Irregular</Text>
                <Text style={[styles.sumValue, auditResult.fraudRate > 0 && styles.valueDanger]}>
                  {auditResult.fraudRate.toFixed(1)}%
                </Text>
              </View>
            </View>
          </>
        )}

        {/* Botón de auditoría */}
        {mesas.length > 0 && (
          <TouchableOpacity
            style={auditBtnStyle}
            onPress={handleAudit}
            disabled={auditing || mesas.length === 0}
          >
            <Text style={styles.auditBtnText}>{auditBtnLabel}</Text>
          </TouchableOpacity>
        )}

        {/* Log de auditoría */}
        {logs.length > 0 && (
          <>
            <Text style={styles.sectionLabel}>LOG DE AUDITORÍA FORENSE</Text>
            <View style={styles.logPanel}>
              {logs.map((entry, i) => <LogLine key={i} entry={entry} />)}
            </View>
          </>
        )}

        {/* Veredicto */}
        {auditResult && auditResult.fraudMesas.length > 0 && (
          <View style={styles.verdictBox}>
            <Text style={styles.verdictTitle}>⚠ INTEGRIDAD ELECTORAL COMPROMETIDA</Text>
            <Text style={styles.verdictBody}>
              {auditResult.fraudMesas.length} mesa(s) con votos que superan el censo registrado.
              {'\n'}Votos irregulares totales: {auditResult.totalExcess}.
              {'\n'}Notificando al MOE y Procuraduría General…
            </Text>
          </View>
        )}

        {/* SQL hint */}
        <Text style={styles.sectionLabel}>CONSULTA SQL</Text>
        <View style={styles.sqlBlock}>
          <Text style={styles.sqlText}>
            <Text style={styles.sqlKw}>SELECT </Text>
            <Text style={styles.sqlTbl}>e.*, p.registered_voters{'\n'}</Text>
            <Text style={styles.sqlKw}>FROM </Text>
            <Text style={styles.sqlTbl}>e14_forms </Text>
            <Text style={styles.sqlText}>e{'\n'}</Text>
            <Text style={styles.sqlKw}>JOIN </Text>
            <Text style={styles.sqlTbl}>polling_tables </Text>
            <Text style={styles.sqlText}>p{'\n'}</Text>
            <Text style={styles.sqlText}>  </Text>
            <Text style={styles.sqlKw}>ON </Text>
            <Text style={styles.sqlText}>e.table_id = p.table_number</Text>
          </Text>
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}

// ─── PALETA DE COLORES ────────────────────────────────────────────────────────

const BLUE_50  = '#E6F1FB';
const BLUE_100 = '#B5D4F4';
const BLUE_200 = '#85B7EB';
const BLUE_400 = '#378ADD';
const BLUE_600 = '#185FA5';
const BLUE_800 = '#0C447C';
const BLUE_900 = '#042C53';

const RED_50   = '#FCEBEB';
const RED_100  = '#F7C1C1';
const RED_400  = '#E24B4A';
const RED_600  = '#A32D2D';
const RED_800  = '#791F1F';

const GREEN_50  = '#EAF3DE';
const GREEN_400 = '#639922';
const GREEN_600 = '#3B6D11';

const AMBER_400 = '#BA7517';

const GRAY_50  = '#F1EFE8';
const GRAY_100 = '#D3D1C7';
const GRAY_600 = '#5F5E5A';

const BG    = '#FFFFFF';
const BG2   = '#F5F7FA';
const MONO  = 'monospace';

// ─── ESTILOS ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: BG,
  },
  scanLine: {
    position: 'absolute',
    left: 0, right: 0,
    height: 1,
    backgroundColor: 'rgba(55,138,221,0.06)',
    zIndex: 10,
  },

  // Topbar
  topbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: BLUE_900,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  topbarTitle: {
    fontFamily: MONO, fontSize: 12, fontWeight: '700',
    color: '#FFFFFF', letterSpacing: 1.5,
  },
  topbarRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  statusDot: {
    width: 7, height: 7, borderRadius: 4,
    backgroundColor: '#4ade80',
  },
  clock: {
    fontFamily: MONO, fontSize: 11, color: BLUE_200,
  },

  // Subbar
  subbar: {
    backgroundColor: BLUE_800,
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: BLUE_600,
  },
  subbarText: {
    fontFamily: MONO, fontSize: 9,
    color: BLUE_100, letterSpacing: 0.8,
  },

  // Body
  body: { flex: 1, paddingHorizontal: 14 },

  sectionLabel: {
    fontFamily: MONO, fontSize: 9,
    color: GRAY_600, letterSpacing: 1.5,
    marginTop: 20, marginBottom: 8,
    paddingBottom: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: GRAY_100,
  },

  // Conexión
  connStatus: {
    borderLeftWidth: 3,
    borderLeftColor: BLUE_400,
    backgroundColor: BG2,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 4,
    marginBottom: 10,
  },
  connOk:    { borderLeftColor: GREEN_400 },
  connError: { borderLeftColor: RED_400 },
  connText: {
    fontFamily: MONO, fontSize: 10, color: GRAY_600,
  },

  // Botones
  btnRow: { flexDirection: 'row', gap: 8, marginBottom: 4 },
  btnPrimary: {
    flex: 1,
    backgroundColor: BLUE_600,
    paddingVertical: 9,
    borderRadius: 6,
    alignItems: 'center',
  },
  btnPrimaryText: {
    fontFamily: MONO, fontSize: 11, color: '#FFFFFF',
    fontWeight: '500', letterSpacing: 0.5,
  },
  btnSecondary: {
    flex: 1,
    borderWidth: 1, borderColor: BLUE_200,
    paddingVertical: 9,
    borderRadius: 6,
    alignItems: 'center',
    backgroundColor: BG,
  },
  btnSecondaryText: {
    fontFamily: MONO, fontSize: 11, color: BLUE_600,
    fontWeight: '500',
  },
  btnDisabled: { opacity: 0.5 },

  // Mesa card
  mesaCard: {
    backgroundColor: BG,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: GRAY_100,
    borderLeftWidth: 3,
    borderRadius: 6,
    padding: 12,
    marginBottom: 8,
  },
  mesaOk:    { borderLeftColor: GREEN_400 },
  mesaFraud: { borderLeftColor: RED_400 },

  mesaHead: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', marginBottom: 8,
  },
  mesaId: {
    fontFamily: MONO, fontSize: 12, fontWeight: '500',
    color: BLUE_800,
  },

  badge: {
    paddingHorizontal: 10, paddingVertical: 3,
    borderRadius: 100,
  },
  badgeOk:        { backgroundColor: GREEN_50 },
  badgeFraud:     { backgroundColor: RED_50 },
  badgeText:      { fontFamily: MONO, fontSize: 9, fontWeight: '500' },
  badgeOkText:    { color: GREEN_600 },
  badgeFraudText: { color: RED_600 },

  statsRow: {
    flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginBottom: 6,
  },
  chip: {
    flexDirection: 'row',
    backgroundColor: BG2,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: GRAY_100,
    borderRadius: 5,
    paddingHorizontal: 7, paddingVertical: 3,
  },
  chipLabel: { fontFamily: MONO, fontSize: 9, color: GRAY_600 },
  chipValue: { fontFamily: MONO, fontSize: 9, color: BLUE_600, fontWeight: '500' },
  chipDanger: { color: RED_400 },

  excessTag: {
    fontFamily: MONO, fontSize: 9, color: RED_600,
    marginBottom: 5,
  },

  barWrap: {
    height: 3, backgroundColor: GRAY_100,
    borderRadius: 2, overflow: 'hidden',
  },
  barFill:  { height: 3, borderRadius: 2 },
  barOk:    { backgroundColor: GREEN_400 },
  barFraud: { backgroundColor: RED_400 },

  // Summary
  summaryGrid: {
    flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 4,
  },
  sumCard: {
    flex: 1, minWidth: '45%',
    backgroundColor: BG2,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: GRAY_100,
    borderTopWidth: 2,
    borderTopColor: BLUE_200,
    borderRadius: 6,
    padding: 12,
  },
  sumCardDanger: { borderTopColor: RED_400 },
  sumLabel: {
    fontFamily: MONO, fontSize: 9, color: GRAY_600,
    letterSpacing: 0.8, marginBottom: 4,
  },
  sumValue: {
    fontFamily: MONO, fontSize: 22, fontWeight: '500',
    color: BLUE_800,
  },
  valueDanger: { color: RED_400 },

  // Botón auditoría
  auditBtn: {
    backgroundColor: BLUE_600,
    paddingVertical: 14,
    borderRadius: 6,
    alignItems: 'center',
    marginTop: 16,
  },
  auditBtnRunning: { backgroundColor: AMBER_400 },
  auditBtnDanger:  { backgroundColor: RED_600 },
  auditBtnText: {
    fontFamily: MONO, fontSize: 13, fontWeight: '700',
    color: '#FFFFFF', letterSpacing: 2,
  },

  // Log
  logPanel: {
    backgroundColor: BLUE_900,
    borderRadius: 6,
    padding: 12,
    marginBottom: 8,
  },
  logText: {
    fontFamily: MONO, fontSize: 10, marginBottom: 3,
  },

  // Veredicto
  verdictBox: {
    borderLeftWidth: 4,
    borderLeftColor: RED_400,
    backgroundColor: RED_50,
    borderRadius: 4,
    padding: 14,
    marginTop: 8,
  },
  verdictTitle: {
    fontFamily: MONO, fontSize: 12, fontWeight: '700',
    color: RED_600, letterSpacing: 1,
    marginBottom: 6,
  },
  verdictBody: {
    fontFamily: MONO, fontSize: 10,
    color: RED_800, lineHeight: 16,
  },

  // SQL
  sqlBlock: {
    backgroundColor: BG2,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: GRAY_100,
    borderRadius: 6,
    padding: 12,
    marginBottom: 8,
  },
  sqlText:  { fontFamily: MONO, fontSize: 10, color: GRAY_600, lineHeight: 18 },
  sqlKw:    { color: BLUE_400, fontWeight: '500' },
  sqlTbl:   { color: BLUE_800 },
});

// ─── REGISTRO ─────────────────────────────────────────────────────────────────
AppRegistry.registerComponent('main', () => App);