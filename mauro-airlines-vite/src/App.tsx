
import React, { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Plane, Bell, Settings2, Search, Globe2, MapPin, Calendar, Clock, Luggage, Filter, AlertCircle, Info, ArrowDownWideNarrow, Link as LinkIcon } from "lucide-react";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";

export type MauroFlight = {
  id: string;
  provider: string;
  deepLink?: string;
  price: number;
  currency: string;
  origin: string;
  destination: string;
  destinationCity?: string;
  destinationCountry?: string;
  departure: string;
  return?: string;
  durationHours?: number;
  stops?: number;
  baggageIncluded?: boolean;
  airlineCodes?: string[];
};

export type SearchParams = {
  origins: string[];
  dateRange: { earliest: string; latest: string; minStayNights: number; maxStayNights?: number };
  regions: string[];
  maxStops?: number;
  baggage?: "any" | "carry" | "checked";
  departWindow?: { start?: string; end?: string };
  returnWindow?: { start?: string; end?: string };
  excludeAirports?: string[];
  excludeCarriers?: string[];
  requireBaggageIncluded?: boolean;
};

const DEFAULT_ORIGINS = ["YYZ", "YTZ", "YUL", "YOW", "DTW"];

const REGION_PRESETS: Record<string, { label: string; countries: string[] }> = {
  brazil: { label: "Brazil", countries: ["BR"] },
  portugal: { label: "Portugal", countries: ["PT"] },
  ireland: { label: "Ireland", countries: ["IE"] },
  france: { label: "France", countries: ["FR"] },
  japan: { label: "Japan", countries: ["JP"] },
  china: { label: "China", countries: ["CN"] },
  korea: { label: "South Korea", countries: ["KR"] },
  caribbean: { label: "Caribbean", countries: ["DO","CU","JM","TT","BS","AG","BB","GP","MQ","GD","KN","LC","VC","HT","AW","CW","SX","VI","PR"] },
  south_america: { label: "South America", countries: ["AR","BO","BR","CL","CO","EC","GF","GY","PE","PY","SR","UY","VE"] },
  europe_select: { label: "Portugal, Ireland, France", countries: ["PT","IE","FR"] },
  east_asia: { label: "Japan, China, Korea", countries: ["JP","CN","KR"] },
};

const PRICE_RULES = {
  recife: 800,
  sao_paulo: 550,
  east_asia: 900,
  south_america: 500,
  caribbean: 300,
};

const RULE_OTHER_FALLBACK = 450;

const DEST_META: Record<string, { lat: number; lon: number }> = {
  REC: { lat: -8.0476, lon: -34.8770 },
  GRU: { lat: -23.4356, lon: -46.4731 },
  LIS: { lat: 38.7742, lon: -9.1342 },
  NRT: { lat: 35.773, lon: 140.387 },
  SDQ: { lat: 18.430, lon: -69.676 },
};

const MOCK_HISTORY: Record<string, Array<{ date: string; price: number }>> = {
  "YYZ-REC": [
    { date: "2025-06-01", price: 980 },
    { date: "2025-06-15", price: 920 },
    { date: "2025-07-01", price: 870 },
    { date: "2025-07-15", price: 820 },
    { date: "2025-08-01", price: 880 },
    { date: "2025-08-15", price: 760 },
  ],
  "YUL-GRU": [
    { date: "2025-06-05", price: 690 },
    { date: "2025-06-20", price: 640 },
    { date: "2025-07-10", price: 610 },
    { date: "2025-07-25", price: 560 },
    { date: "2025-08-20", price: 540 },
  ],
  "DTW-LIS": [
    { date: "2025-06-02", price: 650 },
    { date: "2025-06-18", price: 620 },
    { date: "2025-07-06", price: 590 },
    { date: "2025-07-22", price: 560 },
    { date: "2025-08-12", price: 520 },
  ],
  "YYZ-NRT": [
    { date: "2025-06-09", price: 1150 },
    { date: "2025-06-28", price: 1090 },
    { date: "2025-07-17", price: 1040 },
    { date: "2025-08-03", price: 980 },
  ],
};

