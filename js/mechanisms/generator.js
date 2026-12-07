/* =========================================================================
   机制：三相交流同步发电机（二极凸极转子）
   驱动量 theta = 电角度，一个周期 360 度。
   转子磁场轴线转角 = theta；A 相绕组轴线在 +Y，B、C 两相在空间上依次差 120 度。
   于是 A 相磁链 = 磁通 * cos(theta)，B 相 = cos(theta-120)，C 相 = cos(theta-240)，
   感应电动势 = -d(磁链)/d(theta)，正比于 sin(theta)，三相正好错开 120 度电角度。
   页面上所有旋转、磁通、电动势、粒子推进都只从 theta 算出，pose() 里不读墙钟时间。
   ========================================================================= */
import { HUES, D2R, mod, clamp01 } from '../kit.js';

// ---------- 几何常量（场景单位，整机约 4.4 x 4.3，比例 1:10） ----------
const BORE = 1.16;            // 定子内圆半径
const CORE_OUT = 1.70;        // 定子铁芯外圆
const STACK = 2.30;           // 铁芯轴向叠长
const ROTOR_RMAX = 0.99;      // 转子极靴面半径
const ROTOR_RMIN = 0.66;      // 转子极间半径
const ROTOR_LEN = 2.06;       // 转子铁芯轴向长度
const SHAFT_R = 0.155;        // 主轴半径
const N_TEETH = 6;            // 6 齿，三相集中绕组
const COIL_R = [1.19, 1.27, 1.35, 1.43];   // 每相 4 匝线圈所在的半径
const PHASE_PSI = [0, 120, 240];            // 三相轴线空间角，0 度指向 +Y
const SLIP_X = [-1.94, -2.16];              // 两只滑环的轴向位置
const BUS_Y = 1.86;                         // 接线端子所在半径
const BUS_X = [-0.62, 0, 0.62];

// 转子冲片轮廓：极靴面在轴线左右各约 32 度内保持满半径，再快速收腰到极间
const rotorR = (psi) => {
  const c = Math.abs(Math.cos(psi));
  const k = Math.min(1, Math.max(0, (c - 0.30) / (0.85 - 0.30)));
  return ROTOR_RMIN + (ROTOR_RMAX - ROTOR_RMIN) * (k * k * (3 - 2 * k));
};

// ---------- 电学：一切都从电角度 phi 算 ----------
const hz = (rate) => rate / 60;                       // 二极机：转/分 除以 60 得赫兹
const ePeak = (s) => 311 * hz(s.rate) / 50;           // 50 赫兹额定：有效值 220 伏，峰值 311 伏
const currentPeak = (s) => 12 * ePeak(s) / 311;       // 额定电流峰值取 12 安，正文里说明是取整值

const C = { blue: HUES.blue, ochre: HUES.ochre, red: HUES.red, grey: HUES.grey };

