const kinds = [
  { id: 'math', title: '甜品加单了', subtitle: '一起算一算', symbol: '＋', image: '/assets/stickers/cake.png' },
  { id: 'match', title: '朋友来做客', subtitle: '一位朋友一个杯子', symbol: '☀', image: '/assets/stickers/juice.png' },
  { id: 'share', title: '一起分点心', subtitle: '两只盘子，不同分法', symbol: '◒', image: '/assets/stickers/cookie.png' },
  { id: 'sort', title: '收拾材料盒', subtitle: '点心和形状分开放', symbol: '▧', image: '/assets/stickers/triangle.png' }
];
const math = [
  ['add_7_2', 10, 7, '+', 2, '原来有七块饼干，又加两块。一共有几块？'],
  ['add_6_4', 10, 6, '+', 4, '原来有六块饼干，又加四块。一共有几块？'],
  ['sub_9_4', 10, 9, '-', 4, '九块饼干送走四块，还剩几块？'],
  ['sub_10_6', 10, 10, '-', 6, '十块饼干送走六块，还剩几块？'],
  ['sub_10_10', 10, 10, '-', 10, '十块饼干都送走了，还剩几块？'],
  ['add_12_5', 20, 12, '+', 5, '原来有十二块饼干，又加五块。一共有几块？'],
  ['sub_18_6', 20, 18, '-', 6, '十八块饼干送走六块，还剩几块？'],
  ['add_8_5', 20, 8, '+', 5, '原来有八块饼干，又加五块。一共有几块？'],
  ['sub_13_6', 20, 13, '-', 6, '十三块饼干送走六块，还剩几块？'],
  ['add_15_5', 20, 15, '+', 5, '原来有十五块饼干，又加五块。一共有几块？'],
  ['sub_20_8', 20, 20, '-', 8, '二十块饼干送走八块，还剩几块？'],
  ['sub_20_20', 20, 20, '-', 20, '二十块饼干都送走了，还剩几块？']
].map(([id, limit, a, operator, b, speech]) => ({
  id, kind: 'math', limit, a, operator, b, speech,
  prompt: speech,
  regrouping: operator === '+' ? a % 10 + b % 10 >= 10 : a % 10 < b % 10
}));
const share = [
  { id: 'share_6', kind: 'share', limit: 10, total: 6, equal: false, speech: '把六块饼干分给两位朋友，每人都要有。怎么分都可以。' },
  { id: 'share_equal_8', kind: 'share', limit: 10, total: 8, equal: true, speech: '八块饼干分给两位朋友，这次要一样多。' },
  { id: 'share_12', kind: 'share', limit: 20, total: 12, equal: false, speech: '把十二块饼干分给两位朋友，每人都要有。怎么分都可以。' },
  { id: 'share_equal_12', kind: 'share', limit: 20, total: 12, equal: true, speech: '十二块饼干分给两位朋友，这次要一样多。' }
];
const match = [
  { id: 'match_3', kind: 'match', people: 3, speech: '三位朋友来做客，给每位朋友放一杯果汁。' },
  { id: 'match_5', kind: 'match', people: 5, speech: '五位朋友来做客，给每位朋友放一杯果汁。' }
];
const sort = [{
  id: 'sort_snacks_shapes', kind: 'sort', speech: '收拾材料盒。点心放在一起，形状贴纸放在一起。先选一张，再点篮子。',
  bins: [{ id: 'snack', label: '点心', image: '/assets/stickers/cookie.png' }, { id: 'shape', label: '形状', image: '/assets/stickers/triangle.png' }],
  items: [
    { id: 'cake', assetId: 'cake', bin: 'snack' }, { id: 'circle', assetId: 'circle', bin: 'shape' },
    { id: 'cookie', assetId: 'cookie', bin: 'snack' }, { id: 'triangle', assetId: 'triangle', bin: 'shape' },
    { id: 'strawberry', assetId: 'strawberry', bin: 'snack' }, { id: 'star', assetId: 'star', bin: 'shape' }
  ]
}];
const tasks = [...math, ...match, ...share, ...sort].map((task) => ({ ...task, prompt: task.prompt || task.speech, audio: `/assets/audio/invitations/${task.id}.wav` }));
const feedback = {
  help: { text: '助手摆了一种办法，你也可以改改。', audio: '/assets/audio/invitations/help.wav' },
  try: { text: '我们一起再看看，也可以请助手帮忙。', audio: '/assets/audio/invitations/try.wav' },
  ready: { text: '准备好了，送给朋友吧。', audio: '/assets/audio/invitations/ready.wav' },
  done: { text: '谢谢你的帮忙，接着讲你自己的故事吧。', audio: '/assets/audio/invitations/done.wav' }
};
module.exports = { kinds, tasks, feedback };