function median(nums: number[]): number {
  if (nums.length === 0) return NaN;
  const s = [...nums].sort((a,b)=>a-b);
  const mid = Math.floor(s.length/2);
  return s.length % 2 ? s[mid] : (s[mid-1]+s[mid])/2;
}
function getHistoryKey(f: MauroFlight) { return `${f.origin}-${f.destination}`.toUpperCase(); }
function getHistoryForFlight(f: MauroFlight) { return MOCK_HISTORY[getHistoryKey(f)] || []; }
function computeOtherThreshold(f: MauroFlight): number {
  const hist = getHistoryForFlight(f);
  if (hist.length >= 3) {
    const m = median(hist.map(h=>h.price));
    if (isFinite(m)) return Math.round(m * 0.6);
  }
  return RULE_OTHER_FALLBACK;
}

async function demoProvider(params: SearchParams): Promise<MauroFlight[]> {
  const demo: MauroFlight[] = [
    { id: "demo-br-recife", provider: "demo", deepLink: "https://www.kiwi.com/", price: 745, currency: "CAD", origin: params.origins[0] || "YYZ", destination: "REC", destinationCity: "Recife", destinationCountry: "BR", departure: new Date(Date.now() + 1000 * 60 * 60 * 24 * 21).toISOString(), return: new Date(Date.now() + 1000 * 60 * 60 * 24 * 21 + 1000 * 60 * 60 * 24 * 16).toISOString(), durationHours: 18, stops: 1, baggageIncluded: false, airlineCodes: ["CM", "AD"] },
    { id: "demo-br-sao-paulo", provider: "demo", deepLink: "https://www.skyscanner.ca/", price: 529, currency: "CAD", origin: "YUL", destination: "GRU", destinationCity: "São Paulo", destinationCountry: "BR", departure: new Date(Date.now() + 1000 * 60 * 60 * 24 * 34).toISOString(), return: new Date(Date.now() + 1000 * 60 * 60 * 24 * 34 + 1000 * 60 * 60 * 24 * 15).toISOString(), durationHours: 16.5, stops: 1, baggageIncluded: true, airlineCodes: ["AC"] },
    { id: "demo-eu-lisbon", provider: "demo", deepLink: "https://www.flytap.com/", price: 458, currency: "CAD", origin: "DTW", destination: "LIS", destinationCity: "Lisbon", destinationCountry: "PT", departure: new Date(Date.now() + 1000 * 60 * 60 * 24 * 40).toISOString(), return: new Date(Date.now() + 1000 * 60 * 60 * 24 * 40 + 1000 * 60 * 60 * 24 * 14).toISOString(), durationHours: 17.4, stops: 0, baggageIncluded: false, airlineCodes: ["TP"] },
    { id: "demo-asia-tokyo", provider: "demo", deepLink: "https://www.kiwi.com/", price: 899, currency: "CAD", origin: "YYZ", destination: "NRT", destinationCity: "Tokyo", destinationCountry: "JP", departure: new Date(Date.now() + 1000 * 60 * 60 * 24 * 52).toISOString(), return: new Date(Date.now() + 1000 * 60 * 60 * 24 * 52 + 1000 * 60 * 60 * 24 * 15).toISOString(), durationHours: 25, stops: 1, baggageIncluded: false, airlineCodes: ["AA", "JL"] },
    { id: "demo-caribbean-sdq", provider: "demo", deepLink: "https://www.arajet.com/", price: 248, currency: "CAD", origin: "YOW", destination: "SDQ", destinationCity: "Santo Domingo", destinationCountry: "DO", departure: new Date(Date.now() + 1000 * 60 * 60 * 24 * 18).toISOString(), return: new Date(Date.now() + 1000 * 60 * 60 * 24 * 18 + 1000 * 60 * 60 * 24 * 10).toISOString(), durationHours: 10.5, stops: 0, baggageIncluded: false, airlineCodes: ["DM"] },
  ];
  return demo.filter((f) => (params.maxStops == null ? true : (f.stops ?? 0) <= params.maxStops));
}