export default {
  id: 'generator',
  meta: {
    pageTitle: '三相交流同步发电机：它是怎么发电的',
    fig: '图 01',
    caption: '三相交流同步发电机 · 二极凸极转子 · 剖视',
    title: '一台发电机怎么把<em>转动</em>变成三相电',
    lede: '转子一转，三相绕组里的电动势轮流上场，彼此错开 120 度。把它们排在一起，就是一个完整的交流周期。',
    titleBlock: { title: '三相同步发电机', dwg: 'GEN-3P-001', scale: '1:10' },
    alt: '三相交流同步发电机的交互式三维剖视图',
    layout: 'sheet',
  },
  cycle: 360,
  start: 30,
  phases: [
    {
      name: '正向爬升', nick: '爬升', list: '正升', short: '正升', key: '正向电动势上升', color: C.blue,
      text: 'N 极正对这一相线圈，穿过线圈的磁通最大。转子继续转，磁通开始减少，而且减少得越来越快。磁通变化越快，感应出的电动势越大，方向为正，到 90 度时升到正向最大值。',
    },
    {
      name: '正向回落', nick: '回落', list: '正降', short: '正降', key: '正向电动势回落', color: C.ochre,
      text: 'N 极转过 90 度以后继续远离，磁通减少的速度慢了下来。正向电动势从峰值一路回落，到 180 度时磁通正好为零，电动势也回到零点。',
    },
    {
      name: '反向爬升', nick: '反升', list: '反升', short: '反升', key: '反向电动势上升', color: C.red,
      text: 'S 极接替 N 极扫过线圈，穿过线圈的磁通改成了反方向。反向磁通越来越大，变化也越来越快，感应电动势因此掉头，在 270 度时达到负峰值。外电路里的电流这时也跟着反向。',
    },
    {
      name: '反向回落', nick: '反降', list: '反降', short: '反降', key: '反向电动势回落', color: C.grey,
      text: 'S 极渐渐转远，反向磁通的变化慢下来。反向电动势从负峰值回落到零，360 度时回到出发点，一个完整的交流电周期就这样走完。',
    },
  ],
  instances: { count: 3, label: '相绕组', short: '相', offset: [0, 120, 240], names: ['A 相', 'B 相', 'C 相'] },
  driver: {
    inputLabel: '原动机转速',
    inputHint: '二极同步机：3000 转/分 就是 50 赫兹工频。',
    input: 0.4,
    target: (x) => 600 + 3000 * x,
    inputFormat: (x) => `${Math.round(600 + 3000 * x)} 转/分`,
    inertia: 1.6,
    degPerSec: (rpm) => (rpm / 60) * 360,
  },
  speeds: [200, 60, 12],
  speed: 60,
  gauge: {
    max: 60, red: 55, minor: 5, major: 10, label: '输出频率', unit: '赫兹',
    value: (s) => hz(s.rate), readout: (v) => v.toFixed(1),
  },
  plot: {
    label: '电动势与磁通相图',
    x: (phi) => 0.5 + 0.31 * Math.cos(phi * D2R),
    y: (phi) => 43.5 + 43.5 * Math.sin(phi * D2R),
    yUnit: '电动势 %',
    xTicks: ['磁通 -100%', '磁通', '磁通 +100%'],
    yMin: 96,
  },
  chart: {
    label: '三相交流周期对比',
    note: '拖动可以来回查看一整个周期；点左侧相名可以切换跟踪哪一相。竖线标出正负峰值。',
    markers: [{ at: 90, kind: 'tick' }, { at: 270, kind: 'tick' }],
  },
  layers: [
    { key: 'casing', label: '定子外壳', on: true },
    { key: 'field', label: '磁感线', on: true },
  ],
  actions: [{
    label: '切换空载 / 带载',
    run(state) { state.mech.loaded = !state.mech.loaded; },
  }],
  view: {
    target: [0.05, 0.12, 0], dir: [8.6, 4.0, -6.6], radius: 2.78,
    radiusFigure: 2.56, radiusCompact: 2.78, minDist: 5.5, maxDist: 30,
    box: [[-2.45, -2.25, -2.10], [2.15, 2.52, 2.10]],
  },
  compactCallouts: [2, 5, 8, 9],

  build(kit, { state }) {
    const { THREE, part, ghost, toon, M, lineMat, ghostLine, markLine, xCyl, stream, scene } = kit;
    const root = new THREE.Group();
    scene.add(root);
    state.mech.loaded = true;

    const V = (x, y, z) => new THREE.Vector3(x, y, z);

    /** 圆角矩形路径点，用来绕出一匝线圈。 */
    function roundedRect(hx, hz, rr, n = 44) {
      const pts = [];
      const corners = [
        [hx - rr, hz - rr, 0], [-hx + rr, hz - rr, Math.PI / 2],
        [-hx + rr, -hz + rr, Math.PI], [hx - rr, -hz + rr, -Math.PI / 2],
      ];
      for (const [cx, cz, a0] of corners) {
        for (let k = 0; k <= n / 4; k++) {
          const a = a0 + (k / (n / 4)) * (Math.PI / 2);
          pts.push([cx + rr * Math.cos(a), cz + rr * Math.sin(a)]);
        }
      }
      return pts;
    }
    /** 空心圆柱（环带拉伸体），轴沿 X。 */
    function annulus(rIn, rOut, len, seg = 64) {
      const s = new THREE.Shape();
      s.absarc(0, 0, rOut, 0, Math.PI * 2, false);
      const h = new THREE.Path(); h.absarc(0, 0, rIn, 0, Math.PI * 2, true);
      s.holes.push(h);
      const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false, curveSegments: seg });
      g.rotateY(Math.PI / 2);
      g.translate(-len / 2, 0, 0);
      return g;
    }
    /** 把形状平面里的 (-z, y) 点串拉成沿 X 的一段实体。 */
    function yzExtrude(pts, depth) {
      const s = new THREE.Shape();
      pts.forEach(([y, z], k) => (k ? s.lineTo(-z, y) : s.moveTo(-z, y)));
      const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 6 });
      g.rotateY(Math.PI / 2);
      g.translate(-depth / 2, 0, 0);
      return g;
    }

    /* ================= 1. 主轴与轴端定时标线 ================= */
    const shaft = part(xCyl(SHAFT_R, 4.55, 28), M.steel);
    shaft.position.x = -0.34;
    root.add(shaft);
    const frontHub = part(xCyl(0.30, 0.30, 32), M.dark);
    frontHub.position.x = 1.70;
    root.add(frontHub);
    const nose = part(xCyl(0.10, 0.34, 20), M.steel);
    nose.position.x = 1.98;
    root.add(nose);

    /* ================= 2. 凸极二极转子 ================= */
    const rotor = new THREE.Group();
    root.add(rotor);

    const rotorProfile = (() => {
      const pts = [];
      const N = 168;
      for (let k = 0; k < N; k++) {
        const psi = (k / N) * Math.PI * 2, r = rotorR(psi);
        pts.push([r * Math.cos(psi), r * Math.sin(psi)]);
      }
      return yzExtrude(pts, ROTOR_LEN);
    })();
    rotor.add(part(rotorProfile, M.steel, { edges: 26 }));

    // 极面色块：N 极偏暖，S 极偏冷，都比 #8f98a7 浅，白纸上不会变成黑洞
    const N_MAT = toon('#e9b48f'), S_MAT = toon('#a9bdd6');
    const poleFace = (sign, mat) => {
      const outer = [], inner = [], N = 26, half = 41 * D2R;
      for (let k = 0; k <= N; k++) {
        const a = -half + (k / N) * 2 * half;
        const r = rotorR(a);
        outer.push([sign * (r + 0.008) * Math.cos(a), (r + 0.008) * Math.sin(a)]);
        inner.push([sign * (r - 0.085) * Math.cos(a), (r - 0.085) * Math.sin(a)]);
      }
      return part(yzExtrude(outer.concat(inner.reverse()), ROTOR_LEN - 0.04), mat, { edges: 34 });
    };
    rotor.add(poleFace(1, N_MAT), poleFace(-1, S_MAT));

    // 转子励磁铜绕组：极身下面的两块铜排
    const excMat = toon('#d39a63');
    [1, -1].forEach((sign) => {
      const pack = part(new THREE.BoxGeometry(1.46, 0.16, 0.60), excMat);
      pack.position.set(0, sign * 0.855, 0);
      rotor.add(pack);
      const side = part(new THREE.BoxGeometry(1.46, 0.26, 0.10), excMat);
      side.position.set(0, sign * 0.78, 0);
      rotor.add(side);
    });
    // 极间楔块，填住极靴下面的空档
    [62, 118, 242, 298].forEach((psi) => {
      const w = part(new THREE.BoxGeometry(ROTOR_LEN - 0.10, 0.30, 0.24), M.dark);
      const a = psi * D2R;
      w.position.set(0, 0.70 * Math.cos(a), 0.70 * Math.sin(a));
      w.rotation.x = a;
      rotor.add(w);
    });

    // 轴端红色定时标线：转速一眼看得出
    const shaftMark = markLine(0.30, 0.10);
    shaftMark.position.x = 1.32;
    rotor.add(shaftMark);
    const faceMark = markLine(0.34, 0.06);
    faceMark.position.x = ROTOR_LEN / 2 + 0.006;
    rotor.add(faceMark);

    /* ================= 3. 滑环、绝缘套筒、碳刷架 ================= */
    const sleeve = part(xCyl(0.215, 0.82, 28), M.ceramic);
    sleeve.position.x = SLIP_X[0] + 0.05;
    root.add(sleeve);
    SLIP_X.forEach((x, k) => {
      const ring = part(xCyl(0.265, 0.11, 32), M.copper);
      ring.position.x = x;
      root.add(ring);
      const holder = part(new THREE.BoxGeometry(0.20, 0.34, 0.20), M.dark);
      holder.position.set(x, 0.50, 0.02);
      root.add(holder);
      const brush = part(new THREE.BoxGeometry(0.10, 0.16, 0.14), M.copper, { edges: 40 });
      brush.position.set(x, 0.335, 0.02);
      root.add(brush);
      const lead = part(new THREE.BoxGeometry(0.05, 0.18, 0.05), M.copper, { edges: 40 });
      lead.position.set(x + (k ? 0.11 : -0.11), 0.66, 0.03);
      root.add(lead);
    });

    /* ================= 4. 定子铁芯、齿极、机座（虚线透视） ================= */
    const casing = new THREE.Group();
    root.add(casing);
    // 铁芯：虚线透视，但填充比纯机壳稍重，让“铁”这一大块实体读得出来
    const coreGhost = ghost(annulus(BORE, CORE_OUT, STACK), 24);
    coreGhost.children[0].material = kit.ghostFill.clone();
    coreGhost.children[0].material.opacity = 0.16;
    casing.add(coreGhost);
    // 冲片叠压轮廓：画在铁芯外圆上，读成一层层叠片而不是横切面
    [-0.576, 0, 0.576].forEach((x) => {
      const r = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(
        Array.from({ length: 80 }, (_, k) => {
          const a = (k / 80) * Math.PI * 2;
          return V(x, (CORE_OUT - 0.008) * Math.cos(a), (CORE_OUT - 0.008) * Math.sin(a));
        })), ghostLine);
      r.computeLineDistances();
      casing.add(r);
    });
    // 外机壳
    casing.add(ghost(new THREE.CylinderGeometry(1.84, 1.84, STACK + 0.14, 56, 1, true).rotateZ(Math.PI / 2)));
    // 散热筋
    [-0.86, -0.29, 0.29, 0.86].forEach((x) => {
      const fin = ghost(new THREE.CylinderGeometry(1.98, 1.98, 0.05, 56, 1, true).rotateZ(Math.PI / 2));
      fin.position.x = x;
      casing.add(fin);
    });
    // 两个底脚
    [-0.86, 0.86].forEach((x) => {
      const foot = ghost(new THREE.BoxGeometry(0.42, 0.48, 2.30));
      foot.position.set(x, -2.02, 0);
      casing.add(foot);
    });

    // 6 个齿极，0 / 120 / 240 度上各挂一相绕组
    for (let k = 0; k < N_TEETH; k++) {
      const psi = (k * 360) / N_TEETH;
      const g = new THREE.Group();
      const body = part(new THREE.BoxGeometry(STACK - 0.02, 0.38, 0.26), M.steel);
      body.position.y = 1.33;
      const shoe = part(new THREE.BoxGeometry(STACK - 0.02, 0.09, 0.52), M.steel);
      shoe.position.y = 1.145;
      g.add(body, shoe);
      g.rotation.x = psi * D2R;
      root.add(g);
    }

    /* ================= 5. 三相定子绕组 ================= */
    const coils = [];
    PHASE_PSI.forEach((psi, i) => {
      const g = new THREE.Group();
      g.rotation.x = psi * D2R;
      root.add(g);
      const mat = toon('#d39a63');          // 每相一块独立材质，铜耗发热靠颜色插值
      COIL_R.forEach((r, k) => {
        const pts = roundedRect(1.02 - k * 0.015, 0.315, 0.13).map(([x, z]) => V(x, r, z));
        const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
        g.add(part(new THREE.TubeGeometry(curve, 96, 0.043, 7, true), mat, { edges: 0 }));
      });
      // 端部绝缘夹具
      [-1.02, 1.02].forEach((x) => {
        const clamp = part(new THREE.BoxGeometry(0.055, 0.235, 0.70), M.ceramic);
        clamp.position.set(x, 1.31, 0);
        g.add(clamp);
      });
      // 引线：线圈顶部通到接线端子
      const tap = part(new THREE.BoxGeometry(0.06, BUS_Y - 1.40, 0.06), M.copper, { edges: 40 });
      tap.position.set(BUS_X[i], (BUS_Y + 1.40) / 2 - 0.02, 0);
      g.add(tap);

      // 当前跟踪相的高亮环
      const dir = V(0, Math.cos(psi * D2R), Math.sin(psi * D2R)).multiplyScalar(1.31);
      const ringMat = new THREE.LineBasicMaterial({ color: HUES.blue, transparent: true, opacity: 0.95 });
      const ring = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(
        Array.from({ length: 72 }, (_, k) => {
          const a = (k / 72) * Math.PI * 2, rr = 0.42;
          return V(0, dir.y + rr * Math.cos(a), dir.z + rr * Math.sin(a));
        })), ringMat);
      ring.renderOrder = 6;
      root.add(ring);
      coils.push({ g, mat, ring });
    });

    /* ================= 6. 接线端子与玻璃母线，双向电流粒子 ================= */
    const flowGroup = new THREE.Group();
    root.add(flowGroup);
    const buses = [];
    BUS_X.forEach((bx, i) => {
      const stud = part(new THREE.CylinderGeometry(0.075, 0.075, 0.16, 18), M.steel);
      stud.position.set(bx, BUS_Y, 0);
      root.add(stud);
      const nut = part(new THREE.CylinderGeometry(0.115, 0.115, 0.05, 6), M.copper);
      nut.position.set(bx, BUS_Y + 0.07, 0);
      root.add(nut);

      const zOut = (i - 1) * 0.26;
      const curve = new THREE.CatmullRomCurve3([
        V(bx, BUS_Y + 0.06, 0), V(bx * 1.10, BUS_Y + 0.20, zOut * 0.28),
        V(bx * 1.24, BUS_Y + 0.40, zOut * 0.72), V(bx * 1.30, BUS_Y + 0.56, zOut),
      ]);
      flowGroup.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.056, 12), M.glass));
      for (let k = 1; k <= 3; k++) {
        const c = curve.getPointAt(k / 4);
        const ring = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(
          Array.from({ length: 18 }, (_, j) => {
            const a = (j / 18) * Math.PI * 2;
            return V(c.x + 0.058 * Math.cos(a), c.y, c.z + 0.058 * Math.sin(a));
          })), ghostLine);
        ring.computeLineDistances();
        flowGroup.add(ring);
      }
      const lug = part(new THREE.CylinderGeometry(0.085, 0.085, 0.14, 16), M.copper);
      lug.position.copy(curve.getPointAt(1));
      flowGroup.add(lug);

      const pts = [0, 0.25, 0.5, 0.75, 1].map((t) => curve.getPointAt(t));
      const st = stream(pts, [HUES.blue, HUES.ochre, HUES.red][i], { count: 22, size: 5, parent: flowGroup });
      buses.push({ st });
    });

    /* ================= 7. 气隙旋转磁场磁感线 ================= */
    const fieldGroup = new THREE.Group();
    root.add(fieldGroup);
    // 每条环线在极轴方向伸到 ry，在两侧伸到 rz：一条走定子铁芯，一条穿转子铁芯。
    // 剖视图里磁路要看得见，所以线不做深度测试，淡淡地压在所有零件上层。
    const fieldMat = new THREE.MeshBasicMaterial({ color: 0x161b26, transparent: true, opacity: 0.58, depthTest: false, depthWrite: false });
    const chevMat = new THREE.LineBasicMaterial({ color: 0x161b26, transparent: true, opacity: 0.55, depthTest: false, depthWrite: false });
    const LOOPS = [[1.32, 1.05], [1.04, 0.50]];
    [-0.52, 0.52].forEach((xf) => {
      LOOPS.forEach(([ry, rz]) => {
        const pts = [];
        for (let k = 0; k < 96; k++) {
          const psi = (k / 96) * Math.PI * 2;
          pts.push(V(xf, ry * Math.cos(psi), rz * Math.sin(psi)));
        }
        const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
        const line = new THREE.Mesh(new THREE.TubeGeometry(curve, 120, 0.017, 5, true), fieldMat);
        line.renderOrder = 8;
        fieldGroup.add(line);
        // 方向标记：沿环线切线的两组人字形箭头
        [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5].forEach((a) => {
          const y0 = ry * Math.cos(a), z0 = rz * Math.sin(a);
          const ty = -ry * Math.sin(a), tz = rz * Math.cos(a);
          const n = Math.hypot(ty, tz) || 1;
          const uy = ty / n, uz = tz / n;                 // 切线
          const ny = Math.cos(a), nz = Math.sin(a);        // 径向外法线
          const L = 0.15;
          const back = (sgn) => {
            const by = y0 - uy * L * 0.6, bz = z0 - uz * L * 0.6;
            return [new THREE.Vector3(xf, by + ny * sgn * L * 0.62, bz + nz * sgn * L * 0.62),
                    new THREE.Vector3(xf, y0, z0)];
          };
          const g = new THREE.BufferGeometry().setFromPoints([...back(1), ...back(-1)]);
          const chev = new THREE.LineSegments(g, chevMat);
          chev.renderOrder = 9;
          fieldGroup.add(chev);
        });
      });
    });

    /* ================= 8. pose：所有零件只从 theta 摆位 ================= */
    let lastTheta = state.theta;
    const COPPER = new THREE.Color('#d39a63');
    const HOT = new THREE.Color('#e5482f');
    const heat = [0, 0, 0];
    const phaseColors = [HUES.blue, HUES.ochre, HUES.red, HUES.grey];
    const phaseColor = (i, s) => phaseColors[Math.floor(mod(s.phi[i], 360) / 90) % 4];

    function pose(theta, dt, s) {
      const dTheta = theta - lastTheta;
      lastTheta = theta;
      const step = Math.abs(dTheta) < 180 ? dTheta : 0;   // 忽略步进、拖拽造成的大跳变
      const loaded = !!s.mech.loaded;

      rotor.rotation.x = theta * D2R;
      fieldGroup.rotation.x = theta * D2R;

      for (let i = 0; i < 3; i++) {
        const phi = s.phi[i];
        const emf = Math.sin(phi * D2R);               // 归一化瞬时电动势，也是电流方向
        const amp = Math.max(currentPeak(s), 1e-6);

        // 外电路电流：带载才流，方向和快慢都跟着瞬时电动势
        buses[i].st.advance(step * 0.0024 * (loaded ? emf : 0));
        buses[i].st.mat.opacity = loaded ? clamp01(0.14 + 0.86 * Math.abs(emf)) : 0;

        // 铜耗发热：正比于电流平方，用颜色插值表示，不用自发光
        const target = loaded ? emf * emf : 0;
        heat[i] += (target - heat[i]) * Math.min(1, dt * 3.2);
        coils[i].mat.color.copy(COPPER).lerp(HOT, heat[i] * 0.34);
        coils[i].ring.material.color.set(phaseColor(i, s));
        coils[i].ring.visible = i === s.focus;
        void amp;
      }
    }

    return {
      root,
      pose,
      setLayer(key, on) {
        if (key === 'casing') casing.visible = on;
        if (key === 'field') fieldGroup.visible = on;
      },
      tagAnchor(i, v, where) {
        const psi = PHASE_PSI[i] * D2R;
        const dir = [Math.cos(psi), Math.sin(psi)];
        if (where === 'below') return v.set(-0.72 + i * 0.72, -2.52, -0.10);
        if (where === 'above') return v.set((i - 1) * 1.18, 1.98, 0.52 * dir[1]);
        return v.set(0, 1.31 * dir[0], 1.31 * dir[1]);
      },
      callouts: [
        { n: 1, name: '主轴', at: (v) => v.set(1.80, 0.02, 0) },
        { n: 2, name: '凸极转子 N 极', at: (v) => v.set(-0.48, ROTOR_RMAX - 0.01, 0.12) },
        { n: 3, name: '转子励磁绕组', at: (v) => v.set(0.52, 0.87, 0.28) },
        { n: 4, name: '定子铁芯', at: (v) => v.set(0.95, -0.55, -1.42) },
        { n: 5, name: 'A 相定子绕组', at: (v) => v.set(0, 1.46, 0.03) },
        { n: 6, name: '机壳与散热筋', at: (v) => v.set(0.58, 1.62, -0.92) },
        { n: 7, name: '三相出线母线', at: (v) => v.set(0.12, BUS_Y + 0.40, 0.05) },
        { n: 8, name: '滑环与碳刷', at: (v) => v.set(SLIP_X[0], 0.29, 0.03) },
        { n: 9, name: '气隙旋转磁场', at: (v) => v.set(0.52, 1.31, 0.02) },
      ],
      readouts: [
        { label: '电角度', value: ({ phi }) => `${Math.round(mod(phi, 360))}°` },
        {
          label: '瞬时电动势',
          value: ({ phi, s }) => {
            const pk = ePeak(s), v = pk * Math.sin(phi * D2R);
            const cls = Math.abs(v) > 0.72 * pk ? 'hot' : '';
            return { text: `${v >= 0 ? '+' : '-'}${Math.abs(v).toFixed(0)} 伏`, cls };
          },
        },
        { label: '瞬时磁通', value: ({ phi }) => { const r = Math.cos(phi * D2R) * 100; return `${r >= 0 ? '+' : '-'}${Math.abs(Math.round(r))}%`; } },
        {
          label: '带载电流',
          value: ({ phi, s }) => (s.mech.loaded
            ? { text: `${Math.abs(currentPeak(s) * Math.sin(phi * D2R)).toFixed(1)} 安`, cls: Math.abs(Math.sin(phi * D2R)) > 0.7 ? 'on' : '' }
            : '0.0 安（空载）'),
        },
      ],
    };
  },
};

export { hz, ePeak };
