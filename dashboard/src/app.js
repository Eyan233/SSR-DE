import { createScene } from './scene.js';
import { colors, clock, unit, pad, task, route, status, events, center, legPath } from './motion.js';
import {
  PanelLeft,
  Languages,
  CircleHelp,
  Download,
  RotateCcw,
  LayoutDashboard,
  ListChecks,
  ChartNoAxesColumn,
  Play,
  Pause,
  SkipForward,
  Expand,
  Shrink,
  Plus,
  Minus,
  Scan,
  Box,
  Timer,
  Route,
  Activity,
  ClipboardCheck,
  Radio,
  GitBranch,
  PackageOpen,
  PackageCheck,
  ArrowRight,
  ChartGantt,
  ChartSpline,
  ListTree,
  X,
  Info,
  Database,
  ChevronRight,
  TrainFront,
  Check,
  MoveRight,
  Focus,
  ArrowDownToLine,
} from 'lucide';
const $ = (s) => document.querySelector(s);
const all = (s) => [...document.querySelectorAll(s)];
const I = (shape, size = 17, solid = false) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" stroke="currentColor" fill="${solid ? 'currentColor' : 'none'}" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${shape[2]
    .map(
      ([name, attrs]) =>
        '<' +
        name +
        ' ' +
        Object.entries(attrs)
          .map(([k, v]) => k + '="' + v + '"')
          .join(' ') +
        '/>',
    )
    .join('')}</svg>`;
const dictionary = {
  platform: '运输调度仿真平台|Transport Scheduling Simulator',
  config: '仿真配置|Configuration',
  domain: '调度场景|Scenario',
  case: '选择案例|Case',
  method: '求解方法|Solver',
  live: '引擎在线|Engine online',
  error: '无法连接本地求解服务|Local solver unavailable',
  export: '导出结果|Export',
  help: '使用说明|Quick guide',
  side: '折叠或展开侧栏|Toggle sidebar',
  monitor: '仿真工作台|Simulation',
  list: '任务列表|Tasks',
  compare: '方案对比|Compare solvers',
  crane: '天车调度|Cranes',
  rail: '机车调度|Locomotives',
  nearest: '最近取货点|Nearest pickup',
  railReplay: '案例回放|Case replay',
  reloadReplay: '载入回放|Load replay',
  network: '路网|Network',
  junctions: '节点|Nodes',
  segments: '轨段|Tracks',
  stations: '作业站点|Stations',
  carriages: '铁水罐车|Ladle cars',
  trips: '趟次|Trips',
  tripDone: '已完成趟次|Trips completed',
  moveStart: '派车|Dispatch',
  moveDepart: '趟次开始|Trip start',
  moveEnd: '趟次完成|Trip end',
  stop: '作业|Operation',
  pickStop: '挂车|Coupled',
  dropStop: '交车|Delivered',
  visitStop: '到站|At station',
  leaveStop: '摘车|Detached',
  parkStop: '停车|Parked',
  fill_start: '开始装铁|Filling',
  fill_end: '装铁结束|Filled',
  service_start: '开始卸铁|Unloading',
  service_end: '卸铁结束|Unloaded',
  operating: '运行成本 (元)|Cost (CNY)',
  lost: '损失数|Lost loads',
  replayInfo: '案例与路网|Case & network',
  bf: '高炉出铁|Blast furnace',
  il: '进铁线天车|IL crane',
  bfJump: '下次出铁|Next fill',
  ilJump: '下次吊运|Next lift',
  follow0: '跟随 L01|Follow L01',
  follow1: '跟随 L02|Follow L02',
  location: '当前轨段|Current track',
  gap: '直线车距|Centre distance',
  railSummary:
    '目标值 = 运行成本 + 100,000 × 损失数。各方法使用同一案例和随机种子。|Objective = operating cost + 100,000 × lost loads. Methods use the same case and seed.',
  replayGuide:
    '本地仿真回放。选择路网、测试案例和方法，载入回放。可用俯视图核对线路，或跟随机车观察过岔与摘挂。|Local simulation replay. Choose a map, case and method. Use the top view to inspect the network or follow a locomotive through switches and coupling operations.',
  railSource:
    '按原案例的节点、轨段和站点偏移量绘制。L01、L02 对应 Tractor1、Tractor2。车距取车体中心的直线距离，里程按沿轨移动距离累计。高炉、进铁线天车与吊运动作为示意，按案例装卸时间播放。|The furnace and IL crane motions illustrate the recorded service windows. Original nodes, tracks and station offsets. L01 and L02 represent Tractor1 and Tractor2. Separation is measured between vehicle centres. Mileage uses distance along the tracks.',
  extraMap:
    '路网 2 为补充仿真，仅提供三种派工规则。|Map 2 is an additional simulation with three dispatching rules.',
  paperMap:
    '路网 1 使用论文测试集。SSR-DE 使用第 0 组选择器权重。|Map 1 uses the paper test set. SSR-DE uses selector seed 0.',
  defaults: '恢复默认配置|Restore defaults',
  agents: '设备数量|Units',
  tasks: '任务数量|Tasks',
  solve: '运行仿真|Run simulation',
  restart: '重新运行|Run again',
  solving: '求解中…|Solving…',
  about: '合成案例说明|Synthetic cases',
  configInfo: '场景信息|Case details',
  'CR-01': '标准转运|Standard bay',
  'CR-02': '间歇作业|Intermittent',
  'CR-03': '高峰作业|Peak load',
  'RL-01': '铁水运输|Hot metal',
  'RL-02': '间歇到达|Intermittent',
  'RL-03': '密集运输|Peak traffic',
  ssr: 'SSR-DE',
  fifo: 'FIFO · 先到先服务|FIFO · First in',
  edd: 'EDD · 最早交期|EDD · Earliest due',
  spt: 'SPT · 最短作业|SPT · Shortest time',
  complete: '已完成任务|Tasks completed',
  distance: '累计运行距离|Total distance',
  loadRatio: '载货里程占比|Loaded share',
  decisionTime: '平均决策耗时|Mean decision time',
  craneTitle: '天车作业区|Overhead crane bay',
  railTitle: '机车运输区|Rail transfer yard',
  running: '运行中|Running',
  paused: '已暂停|Paused',
  finished: '已结束|Finished',
  iso: '三维视角|3D view',
  front: '正视图|Front view',
  top: '俯视图|Top view',
  expand: '全屏切换|Full screen',
  plus: '放大|Zoom in',
  minus: '缩小|Zoom out',
  fit: '复位视角|Reset view',
  drag: '拖动旋转 · 滚轮缩放|Drag to rotate · Scroll to zoom',
  replay: '回到起点|Rewind',
  play: '播放|Play',
  pause: '暂停|Pause',
  next: '下一事件|Next event',
  progress: '播放进度|Playback position',
  speed: '播放倍速|Playback speed',
  event: '调度事件|Event log',
  all: '全部|All',
  start: '任务分配|Dispatch',
  release: '任务到达|Released',
  pick: '开始装载|Loading',
  depart: '载货出发|In transit',
  drop: '开始卸载|Unloading',
  end: '任务完成|Completed',
  emptyLog: '暂无匹配事件|No matching events',
  allEvents: '查看全部事件|All events',
  gantt: '任务甘特图|Gantt chart',
  trajectory: '天车轨迹图|Crane positions',
  mileage: '累计里程|Mileage',
  decisions: '决策记录|Decisions',
  close: '关闭|Close',
  more: '放大图表|Expand chart',
  id: '任务|Task',
  unit: '设备|Unit',
  time: '时间|Time',
  fromTo: '运输路径|Route',
  startTime: '开始|Start',
  finishTime: '结束|Finish',
  due: '交期|Due',
  state: '状态|Status',
  late: '延误|Delay',
  open: '详情|Details',
  idle: '空闲|Idle',
  waiting: '等待中|Waiting',
  pending: '未到达|Upcoming',
  empty: '空驶|Empty travel',
  load: '装载|Loading',
  travel: '载运|Hauling',
  unload: '卸载|Unloading',
  count: '候选数|Candidates',
  rank: '规则排名|Rule ranks',
  score: '模型评分|Score',
  forecast: '推演代价|Rollout cost',
  cost: '决策耗时|Compute time',
  execute: '执行|Chosen',
  detail: '决策详情|Decision details',
  jump: '定位到此事件|Seek to event',
  current: '当前任务|Current task',
  travelled: '已运行|Travelled',
  separation: '最近车距|Nearest unit',
  duration: '完工时间|Makespan',
  tardiness: '总延误|Tardiness',
  objective: '目标值|Objective',
  apply: '载入方案|Load',
  active: '当前|Active',
  summary:
    '目标值 = 完工时间 + 2 × 总延误（秒）。每种方法使用相同的任务和设备，耗时为本机实测。|Objective = makespan + 2 × total tardiness (s). All methods use identical tasks and units. Decision times are measured locally.',
  intro:
    '案例使用合成任务。天车在同一跨内分区运行，机车沿独立平行线路运送铁水。各区独立派工，设备只对已到达任务做决策。|Tasks are synthetic. Cranes work in separate zones on a shared runway. Locomotives transport hot metal on parallel lines. Each unit selects from released tasks in its own zone.',
  explain:
    'SSR-DE 使用三条规则和合成样本训练的评分模型。天车先筛选再推演，机车先预测再比较。未使用工厂数据或论文实验权重。|SSR-DE uses three rules and a scorer fitted on synthetic samples. Cranes screen before rollouts. Locomotives compare forecast trips. No industrial data or paper checkpoints are used.',
  guide:
    '选择场景、案例与方法，点击运行仿真。首次打开从运行中段预览。点击甘特图或拖动播放条可跳转时间，空格键可暂停。|Choose a scenario, case and solver, then run the simulation. The initial preview begins partway through. Click the chart or drag the timeline to seek. Space toggles playback.',
  guide2:
    '左键旋转，右键平移，滚轮缩放。点击设备标签查看状态，点击事件或任务查看决策。导出包含所有任务和决策的 JSON 文件。|Drag to orbit, right-drag to pan, and scroll to zoom. Select a unit for live status or an event for decision details. Export saves a JSON file with all jobs and decisions.',
  unavailable: '该任务尚未派工|Awaiting dispatch',
  noDecision: '尚无决策|No decisions yet',
  note: '规则排名从 1 开始。未参与评分或推演的候选项以横线表示。|Rule ranks start at 1. A dash denotes a candidate without a score or forecast.',
  railGap: '机车间距|Separation',
  from: '取货|Pickup',
  to: '送达|Delivery',
  loadScene: '场景载入中|Loading scene',
  webgl:
    '当前浏览器无法启用 WebGL 2，请启用硬件加速。|WebGL 2 unavailable. Enable hardware acceleration.',
  line: '线路|Line',
  timeline: '事件时间线|Timeline',
  delay: '按交期排序|By due time',
  seek: '定位|Seek',
  scenario: '合成案例|Synthetic case',
  data: '数据来源|Source',
  clock: '仿真时间|Simulation time',
};
let lang = localStorage.getItem('ssr-lang') === 'en' ? 1 : 0;
const tr = (k) => dictionary[k]?.split('|')[lang] || dictionary[k] || k;
const CH = (zh, en) => (lang ? en : zh);
const cases = {
  'CR-01': [4, 32],
  'CR-02': [3, 24],
  'CR-03': [4, 56],
  'RL-01': [3, 24],
  'RL-02': [2, 16],
  'RL-03': [4, 48],
};
const methods = ['ssr', 'fifo', 'edd', 'spt'];
let catalog = {};
const available = (c) => (catalog[c] ? Object.keys(catalog[c]) : methods);
const railCases = () => Object.keys(catalog).sort();
const railDefault = () => railCases()[0] || 'RL-01';
const eventName = (type) =>
  data?.network
    ? tr({ start: 'moveStart', depart: 'moveDepart', end: 'moveEnd' }[type] || type)
    : tr(type);
let data,
  rail = false,
  model,
  t = 0,
  playing = false,
  rate = 2,
  frame = [],
  log = [],
  selected = 'CR-01',
  method = 'ssr',
  tab = 0,
  filter = 'all',
  view = 'iso',
  loading = false,
  last = -1,
  modal = '',
  modalArg,
  compareData,
  token = 0;
const iconButton = (q, ico, name, sz = 17) => {
  const e = $(q);
  e.title = tr(name);
  e.setAttribute('aria-label', tr(name));
  e.innerHTML = I(ico, sz);
};
function select(q, keys, v, label, fun = tr) {
  let e = $(q);
  e.innerHTML = keys.map((k) => `<option value="${k}">${fun(k)}</option>`).join('');
  e.value = v;
  e.setAttribute('aria-label', tr(label));
}
function config() {
  const trains = selected.startsWith('RL');
  const craneIcon =
    '<svg width="36" height="30" viewBox="0 0 40 32" stroke="currentColor" stroke-width="1.9" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M2 29h10M28 29h10M5 29l3-19h3l-1 19M35 29l-3-19h-3l1 19M3 5h34v5H3zM16 3h8v9h-8zM18 12v5l2 2 2-2v-5m-2 7v2c4 0 3 6 0 6-2 0-3-1-3-2"/></svg>';
  $('.domains').innerHTML = ['crane', 'rail']
    .map(
      (k, i) =>
        `<button class="${trains === !!i ? 'on' : ''}" data-domain="${i}">${i ? I(TrainFront, 29) : craneIcon}${tr(k)}</button>`,
    )
    .join('');
  const replay = catalog[selected];
  const map = selected.slice(0, 3);
  $('#mapInput').hidden = !replay;
  if (replay)
    select(
      '#layoutId',
      [...new Set(railCases().map((k) => k.slice(0, 3)))],
      map,
      'network',
      (k) => CH('路网 ', 'Map ') + k[2],
    );
  if (!available(selected).includes(method)) method = available(selected)[0];
  if (replay)
    select(
      '#caseId',
      railCases().filter((k) => k.startsWith(map)),
      selected,
      'case',
      (k) => CH('案例 ', 'Case ') + k.slice(4),
    );
  else
    select(
      '#caseId',
      Object.keys(cases).filter((k) => k.slice(0, 2) === selected.slice(0, 2)),
      selected,
      'case',
      (k) => k + '  ' + tr(k),
    );
  select('#method', available(selected), method, 'method', (k) =>
    replay && k === 'edd' ? CH('最早期限', 'Earliest deadline') : tr(k),
  );
  $('#summary').innerHTML = replay
    ? `<div>${tr('agents')}<b>2 ${CH('台', 'locos')}</b></div><div>${tr('trips')}<b>${replay[method]}</b></div>`
    : `<div>${tr('agents')}<b>${cases[selected][0]} ${CH('台', trains ? 'locos' : 'cranes')}</b></div><div>${tr('tasks')}<b>${cases[selected][1]} ${CH('个', 'tasks')}</b></div>`;
  $('#run').innerHTML =
    I(Play, 16, true) +
    tr(
      loading
        ? 'solving'
        : replay
          ? 'reloadReplay'
          : selected === data?.case && method === data.method
            ? 'restart'
            : 'solve',
    );
  for (const q of ['#run', '#caseId', '#layoutId', '#method', '.domains button'])
    all(q).forEach((b) => (b.disabled = loading));
}
function language() {
  document.documentElement.lang = lang ? 'en' : 'zh-CN';
  document.title = 'SSR-DE · ' + tr('platform');
  all('[data-t]').forEach((e) => (e.textContent = tr(e.dataset.t)));
  for (const [q, ico, key] of [
    ['#menu', PanelLeft, 'side'],
    ['#help', CircleHelp, 'help'],
    ['#defaults', RotateCcw, 'defaults'],
    ['#expand', Expand, 'expand'],
    ['#reset', RotateCcw, 'replay'],
    ['#next', SkipForward, 'next'],
    ['#close', X, 'close'],
    ['#enlarge', Expand, 'more'],
  ])
    iconButton(q, ico, key, q === '#help' ? 19 : 17);
  $('#lang').innerHTML = I(Languages, 18) + CH('English', '中文');
  $('#export').innerHTML = I(Download, 16) + tr('export');
  $('#info').innerHTML = I(Info, 15) + tr(data?.network ? 'replayInfo' : 'about');
  $('#connection').innerHTML = '<i class="dot"></i>' + tr(data?.network ? 'railReplay' : 'scenario');
  $('nav').innerHTML = [
    ['monitor', LayoutDashboard],
    ['list', ListChecks],
    ['compare', ChartNoAxesColumn],
  ]
    .map(
      ([k, ico]) =>
        `<button data-page="${k}">${I(ico, 19)}${tr(k)}${k === 'list' ? '<small>' + (data?.jobs.length || '') + '</small>' : ''}</button>`,
    )
    .join('');
  config();
  select(
    '#view',
    ['iso', 'top', 'front', ...(data?.network ? ['bf', 'il', 'follow0', 'follow1'] : [])],
    view,
    'iso',
  );
  select(
    '#speed',
    [0.5, 1, 2, 4, 8, 16, 32, 64, ...(data?.network ? [128, 256, 512, 1024] : [])],
    rate,
    'speed',
    (x) => x + '×',
  );
  select(
    '#filter',
    data?.network
      ? ['all', ...new Set(data.timeline.map((e) => e.type))]
      : ['all', 'start', 'release', 'pick', 'depart', 'drop', 'end'],
    filter,
    'event',
    eventName,
  );
  $('#seek').setAttribute('aria-label', tr('progress'));
  $('#tools').innerHTML = [
    [Plus, 'plus'],
    [Minus, 'minus'],
    [Scan, 'fit'],
  ]
    .map(
      ([icon, key]) =>
        `<button title="${tr(key)}" aria-label="${tr(key)}" data-tool="${key}">${I(icon, 18)}</button>`,
    )
    .join('');
  $('.scenehint').textContent = tr('drag');
  worksControls();
  $('#logtitle').innerHTML = I(Radio, 19) + tr('event');
  $('#feedBottom').innerHTML =
    `<button data-page="allEvents">${tr('allEvents')} ${I(ArrowRight, 15)}</button>`;
  if (!data) return;
  $('#sceneName').innerHTML =
    I(Box, 19) +
    tr(rail ? 'railTitle' : 'craneTitle') +
    `<small>${data.case} · ${data.method === 'ssr' ? tr(data.method) : data.method.toUpperCase()}</small>`;
  $('#total').textContent = clock(data.duration);
  $('#stats').innerHTML = [
    [data.network ? 'tripDone' : 'complete', ClipboardCheck],
    ['distance', Route],
    ['loadRatio', Activity],
    [data.network ? 'gap' : 'decisionTime', data.network ? MoveRight : Timer],
  ]
    .map(
      ([key, ico], i) =>
        `<div class="metric" style="--tint:${colors[[0, 1, 3, 2][i]]}"><i>${I(ico, 21)}</i><div><span>${tr(key)}</span><b id="m${i}"></b></div></div>`,
    )
    .join('');
  buildPlot();
  sync(true);
}
const int = (x) => Math.round(x).toLocaleString('en-US');
const sum = (arr, fn) => arr.reduce((v, o) => v + fn(o), 0);
const avg = (arr) => sum(arr, (j) => j.ms) / Math.max(arr.length, 1);
const ms = (v) => v.toFixed(v < 0.1 ? 3 : 2);
function metrics() {
  const current = data.jobs.filter((j) => j.start <= t);
  const done = sum(frame, (m) => m.done),
    dist = sum(frame, (m) => m.metres),
    carried = sum(frame, (m) => m.carried);
  $('#m0').innerHTML = done + '<small> / ' + data.jobs.length + '</small>';
  $('#m1').innerHTML = int(dist) + ' <small>m</small>';
  $('#m2').innerHTML = (dist ? (100 * carried) / dist : 0).toFixed(1) + '<small> %</small>';
  $('#m3').innerHTML = data.network
    ? distance(frame[0], frame[1]).toFixed(1) + ' <small>m</small>'
    : ms(avg(current)) + ' <small>ms</small>';
}
function player() {
  const stage = t >= data.duration ? 'finished' : playing ? 'running' : 'paused';
  $('#state').className = stage;
  $('#state').innerHTML = '<i class="dot"></i>' + tr(stage);
  $('#play').title = tr(playing ? 'pause' : 'play');
  $('#play').setAttribute('aria-label', $('#play').title);
  $('#play').innerHTML = I(playing ? Pause : Play, 16, true);
}
function markersOnPlot() {
  if (tab !== 1 || frame.length !== data.count) return;
  const span = +$('#plot .plotarea').dataset.span;
  all('.plotDot').forEach((e, i) => {
    const val = rail ? frame[i].metres : frame[i].xyz[0] + data.count * 12.5;
    e.style.left = (100 * t) / data.duration + '%';
    e.style.top = 100 - (val / span) * 100 + '%';
  });
}
function showTime() {
  if (tab === 3) updateGaps();
  markersOnPlot();
  $('#clock').textContent = clock(t);
  $('#seek').value = t;
  $('#seek').style.setProperty('--p', (100 * t) / data.duration + '%');
  const cursor = $('#plot .cursor');
  if (cursor) cursor.style.left = (100 * t) / data.duration + '%';
}
const eventInfo = {
  fill_start: [PackageOpen, 2],
  fill_end: [PackageCheck, 2],
  service_start: [ArrowDownToLine, 1],
  service_end: [Check, 1],
  pickStop: [GitBranch, 0],
  dropStop: [PackageCheck, 1],
  leaveStop: [ArrowDownToLine, 3],
  visitStop: [TrainFront, 3],
  start: [GitBranch, 0],
  release: [ListChecks, 3],
  pick: [PackageOpen, 2],
  depart: [MoveRight, 0],
  drop: [ArrowDownToLine, 2],
  end: [Check, 1],
};
function eventRows(entries) {
  return (
    entries
      .map(({ job: j, type, time, site, car, lot, cars }) => {
        const [ico, col] = eventInfo[type] || [TrainFront, 0];
        if (data.network) {
          const text = j
            ? `${unit(j.unit, true)} · ${task(j)}  <em>${site || route(j, true)}</em>`
            : `${site} · ${car} <em>${lot?.split('_').pop() || ''}</em>`;
          return `<button class="event" ${j ? `data-job="${j.id}" data-at="${time}"` : `data-jump="${time}"`}><i style="--tint:${colors[col]}">${I(ico, 15)}</i><span><b>${eventName(type)}</b><time>${clock(time)}</time><small>${text}</small></span></button>`;
        }
        return `<button class="event" data-job="${j.id}" data-at="${time}"><i style="--tint:${colors[col]}">${I(ico, 15)}</i><span><b>${tr(type)}</b><time>${clock(time)}</time><small>${unit(j.unit, rail)} · ${task(j)} <em>${route(j, rail)}</em></small></span></button>`;
      })
      .join('') || `<div class="empty">${tr('emptyLog')}</div>`
  );
}
let lastEvent, latestMove;
function feed(force) {
  const entries = log.filter((e) => e.time <= t && (filter === 'all' || filter === e.type));
  if (force || lastEvent !== entries[0]) {
    lastEvent = entries[0];
    $('#events').innerHTML = eventRows(entries.slice(0, 32));
    $('#events').scrollTop = 0;
  }
  const move = data.jobs.findLast((j) => j.start <= t);
  if (tab === 2 && (force || latestMove !== move)) {
    latestMove = move;
    decisions();
  }
}
function sync(force = false) {
  if (!data) return;
  frame = status(data, t);
  if (force || last !== Math.floor(t) || t === data.duration) {
    metrics();
    feed(force);
    last = Math.floor(t);
    if (modal === 'device') unitDetail(modalArg);
    if (tab === 1 && rail) updateDistance();
  }
  if (force) player();
  showTime();
}
function seek(x, run = playing) {
  if (!data) return;
  t = Math.max(0, Math.min(data.duration, x));
  playing = run && t < data.duration;
  sync(true);
}
function toggle() {
  if (data) seek(t === data.duration ? 0 : t, !playing);
}
function alertBox(message) {
  const el = $('#toast');
  el.textContent = message;
  el.classList.add('visible');
  clearTimeout(el.tm);
  el.tm = setTimeout(() => el.classList.remove('visible'), 5000);
}
async function request(c, m) {
  const res = await fetch('/solve/' + c + '/' + m);
  if (!res.ok) throw new Error(tr('error'));
  return res.json();
}
async function load(initial = false) {
  const id = ++token;
  loading = true;
  playing = false;
  config();
  if (data) player();
  const c = selected,
    m = method;
  try {
    const result = await request(c, m);
    if (id !== token) return;
    data = result;
    rail = data.domain === 'rail';
    log = events(data);
    filter = 'all';
    view = 'iso';
    tab = 0;
    $('#seek').max = data.duration;
    model?.configure(data);
    rate = data.network ? 32 : rail ? 16 : 2;
    document.body.classList.toggle('realRail', !!data.network);
    t = initial
      ? data.network
        ? data.paths[data.network.agents[0].id].find((r) => r[9] > 0)?.[0] || 0
        : data.duration * 0.355
      : 0;
    if (initial && data.network) {
      const requested = new URLSearchParams(location.search).get('view');
      if (['bf', 'il', 'top', 'follow0', 'follow1'].includes(requested)) {
        view = requested;
        model?.view(view);
        if (view === 'bf') t = 0;
        if (view === 'il') t = data.timeline.find((e) => e.type === 'service_start')?.time || 0;
      }
    }
    playing = true;
    language();
    $('#connection').classList.remove('bad');
    if (matchMedia('(max-width:900px)').matches) document.body.classList.remove('menuOpen');
  } catch (e) {
    console.error(e);
    $('#connection').classList.add('bad');
    $('#connection').textContent = tr('error');
    alertBox(tr('error'));
  } finally {
    loading = false;
    config();
  }
}
function buildPlot() {
  $('#tabs').innerHTML = [
    ['gantt', ChartGantt],
    [rail ? 'mileage' : 'trajectory', ChartSpline],
    ['decisions', ListTree],
    ...(rail ? [['railGap', Route]] : []),
  ]
    .map(
      ([key, ico], i) =>
        `<button data-tab="${i}" class="${tab === i ? 'active' : ''}">${I(ico)} ${tr(key)}</button>`,
    )
    .join('');
  $('#legend').innerHTML = tab >= 2 ? '' : frameColors();
  const plot = $('#plot');
  plot.className = 'type' + tab;
  if (tab === 2) {
    decisions();
    return;
  }
  if (tab === 3) {
    gaps();
    updateGaps();
    return;
  }
  const steps = plot.clientWidth < 560 ? (data.duration >= 3600 ? 3 : 4) : 8;
  let grid = '',
    rows = '',
    ticks = '',
    span = 0,
    dots = '';
  for (let k = 0; k <= steps; k++) {
    const l = (100 * k) / steps;
    grid += `<div class="grid" style="left:${l}%"></div>`;
    ticks += `<time style="left:${l}%">${clock((data.duration * k) / steps).slice(data.duration < 3600 ? 3 : 0)}</time>`;
  }
  const n = data.count;
  if (!tab) {
    for (let i = 0; i < n; i++) {
      const bars = data.jobs
        .filter((j) => j.unit === i)
        .map(
          (j) =>
            `<button class="bar" data-job="${j.id}" style="left:${(100 * j.start) / data.duration}%;width:${(100 * (j.end - j.start)) / data.duration}%" aria-label="${task(j)}">${task(j)}</button>`,
        )
        .join('');
      rows += `<div class="lane" style="--tint:${colors[i]}"><button class="rowlabel" data-unit="${i}"><i></i>${unit(i, rail)}</button>${bars}</div>`;
    }
  } else {
    dots = colors
      .slice(0, n)
      .map((c) => `<div class="plotDot" style="background:${c}"></div>`)
      .join('');
    span = rail
      ? Math.ceil(Math.max(...status(data, data.duration).map((m) => m.metres)) / 1000) * 1000
      : n * 25;
    const paths = Array.from({ length: n }, (_, i) => {
      let d = '',
        total = 0;
      const x = (s) => (1000 * s) / data.duration;
      const y = (pos) => 100 - (pos / span) * 100;
      let lastPos = 0;
      if (data.network) {
        const rows = data.paths[data.network.agents[i].id];
        d = 'M0 100 ' + rows.map((r) => `L${x(r[1])} ${y(r[8] + r[9])}`).join(' ');
        lastPos = rows.at(-1)[8] + rows.at(-1)[9];
      } else
        for (const j of data.jobs.filter((j) => j.unit === i)) {
          const positions = rail
            ? [total, total + j.empty, total + j.empty + j.full]
            : [j.origin, j.source, j.target].map(
                (k) => center(i, n, false) + n * 12.5 + 8 * ((k % 3) - 1),
              );
          total += j.empty + j.full;
          lastPos = positions[2];
          d += `${d ? 'L' : 'M'}${x(j.start)} ${y(positions[0])} ${legPath(x(j.start), y(positions[0]), x(j.pick), y(positions[1]))} L${x(j.depart)} ${y(positions[1])} ${legPath(x(j.depart), y(positions[1]), x(j.drop), y(positions[2]))} L${x(j.end)} ${y(positions[2])} `;
        }
      return `<path d="${d} L1000 ${y(lastPos)}" fill="none" stroke="${colors[i]}" stroke-width="2.2" vector-effect="non-scaling-stroke"/>`;
    }).join('');
    for (let i = 0; i <= 4; i++)
      grid += `<div class="tick" style="top:${25 * i}%"><small>${Math.round((span * (4 - i)) / 4)} m</small></div>`;
    rows = `<svg class="trace" viewBox="0 0 1000 100" preserveAspectRatio="none">${paths}</svg>`;
  }
  plot.innerHTML = `<div class="plotarea" data-span="${span}">${grid}${rows}<div class="cursor"></div>${dots}<div class="ticks">${ticks}</div></div>`;
  if (rail && tab === 1) updateDistance();
  showTime();
}
function distance(a, b) {
  if (data.network) return Math.hypot(a.xyz[0] - b.xyz[0], a.xyz[1] - b.xyz[1]);
  return Math.hypot((a.xyz[0] - b.xyz[0]) * (rail ? 10 : 1), rail ? (a.xyz[1] - b.xyz[1]) * 10 : 0);
}
function gaps() {
  const pairs = [];
  for (let i = 0; i < data.count; i++)
    for (let j = i + 1; j < data.count; j++) {
      pairs.push(
        `<div class="pair"><div>${tag(i)} ${I(MoveRight, 15)} ${tag(j)}<b data-pair="${i},${j}"></b></div><div class="ruler"><i style="--tint:${colors[i]}"></i><i style="--tint:${colors[j]}"></i></div></div>`,
      );
    }
  $('#plot').innerHTML = pairs.join('');
}
function updateGaps() {
  all('[data-pair]').forEach((b) => {
    const [a, c] = b.dataset.pair.split(',').map((i) => frame[+i]);
    if (!a || !c) return;
    const d = distance(a, c);
    b.textContent = d.toFixed(1) + ' m';
    const extent = Math.min(d / 1000, 1) * 46;
    const marks = b.parentNode.nextElementSibling.children;
    marks[0].style.left = 50 - extent + '%';
    marks[1].style.left = 50 + extent + '%';
  });
}
function frameColors() {
  return colors
    .slice(0, data.count)
    .map(
      (c, i) =>
        `<button data-unit="${i}" style="--tint:${c}"><i></i>${unit(i, rail)}<span></span></button>`,
    )
    .join('');
}
function updateDistance() {
  all('#legend span').forEach((e, i) => (e.textContent = ' ' + int(frame[i]?.metres || 0) + ' m'));
}
function table(headers, rows) {
  return `<table><thead><tr>${headers.map((h) => '<th>' + tr(h) + '</th>').join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`;
}
function trRow(values, attrs = '') {
  return `<tr ${attrs}>${values.map((v) => '<td>' + v + '</td>').join('')}</tr>`;
}
function decisions() {
  $('#plot').innerHTML = table(
    data.network
      ? ['time', 'unit', 'id', 'fromTo', 'carriages', 'finishTime', 'open']
      : ['time', 'unit', 'id', 'fromTo', 'count', 'cost', 'open'],
    data.jobs
      .filter((j) => j.start <= t)
      .reverse()
      .map((j) =>
        trRow(
          [
            clock(j.start),
            tag(j.unit),
            task(j),
            route(j, rail),
            data.network
              ? j.units.map((c) => c.replace('Carriage', 'C')).join(', ') || '—'
              : j.candidates.length,
            data.network ? clock(j.end) : ms(j.ms) + ' ms',
            `<button class="link" data-job="${j.id}">${tr('open')} ${I(ChevronRight, 14)}</button>`,
          ],
          `data-job="${j.id}"`,
        ),
      ),
  );
}
function tag(i) {
  return `<b style="color:${colors[i]}">${unit(i, rail)}</b>`;
}
function popup(key, title, html, wide = false, arg) {
  modal = key;
  modalArg = arg;
  $('#modalTitle').innerHTML = title;
  $('#modal').classList.toggle('wide', wide);
  $('#content').innerHTML = html;
  $('#content').scrollTop = 0;
  if (!$('#modal').open) $('#modal').showModal();
}
function jump(time) {
  return `<button class="primary" data-jump="${time}">${I(Focus)}${tr('jump')} · ${clock(time)}</button>`;
}
const facts = (rows) =>
  `<div class="facts">${rows.map(([key, value]) => `<div>${tr(key)}<b>${value}</b></div>`).join('')}</div>`;
function jobDetail(j, at = j.start) {
  if (data.network) {
    const id = data.network.agents[j.unit].id;
    const path = data.paths[id].filter(
      (r) => r[0] >= j.start - 1e-6 && r[0] < j.end - 1e-6 && r[9] > 0,
    );
    const tracks = path.map((r) => r[12]).filter((v, i, a) => a[i - 1] !== v);
    popup(
      'decision',
      tr('detail') + ' · ' + task(j),
      facts([
        ['unit', tag(j.unit) + ' · ' + id],
        ['travelled', sum(path, (r) => r[9]).toFixed(1) + ' m'],
        ['startTime', clock(j.start)],
        ['finishTime', clock(j.end)],
      ]) +
        table(
          ['time', 'stop', 'stations', 'carriages'],
          j.stops.map(([kind, s, cars, t]) =>
            trRow([clock(t), tr(kind + 'Stop'), s || '—', cars.join(', ') || '—']),
          ),
        ) +
        '<h3>' +
        tr('segments') +
        '</h3><p>' +
        (tracks.join(' → ') || '—') +
        '</p>' +
        jump(at),
    );
    return;
  }
  const rankNames = { fifo_nearest: 'FIFO', edd_earliest_end: 'EDD', spt: 'SPT' };
  const rows = j.candidates.map((o, i) => {
    const chosen = i === j.decision.executed_index;
    return trRow(
      [
        task(o),
        Object.entries(o.ranks)
          .map(([k, v]) => rankNames[k] + ' #' + v)
          .join(' · '),
        o.score ?? '—',
        o.forecast ?? '—',
        chosen ? '✓' : '',
      ],
      chosen ? 'class="chosen"' : '',
    );
  });
  const header = `${tr('detail')} · ${task(j)}`;
  popup(
    'decision',
    header,
    facts([
      ['unit', tag(j.unit)],
      ['fromTo', route(j, rail)],
      ['release', clock(j.release)],
      ['due', clock(j.due)],
      ['startTime', clock(j.start)],
      ['finishTime', clock(j.end)],
    ]) +
      `<h3>${tr(data.method)} · ${ms(j.ms)} ms</h3>` +
      table(['id', 'rank', 'score', 'forecast', 'execute'], rows) +
      `<p>${tr('note')}</p>` +
      jump(at),
  );
}
function unitDetail(i) {
  const m = frame[i];
  const d = Math.min(...frame.filter((_, k) => i !== k).map((other) => distance(m, other)));
  const html = facts([
    ['state', tr(m.phase)],
    ['current', m.phase === 'idle' ? '—' : task(m.current)],
    ['travelled', m.metres.toFixed(1) + ' m'],
    ['separation', d.toFixed(1) + ' m'],
    ...(data.network
      ? [
          ['location', m.track],
          ['carriages', m.units.join(', ') || '—'],
        ]
      : []),
    [data.network ? 'tripDone' : 'complete', m.done],
    ['clock', clock(t)],
  ]);
  if (modal === 'device' && modalArg === i) {
    $('#unitStats').innerHTML = html;
    return;
  }
  popup(
    'device',
    tag(i) + ' · ' + tr(rail ? 'railTitle' : 'craneTitle'),
    '<div id="unitStats">' +
      html +
      '</div>' +
      jobTable(
        data.jobs.filter((j) => j.unit === i),
        false,
      ),
    false,
    i,
  );
}
function jobTable(jobs, withState = true) {
  return table(
    ['id', 'unit', 'fromTo', 'startTime', 'finishTime', ...(withState ? ['state'] : []), 'seek'],
    jobs.map((j) => {
      let state =
        j.release > t ? 'pending' : j.end <= t ? 'end' : j.start > t ? 'waiting' : 'running';
      return trRow(
        [
          task(j),
          tag(j.unit),
          route(j, rail),
          clock(j.start),
          clock(j.end),
          ...(withState ? [tr(state)] : []),
          `<button class="link" data-jump="${j.start}">${I(Focus, 16)}</button>`,
        ],
        `data-job="${j.id}"`,
      );
    }),
  );
}
async function page(key) {
  if (!data || key === 'monitor') {
    close();
    return;
  }
  if ((key === 'help' || key === 'about') && data.network) {
    const n = data.network;
    popup(
      key,
      tr('replayInfo') + ' · ' + data.case,
      facts([
        ['network', 'map' + n.layout.slice(-1) + '.json'],
        ['Seed', data.metrics.seed],
        ['junctions', Object.keys(n.nodes).length],
        ['segments', Object.keys(n.tracks).length],
        ['agents', n.agents.length],
        ['carriages', n.carriages.length],
      ]) +
        [
          key === 'help' ? 'replayGuide' : null,
          'railSource',
          n.layout === 'plant1' ? 'paperMap' : 'extraMap',
        ]
          .filter(Boolean)
          .map((k) => '<p>' + tr(k) + '</p>')
          .join('') +
        table(
          ['stations', 'segments', 'X (m)', 'Y (m)'],
          n.stations.map((s) => trRow([s.id, s.track, ...s.xy.map((p) => p.toFixed(2))])),
        ),
    );
    return;
  }
  if (key === 'help' || key === 'about') {
    popup(
      key,
      I(key === 'help' ? CircleHelp : Database, 20) + tr(key),
      [...(key === 'help' ? ['guide', 'guide2'] : []), 'intro', 'explain', 'summary']
        .map((k) => '<p>' + tr(k) + '</p>')
        .join(''),
    );
  } else if (key === 'allEvents') {
    popup(key, tr(key) + ' · ' + clock(t), eventRows(log.filter((e) => e.time <= t)));
  } else if (key === 'list') {
    popup(
      key,
      tr(key) + ' · ' + data.case,
      jobTable([...data.jobs].sort((a, b) => a.id - b.id)),
      true,
    );
  } else if (key === 'compare') {
    popup(key, tr(key) + ' · ' + data.case, '<p>' + tr('solving') + '</p>', true);
    try {
      const target = data;
      compareData = await Promise.all(
        available(target.case).map((m) => (m === target.method ? target : request(target.case, m))),
      );
      if (modal !== 'compare' || data !== target) return;
      const rows = compareData.map((r, i) => {
        if (r.network) {
          const m = r.metrics,
            active = r.method === data.method;
          return trRow(
            [
              r.method === 'edd' ? CH('最早期限', 'Earliest deadline') : tr(r.method),
              r.jobs.length,
              m.missed + m.undelivered,
              int(m.distance_m) + ' m',
              int(m.cost),
              int(m.objective),
              active
                ? tr('active')
                : `<button class="link" data-apply="${i}">${tr('apply')}</button>`,
            ],
            active ? 'class="chosen"' : '',
          );
        }
        const late = sum(r.jobs, (j) => Math.max(j.end - j.due, 0));
        const active = r.method === data.method;
        return trRow(
          [
            tr(r.method),
            clock(r.duration),
            clock(late),
            int(sum(r.jobs, (j) => j.full + j.empty)) + ' m',
            ms(avg(r.jobs)) + ' ms',
            int(r.duration + 2 * late),
            active ? tr('active') : `<button class="link" data-apply="${i}">${tr('apply')}</button>`,
          ],
          active ? 'class="chosen"' : '',
        );
      });
      $('#content').innerHTML =
        table(
          data.network
            ? ['method', 'trips', 'lost', 'distance', 'operating', 'objective', '']
            : ['method', 'duration', 'tardiness', 'distance', 'decisionTime', 'objective', ''],
          rows,
        ) +
        '<p>' +
        tr(data.network ? 'railSummary' : 'summary') +
        '</p>';
    } catch {
      $('#content').textContent = tr('error');
    }
  }
}
function close() {
  modal = '';
  $('#modal').close();
  document.body.classList.remove('menuOpen');
}
$('#modal').onclose = () => {
  modal = '';
};
$('#modal').onclick = (e) => {
  if (e.target === $('#modal')) close();
};
$('#close').onclick = close;
$('#menu').onclick = () =>
  document.body.classList.toggle(matchMedia('(max-width:900px)').matches ? 'menuOpen' : 'compact');
$('#export').onclick = () => {
  if (!data) return;
  const url = URL.createObjectURL(
    new Blob(
      [
        JSON.stringify(
          {
            ...data,
            synthetic: !data.network,
            units: { time: 's', distance: 'm', decision: 'ms' },
            events: data.network
              ? data.timeline
              : log.map((e) => ({ id: e.job.id, type: e.type, time: e.time })),
          },
          null,
          2,
        ),
      ],
      { type: 'application/json' },
    ),
  );
  const a = document.createElement('a');
  a.href = url;
  a.download = data.case + '-' + data.method + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
};
$('#help').onclick = () => page('help');
$('#info').onclick = () => page('about');
$('#lang').onclick = () => {
  lang = 1 - lang;
  localStorage.setItem('ssr-lang', lang ? 'en' : 'zh');
  language();
};
$('#layoutId').onchange = (e) => {
  selected = e.target.value + selected.slice(3);
  if (!catalog[selected]) selected = railCases().find((k) => k.startsWith(e.target.value));
  config();
};
$('#caseId').onchange = (e) => {
  selected = e.target.value;
  config();
};
$('#method').onchange = (e) => {
  method = e.target.value;
  config();
};
$('#defaults').onclick = () => {
  selected = 'CR-01';
  method = 'ssr';
  config();
};
$('#run').onclick = () => load();
$('#filter').onchange = (e) => {
  filter = e.target.value;
  feed(true);
};
$('#speed').onchange = (e) => (rate = +e.target.value);
function worksControls() {
  $('.plantViews').hidden = !data?.network;
  for (const b of all('[data-scene]')) {
    b.textContent = tr(b.dataset.scene);
    b.classList.toggle('on', view === b.dataset.scene);
  }
  const next = $('#nextService');
  next.hidden = !['il', 'bf'].includes(view);
  next.textContent = tr(view + 'Jump');
}
function setView(name) {
  view = name;
  $('#view').value = name;
  model?.view(view);
  worksControls();
}
$('#view').onchange = (e) => setView(e.target.value);
for (const btn of all('[data-scene]'))
  btn.onclick = () => setView(view === btn.dataset.scene ? 'iso' : btn.dataset.scene);
$('#nextService').onclick = () => {
  const moves = log.filter((e) => e.type === (view === 'il' ? 'service_start' : 'fill_start'));
  const target = moves.findLast((e) => e.time > t + 0.1) || moves.at(-1);
  if (target) seek(target.time, true);
};
$('#reset').onclick = () => seek(0, false);
$('#play').onclick = toggle;
$('#next').onclick = () => seek(log.findLast((e) => e.time > t)?.time ?? data.duration, false);
$('#seek').oninput = (e) => seek(+e.target.value);
$('#expand').onclick = () => {
  const e = $('.screen');
  if (document.fullscreenElement) document.exitFullscreen();
  else if (e.requestFullscreen) e.requestFullscreen().catch(() => e.classList.toggle('expanded'));
  else e.classList.toggle('expanded');
};
$('#enlarge').onclick = () => {
  const e = $('.analysis');
  e.classList.toggle('expanded');
  buildPlot();
  iconButton('#enlarge', e.classList.contains('expanded') ? Shrink : Expand, 'more');
};
function timeAt(e, area) {
  const rect = area.getBoundingClientRect();
  return ((e.clientX - rect.left) * data.duration) / rect.width;
}
function lookup(id) {
  return data.jobs.find((j) => j.id === +id);
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('button,[data-job]');
  if (b) {
    const d = b.dataset;
    if (d.domain != null) {
      selected = +d.domain ? railDefault() : 'CR-01';
      config();
    }
    if (!data) return;
    if (d.page) page(d.page);
    if (d.tab != null) {
      tab = +d.tab;
      buildPlot();
    }
    if (d.unit != null) unitDetail(+d.unit);
    if (d.jump != null) {
      close();
      seek(+d.jump, false);
    }
    if (d.job && !b.classList.contains('bar'))
      jobDetail(lookup(d.job), d.at == null ? undefined : +d.at);
    if (d.apply != null) {
      method = compareData[+d.apply].method;
      selected = data.case;
      close();
      load();
    }
    if (d.tool === 'fit') {
      setView('iso');
    }
    if (d.tool === 'plus' || d.tool === 'minus') model?.zoom(d.tool === 'plus' ? 1.2 : 1 / 1.2);
  }
  const area = e.target.closest('.plotarea');
  if (area && !e.target.closest('.rowlabel'))
    seek(e.detail === 0 && b?.dataset.job ? lookup(b.dataset.job).start : timeAt(e, area), false);
  if (e.target.closest('main')) document.body.classList.remove('menuOpen');
});
$('#plot').onpointermove = (e) => {
  const area = e.target.closest('.plotarea');
  const el = $('#tooltip');
  if (!area || e.target.closest('.rowlabel')) {
    el.hidden = true;
    return;
  }
  const bar = e.target.closest('.bar');
  const pos = timeAt(e, area);
  if (bar) {
    const j = lookup(bar.dataset.job);
    el.innerHTML = task(j) + ' · ' + route(j, rail) + '<br>' + clock(j.start) + ' – ' + clock(j.end);
  } else {
    el.innerHTML =
      clock(pos) +
      (tab === 1
        ? status(data, pos)
            .map(
              (m, i) =>
                '<br>' +
                unit(i, rail) +
                ' · ' +
                (rail ? m.metres : m.xyz[0] + data.count * 12.5).toFixed(1) +
                ' m',
            )
            .join('')
        : '');
  }
  el.hidden = false;
  el.style.top = Math.max(4, e.clientY - el.offsetHeight - 12) + 'px';
  el.style.left = Math.min(innerWidth - el.offsetWidth - 6, e.clientX + 10) + 'px';
};
$('#plot').onpointerleave = () => ($('#tooltip').hidden = true);
document.addEventListener('keydown', (e) => {
  if (modal) return;
  if (e.key === 'Escape') {
    document.body.classList.remove('menuOpen');
    all('.expanded').forEach((n) => n.classList.remove('expanded'));
    if (data) buildPlot();
    iconButton('#enlarge', Expand, 'more');
  }
  if (e.code === 'Space' && !e.target.matches('select,button,input')) {
    e.preventDefault();
    toggle();
  }
});
let prevWidth = innerWidth;
addEventListener('resize', () => {
  if (data && prevWidth < 650 !== innerWidth < 650) buildPlot();
  prevWidth = innerWidth;
});
let previous = 0;
function animate(now) {
  if (data && !document.hidden) {
    if (playing) {
      t = Math.min(data.duration, t + Math.min(0.2, (now - previous) / 1000) * rate);
      if (t >= data.duration) {
        playing = false;
        player();
      }
      sync();
    }
    model?.render(frame);
  }
  previous = now;
  requestAnimationFrame(animate);
}
language();
try {
  model = createScene($('#canvas'), unitDetail);
} catch (err) {
  console.error(err);
  $('#canvas').textContent = tr('webgl');
}
async function start() {
  try {
    const res = await fetch('/cases');
    if (!res.ok) throw new Error('Case index unavailable');
    catalog = await res.json();
    const requested = new URLSearchParams(location.search).get('case');
    if (railCases().length)
      selected =
        Object.hasOwn(catalog, requested) || (requested?.startsWith('CR-') && cases[requested])
          ? requested
          : railDefault();
  } catch (err) {
    console.error(err);
    alertBox(tr('error'));
    return;
  }
  await load(true);
}
start();
requestAnimationFrame(animate);
