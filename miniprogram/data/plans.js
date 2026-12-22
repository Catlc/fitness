const action = (id, name, equipment, sets, reps, weight, type, muscles, cue, alternatives = []) => ({
  id,
  name,
  equipment,
  sets,
  reps,
  weight,
  type,
  muscles,
  cue,
  alternatives,
})

const plans = {
  chest: {
    key: 'chest',
    label: '胸肩',
    title: '今天建议练胸肩',
    reason: '推胸、夹胸配合肩推，兼顾胸肩',
    time: 45,
    items: [
      action('chest-press', '坐姿推胸', '坐姿推胸机', 4, '8–12', 20, 'press', '胸大肌 · 肩前束', '肩背贴垫，把手与胸口中部同高', ['史密斯卧推', '哑铃卧推']),
      action('incline-press', '上斜哑铃卧推', '哑铃 / 上斜凳', 4, '8–10', 15, 'bench', '上胸 · 肩前束', '凳面约 30°，手腕保持中立', ['史密斯上斜推胸', '上斜推胸机']),
      action('chest-fly', '坐姿夹胸', '蝴蝶机', 3, '10–12', 25, 'fly', '胸大肌', '肘部微屈，回程保持控制', ['绳索夹胸', '哑铃飞鸟']),
      action('shoulder-press', '坐姿肩推', '肩推机', 3, '10–12', 15, 'shoulder', '三角肌 · 肱三头肌', '不要耸肩，手肘不要锁死', ['哑铃肩推', '史密斯肩推']),
      action('lateral-raise', '哑铃侧平举', '哑铃', 3, '12–15', 5, 'raise', '三角肌中束', '抬到肩高即可，避免借力摆动', ['绳索侧平举', '侧平举机']),
    ],
  },
  back: {
    key: 'back',
    label: '背部',
    title: '今天建议练背部',
    reason: '高位下拉练背阔肌，划船练中背',
    time: 45,
    items: [
      action('lat-pulldown', '高位下拉', '高位下拉机', 4, '8–12', 30, 'pulldown', '背阔肌 · 肱二头肌', '先沉肩，再将横杆拉向锁骨', ['辅助引体向上', '单臂下拉']),
      action('seated-row', '坐姿划船', '坐姿划船机', 4, '8–12', 25, 'row', '中背 · 背阔肌', '挺胸，手肘向后贴近身体', ['器械划船', '单臂哑铃划船']),
      action('reverse-fly', '反向飞鸟', '蝴蝶机', 3, '12–15', 20, 'fly', '三角肌后束 · 上背', '保持肩膀下沉，不要甩动手臂', ['绳索面拉', '俯身飞鸟']),
      action('cable-curl', '绳索弯举', '龙门架', 3, '10–12', 15, 'curl', '肱二头肌', '固定大臂，只活动前臂', ['哑铃弯举', '牧师凳弯举']),
    ],
  },
  legs: {
    key: 'legs',
    label: '腿臀',
    title: '今天建议练腿臀',
    reason: '腿举搭配臀推，优先使用固定器械',
    time: 50,
    items: [
      action('leg-press', '腿举', '腿举机', 4, '8–12', 60, 'leg', '股四头肌 · 臀肌', '膝盖方向与脚尖一致，不锁死', ['史密斯深蹲', '高脚杯深蹲']),
      action('leg-extension', '腿屈伸', '腿屈伸机', 3, '10–15', 25, 'leg', '股四头肌', '顶端停顿，回程缓慢控制', ['西西深蹲', '靠墙静蹲']),
      action('leg-curl', '腿弯举', '俯卧腿弯举机', 3, '10–15', 20, 'curl', '腘绳肌', '髋部贴紧垫面，避免抬腰', ['罗马尼亚硬拉', '坐姿腿弯举']),
      action('hip-thrust', '臀推', '臀推机', 4, '8–12', 40, 'bench', '臀大肌', '下巴微收，顶端收紧臀部', ['史密斯臀推', '哑铃臀桥']),
    ],
  },
  full: {
    key: 'full',
    label: '全身',
    title: '今天建议练全身',
    reason: '一次覆盖腿、胸、背和核心',
    time: 40,
    items: [
      action('full-leg', '腿举', '腿举机', 3, '10–12', 60, 'leg', '腿臀', '膝盖方向与脚尖一致', ['高脚杯深蹲']),
      action('full-press', '坐姿推胸', '坐姿推胸机', 3, '10–12', 20, 'press', '胸肩', '肩背贴垫，推起时呼气', ['哑铃卧推']),
      action('full-pull', '高位下拉', '高位下拉机', 3, '10–12', 30, 'pulldown', '背部', '先沉肩，再向下拉', ['辅助引体向上']),
      action('full-plank', '平板支撑', '瑜伽垫', 3, '40 秒', 0, 'plank', '核心', '头、肩、髋保持一条直线', ['死虫式']),
    ],
  },
}

const partOrder = ['chest', 'back', 'legs', 'full']

const partMeta = {
  chest: { label: '胸肩', zone: 'chest' },
  back: { label: '背部', zone: 'back' },
  legs: { label: '腿臀', zone: 'legs' },
  full: { label: '全身', zone: 'full' },
}