function qualifiesAsDeal(f: MauroFlight): { ok: boolean; reason: string } {
  const d = (f.destination || "").toUpperCase();
  const price = f.price;
  const cc = (f.destinationCountry || "").toUpperCase();

  if (d === "REC") return { ok: price <= PRICE_RULES.recife, reason: `Recife ≤ $${PRICE_RULES.recife}` };
  if (d === "GRU" || d === "CGH" || d === "VCP") return { ok: price <= PRICE_RULES.sao_paulo, reason: `São Paulo ≤ $${PRICE_RULES.sao_paulo}` };
  if (["JP", "CN", "KR"].includes(cc)) return { ok: price <= PRICE_RULES.east_asia, reason: `Ásia (JP/CN/KR) ≤ $${PRICE_RULES.east_asia}` };
  if (["AR","BO","BR","CL","CO","EC","GF","GY","PE","PY","SR","UY","VE"].includes(cc)) return { ok: price <= PRICE_RULES.south_america, reason: `América do Sul ≤ $${PRICE_RULES.south_america}` };
  if (["DO","CU","JM","TT","BS","AG","BB","GP","MQ","GD","KN","LC","VC","HT","AW","CW","SX","VI","PR"].includes(cc)) return { ok: price <= PRICE_RULES.caribbean, reason: `Caribe ≤ $${PRICE_RULES.caribbean}` };
  const thr = computeOtherThreshold(f);
  return { ok: price <= thr, reason: `Muito abaixo do histórico (≤ $${thr})` };
}

function scoreFlight(f: MauroFlight): number {
  const { ok } = qualifiesAsDeal(f);
  let score = 0;
  if (ok) score += 50;
  score += Math.max(0, 400 - Math.min(f.price, 400)) / 8;
  score += 10 - Math.min(f.stops ?? 0, 3) * 3;
  if (f.durationHours) score += Math.max(0, 30 - Math.min(f.durationHours, 30)) / 2;
  if (f.baggageIncluded) score += 4;
  return score;
}

const LS_ALERTS_KEY = "mauro_airlines_alerts";
type PriceAlert = { id: string; createdAt: string; params: SearchParams; note?: string };
function loadAlerts(): PriceAlert[] { try { const raw = localStorage.getItem(LS_ALERTS_KEY); return raw ? JSON.parse(raw) : []; } catch { return []; } }
function saveAlerts(alerts: PriceAlert[]) { localStorage.setItem(LS_ALERTS_KEY, JSON.stringify(alerts)); }

function Label({ children }: { children: React.ReactNode }) { return <div className="text-xs font-medium text-gray-500 mb-1">{children}</div>; }
function Field({ children }: { children: React.ReactNode }) { return <div className="flex flex-col gap-1">{children}</div>; }
function Card({ children }: { children: React.ReactNode }) { return (<div className="rounded-2xl shadow-md border border-gray-100 bg-white p-4 md:p-5">{children}</div>); }
function Badge({ children, tone = "slate" }: { children: React.ReactNode; tone?: "slate"|"green"|"amber"|"red"|"blue" }) {
  const map: Record<string, string> = {
    slate: "bg-slate-100 text-slate-700",
    green: "bg-green-100 text-green-700",
    amber: "bg-amber-100 text-amber-800",
    red: "bg-red-100 text-red-700",
    blue: "bg-blue-100 text-blue-700",
  };
  return <span className={`px-2 py-1 rounded-full text-xs font-semibold ${map[tone]}`}>{children}</span>;
}
function Switch({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button onClick={() => onChange(!checked)} className={`w-11 h-6 rounded-full transition-colors ${checked ? "bg-blue-600" : "bg-gray-300"}`} aria-pressed={checked}>
      <span className={`block w-5 h-5 bg-white rounded-full transform transition-transform translate-y-0.5 ${checked ? "translate-x-6" : "translate-x-0.5"}`} />
    </button>
  );
}
function formatMoney(n: number, currency = "CAD") { return new Intl.NumberFormat("en-CA", { style: "currency", currency }).format(n); }
function dt(d: string) { const date = new Date(d); return date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }); }
function timeOk(dateISO?: string, start?: string, end?: string): boolean { if (!dateISO || (!start && !end)) return true; const hhmm = new Date(dateISO).toTimeString().slice(0,5); if (start && hhmm < start) return false; if (end && hhmm > end) return false; return true; }

