# SSR-DE · 运输调度仿真工作台 / Scheduling simulator

## 本地运行

在仓库根目录安装 Python 3.10+ 与 NumPy，另需 Node.js 20+ 和启用 WebGL 2 的浏览器。
Windows 可双击 dashboard/start.cmd。第一次运行会用 npm ci 安装前端依赖。
如果已经启动服务，直接访问 http://localhost:8765 即可。关闭终端或按 Ctrl+C 停止服务。

- 默认运行合成案例。如需机车回放，启动前将环境变量 `SSR_REPLAYS` 设为可信的本地回放目录。选择路网、案例和方法后点击「载入回放」。回到起点可从零播放。
- 点击「高炉出铁」或「进铁线天车」，用「下次出铁」或「下次吊运」跳转。重复点击视角按钮可回到全景。选择跟随视角可以观察机车过岔。
- 拖动三维场景旋转，右键平移，滚轮缩放。点击设备编号查看位置相关指标。点击甘特条可跳转到对应时间。
- 下方切换甘特图、天车纵向位置、机车累计里程、两车中心间距或决策记录。时间轴和事件均使用仿真时间。
- 在机车回放中，点击派车事件可查看作业站点、罐车、轨段和时间。导出的 JSON 包含完整的路网和运动数据，请将工业案例保留在本地。
- 机车回放按原始节点坐标和站点偏移量绘图。高炉和共用天车按装卸时间窗进行三维示意，天车动作不参与调度求解。
- 机车回放按相同案例比较目标值、损失数、运输里程和运行成本。评价目标为运行成本加上每次损失 10,000 元的惩罚。合成案例则比较完工时间、延误和求解耗时。
- 公开发行包不带私有回放文件。没有本地数据时，界面标明「合成案例」，使用简化的示例路网。

## Run from source

From the repository root, use Python 3.10+, Node.js 20+ and a WebGL 2 browser.

    python -m pip install ".[test]"
    cd dashboard
    npm ci
    npm start

Visit http://localhost:8765 and select English in the header. Use the left panel to
choose a case and solver, then run the simulation. Click the chart to seek, or
select events and equipment labels to inspect decisions and live distances.
With a local rail archive the preview starts at the first locomotive movement. Without one, it starts partway through CR-01.

The server binds to loopback. For another port, run npm run build inside dashboard
and then python -m dashboard --port 8766 from the repository root. No server-side
file uploads or external model calls are needed. Bundles in public are generated
from the tracked source. The Python package wheel alone excludes this module.

## Optional local rail replay

By default the server exposes only synthetic examples. To enable a private
replay, set SSR_REPLAYS to a trusted directory containing the local index
and compressed traces before starting the server. All local browser clients
can read those traces while the server is active. Keep them outside the
repository. GET /cases lists the available replay cases and solvers.

Use the top view to inspect tracks or follow either locomotive. The BF and IL
views show schematic equipment. The animation uses the simulator's filling
and unloading windows. Crane handling is illustrative and does not change
any dispatch decision. The rail evaluation adds 10,000 CNY per lost load to operating cost.
The timeline includes return moves still in progress
at the production cutoff. Distances use the simulator's arc lengths, and
separation uses the centre-to-centre distance in the original coordinates.

## Synthetic examples without a local archive

- Three crane cases and three rail cases use fixed synthetic seeds. Each crane
  works inside its own zone on one runway. Rail lines are parallel. Cross-zone
  assignments and shared-track conflicts are outside these examples.
- Each run solves the entire event sequence on demand. DispatchLoop sees only
  released jobs. The browser plays the resulting trace at the selected rate.
  The Gantt chart shows the whole schedule, while metrics and events follow
  the playhead. This is simulation playback, not live plant telemetry.
- SSR-DE combines FIFO, earliest due date and shortest processing time through
  RuleLibrary. The shared scorer is fitted on separate synthetic states and
  cached in memory. Crane decisions use shortlist and rollout. Rail decisions
  use forecasts and paired delay checks. Forecast cost covers the candidate
  and up to three other visible tasks. Baselines apply one rule directly.
  Rule discovery and training on private cases are outside this demo.
- The displayed objective is makespan plus twice total tardiness, in seconds.
  Timings cover candidate generation and selection, excluding fitting, network
  time, rendering and execution. No industrial checkpoints are loaded.
- Travel follows straight tracks with acceleration and braking. One scene unit equals one metre for
  cranes and ten metres for rail. Vehicles and plant icons are schematic.
  Loaded share is loaded distance divided by total distance. Distances between
  locomotives refer to centres, not free space between coupled cars.

## Tests

Run python -m pytest from the repository root and npm test in dashboard.
The HTTP endpoint GET /solve/CR-01/ssr accepts the six keys in CASES and the
methods ssr, fifo, edd, spt. Its response includes the parameters needed for
deterministic playback apart from machine-dependent solver timings.