const warmupActions = [
  action('warm-band', '弹力带肩袖激活', '弹力带', 2, '15', 0, 'raise', '肩袖 · 肩胛', '保持手肘贴近身体，缓慢向外打开', ['墙面滑手']),
  action('warm-push', '跪姿俯卧撑', '徒手', 2, '10', 0, 'press', '胸部 · 肩部', '身体保持直线，用较小幅度激活胸肩', ['墙面俯卧撑']),
  action('warm-pull', '弹力带直臂下压', '弹力带', 2, '15', 0, 'pulldown', '背阔肌 · 肩胛', '手臂保持伸直，先沉肩再下压', ['肩胛下沉']),
  action('warm-leg', '自重深蹲热身', '徒手', 2, '12', 0, 'leg', '腿臀 · 髋部', '膝盖与脚尖方向一致，控制下蹲', ['髋关节绕环']),
]

const stretchParts = [
  { key: 'chest', label: '胸部' },
  { key: 'shoulder', label: '肩部' },
  { key: 'back', label: '背部' },
  { key: 'legs', label: '腿臀' },
]

const stretchModes = [
  { key: 'solo', label: '单人' },
  { key: 'partner', label: '双人' },
]

const stretch = (id, name, part, mode, equipment, muscles, cue, steps, partnerTip = '', sides = 2) => ({
  ...action(id, name, equipment, 2, '30 秒', 0, `stretch-${part}`, muscles, cue),
  phase: 'stretch', part, mode, seconds: 30, sides, steps, partnerTip,
})

const stretchActions = [
  stretch('stretch-chest', '门框胸部拉伸', 'chest', 'solo', '门框', '胸大肌 · 肩前束',
    '肘部略低于肩，轻轻转身，到胸部有温和牵拉感即可。',
    ['前臂扶在稳固门框上，肘部略低于肩高。', '同侧脚向前小步，缓慢转动躯干，肩膀保持放松。', '自然呼吸，保持后松开，再换另一侧。']),
  stretch('stretch-chest-partner', '双人扶臂胸部拉伸', 'chest', 'partner', '徒手', '胸大肌 · 肩前束',
    '练习者自己控制幅度，搭档只托住手臂，不向后扳拉。',
    ['练习者站稳，单臂向侧面打开，肘部微屈并低于肩高。', '搭档站在侧面，轻托肘部和前臂；练习者缓慢向反侧转身。', '有轻微牵拉感就停住，放松后换侧。'],
    '只提供支撑，随时询问感受；不拉手腕、不把手臂推向身后。'),
  stretch('stretch-shoulder', '肩部横向拉伸', 'shoulder', 'solo', '徒手', '三角肌后束 · 肩后侧',
    '手臂横过胸前，另一只手轻托上臂，避免耸肩。',
    ['站姿或坐姿，一侧手臂在胸前横向伸出。', '另一只手轻托上臂，慢慢靠向胸前，不压肘关节。', '肩膀下沉，保持自然呼吸，放松后换侧。']),
  stretch('stretch-shoulder-partner', '双人辅助肩后侧拉伸', 'shoulder', 'partner', '徒手', '三角肌后束 · 肩后侧',
    '练习者主动将手臂横过胸前，搭档轻托，不额外加压。',
    ['练习者坐稳，一侧手臂横过胸前，肩膀放松。', '搭档从侧面托住上臂和前臂，跟随练习者自主调整位置。', '保持轻微牵拉感，不屏气，放松后换侧。'],
    '避开肘关节，不按压肩颈，不替练习者增加活动幅度。'),
  stretch('stretch-back', '婴儿式背部拉伸', 'back', 'solo', '瑜伽垫', '背阔肌 · 背部',
    '臀部向脚跟方向坐，双手向前延伸，膝盖保持舒适。',
    ['跪在垫上，双膝打开到舒适宽度。', '臀部缓慢向后坐，双臂沿垫面向前伸。', '背部自然舒展，保持呼吸，再缓慢回到跪姿。'], '', 1),
  stretch('stretch-back-partner', '双人支撑背阔肌拉伸', 'back', 'partner', '徒手', '背阔肌 · 上背',
    '双方站稳，练习者主动后坐，搭档只提供稳定支点。',
    ['两人面对面站稳，双膝微屈，互相轻握前臂。', '搭档保持稳定；练习者从髋部折叠、缓慢后坐，手臂向前延伸。', '脊柱保持自然，背部有温和牵拉感就停住，再缓慢站回。'],
    '不突然松手，不向后猛拉，不按压对方背部或腰部。', 1),
  stretch('stretch-leg', '站姿股四头肌拉伸', 'legs', 'solo', '徒手', '大腿前侧',
    '双膝靠近，骨盆保持中立，站不稳时扶墙。',
    ['站稳并扶墙，一侧膝盖弯曲，同侧手轻扶脚踝。', '双膝靠近，避免向后过度挺腰。', '大腿前侧有温和牵拉感即可，放松后换侧。']),
]

const stretchRecommendationParts = {
  chest: ['chest', 'shoulder'],
  back: ['back', 'shoulder'],
  legs: ['legs'],
  full: ['chest', 'shoulder', 'back', 'legs'],
}

function getRecommendedStretches(part, mode = 'solo') {
  return (stretchRecommendationParts[part] || []).map(target =>
    stretchActions.find(item => item.part === target && item.mode === mode) ||
    stretchActions.find(item => item.part === target && item.mode === 'solo'),
  ).filter(Boolean)
}

module.exports = { plans, partMeta, partOrder, warmupActions, stretchActions, stretchModes, stretchParts, getRecommendedStretches }