export default function App() {
  const [origins, setOrigins] = useState<string[]>(DEFAULT_ORIGINS);
  const [regions, setRegions] = useState<string[]>(["brazil","europe_select","east_asia","caribbean","south_america"]);
  const [maxStops, setMaxStops] = useState<number | undefined>(1);
  const [baggage, setBaggage] = useState<"any"|"carry"|"checked">("any");
  const [minStay, setMinStay] = useState(14);
  const [maxStay, setMaxStay] = useState<number | undefined>(28);
  const [dateEarliest, setDateEarliest] = useState<string>(() => new Date(Date.now() + 1000*60*60*24*14).toISOString().slice(0,10));
  const [dateLatest, setDateLatest] = useState<string>(() => new Date(Date.now() + 1000*60*60*24*90).toISOString().slice(0,10));
  const [departStart, setDepartStart] = useState<string>("");
  const [departEnd, setDepartEnd] = useState<string>("");
  const [returnStart, setReturnStart] = useState<string>("");
  const [returnEnd, setReturnEnd] = useState<string>("");
  const [excludeAirports, setExcludeAirports] = useState<string[]>([]);
  const [excludeCarriers, setExcludeCarriers] = useState<string[]>([]);
  const [requireBaggageIncluded, setRequireBaggageIncluded] = useState<boolean>(false);
  const [loading, setLoading] = useState(false);
  const [flights, setFlights] = useState<MauroFlight[]>([]);
  const [onlyDeals, setOnlyDeals] = useState(true);
  const [alerts, setAlerts] = useState<PriceAlert[]>([]);
  const [sortKey, setSortKey] = useState<"score"|"price"|"duration">("score");

  const params: SearchParams = useMemo(() => ({
    origins,
    dateRange: { earliest: dateEarliest, latest: dateLatest, minStayNights: minStay, maxStayNights: maxStay },
    regions,
    maxStops,
    baggage,
    departWindow: { start: departStart || undefined, end: departEnd || undefined },
    returnWindow: { start: returnStart || undefined, end: returnEnd || undefined },
    excludeAirports,
    excludeCarriers,
    requireBaggageIncluded,
  }), [origins, dateEarliest, dateLatest, minStay, maxStay, regions, maxStops, baggage, departStart, departEnd, returnStart, returnEnd, excludeAirports, excludeCarriers, requireBaggageIncluded]);

  useEffect(() => { setAlerts(loadAlerts()); }, []);

  async function runSearch() {
    setLoading(true);
    try {
      const results = await demoProvider(params);
      setFlights(results);
    } finally { setLoading(false); }
  }
  useEffect(() => { runSearch(); }, []);

  const scored = useMemo(() => {
    const windowOk = (f: MauroFlight) => ( timeOk(f.departure, departStart || undefined, departEnd || undefined) && timeOk(f.return, returnStart || undefined, returnEnd || undefined) );
    const withScore = flights
      .filter(f => windowOk(f))
      .filter(f => !requireBaggageIncluded || !!f.baggageIncluded)
      .filter(f => !excludeAirports.includes((f.destination||'').toUpperCase()))
      .filter(f => {
        if (!excludeCarriers.length) return true;
        const set = new Set((f.airlineCodes||[]).map(c=>c.toUpperCase()));
        return !excludeCarriers.some(c=>set.has(c));
      })
      .filter(f => {
        if (!f.return) return true;
        const nights = Math.max(0, Math.round((new Date(f.return).getTime() - new Date(f.departure).getTime())/ (1000*60*60*24)));
        if (minStay && nights < minStay) return false;
        if (typeof maxStay === 'number' && nights > maxStay) return false;
        return true;
      })
      .map(f => ({ f, s: scoreFlight(f), q: qualifiesAsDeal(f) }));

    let filtered = withScore;
    if (onlyDeals) filtered = filtered.filter(x => x.q.ok);
    if (sortKey === "score") filtered.sort((a,b)=> b.s - a.s);
    if (sortKey === "price") filtered.sort((a,b)=> a.f.price - b.f.price);
    if (sortKey === "duration") filtered.sort((a,b)=> (a.f.durationHours ?? 999) - (b.f.durationHours ?? 999));
    return filtered;
  }, [flights, onlyDeals, sortKey, departStart, departEnd, returnStart, returnEnd, requireBaggageIncluded, excludeAirports, excludeCarriers, minStay, maxStay]);

  function addAlert(note?: string) {
    const alert: PriceAlert = { id: `alert_${Date.now()}`, createdAt: new Date().toISOString(), params, note };
    const next = [alert, ...alerts];
    setAlerts(next);
    saveAlerts(next);
  }
  function removeAlert(id: string) {
    const next = alerts.filter(a => a.id !== id);
    setAlerts(next);
    saveAlerts(next);
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-50 to-white text-slate-900">
      <header className="sticky top-0 z-20 backdrop-blur bg-white/70 border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Plane className="w-6 h-6 text-blue-600"/>
            <h1 className="text-xl md:text-2xl font-bold">Mauro Airlines</h1>
            <Badge tone="blue">Live deal finder</Badge>
          </div>
          <div className="hidden md:flex items-center gap-3 text-sm">
            <Globe2 className="w-4 h-4"/>
            <span>CAD • Origins: YYZ/YTZ, YUL, YOW, DTW</span>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-6 md:py-10 grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 space-y-6">
          <Card>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-semibold flex items-center gap-2"><Search className="w-5 h-5"/>Busca</h2>
              <button onClick={runSearch} className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-blue-600 text-white font-medium shadow hover:bg-blue-700">
                <Search className="w-4 h-4"/> Buscar
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field>
                <Label><MapPin className="inline w-4 h-4 mr-1"/>Aeroportos de saída</Label>
                <input className="w-full px-3 py-2 border rounded-xl" value={origins.join(",")} onChange={(e)=> setOrigins(e.target.value.split(",").map(s=>s.trim().toUpperCase()).filter(Boolean))} placeholder="YYZ,YTZ,YUL,YOW,DTW" />
                <div className="text-xs text-slate-500">Separe por vírgulas (IATA)</div>
              </Field>
              <Field>
                <Label><Filter className="inline w-4 h-4 mr-1"/>Paradas (máx.)</Label>
                <select className="px-3 py-2 border rounded-xl" value={String(maxStops ?? "")} onChange={(e)=> setMaxStops(e.target.value === "" ? undefined : Number(e.target.value))}>
                  <option value="">Qualquer</option>
                  <option value="0">Direto</option>
                  <option value="1">Até 1</option>
                  <option value="2">Até 2</option>
                </select>
              </Field>
              <Field>
                <Label><Calendar className="inline w-4 h-4 mr-1"/>Datas (janela)</Label>
                <div className="flex gap-2">
                  <input type="date" className="px-3 py-2 border rounded-xl w-full" value={dateEarliest} onChange={(e)=> setDateEarliest(e.target.value)} />
                  <input type="date" className="px-3 py-2 border rounded-xl w-full" value={dateLatest} onChange={(e)=> setDateLatest(e.target.value)} />
                </div>
                <div className="text-xs text-slate-500">Partida entre as duas datas</div>
              </Field>
              <Field>
                <Label><Clock className="inline w-4 h-4 mr-1"/>Estadia mínima/máxima (noites)</Label>
                <div className="flex gap-2">
                  <input type="number" min={2} className="px-3 py-2 border rounded-xl w-full" value={minStay} onChange={(e)=> setMinStay(Number(e.target.value||14))} />
                  <input type="number" min={2} className="px-3 py-2 border rounded-xl w-full" value={maxStay ?? ''} onChange={(e)=> setMaxStay(e.target.value===''? undefined : Number(e.target.value))} placeholder="máx" />
                </div>
              </Field>
              <Field>
                <Label>Janela de horário (ida)</Label>
                <div className="flex gap-2">
                  <input type="time" className="px-3 py-2 border rounded-xl w-full" value={departStart} onChange={(e)=> setDepartStart(e.target.value)} />
                  <input type="time" className="px-3 py-2 border rounded-xl w-full" value={departEnd} onChange={(e)=> setDepartEnd(e.target.value)} />
                </div>
              </Field>
              <Field>
                <Label>Janela de horário (volta)</Label>
                <div className="flex gap-2">
                  <input type="time" className="px-3 py-2 border rounded-xl w-full" value={returnStart} onChange={(e)=> setReturnStart(e.target.value)} />
                  <input type="time" className="px-3 py-2 border rounded-xl w-full" value={returnEnd} onChange={(e)=> setReturnEnd(e.target.value)} />
                </div>
              </Field>
              <Field>
                <Label><Luggage className="inline w-4 h-4 mr-1"/>Bagagem</Label>
                <select className="px-3 py-2 border rounded-xl" value={baggage} onChange={(e)=> setBaggage(e.target.value as any)}>
                  <option value="any">Qualquer</option>
                  <option value="carry">Apenas mão</option>
                  <option value="checked">Inclui despachada</option>
                </select>
                <label className="mt-1 flex items-center gap-2 text-xs"><input type="checkbox" checked={requireBaggageIncluded} onChange={(e)=> setRequireBaggageIncluded(e.target.checked)} />Obrigar bagagem incluída</label>
              </Field>
              <Field>
                <Label>Excluir aeroportos (IATA)</Label>
                <input className="px-3 py-2 border rounded-xl" value={excludeAirports.join(',')} onChange={(e)=> setExcludeAirports(e.target.value.split(',').map(s=>s.trim().toUpperCase()).filter(Boolean))} placeholder="ex.: EWR,PTP" />
              </Field>
              <Field>
                <Label>Excluir companhias (códigos)</Label>
                <input className="px-3 py-2 border rounded-xl" value={excludeCarriers.join(',')} onChange={(e)=> setExcludeCarriers(e.target.value.split(',').map(s=>s.trim().toUpperCase()).filter(Boolean))} placeholder="ex.: FR, WN" />
              </Field>
              <Field>
                <Label>Regiões favoritas</Label>
                <div className="grid grid-cols-2 gap-2">
                  {Object.entries(REGION_PRESETS).map(([slug, meta]) => (
                    <label key={slug} className="flex items-center gap-2 text-sm">
                      <input type="checkbox" checked={regions.includes(slug)} onChange={(e)=> setRegions(e.target.checked ? [...regions, slug] : regions.filter(r=>r!==slug))} />
                      {meta.label}
                    </label>
                  ))}
                </div>
              </Field>
            </div>
            <div className="mt-4 flex items-center justify-between">
              <label className="flex items-center gap-3 text-sm">
                <Switch checked={onlyDeals} onChange={setOnlyDeals} />
                Mostrar apenas ofertas que batem as regras de preço
              </label>
              <div className="flex items-center gap-2 text-sm">
                <ArrowDownWideNarrow className="w-4 h-4"/>
                <select className="px-2 py-1 border rounded-lg" value={sortKey} onChange={(e)=> setSortKey(e.target.value as any)}>
                  <option value="score">Relevância</option>
                  <option value="price">Menor preço</option>
                  <option value="duration">Menor duração</option>
                </select>
              </div>
            </div>
          </Card>

          <Card>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-semibold flex items-center gap-2"><Bell className="w-5 h-5"/>Alertas de preço</h2>
              <button onClick={()=> addAlert("Auto-criado a partir dos filtros atuais")} className="px-3 py-2 rounded-xl bg-amber-500 text-white font-medium shadow hover:bg-amber-600">
                Criar alerta
              </button>
            </div>
            {alerts.length === 0 ? (
              <div className="text-sm text-slate-600">Você ainda não tem alertas. Crie um para ser avisado quando surgir uma oferta que atenda seus critérios.</div>
            ) : (
              <div className="space-y-3">
                {alerts.map(a => (
                  <div key={a.id} className="flex items-start justify-between gap-3 border rounded-xl p-3">
                    <div>
                      <div className="text-sm font-semibold">Alerta • {new Date(a.createdAt).toLocaleString()}</div>
                      <div className="text-xs text-slate-600">Origens: {a.params.origins.join(", ")} • Mín. {a.params.dateRange.minStayNights} noites • Paradas: {a.params.maxStops ?? "qualquer"}</div>
                      {a.note && <div className="text-xs mt-1">{a.note}</div>}
                    </div>
                    <button onClick={()=> removeAlert(a.id)} className="text-xs text-red-600 hover:underline">Remover</button>
                  </div>
                ))}
              </div>
            )}
            <div className="mt-3 text-xs text-slate-500 flex gap-2"><Info className="w-4 h-4"/>Os alertas são salvos localmente neste dispositivo. Para alertas por e‑mail/WhatsApp, será preciso um backend.</div>
          </Card>

          <Card>
            <h2 className="text-lg font-semibold mb-3 flex items-center gap-2"><Settings2 className="w-5 h-5"/>Regras de preço (CAD)</h2>
            <ul className="space-y-2 text-sm">
              <li>Recife ≤ {formatMoney(PRICE_RULES.recife)}</li>
              <li>São Paulo ≤ {formatMoney(PRICE_RULES.sao_paulo)}</li>
              <li>Ásia (Japão/China/Coreia) ≤ {formatMoney(PRICE_RULES.east_asia)}</li>
              <li>América do Sul (geral) ≤ {formatMoney(PRICE_RULES.south_america)}</li>
              <li>Caribe ≤ {formatMoney(PRICE_RULES.caribbean)}</li>
              <li>Outros: 40% abaixo da mediana histórica (ou ≤ {formatMoney(RULE_OTHER_FALLBACK)} sem histórico)</li>
            </ul>
          </Card>
        </div>

        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Resultados</h2>
            {loading ? <div className="text-sm">Buscando ofertas…</div> : <div className="text-sm text-slate-600">{scored.length} oferta(s)</div>}
          </div>

          {scored.length === 0 && !loading && (
            <Card>
              <div className="flex items-center gap-3 text-amber-700"><AlertCircle className="w-5 h-5"/>Nenhuma oferta encontrou suas regras. Tente ampliar as datas, permitir 1 parada, ou incluir mais regiões.</div>
            </Card>
          )}

          {scored.map(({ f, s, q }) => (
            <motion.div key={f.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
              <Card>
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <Badge tone={q.ok ? "green" : "slate"}>{q.ok ? "Barato" : "Preço normal"}</Badge>
                    <div className="text-sm text-slate-600">{q.reason}</div>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <span className="text-slate-500">Ordenado por</span>
                    <select className="px-2 py-1 border rounded-lg" value={sortKey} onChange={(e)=> setSortKey(e.target.value as any)}>
                      <option value="score">Relevância</option>
                      <option value="price">Menor preço</option>
                      <option value="duration">Menor duração</option>
                    </select>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-1 md:grid-cols-5 gap-4">
                  <div className="md:col-span-2">
                    <div className="text-2xl font-bold">{formatMoney(f.price, f.currency)}</div>
                    <div className="text-sm text-slate-600">{f.origin} → {f.destination} ({f.destinationCity ?? f.destination})</div>
                    <div className="text-xs text-slate-500">{dt(f.departure)} → {f.return ? dt(f.return) : "(one‑way)"}</div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <Badge tone="slate">{f.stops === 0 ? "Direto" : `${f.stops} parada(s)`}</Badge>
                      {typeof f.durationHours === "number" && <Badge tone="slate">{f.durationHours.toFixed(1)}h total</Badge>}
                      {f.baggageIncluded && <Badge tone="blue">Bagagem incluída</Badge>}
                      {f.airlineCodes && f.airlineCodes.length > 0 && <Badge tone="slate">{f.airlineCodes.join("/")}</Badge>}
                      <Badge tone="amber">Score {s.toFixed(1)}</Badge>
                    </div>
                  </div>
                  <div className="md:col-span-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="h-40 overflow-hidden rounded-xl border">
                      {DEST_META[f.destination] ? (
                        <iframe
                          title={`map-${f.destination}`}
                          className="w-full h-full"
                          src={`https://www.openstreetmap.org/export/embed.html?bbox=${DEST_META[f.destination].lon-0.6}%2C${DEST_META[f.destination].lat-0.4}%2C${DEST_META[f.destination].lon+0.6}%2C${DEST_META[f.destination].lat+0.4}&layer=mapnik&marker=${DEST_META[f.destination].lat}%2C${DEST_META[f.destination].lon}`}
                        />
                      ) : (
                        <div className="flex items-center justify-center h-full text-xs text-slate-500">Mapa indisponível</div>
                      )}
                    </div>
                    <div className="h-40">
                      {getHistoryForFlight(f).length ? (
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={getHistoryForFlight(f)} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                            <YAxis tick={{ fontSize: 10 }} />
                            <Tooltip />
                            <Line type="monotone" dataKey="price" dot={false} />
                          </LineChart>
                        </ResponsiveContainer>
                      ) : (
                        <div className="flex items-center justify-center h-full text-xs text-slate-500">Sem histórico</div>
                      )}
                    </div>
                    <div className="sm:col-span-2 flex items-center md:justify-end gap-3">
                      {f.deepLink && (
                        <a href={f.deepLink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border font-medium hover:bg-slate-50">
                          <LinkIcon className="w-4 h-4"/>Ver oferta
                        </a>
                      )}
                      <button onClick={()=> addAlert(`Rastrear rota ${f.origin}-${f.destination}`)} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-green-600 text-white font-semibold shadow hover:bg-green-700">
                        <Bell className="w-4 h-4"/>Rastrear preço
                      </button>
                    </div>
                  </div>
                </div>
              </Card>
            </motion.div>
          ))}

          <Card>
            <h2 className="text-lg font-semibold mb-3">Rotas rápidas</h2>
            <div className="flex flex-wrap gap-2">
              {[
                { label: "YYZ↔REC", o: "YYZ", d: "REC", region: "brazil" },
                { label: "YUL↔GRU", o: "YUL", d: "GRU", region: "brazil" },
                { label: "DTW↔LIS", o: "DTW", d: "LIS", region: "portugal" },
                { label: "YYZ↔NRT", o: "YYZ", d: "NRT", region: "east_asia" },
              ].map((r)=> (
                <button key={r.label} onClick={()=>{
                  setOrigins([r.o]);
                  if (!regions.includes(r.region)) setRegions([...regions, r.region]);
                  const start = new Date(Date.now() + 1000*60*60*24*14).toISOString().slice(0,10);
                  const end = new Date(Date.now() + 1000*60*60*24*75).toISOString().slice(0,10);
                  setDateEarliest(start);
                  setDateLatest(end);
                  setMaxStops(1);
                  setOnlyDeals(true);
                  runSearch();
                }} className="px-3 py-2 rounded-xl border bg-white hover:bg-slate-50 text-sm">
                  {r.label}
                </button>
              ))}
            </div>
          </Card>

          <Card>
            <div className="text-xs text-slate-500 leading-relaxed">
              <p className="mb-2 font-semibold">Como transformar em site “de verdade”:</p>
              <ul className="list-disc ml-5 space-y-1">
                <li>Conectar APIs (Kiwi/Amadeus/Duffel etc.) via rotas /api (backend serverless).</li>
                <li>Guardar histórico em um banco (Vercel Postgres/Supabase) para gráficos.</li>
                <li>Agendar cron para alertas por e‑mail/WhatsApp.</li>
              </ul>
            </div>
          </Card>
        </div>
      </main>

      <footer className="max-w-6xl mx-auto px-4 pb-10 pt-2 text-xs text-slate-500">
        <div>© {new Date().getFullYear()} Mauro Airlines • Protótipo estático (sem backend).</div>
      </footer>
    </div>
  );
}
